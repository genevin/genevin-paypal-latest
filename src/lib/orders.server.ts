import { WhopClient } from '@whop/sdk'
import { env as workerEnv } from 'cloudflare:workers'
import { createPaypalCheckoutRequest, getPaypalCheckoutRequest, claimPaypalCheckoutRequest, completePaypalCheckoutRequest, PAYPAL_ORDER_CLAIM_LEASE_MS, claimPaypalOrder, createOrder, createPaypalOrder, findCompletedOrder, findCompletedPaypalOrder, getOrder, getPaypalOrder, loadReportFile, loadReportPdf, recordPaypalReportActivity, recordReportActivity, saveReportFile, updateOrder, updatePaypalOrder, updatePaypalOrderIfClaimed, claimPaypalEmailRetry, updatePaypalOrderIfEmailClaimed, createManualPaymentOrder, findManualPaymentOrderByRequestId, getManualPaymentOrder, updateManualPaymentOrder, claimManualPaymentOrder, updateManualPaymentOrderIfClaimed, type ManualPaymentOrder, type Order } from './db.server'
import { fetchReportHtml, parseVin } from './provider.server'

const SUPPORT_EMAIL = 'admin@genevin.com'
const SITE_URL = 'https://genevin.com'


function env() {
  return workerEnv as any
}

/** Returns the public PayPal client ID for initializing the browser SDK. */
export function getPaypalPublicClientId(): string {
  const clientId = String(env().PAYPAL_CLIENT_ID ?? '').trim()
  if (!clientId) throw new Error('PayPal checkout is not configured.')
  return clientId
}

export function whop() {
  return new WhopClient({
    token: env().WHOP_API_KEY ?? '',
    baseUrl: `${env().WHOP_API_ORIGIN ?? 'https://api.whop.com'}/api/v1`,
  })
}

// ---------- PayPal REST API ----------

const PAYPAL_PRICE = '42.99'
const PAYPAL_CURRENCY = 'USD'

function paypalBaseUrl(): string {
  const configured = String(env().PAYPAL_BASE_URL ?? 'https://api-m.paypal.com').trim()
  const baseUrl = configured.replace(/\/+$/, '')
  if (!baseUrl.startsWith('https://')) throw new Error('PAYPAL_BASE_URL must use HTTPS')
  return baseUrl
}

async function paypalAccessToken(): Promise<string> {
  const clientId = String(env().PAYPAL_CLIENT_ID ?? '').trim()
  const clientSecret = String(env().PAYPAL_CLIENT_SECRET ?? '').trim()

  if (!clientId || !clientSecret) {
    throw new Error('PayPal API credentials are not configured')
  }

  const response = await fetch(`${paypalBaseUrl()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(30_000),
  })

  const result: any = await response.json().catch(() => null)

  if (!response.ok || typeof result?.access_token !== 'string') {
    console.error('PayPal OAuth request failed', response.status, result?.name ?? 'Unknown error')
    throw new Error('Could not authenticate with PayPal.')
  }

  return result.access_token
}

async function paypalApiRequest(path: string, options: RequestInit = {}): Promise<any> {
  const accessToken = await paypalAccessToken()
  const response = await fetch(`${paypalBaseUrl()}${path}`, {
    ...options,
    signal: options.signal ?? AbortSignal.timeout(30_000),
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  })

  const result: any = await response.json().catch(() => null)

  if (!response.ok) {
    console.error('PayPal API request failed', response.status, result?.name ?? 'Unknown error')
    throw new Error(`PayPal request failed (${response.status}).`)
  }

  return result
}

/** Verifies a PayPal webhook using PayPal's official signature verification API. */
export async function verifyPaypalWebhookSignature(
  headers: Headers,
  event: unknown,
): Promise<boolean> {
  const webhookId = String(env().PAYPAL_WEBHOOK_ID ?? '').trim()

  if (!webhookId) {
    throw new Error('PAYPAL_WEBHOOK_ID is not configured')
  }

  const authAlgo = headers.get('paypal-auth-algo')
  const certUrl = headers.get('paypal-cert-url')
  const transmissionId = headers.get('paypal-transmission-id')
  const transmissionSig = headers.get('paypal-transmission-sig')
  const transmissionTime = headers.get('paypal-transmission-time')

  if (
    !authAlgo ||
    !certUrl ||
    !transmissionId ||
    !transmissionSig ||
    !transmissionTime
  ) {
    return false
  }

  const result = await paypalApiRequest(
    '/v1/notifications/verify-webhook-signature',
    {
      method: 'POST',
      body: JSON.stringify({
        auth_algo: authAlgo,
        cert_url: certUrl,
        transmission_id: transmissionId,
        transmission_sig: transmissionSig,
        transmission_time: transmissionTime,
        webhook_id: webhookId,
        webhook_event: event,
      }),
    },
  )

  return result?.verification_status === 'SUCCESS'
}
async function paypalCheckoutPayloadHash(payload: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload))
  const digest = await crypto.subtle.digest('SHA-256', bytes)

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

/** Creates or reuses a PayPal Checkout Order using a persistent idempotency record. */
export async function createPaypalCheckoutOrder(
  rawVin: string,
  vehicle: string,
  origin: string,
  requestId: string,
  customer?: { firstName: string; lastName: string; email: string; phone: string },
): Promise<{ id: string; approvalUrl: string }> {
  const vin = parseVin(rawVin)
  const merchantId = String(env().PAYPAL_MERCHANT_ID ?? '').trim()

  if (!merchantId) {
    throw new Error('PAYPAL_MERCHANT_ID is not configured')
  }

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    throw new Error('Invalid checkout request ID.')
  }

  const payloadHash = await paypalCheckoutPayloadHash({
    vin,
    vehicle,
    origin,
    customer: customer ? {
      firstName: customer.firstName.trim(),
      lastName: customer.lastName.trim(),
      email: customer.email.trim().toLowerCase(),
      phone: customer.phone.trim(),
    } : null,
  })

  let current = await getPaypalCheckoutRequest(requestId)

  if (!current) {
    const now = new Date().toISOString()

    await createPaypalCheckoutRequest({
      requestId,
      payloadHash,
      status: 'creating',
      paypalOrderId: null,
      approvalUrl: null,
      createdAt: now,
      updatedAt: now,
      lockToken: null,
      leaseExpiresAt: null,
    })

    current = await getPaypalCheckoutRequest(requestId)
  }

  if (!current) {
    throw new Error('Could not initialize the checkout request.')
  }

  if (current.request.payloadHash !== payloadHash) {
    throw new Error('This checkout request ID has already been used with different order details.')
  }

  // PayPal's default request-idempotency window is limited. Do not automatically
  // recreate an ambiguous order after a conservative five-hour safety window.
  if (current.request.status === 'creating') {
    const createdAtMs = Date.parse(current.request.createdAt)
    const maxAutomaticRetryAgeMs = 5 * 60 * 60 * 1000

    if (
      !Number.isFinite(createdAtMs) ||
      Date.now() - createdAtMs >= maxAutomaticRetryAgeMs
    ) {
      throw new Error('This checkout request is too old to retry automatically. Please contact GeneVin support before starting another payment.')
    }
  }

  if (
    current.request.status === 'created' &&
    current.request.paypalOrderId &&
    current.request.approvalUrl
  ) {
    return {
      id: current.request.paypalOrderId,
      approvalUrl: current.request.approvalUrl,
    }
  }

  const lockToken = crypto.randomUUID()
  const claimed = await claimPaypalCheckoutRequest(requestId, lockToken)

  if (!claimed) {
    const latest = await getPaypalCheckoutRequest(requestId)

    if (
      latest?.request.status === 'created' &&
      latest.request.paypalOrderId &&
      latest.request.approvalUrl
    ) {
      return {
        id: latest.request.paypalOrderId,
        approvalUrl: latest.request.approvalUrl,
      }
    }

    throw new Error('Checkout is already being processed. Please retry with the same request ID.')
  }

  const result = await paypalApiRequest('/v2/checkout/orders', {
    method: 'POST',
    signal: AbortSignal.timeout(60_000),
    headers: {
      'PayPal-Request-Id': requestId,
    },
    body: JSON.stringify({
      intent: 'CAPTURE',
      payer: customer ? {
        name: { given_name: customer.firstName, surname: customer.lastName },
        email_address: customer.email,
      } : undefined,
      purchase_units: [
        {
          reference_id: 'genevin-report',
          custom_id: vin,
          description: `GeneVin Vehicle History Report - ${vehicle || "Vehicle"} - VIN ${vin}`,
          payee: {
            merchant_id: merchantId,
          },
          amount: {
            currency_code: PAYPAL_CURRENCY,
            value: PAYPAL_PRICE,
          },
        },
      ],
      application_context: {
        brand_name: 'GeneVin',
        user_action: 'PAY_NOW',
        shipping_preference: 'NO_SHIPPING',
        return_url: `${origin}/order-complete`,
        cancel_url: `${origin}/payment?vin=${encodeURIComponent(vin)}&payment=cancelled`,
      },
    }),
  })

  const approvalUrl = Array.isArray(result?.links)
    ? result.links.find((link: any) => link?.rel === 'approve')?.href
    : null

  if (typeof result?.id !== 'string' || typeof approvalUrl !== 'string') {
    throw new Error('PayPal did not return a valid approval URL.')
  }

  const saved = await completePaypalCheckoutRequest(
    requestId,
    lockToken,
    result.id,
    approvalUrl,
  )

  if (!saved) {
    const latest = await getPaypalCheckoutRequest(requestId)

    if (
      latest?.request.status === 'created' &&
      latest.request.paypalOrderId &&
      latest.request.approvalUrl
    ) {
      return {
        id: latest.request.paypalOrderId,
        approvalUrl: latest.request.approvalUrl,
      }
    }

    throw new Error('PayPal order may have been created, but checkout confirmation is pending. Please retry with the same request ID.')
  }

  return {
    id: result.id,
    approvalUrl,
  }
}// ---------- PayPal capture and payment verification ----------

type VerifiedPaypalPayment = {
  orderId: string
  captureId: string
  vin: string
  email: string | null
  name: string
  vehicle: string
  total: string
}

function validPaypalEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null
}

/** Captures an approved PayPal order and verifies the completed payment against GeneVin's expected details. */
export async function capturePaypalOrder(orderId: string): Promise<VerifiedPaypalPayment> {
  const id = String(orderId ?? '').trim()
  if (!/^[A-Z0-9-]{10,64}$/i.test(id)) {
    throw new Error('Invalid PayPal Order ID.')
  }

  const expectedMerchantId = String(env().PAYPAL_MERCHANT_ID ?? '').trim()
  if (!expectedMerchantId) {
    throw new Error('PAYPAL_MERCHANT_ID is not configured')
  }

  let order = await paypalApiRequest(`/v2/checkout/orders/${encodeURIComponent(id)}`, {
    method: 'GET',
  })

  if (order?.status === 'APPROVED') {
    try {
      order = await paypalApiRequest(`/v2/checkout/orders/${encodeURIComponent(id)}/capture`, {
        method: 'POST',
        headers: {
          'PayPal-Request-Id': `genevin-${id}`.slice(0, 38),
        },
        body: JSON.stringify({}),
      })
    } catch (captureError) {
      const latest = await paypalApiRequest(`/v2/checkout/orders/${encodeURIComponent(id)}`, {
        method: 'GET',
      })

      if (latest?.status !== 'COMPLETED') throw captureError
      order = latest
    }
  }

  if (order?.status !== 'COMPLETED') {
    throw new Error('PayPal payment has not been completed.')
  }

  if (!Array.isArray(order.purchase_units) || order.purchase_units.length !== 1) {
    throw new Error('PayPal order has an unexpected purchase unit structure.')
  }

  const unit = order.purchase_units[0]
  const merchantId = String(unit?.payee?.merchant_id ?? '').trim()
  const vin = parseVin(unit?.custom_id ?? '')

  if (merchantId !== expectedMerchantId) {
    throw new Error('PayPal merchant validation failed.')
  }

  if (String(unit?.amount?.currency_code ?? '').toUpperCase() !== PAYPAL_CURRENCY) {
    throw new Error('PayPal payment currency does not match.')
  }

  if (String(unit?.amount?.value ?? '') !== PAYPAL_PRICE) {
    throw new Error('PayPal payment amount does not match.')
  }

  const captures = unit?.payments?.captures
  if (!Array.isArray(captures) || captures.length !== 1) {
    throw new Error('PayPal capture details are missing or invalid.')
  }

  const capture = captures[0]
  if (capture?.status !== 'COMPLETED' || typeof capture?.id !== 'string') {
    throw new Error('PayPal capture is not completed.')
  }

  if (
    String(capture?.amount?.currency_code ?? '').toUpperCase() !== PAYPAL_CURRENCY ||
    String(capture?.amount?.value ?? '') !== PAYPAL_PRICE
  ) {
    throw new Error('PayPal capture amount does not match.')
  }

  const payerEmail = validPaypalEmail(order?.payer?.email_address)
  const payerName = [
    order?.payer?.name?.given_name,
    order?.payer?.name?.surname,
  ].filter((part) => typeof part === 'string' && part.trim()).join(' ')

  return {
    orderId: id,
    captureId: capture.id,
    vin,
    email: payerEmail,
    name: payerName,
    vehicle: String(unit?.description ?? ''),
    total: `${PAYPAL_CURRENCY} ${PAYPAL_PRICE}`,
  }
}
// ---------- signed report links ----------

async function hmac(message: string) {
  const secret = env().REPORT_TOKEN_SECRET as string | undefined
  if (!secret) throw new Error('REPORT_TOKEN_SECRET is not set')
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}

export async function createReportToken(reportId: string) {
  return hmac(`report:${reportId}`)
}

export async function verifyReportToken(reportId: string, token: string) {
  if (!token) return false
  const expected = await hmac(`report:${reportId}`)
  if (expected.length !== token.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ token.charCodeAt(i)
  return diff === 0
}

export async function reportLink(origin: string, reportId: string) {
  return `${origin}/report/${reportId}?token=${await createReportToken(reportId)}`
}

// ---------- email (Resend) ----------

async function sendEmail(opts: { to: string[]; cc?: string[]; subject: string; html: string; attachments?: { filename: string; content: string; content_type?: string; content_id?: string }[]; idempotencyKey?: string }): Promise<string | null> {
  const key = env().RESEND_API_KEY as string | undefined
  if (!key) throw new Error('RESEND_API_KEY is not set')
  const from = `GeneVin <${(env().RESEND_FROM_EMAIL as string | undefined) || 'reports@genevin.com'}>`
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(opts.idempotencyKey ? { 'Idempotency-Key': opts.idempotencyKey } : {}) },
    body: JSON.stringify({ from, to: opts.to, cc: opts.cc, reply_to: SUPPORT_EMAIL, subject: opts.subject, html: opts.html, attachments: opts.attachments }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) throw new Error(`Email failed (${res.status})`)
  const result: any = await res.json().catch(() => null)
  return typeof result?.id === 'string' ? result.id : null
}

function emailHtml(vin: string, link: string) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0b1f3a">
  <h2 style="color:#073f86">Your GeneVin vehicle history report is ready</h2>
  <p>Thanks for your order. Your report for VIN <strong>${vin}</strong> is ready to view and download.</p>
  <p style="margin:28px 0"><a href="${link}" style="background:#073f86;color:#fff;padding:14px 24px;border-radius:8px;text-decoration:none;font-weight:bold">View your report</a></p>
  <p style="font-size:13px;color:#64748b">If the button doesn't work, copy this link into your browser:<br>${link}</p>
  <p style="font-size:13px;color:#64748b">Need help? Reply to this email or write to ${SUPPORT_EMAIL}.</p>
  </div>`
}

async function sendReportDeliveryEmail(origin: string, vin: string, email: string | null, reportId: string, idempotencyKey?: string, ccSupport = false): Promise<string | null> {
  const link = await reportLink(origin, reportId)
  if (!email) throw new Error('Buyer email is unavailable')
  const emailId = await sendEmail({
    to: [email],
    ...(ccSupport ? { cc: [SUPPORT_EMAIL] } : {}),
    subject: `Your GeneVin vehicle history report (${vin})`,
    html: emailHtml(vin, link),
    idempotencyKey,
  })
  // Without a buyer email, this is an internal fallback and must not be tracked as customer delivery.
  return email ? emailId : null
}

async function sendSupportReportCopy(origin: string, vin: string, email: string | null, reportId: string, reportHtml: string, idempotencyKey?: string): Promise<void> {
  const link = await reportLink(origin, reportId)
  const b64 = btoa(binary(reportHtml))
  await sendEmail({
    to: [SUPPORT_EMAIL],
    subject: `Report delivered: ${vin}${email ? ` (${email})` : ''}`,
    html: `<p>Report for VIN <strong>${vin}</strong> was delivered to ${email ?? 'no email on file'}.</p><p><a href="${link}">Open report</a></p>`,
    attachments: [{ filename: `GeneVin-report-${vin}.html`, content: b64 }],
    idempotencyKey,
  })
}

async function deliverEmails(origin: string, vin: string, email: string | null, reportId: string, reportHtml: string): Promise<string | null> {
  const customerEmailId = await sendReportDeliveryEmail(origin, vin, email, reportId)
  try {
    await sendSupportReportCopy(origin, vin, email, reportId, reportHtml)
  } catch (supportEmailError) {
    console.error('Support report copy email failed', reportId, supportEmailError)
  }
  return customerEmailId
}

function binary(text: string) {
  const bytes = new TextEncoder().encode(text)
  let out = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) out += String.fromCharCode(...bytes.subarray(i, i + chunk))
  return out
}

// ---------- Telegram (same alerts as the original GeneVin site) ----------

const esc = (v: string) => v.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

async function sendTelegram(text: string) {
  const token = env().TELEGRAM_BOT_TOKEN as string | undefined
  const chat = env().TELEGRAM_CHAT_ID as string | undefined
  if (!token || !chat) return
  const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    signal: AbortSignal.timeout(15_000),
  })
  const result = await res.json().catch(() => null) as { ok?: boolean; description?: string } | null
  if (!res.ok || result?.ok !== true) {
    throw new Error(`Telegram failed (${res.status}): ${result?.description ?? 'Unknown Telegram API error'}`)
  }
}

/** Creates a pending manual-payment order and notifies the admin after persistence. */
export async function createManualPaymentCheckoutOrder(input: {
  requestId: string
  vin: string
  vehicle: string
  firstName: string
  lastName: string
  email: string
  phone: string
}): Promise<{ orderId: string; created: boolean }> {
  const requestId = input.requestId.trim()
  const vin = parseVin(input.vin)
  const firstName = input.firstName.trim()
  const lastName = input.lastName.trim()
  const email = input.email.trim().toLowerCase()
  const phone = input.phone.trim()
  const vehicle = input.vehicle.trim()

  if (!requestId || !firstName || !lastName || !phone || !vehicle) {
    throw new Error('Required order details are missing.')
  }

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    throw new Error('A valid customer email address is required.')
  }

  const existing = await findManualPaymentOrderByRequestId(requestId)

  if (existing) {
    const matches =
      existing.requestId === requestId &&
      existing.vin === vin &&
      existing.firstName === firstName &&
      existing.lastName === lastName &&
      existing.email === email &&
      existing.phone === phone &&
      existing.vehicle === vehicle

    if (!matches) {
      throw new Error('This checkout request has already been used with different order details.')
    }

    return { orderId: existing.orderId, created: false }
  }

  const now = new Date().toISOString()
  const order: ManualPaymentOrder = {
    orderId: requestId,
    requestId,
    vin,
    vehicle,
    firstName,
    lastName,
    email,
    phone,
    amount: null,
    currency: 'USD',
    paymentMethod: null,
    paymentLink: null,
    invoiceStatus: 'DRAFT',
    paymentStatus: 'PAYMENT_PENDING',
    fulfillmentStatus: 'PENDING',
    reportId: null,
    lastError: null,
    emailStatus: null,
    resendEmailId: null,
    emailSentAt: null,
    emailDeliveredAt: null,
    invoiceSentAt: null,
    paidAt: null,
    completedAt: null,
    attemptCount: 0,
    claimToken: null,
    claimExpiresAt: null,
    emailClaimToken: null,
    createdAt: now,
    updatedAt: now,
  }

  const created = await createManualPaymentOrder(order)

  if (!created) {
    const concurrentOrder = await findManualPaymentOrderByRequestId(requestId)

    if (!concurrentOrder) {
      throw new Error('The order already exists but could not be retrieved. Please retry safely.')
    }

    const matches =
      concurrentOrder.requestId === requestId &&
      concurrentOrder.vin === vin &&
      concurrentOrder.firstName === firstName &&
      concurrentOrder.lastName === lastName &&
      concurrentOrder.email === email &&
      concurrentOrder.phone === phone &&
      concurrentOrder.vehicle === vehicle

    if (!matches) {
      throw new Error('This checkout request has already been used with different order details.')
    }

    return { orderId: concurrentOrder.orderId, created: false }
  }

  try {
    await sendTelegram([
      '<b>New Manual Payment Order</b>',
      'Status: <b>PAYMENT_PENDING</b>',
      `Order ID: <code>${esc(requestId)}</code>`,
      `Customer: ${esc(`${firstName} ${lastName}`)}`,
      `Email: ${esc(email)}`,
      `Phone: ${esc(phone)}`,
      `VIN: <code>${esc(vin)}</code>`,
      `Vehicle: ${esc(vehicle)}`,
      'Amount: <b>To be set by admin</b>',
      'Action: Open the Admin Tracking page to prepare the invoice.',
    ].join('\n'))
  } catch (telegramError) {
    console.error('New manual payment order Telegram notification failed', requestId, telegramError)
  }

  return { orderId: requestId, created: true }
}

/** Sends a manual payment invoice to the customer. */
export async function sendManualPaymentInvoice(input: {
  orderId: string
  amount: string
  paymentMethod: string
  paymentLink: string
}): Promise<{ emailId: string | null }> {
  const orderId = input.orderId.trim()
  const amount = input.amount.trim()
  const paymentMethod = input.paymentMethod.trim()
  const paymentLink = input.paymentLink.trim()

  if (!orderId) throw new Error('Order ID is required.')
  if (!/^\d{1,6}(?:\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
    throw new Error('Enter a valid positive USD amount with up to two decimal places.')
  }
  if (!paymentMethod || paymentMethod.length > 100) {
    throw new Error('Enter a valid payment method.')
  }

  let parsedLink: URL
  try {
    parsedLink = new URL(paymentLink)
  } catch {
    throw new Error('Enter a valid payment link.')
  }

  if (parsedLink.protocol !== 'https:' || parsedLink.username || parsedLink.password) {
    throw new Error('The payment link must use HTTPS.')
  }

  const current = await getManualPaymentOrder(orderId)
  if (!current) throw new Error('Manual payment order was not found.')

  const { order, updateTime } = current

  if (order.paymentStatus !== 'PAYMENT_PENDING') {
    throw new Error('This order is no longer awaiting payment.')
  }
  if (order.invoiceStatus === 'SENT') {
    throw new Error('The invoice has already been sent.')
  }
  if (order.emailClaimToken) {
    throw new Error('An invoice is already being processed for this order.')
  }

  const claimToken = crypto.randomUUID()
  const now = new Date().toISOString()

  const claimed = await updateManualPaymentOrder(
    orderId,
    {
      amount,
      currency: 'USD',
      paymentMethod,
      paymentLink,
      emailClaimToken: claimToken,
      updatedAt: now,
    },
    updateTime,
  )

  if (!claimed) {
    throw new Error('The order changed while preparing the invoice. Please reload and try again.')
  }

  try {
    const emailId = await sendEmail({
      to: [order.email],
      subject: `Your GeneVin Vehicle History Report – Payment Required`,
      html: `
        <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Your GeneVin vehicle history report invoice is ready. Review the details and continue to the secure payment page.</div>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;margin:0;padding:24px 12px;background-color:#f3f6fa;font-family:Arial,Helvetica,sans-serif;color:#263445">
          <tr>
            <td align="center">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" style="width:100%;max-width:600px;background-color:#ffffff;border:1px solid #e4eaf1;border-radius:12px;overflow:hidden">
                <tr>
                  <td style="padding:22px 30px;border-bottom:0">
                    <div style="font-family:Arial,Helvetica,sans-serif;font-size:30px;line-height:1.2;font-weight:700;letter-spacing:-0.6px;color:#287bb8">GeneVin</div>
                    <div style="margin-top:4px;font-size:11px;line-height:1.4;font-weight:600;letter-spacing:1.2px;text-transform:uppercase;color:#8293a3">Vehicle History Reports</div>
                  </td>
                </tr>
                <tr>
                  <td style="padding:28px 30px 10px">
                    <div style="font-size:25px;line-height:1.25;font-weight:700;color:#287bb8">Your Invoice Is Ready</div>
                    <p style="margin:12px 0 20px;font-size:14px;line-height:1.65;color:#5c6875">Hello ${esc(order.firstName)}, your GeneVin vehicle history report order is ready. Please review the invoice details below and use the button to view your payment instructions.</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:18px 30px 8px">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;background-color:#eef6fd;border:1px solid #e1edf8;border-radius:10px">
                      <tr>
                        <td style="padding:18px 18px 10px;font-size:18px;font-weight:700;color:#285b83">Invoice Details</td>
                      </tr>
                      <tr>
                        <td style="padding:8px 18px 18px">
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;font-size:13px;line-height:1.5">
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Invoice / Order ID</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700;word-break:break-word">${esc(order.orderId)}</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Invoice Date</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700">${esc(new Date(order.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }))}</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Customer</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700">${esc(`${order.firstName} ${order.lastName}`)}</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Email</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700;word-break:break-word">${esc(order.email)}</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Phone</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700">${esc(order.phone)}</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">VIN</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700">${esc(order.vin)}</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Vehicle</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700">${esc(order.vehicle ?? 'Not specified')}</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Product</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700">Vehicle History Report</td>
                            </tr>
                            <tr>
                              <td style="padding:8px 18px;color:#667587">Payment Method</td>
                              <td align="right" style="padding:8px 18px;color:#263445;font-weight:700">${esc(paymentMethod)}</td>
                            </tr>
                          </table>
                          <div style="height:1px;margin:12px 0;background-color:#d9e5ef;font-size:1px;line-height:1px">&nbsp;</div>
                          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%">
                            <tr>
                              <td style="font-size:14px;font-weight:700;color:#526273">Amount Due</td>
                              <td align="right" style="font-size:18px;line-height:1.2;font-weight:700;color:#2878b8">USD $${esc(amount)}</td>
                            </tr>
                          </table>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding:22px 30px 12px">
                    <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" bgcolor="#216fa5" style="border-radius:8px">
                          <a href="${esc(paymentLink)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#216fa5;color:#ffffff;text-decoration:none;font-size:16px;line-height:20px;font-weight:700;padding:16px 34px;border-radius:7px">Pay for Your Report</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 30px 26px;font-size:13px;line-height:1.65;color:#596675">
                    <p style="margin:0 0 12px">If the button does not work, copy and paste this link into your browser:</p>
                    <p style="margin:0 0 16px;word-break:break-all"><a href="${esc(paymentLink)}" style="color:#287bb8;text-decoration:underline">${esc(paymentLink)}</a></p>
                    <p style="margin:0 0 12px">Your vehicle history report will be processed after GeneVin confirms your payment. We will then email you instructions to access your report.</p>
                    <p style="margin:0">Need help? Reply to this email or contact <a href="mailto:${SUPPORT_EMAIL}" style="color:#287bb8;text-decoration:none;font-weight:700">${SUPPORT_EMAIL}</a>.</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:20px 30px;background-color:#f8fafc;border-top:1px solid #e8edf3">
                    <div style="font-size:13px;color:#687887">Best regards,</div>
                    <div style="margin-top:3px;font-size:19px;line-height:1.3;font-weight:700;color:#287bb8">GeneVin Team</div>
                    <div style="margin-top:3px;font-size:12px;color:#7b8794"><a href="https://genevin.com" style="color:#7b8794;text-decoration:none">genevin.com</a></div>
                  </td>
                </tr>
              </table>
              <div style="padding:14px 8px 0;font-size:11px;line-height:1.5;color:#98a3af;text-align:center">This email relates to your GeneVin vehicle history report order.</div>
            </td>
          </tr>
        </table>
      `,
      idempotencyKey: `manual-payment-invoice/${orderId}`,
    })

    const latest = await getManualPaymentOrder(orderId)
    if (!latest || latest.order.emailClaimToken !== claimToken) {
      throw new Error('Invoice was sent, but the order state could not be confirmed. Please check the order before retrying.')
    }

    const completed = await updateManualPaymentOrder(
      orderId,
      {
        invoiceStatus: 'SENT',
        invoiceSentAt: new Date().toISOString(),
        emailClaimToken: null,
        resendEmailId: emailId,
        updatedAt: new Date().toISOString(),
        lastError: null,
      },
      latest.updateTime,
    )

    if (!completed) {
      throw new Error('Invoice was sent, but its status could not be saved. Please reload the order before retrying.')
    }

    return { emailId }
  } catch (error) {
    const latest = await getManualPaymentOrder(orderId).catch(() => null)

    if (latest?.order.emailClaimToken === claimToken) {
      await updateManualPaymentOrder(
        orderId,
        {
          emailClaimToken: null,
          lastError: error instanceof Error ? error.message.slice(0, 300) : 'Invoice email failed.',
          updatedAt: new Date().toISOString(),
        },
        latest.updateTime,
      ).catch((statusError) => {
        console.error('Manual payment invoice claim release failed', orderId, statusError)
      })
    }

    throw error
  }
}


/**
 * Confirms an admin-verified manual payment and starts report fulfillment.
 * Repeated calls are safe: Firestore status checks and fulfillment claims
 * prevent a second report from being generated for the same order.
 */
export async function markManualPaymentPaid(
  orderId: string,
  origin: string,
): Promise<OrderState> {
  const normalizedOrderId = orderId.trim()
  if (!normalizedOrderId) throw new Error('Order ID is required.')

  const current = await getManualPaymentOrder(normalizedOrderId)
  if (!current) throw new Error('Manual payment order was not found.')

  let order = current.order

  if (order.paymentStatus === 'PAYMENT_PENDING') {
    if (order.invoiceStatus !== 'SENT') {
      throw new Error('Send the payment invoice before marking this order as paid.')
    }

    const paidAt = new Date().toISOString()
    const markedPaid = await updateManualPaymentOrder(
      normalizedOrderId,
      {
        paymentStatus: 'PAID',
        paidAt,
        updatedAt: paidAt,
        lastError: null,
      },
      current.updateTime,
    )

    if (!markedPaid) {
      const latest = await getManualPaymentOrder(normalizedOrderId)
      if (!latest || latest.order.paymentStatus !== 'PAID') {
        throw new Error('The order changed before payment could be confirmed. Reload tracking and try again.')
      }
      order = latest.order
    } else {
      const latest = await getManualPaymentOrder(normalizedOrderId)
      if (!latest) throw new Error('The paid order could not be reloaded.')
      order = latest.order
    }
  } else if (order.paymentStatus !== 'PAID') {
    throw new Error('This order cannot be marked as paid.')
  }

  return fulfillManualPaymentOrder(normalizedOrderId, origin)
}

/**
 * Generates and emails a report only for an order whose payment was confirmed
 * by an admin. A Firestore claim serializes concurrent and repeated requests.
 */
export async function fulfillManualPaymentOrder(
  orderId: string,
  origin: string,
): Promise<OrderState> {
  const initial = await getManualPaymentOrder(orderId)
  if (!initial) throw new Error('Manual payment order was not found.')

  const initialOrder = initial.order
  if (initialOrder.paymentStatus !== 'PAID') return { status: 'unpaid' }

  if (initialOrder.fulfillmentStatus === 'COMPLETED' && initialOrder.reportId) {
    return {
      status: 'completed',
      reportId: initialOrder.reportId,
      token: await createReportToken(initialOrder.reportId),
      vin: initialOrder.vin,
    }
  }

  const claimToken = crypto.randomUUID()
  const claimed = await claimManualPaymentOrder(orderId, claimToken)

  if (!claimed) {
    const latest = await getManualPaymentOrder(orderId)
    if (latest?.order.fulfillmentStatus === 'COMPLETED' && latest.order.reportId) {
      return {
        status: 'completed',
        reportId: latest.order.reportId,
        token: await createReportToken(latest.order.reportId),
        vin: latest.order.vin,
      }
    }
    if (latest?.order.fulfillmentStatus === 'FAILED') {
      return {
        status: 'failed',
        message: 'Report processing needs attention. Please contact GeneVin support.',
      }
    }
    return { status: 'processing' }
  }

  const claimedOrder = await getManualPaymentOrder(orderId)
  if (!claimedOrder || claimedOrder.order.claimToken !== claimToken) {
    return { status: 'processing' }
  }

  const order = claimedOrder.order
  const info: OrderInfo = {
    paymentId: order.orderId,
    vin: order.vin,
    vehicle: order.vehicle ?? '',
    name: `${order.firstName} ${order.lastName}`.trim(),
    email: order.email,
    total: order.amount ? `${order.currency} ${order.amount}` : 'Amount unavailable',
  }

  let reportId = order.reportId
  let reportHtml: string | null = null

  try {
    if (reportId) {
      reportHtml = await loadReportFile(reportId)
    }

    if (!reportHtml) {
      reportHtml = await fetchReportHtml(order.vin)
      reportId = crypto.randomUUID()
      await saveReportFile(reportId, `<!-- GeneVin-VIN:${order.vin} -->${reportHtml}`)
    }

    if (!reportId || !reportHtml) {
      throw new Error('The generated vehicle report could not be prepared.')
    }

    const completedAt = new Date().toISOString()
    const completed = await updateManualPaymentOrderIfClaimed(orderId, claimToken, {
      fulfillmentStatus: 'COMPLETED',
      reportId,
      completedAt,
      updatedAt: completedAt,
      claimExpiresAt: null,
      lastError: null,
      emailStatus: order.email ? 'sending' : 'missing_recipient',
    })

    if (!completed) {
      const latest = await getManualPaymentOrder(orderId)
      if (latest?.order.fulfillmentStatus === 'COMPLETED' && latest.order.reportId) {
        return {
          status: 'completed',
          reportId: latest.order.reportId,
          token: await createReportToken(latest.order.reportId),
          vin: latest.order.vin,
        }
      }
      return { status: 'processing' }
    }

    let resendEmailId: string | null = null
    let emailSentAt: string | null = null

    if (order.email) {
      try {
        resendEmailId = await sendReportDeliveryEmail(
          origin,
          order.vin,
          order.email,
          reportId,
          `manual-payment-report-delivery/${orderId}`,
          true,
        )
        emailSentAt = new Date().toISOString()

        await updateManualPaymentOrderIfClaimed(orderId, claimToken, {
          emailStatus: 'sent',
          resendEmailId,
          emailSentAt,
          emailDeliveredAt: null,
          updatedAt: emailSentAt,
          lastError: null,
        })

        if (resendEmailId && emailSentAt) {
          try {
            await recordReportActivity({
              paymentId: orderId,
              reportId,
              type: 'email.sent',
              source: 'resend_api',
              occurredAt: emailSentAt,
              buyerEmail: order.email,
              resendEmailId,
              detail: resendEmailId,
            }, resendEmailId)
          } catch (activityError) {
            console.error('Manual payment email activity logging failed', orderId, activityError)
          }
        }
      } catch (emailError) {
        const message = emailError instanceof Error
          ? emailError.message.slice(0, 300)
          : 'Customer report email failed.'

        console.error('Manual payment customer report email failed', orderId, emailError)

        await updateManualPaymentOrderIfClaimed(orderId, claimToken, {
          emailStatus: 'failed',
          lastError: message,
          updatedAt: new Date().toISOString(),
        })
      }
    }

    try {
      await sendSupportReportCopy(
        origin,
        order.vin,
        order.email,
        reportId,
        reportHtml,
        `manual-payment-report-admin-copy/${orderId}`,
      )
    } catch (supportEmailError) {
      console.error('Manual payment support report copy failed', orderId, supportEmailError)
    }

    try {
      await telegramOrderDelivered(
        info,
        await reportLink(origin, reportId),
        order.paymentMethod ?? 'Manual payment',
      )
    } catch (telegramError) {
      console.error('Manual payment fulfillment Telegram notification failed', orderId, telegramError)
    }

    return {
      status: 'completed',
      reportId,
      token: await createReportToken(reportId),
      vin: order.vin,
    }
  } catch (error) {
    const message = error instanceof Error
      ? error.message.slice(0, 300)
      : 'Manual payment report fulfillment failed.'

    console.error('Manual payment report fulfillment failed', orderId, message)

    const latest = await getManualPaymentOrder(orderId)
    if (latest?.order.claimToken === claimToken && latest.order.fulfillmentStatus !== 'COMPLETED') {
      await updateManualPaymentOrderIfClaimed(orderId, claimToken, {
        fulfillmentStatus: 'FAILED',
        claimExpiresAt: null,
        lastError: message,
        updatedAt: new Date().toISOString(),
      }).catch((statusError) => {
        console.error('Manual payment fulfillment failure status update failed', orderId, statusError)
      })
    }

    try {
      await sendEmail({
        to: [SUPPORT_EMAIL],
        subject: `Manual payment report FAILED for ${order.vin}`,
        html: `<p>Manually confirmed payment <strong>${esc(orderId)}</strong> (VIN ${esc(order.vin)}, ${esc(order.email)}) could not be fulfilled: ${esc(message)}</p>`,
        idempotencyKey: `manual-payment-fulfillment-failed/${orderId}/${order.attemptCount + 1}`,
      })
    } catch (supportError) {
      console.error('Manual payment fulfillment failure email failed', orderId, supportError)
    }

    try {
      await telegramOrderFailed(info, message, order.paymentMethod ?? 'Manual payment')
    } catch (telegramError) {
      console.error('Manual payment fulfillment failure Telegram failed', orderId, telegramError)
    }

    return {
      status: 'failed',
      message: 'We are finishing your report manually. You will receive it by email shortly.',
    }
  }
}

type OrderInfo = { paymentId: string; vin: string; vehicle: string; name: string; email: string | null; total: string }

async function telegramOrderDelivered(o: OrderInfo, link: string, paymentMethod = 'Whop') {
  await sendTelegram(
    [
      '<b>New completed report order</b>',
      `Name: ${esc(o.name || 'Not provided')}`,
      `Email: ${esc(o.email ?? 'Not provided')}`,
      `VIN: <code>${esc(o.vin)}</code>`,
      `Vehicle: ${esc(o.vehicle || 'Not provided')}`,
      `Payment method: <code>${paymentMethod}</code>`,
      `Payment reference: <code>${esc(o.paymentId)}</code>`,
      `Total: ${esc(o.total)}`,
      `<a href="${esc(link)}">Open report</a>`,
    ].join('\n'),
  )
}

async function telegramOrderFailed(o: OrderInfo, reason: string, paymentMethod = 'Whop') {
  const known = /balance is empty/i.test(reason)
    ? 'Provider balance is empty. Top up the account connected to the configured API key.'
    : /status 423/.test(reason)
      ? 'Provider returned HTTP 423. Check provider balance and account status before retrying.'
      : 'Report processing failed. Check the provider account before recovery.'
  await sendTelegram(
    [
      '<b>URGENT: report fulfillment needs attention</b>',
      `Payment: <code>${esc(o.paymentId)}</code>`,
      `VIN: <code>${esc(o.vin)}</code>`,
      `Email: ${esc(o.email ?? 'Not provided')}`,
      `${paymentMethod} payment confirmed - do not charge again`,
      known,
      'The order retries automatically when the buyer reopens their order page.',
    ].join('\n'),
  )
}

// ---------- fulfillment ----------

export type OrderState =
  | { status: 'unpaid' }
  | { status: 'processing' }
  | { status: 'failed'; message: string }
  | { status: 'completed'; reportId: string; token: string; vin: string }

function paymentEmail(p: any): string | null {
  const value = p?.customer_email
  return typeof value === 'string' && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim())
    ? value.trim().toLowerCase()
    : null
}

async function stateOf(order: Order): Promise<OrderState> {
  if (order.status === 'completed' && order.reportId) {
    return { status: 'completed', reportId: order.reportId, token: await createReportToken(order.reportId), vin: order.vin }
  }
  if (order.status === 'failed') return { status: 'failed', message: 'We are finishing your report manually. You will receive it by email shortly.' }
  return { status: 'processing' }
}

/**
 * Idempotent: verifies the payment with Whop, then buys, stores and emails the report once.
 * Safe to call from the order-complete page and from the Whop webhook.
 */
export async function fulfillPayment(paymentId: string, origin: string): Promise<OrderState> {
  if (!/^pay_[A-Za-z0-9]+$/.test(paymentId)) return { status: 'unpaid' }

  const existing = await getOrder(paymentId)


  // Always trust Whop, never the redirect URL.
  const payment: any = await whop().payments.retrieve({ id: paymentId } as any)
  const paid = payment?.status === 'paid' || payment?.substatus === 'succeeded'
  if (!paid) return { status: 'unpaid' }
  if (payment?.company?.id && payment.company.id !== 'biz_RH5CmiwNAcVsvZ') return { status: 'unpaid' }

  let vin: string
  try {
    vin = parseVin(payment?.metadata?.vin)
  } catch {
    return { status: 'failed', message: 'This payment is not linked to a VIN. Please contact support.' }
  }
  const email = paymentEmail(payment) ?? existing?.order.email ?? null
  const info: OrderInfo = {
    paymentId,
    vin,
    vehicle: String(payment?.metadata?.vehicle ?? ''),
    name: String(payment?.user?.name ?? payment?.user?.username ?? ''),
    email,
    total: (() => {
      const usdAmount = payment?.usd_total?.amount
      const totalAmount = payment?.total?.amount
      if (typeof usdAmount === 'string' && usdAmount.trim()) return `USD ${usdAmount.trim()}`
      if (typeof totalAmount === 'string' && totalAmount.trim()) {
        const currency = String(payment?.total?.currency ?? payment?.currency ?? '').toUpperCase()
        return currency ? `${currency} ${totalAmount.trim()}` : totalAmount.trim()
      }
      return 'Amount unavailable'
    })(),
  }
  if (existing && existing.order.status === 'completed' && existing.order.reportId) {
    const buyerEmail = email ?? existing.order.email
    if (
      buyerEmail &&
      (!existing.order.emailStatus || existing.order.emailStatus === 'missing_recipient')
    ) {
      const sentAt = new Date().toISOString()
      try {
        const resendEmailId = await sendReportDeliveryEmail(origin, vin, buyerEmail, existing.order.reportId)
        await updateOrder(paymentId, {
          email: buyerEmail,
          emailStatus: 'sent',
          deliveryStatus: 'unknown',
          resendEmailId,
          emailSentAt: sentAt,
          emailDeliveredAt: null,
          emailOpenedAt: null,
          emailClickedAt: null,
          updatedAt: sentAt,
        })
        if (resendEmailId) {
          try {
            await recordReportActivity({
              paymentId,
              reportId: existing.order.reportId,
              type: 'email.sent',
              source: 'resend_api',
              occurredAt: sentAt,
              buyerEmail,
              resendEmailId,
              detail: resendEmailId,
            })
          } catch (activityError) {
            console.error('Email sent activity logging failed', paymentId, activityError)
          }
        }
      } catch (emailError) {
        console.error('Completed order email retry failed', paymentId, emailError)
        try {
          await updateOrder(paymentId, {
            email: buyerEmail,
            emailStatus: 'failed',
            deliveryStatus: 'not_delivered',
            updatedAt: new Date().toISOString(),
          })
        } catch (statusError) {
          console.error('Completed order email retry status update failed', paymentId, statusError)
        }
      }
    } else if (buyerEmail && !existing.order.email) {
      await updateOrder(paymentId, { email: buyerEmail, updatedAt: new Date().toISOString() })
    }
    return stateOf(existing.order)
  }
  const now = new Date().toISOString()

  // Claim: create the order, or take over a failed / stale one. Only one caller can win.
  let claimed = false
  if (!existing) {
    claimed = await createOrder({ paymentId, vin, email, status: 'processing', reportId: null, lastError: null, emailStatus: null, deliveryStatus: 'unknown', resendEmailId: null, emailSentAt: null, emailDeliveredAt: null, emailOpenedAt: null, emailClickedAt: null, attemptCount: 1, createdAt: now, updatedAt: now, completedAt: null })
  } else {
    const o = existing.order
    const stale = o.status === 'processing' && Date.now() - Date.parse(o.updatedAt || o.createdAt) > 3 * 60_000
    if (o.status === 'failed' || stale) {
      claimed = await updateOrder(paymentId, { status: 'processing', attemptCount: o.attemptCount + 1, updatedAt: now, email: email ?? o.email }, existing.updateTime)
    }
  }
  if (!claimed) {
    const row = await getOrder(paymentId)
    return row ? stateOf(row.order) : { status: 'processing' }
  }

  try {
    const html = await fetchReportHtml(vin)
    const reportId = crypto.randomUUID()
    await saveReportFile(reportId, `<!-- GeneVin-VIN:${vin} -->${html}`)
    await updateOrder(paymentId, { reportId, status: 'completed', completedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), lastError: null })
    let customerEmailSent = false
    let resendEmailId: string | null = null
    let emailSentAt: string | null = null
    try {
      if (email) {
        resendEmailId = await sendReportDeliveryEmail(origin, vin, email, reportId)
        customerEmailSent = true
        emailSentAt = new Date().toISOString()
      } else {
        await updateOrder(paymentId, { emailStatus: 'missing_recipient' })
      }
    } catch (emailError) {
      console.error('Customer report email failed', paymentId, emailError)
      try {
        await updateOrder(paymentId, { emailStatus: 'failed' })
      } catch (statusError) {
        console.error('Customer email failure status update failed', paymentId, statusError)
      }
    }

    if (customerEmailSent) {
      try {
        await updateOrder(paymentId, {
          emailStatus: 'sent',
          deliveryStatus: 'unknown',
          resendEmailId,
          emailSentAt,
        })
      } catch (statusError) {
        // The Resend API accepted the email; a database write failure must not relabel it as unsent.
        console.error('Customer email status update failed', paymentId, statusError)
      }
      if (email && resendEmailId && emailSentAt) {
        try {
          await recordReportActivity({
            paymentId,
            reportId,
            type: 'email.sent',
            source: 'resend_api',
            occurredAt: emailSentAt,
            buyerEmail: email,
            resendEmailId,
            detail: resendEmailId,
          })
        } catch (activityError) {
          console.error('Email sent activity logging failed', paymentId, activityError)
        }
      }
    }

    // Support attachment delivery is independent of the buyer email and cannot change its status.
    try {
      await sendSupportReportCopy(origin, vin, email, reportId, html)
    } catch (supportEmailError) {
      console.error('Support report copy email failed', paymentId, supportEmailError)
    }
    try {
      await telegramOrderDelivered(info, await reportLink(origin, reportId))
    } catch (e) {
      console.error('telegram failed', paymentId, e)
    }
    return { status: 'completed', reportId, token: await createReportToken(reportId), vin }
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Report fulfillment failed.'
    console.error('report fulfillment failed', paymentId, message)
    try {
      await updateOrder(paymentId, { status: 'failed', lastError: message.slice(0, 300), updatedAt: new Date().toISOString() })
    } catch {}
    try {
      await sendEmail({ to: [SUPPORT_EMAIL], subject: `Report FAILED for ${vin}`, html: `<p>Payment <strong>${paymentId}</strong> (VIN ${vin}, ${email ?? 'no email'}) could not be fulfilled: ${message}</p><p>It retries automatically when the buyer revisits the order page.</p>` })
    } catch {}
    try {
      await telegramOrderFailed(info, message)
    } catch {}
    return { status: 'failed', message: 'We are finishing your report manually. You will receive it by email shortly.' }
  }
}

/** Looks up a completed order by its report id (order is found through the report file's metadata-free path). */
export async function getReportHtml(reportId: string): Promise<{ html: string; vin: string } | null> {
  const html = await loadReportFile(reportId)
  if (!html) return null
  const vin = /GeneVin-VIN:([A-Z0-9]+)/.exec(html)?.[1] ?? 'report'
  return { html, vin }
}


// Loads a manually recovered PDF report without changing existing HTML report behavior.
export async function getReportPdf(reportId: string): Promise<Uint8Array | null> {
  return loadReportPdf(reportId)
}
// ---------- PayPal fulfillment ----------

/**
 * Verifies and captures the PayPal order before fulfilling the report.
 * Uses a separate database collection and leaves legacy Whop orders untouched.
 */
export async function fulfillPaypalPayment(orderId: string, origin: string): Promise<OrderState> {
  let payment: VerifiedPaypalPayment

  try {
    payment = await capturePaypalOrder(orderId)
  } catch (error) {
    console.error('PayPal payment verification failed', orderId, error)
    return { status: 'unpaid' }
  }

  const paymentId = payment.orderId
  const now = new Date().toISOString()
  let existing = await getPaypalOrder(paymentId)

  if (existing) {
    const stored = existing.order

    if (stored.vin !== payment.vin) {
      console.error('PayPal VIN does not match stored order', paymentId)
      return { status: 'unpaid' }
    }

    if (stored.paypalCaptureId && stored.paypalCaptureId !== payment.captureId) {
      console.error('PayPal capture ID does not match stored order', paymentId)
      return { status: 'unpaid' }
    }

    if (stored.status === 'completed' && stored.reportId) {
      // A repeated PayPal webhook must never trigger another customer email.
      // If the first Resend request had an ambiguous outcome, use the manual
      // recovery flow after checking Resend rather than automatically retrying.
      const buyerEmail = payment.email ?? stored.email
      if (buyerEmail && !stored.email) {
        await updatePaypalOrder(
          paymentId,
          { email: buyerEmail, updatedAt: new Date().toISOString() },
          existing.updateTime,
        )
      }

      const latest = await getPaypalOrder(paymentId)
      return latest ? stateOf(latest.order) : stateOf(stored)
    }
  }

  const info: OrderInfo = {
    paymentId,
    vin: payment.vin,
    vehicle: payment.vehicle,
    name: payment.name,
    email: payment.email ?? existing?.order.email ?? null,
    total: payment.total,
  }

  const claimToken = crypto.randomUUID()
  let claimed = false

  if (!existing) {
    claimed = await createPaypalOrder({
      paymentId,
      paypalCaptureId: payment.captureId,
      amount: PAYPAL_PRICE,
      currency: PAYPAL_CURRENCY,
      paymentMethod: 'PayPal',
      buyerName: payment.name,
      vehicle: payment.vehicle,
      claimToken,
      claimExpiresAt: new Date(Date.now() + PAYPAL_ORDER_CLAIM_LEASE_MS).toISOString(),
      vin: payment.vin,
      email: info.email,
      status: 'processing',
      reportId: null,
      lastError: null,
      emailStatus: null,
      deliveryStatus: 'unknown',
      resendEmailId: null,
      emailSentAt: null,
      emailDeliveredAt: null,
      emailOpenedAt: null,
      emailClickedAt: null,
      attemptCount: 1,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    })
  } else {
    claimed = await claimPaypalOrder(paymentId, claimToken)

    if (claimed) {
      claimed = await updatePaypalOrderIfClaimed(paymentId, claimToken, {
        paypalCaptureId: payment.captureId,
        amount: PAYPAL_PRICE,
        currency: PAYPAL_CURRENCY,
        paymentMethod: 'PayPal',
        buyerName: payment.name,
        vehicle: payment.vehicle,
        email: info.email ?? existing.order.email,
      })
    }
  }

  if (!claimed) {
    const latest = await getPaypalOrder(paymentId)
    return latest ? stateOf(latest.order) : { status: 'processing' }
  }
  try {
    const html = await fetchReportHtml(payment.vin)
    const currentClaim = await getPaypalOrder(paymentId)

    if (!currentClaim || currentClaim.order.claimToken !== claimToken) {
      const latest = await getPaypalOrder(paymentId)
      return latest ? stateOf(latest.order) : { status: 'processing' }
    }

    const reportId = crypto.randomUUID()

    await saveReportFile(reportId, `<!-- GeneVin-VIN:${payment.vin} -->${html}`)

    const emailClaimToken = crypto.randomUUID()
    const completedAt = new Date().toISOString()

    const completed = await updatePaypalOrderIfClaimed(paymentId, claimToken, {
      paypalCaptureId: payment.captureId,
      status: 'completed',
      claimExpiresAt: null,
      reportId,
      completedAt,
      updatedAt: completedAt,
      lastError: null,
      emailClaimToken,
      emailStatus: info.email ? 'sending' : 'missing_recipient',
    })

    if (!completed) {
      const latest = await getPaypalOrder(paymentId)
      return latest ? stateOf(latest.order) : { status: 'processing' }
    }

    let customerEmailSent = false
    let resendEmailId: string | null = null
    let emailSentAt: string | null = null

    try {
      if (info.email) {
        resendEmailId = await sendReportDeliveryEmail(
          origin,
          payment.vin,
          info.email,
          reportId,
          `paypal-report-delivery/${paymentId}`,
          true,
        )
        customerEmailSent = true
        emailSentAt = new Date().toISOString()
      }
    } catch (emailError) {
      console.error('PayPal customer report email failed', paymentId, emailError)

      try {
        await updatePaypalOrderIfEmailClaimed(paymentId, emailClaimToken, {
          emailStatus: 'failed',
          deliveryStatus: 'not_delivered',
          updatedAt: new Date().toISOString(),
        })
      } catch (statusError) {
        console.error('PayPal customer email failure status update failed', paymentId, statusError)
      }
    }

    if (customerEmailSent) {
      try {
        await updatePaypalOrderIfEmailClaimed(paymentId, emailClaimToken, {
          emailStatus: 'sent',
          deliveryStatus: 'unknown',
          resendEmailId,
          emailSentAt,
          updatedAt: new Date().toISOString(),
        })
      } catch (statusError) {
        console.error('PayPal customer email status update failed', paymentId, statusError)
      }

      if (info.email && resendEmailId && emailSentAt) {
        try {
          await recordPaypalReportActivity({
            paymentId,
            reportId,
            type: 'email.sent',
            source: 'resend_api',
            occurredAt: emailSentAt,
            buyerEmail: info.email,
            resendEmailId,
            detail: resendEmailId,
          }, resendEmailId)
        } catch (activityError) {
          console.error('PayPal email activity logging failed', paymentId, activityError)
        }
      }
    }

    try {
      await sendSupportReportCopy(
        origin, payment.vin, info.email, reportId, html,
        `paypal-report-admin-copy/${paymentId}`,
      )
    } catch (supportEmailError) {
      console.error('PayPal support report copy email failed', paymentId, supportEmailError)
    }

    try {
      await telegramOrderDelivered(
        info,
        await reportLink(origin, reportId),
        'PayPal',
      )
    } catch (telegramError) {
      console.error('PayPal Telegram notification failed', paymentId, telegramError)
    }

    return {
      status: 'completed',
      reportId,
      token: await createReportToken(reportId),
      vin: payment.vin,
    }
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : 'PayPal report fulfillment failed.'

    console.error('PayPal report fulfillment failed', paymentId, message)

    const latestBeforeFailure = await getPaypalOrder(paymentId)

    if (
      !latestBeforeFailure ||
      latestBeforeFailure.order.claimToken !== claimToken ||
      latestBeforeFailure.order.status === 'completed'
    ) {
      return latestBeforeFailure
        ? stateOf(latestBeforeFailure.order)
        : { status: 'processing' }
    }

    let failureRecorded = false

    try {
      failureRecorded = await updatePaypalOrderIfClaimed(paymentId, claimToken, {
        status: 'failed',
        claimExpiresAt: null,
        lastError: message.slice(0, 300),
        updatedAt: new Date().toISOString(),
      })
    } catch (statusError) {
      console.error('PayPal order failure status update failed', paymentId, statusError)
    }

    if (!failureRecorded) {
      const latest = await getPaypalOrder(paymentId)
      return latest ? stateOf(latest.order) : { status: 'processing' }
    }

    try {
      await sendEmail({
        to: [SUPPORT_EMAIL],
        subject: `PayPal report FAILED for ${payment.vin}`,
        html: `<p>PayPal payment <strong>${paymentId}</strong> (VIN ${payment.vin}, ${info.email ?? 'no email'}) could not be fulfilled: ${message}</p><p>It can be retried from the order page.</p>`,
      })
    } catch {}

    try {
      await telegramOrderFailed(info, message, 'PayPal')
    } catch {}

    return {
      status: 'failed',
      message: 'We are finishing your report manually. You will receive it by email shortly.',
    }
  }
}
/** Re-sends the access email to the purchase address when a completed order matches. Never reveals whether one exists. */
export async function resendByVinEmail(rawVin: string, email: string, origin: string): Promise<void> {
  const vin = parseVin(rawVin)
  const addr = email.trim().toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(addr)) {
    throw new Error('Please enter a valid email address.')
  }

  // Search both payment collections so PayPal and historical Whop buyers
  // can recover their completed report through the same customer-facing page.
  // Keep the two payment systems isolated: a temporary read failure in one
  // collection must not block report recovery from the other collection.
  const [paypalResult, whopResult] = await Promise.allSettled([
    findCompletedPaypalOrder(vin, addr),
    findCompletedOrder(vin, addr),
  ])

  const paypalOrder = paypalResult.status === 'fulfilled' ? paypalResult.value : null
  const whopOrder = whopResult.status === 'fulfilled' ? whopResult.value : null

  if (paypalResult.status === 'rejected' && whopResult.status === 'rejected') {
    console.error('Report recovery lookup failed for both payment collections', {
      paypal: paypalResult.reason instanceof Error ? paypalResult.reason.message : 'Unknown error',
      whop: whopResult.reason instanceof Error ? whopResult.reason.message : 'Unknown error',
    })
    throw new Error('We could not look up your report right now. Please try again.')
  }

  if (paypalResult.status === 'rejected') {
    console.error('PayPal report recovery lookup failed; continuing with Whop records')
  }
  if (whopResult.status === 'rejected') {
    console.error('Whop report recovery lookup failed; continuing with PayPal records')
  }

  const isPaypal = Boolean(
    paypalOrder &&
    (!whopOrder || (paypalOrder.completedAt ?? '').localeCompare(whopOrder.completedAt ?? '') >= 0),
  )
  const order = isPaypal ? paypalOrder : whopOrder

  if (!order?.reportId) return

  const updateOrderForPayment = isPaypal ? updatePaypalOrder : updateOrder
  const recordActivityForPayment = isPaypal ? recordPaypalReportActivity : recordReportActivity

  let emailClaimToken: string | null = null

  if (isPaypal) {
    emailClaimToken = crypto.randomUUID()

    const claimed = await claimPaypalEmailRetry(order.paymentId, emailClaimToken)

    if (!claimed) return
  }

  let resendEmailId: string | null
  let emailSentAt: string

  try {
    resendEmailId = await sendEmail({
      to: [addr],
      subject: `Your GeneVin vehicle history report (${vin})`,
      html: emailHtml(vin, await reportLink(origin, order.reportId)),
      ...(isPaypal && emailClaimToken
        ? { idempotencyKey: emailClaimToken }
        : {}),
    })
    emailSentAt = new Date().toISOString()
  } catch (error) {
    const failedAt = new Date().toISOString()
    const detail = error instanceof Error ? error.message.slice(0, 300) : 'Unknown email delivery error'

    console.error('Report resend email failed', order.paymentId, error)

    try {
      if (isPaypal && emailClaimToken) {
        await updatePaypalOrderIfEmailClaimed(order.paymentId, emailClaimToken, {
          emailStatus: 'failed',
          deliveryStatus: 'not_delivered',
        })
      } else {
        await updateOrderForPayment(order.paymentId, {
          emailStatus: 'failed',
          deliveryStatus: 'not_delivered',
        })
      }
    } catch (statusError) {
      console.error('Report resend failure status update failed', order.paymentId, statusError)
    }

    try {
      await recordActivityForPayment({
        paymentId: order.paymentId,
        reportId: order.reportId,
        type: 'email.failed',
        source: 'resend_api',
        occurredAt: failedAt,
        buyerEmail: order.email,
        detail,
      })
    } catch (activityError) {
      console.error('Report resend failure activity logging failed', order.paymentId, activityError)
    }

    return
  }

  // Resend accepted the email. Tracking failures must not relabel it as unsent.
  try {
    const emailFields = {
      resendEmailId,
      emailStatus: 'sent',
      deliveryStatus: 'unknown' as const,
      emailSentAt,
      emailDeliveredAt: null,
      emailOpenedAt: null,
      emailClickedAt: null,
    }

    if (isPaypal && emailClaimToken) {
      await updatePaypalOrderIfEmailClaimed(order.paymentId, emailClaimToken, emailFields)
    } else {
      await updateOrderForPayment(order.paymentId, emailFields)
    }
  } catch (statusError) {
    console.error('Report resend status update failed after email acceptance', order.paymentId, statusError)
  }

  try {
    await recordActivityForPayment({
      paymentId: order.paymentId,
      reportId: order.reportId,
      type: 'email.sent',
      source: 'resend_api',
      occurredAt: emailSentAt,
      buyerEmail: order.email,
      resendEmailId,
      detail: resendEmailId,
    })
  } catch (activityError) {
    console.error('Resent email activity logging failed', order.paymentId, activityError)
  }
}

export { SITE_URL }

// ---------- manual report email delivery ----------

/** Emails an already stored manual report without creating or verifying a payment. */
export async function emailManualReport(
  origin: string,
  vin: string,
  email: string,
  reportId: string,
): Promise<void> {
  const html = await loadReportFile(reportId)
  if (!html) throw new Error('The stored report could not be found.')
  await deliverEmails(origin, vin, email, reportId, html)
}

// Emails a recovered PDF report link to the customer and a PDF copy to support.
export async function emailManualReportPdf(
  origin: string,
  vin: string,
  email: string,
  reportId: string,
): Promise<void> {
  const pdf = await loadReportPdf(reportId)
  if (!pdf) throw new Error('The stored PDF report could not be found.')

  await sendReportDeliveryEmail(origin, vin, email, reportId)

  const chunks: string[] = []
  const chunkSize = 0x8000

  for (let i = 0; i < pdf.length; i += chunkSize) {
    chunks.push(String.fromCharCode(...pdf.subarray(i, i + chunkSize)))
  }

  const pdfBase64 = btoa(chunks.join(''))
  const link = await reportLink(origin, reportId)

  try {
    await sendEmail({
      to: [SUPPORT_EMAIL],
      subject: `Recovered PDF report delivered: ${vin} (${email})`,
      html: `<p>Recovered PDF report for VIN <strong>${vin}</strong> was delivered to ${email}.</p><p><a href="${link}">Open report</a></p>`,
      attachments: [{
        filename: `GeneVin-report-${vin}.pdf`,
        content: pdfBase64,
      }],
    })
  } catch (supportEmailError) {
    console.error('Manual PDF support copy email failed', reportId, supportEmailError)
  }
}
