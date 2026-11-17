
import { env as workerEnv } from 'cloudflare:workers'
import {
  findOrderByResendEmailId,
  findReportActivityByResendEmailId,
  findPaypalOrderByResendEmailId,
  findPaypalReportActivityByResendEmailId,
  getOrder,
  getPaypalOrder,
  recordReportActivity,
  recordPaypalReportActivity,
  updateOrder,
  updatePaypalOrder,
} from '#/lib/db.server'

function env() {
  return workerEnv as any
}

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value)
  return Uint8Array.from(binary, (char) => char.charCodeAt(0))
}

async function verifyResendSignature(
  request: Request,
  rawBody: string,
): Promise<boolean> {
  const secret = env().RESEND_WEBHOOK_SECRET as string | undefined
  const id = request.headers.get('svix-id')
  const timestamp = request.headers.get('svix-timestamp')
  const signatures = request.headers.get('svix-signature')

  if (!secret || !id || !timestamp || !signatures) return false

  const timestampSeconds = Number(timestamp)

  if (
    !Number.isFinite(timestampSeconds) ||
    Math.abs(Date.now() / 1000 - timestampSeconds) > 300
  ) {
    return false
  }

  try {
    const encodedSecret = secret.startsWith('whsec_')
      ? secret.slice(6)
      : secret
    const decodedSecret = decodeBase64(encodedSecret)
    const keyData = new ArrayBuffer(decodedSecret.byteLength)
    new Uint8Array(keyData).set(decodedSecret)

    const key = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign'],
    )

    const signedContent = `${id}.${timestamp}.${rawBody}`
    const digest = new Uint8Array(
      await crypto.subtle.sign(
        'HMAC',
        key,
        new TextEncoder().encode(signedContent),
      ),
    )

    let binary = ''
    for (const byte of digest) {
      binary += String.fromCharCode(byte)
    }

    const expected = btoa(binary)

    return signatures.split(' ').some((part) => {
      const [version, signature] = part.split(',', 2)

      if (
        version !== 'v1' ||
        !signature ||
        signature.length !== expected.length
      ) {
        return false
      }

      let difference = 0

      for (let i = 0; i < expected.length; i++) {
        difference |= expected.charCodeAt(i) ^ signature.charCodeAt(i)
      }

      return difference === 0
    })
  } catch {
    return false
  }
}

export async function handleResendWebhook(
  request: Request,
): Promise<Response> {
  const rawBody = await request.text()

  if (!(await verifyResendSignature(request, rawBody))) {
    return new Response('Invalid webhook signature', { status: 400 })
  }

  let event: any

  try {
    event = JSON.parse(rawBody)
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  const type = String(event?.type ?? '')
  const emailId = event?.data?.email_id

  if (typeof emailId !== 'string' || !type.startsWith('email.')) {
    return new Response('ok')
  }

  const supportedEvents = [
    'email.sent',
    'email.delivered',
    'email.bounced',
    'email.failed',
    'email.suppressed',
    'email.delivery_delayed',
    'email.opened',
    'email.clicked',
  ]

  if (!supportedEvents.includes(type)) {
    return new Response('ok')
  }

  try {
    const occurredAt =
      typeof event?.created_at === 'string'
        ? event.created_at
        : new Date().toISOString()

    const eventId = request.headers.get('svix-id') ?? undefined

    const paypalEmailActivity =
      await findPaypalReportActivityByResendEmailId(emailId)

    const paypalCurrentEmailOrder = paypalEmailActivity
      ? null
      : await findPaypalOrderByResendEmailId(emailId)

    const isPaypal = Boolean(
      paypalEmailActivity || paypalCurrentEmailOrder,
    )

    const emailActivity = isPaypal
      ? paypalEmailActivity
      : await findReportActivityByResendEmailId(emailId)

    const currentEmailOrder = isPaypal
      ? paypalCurrentEmailOrder
      : emailActivity
        ? null
        : await findOrderByResendEmailId(emailId)

    const paymentId =
      emailActivity?.paymentId ?? currentEmailOrder?.order.paymentId

    if (!paymentId) {
      console.warn('Resend email activity not found', emailId)
      return new Response('ok')
    }

    const getOrderForPayment = isPaypal ? getPaypalOrder : getOrder
    const updateOrderForPayment = isPaypal ? updatePaypalOrder : updateOrder
    const recordActivityForPayment = isPaypal
      ? recordPaypalReportActivity
      : recordReportActivity

    let orderResult = await getOrderForPayment(paymentId)

    if (!orderResult) {
      console.warn('Order not found for Resend event', paymentId)
      return new Response('ok')
    }

    let order = orderResult.order
    const isLatestEmail = order.resendEmailId === emailId

    if (isLatestEmail) {
      let updateApplied = false

      for (let attempt = 0; attempt < 3; attempt += 1) {
        orderResult = await getOrderForPayment(paymentId)

        if (!orderResult) {
          throw new Error(
            `Order disappeared during webhook processing: ${paymentId}`,
          )
        }

        order = orderResult.order

        if (order.resendEmailId !== emailId) {
          break
        }

        const update: Record<string, string> = {
          updatedAt: new Date().toISOString(),
        }

        if (type === 'email.sent') {
          update.emailSentAt = occurredAt

          if (!order.emailDeliveredAt) {
            update.emailStatus = 'sent'
          }
        } else if (
          type === 'email.delivered' ||
          type === 'email.opened' ||
          type === 'email.clicked'
        ) {
          // Opened and clicked events also confirm successful email delivery.
          update.deliveryStatus = 'delivered'
          update.emailStatus = 'delivered'

          if (!order.emailDeliveredAt) {
            update.emailDeliveredAt = occurredAt
          }

          if (type === 'email.opened') {
            update.emailOpenedAt = occurredAt
          }

          if (type === 'email.clicked') {
            update.emailClickedAt = occurredAt
          }
        } else if (
          type === 'email.bounced' ||
          type === 'email.failed' ||
          type === 'email.suppressed'
        ) {
          if (!order.emailDeliveredAt) {
            update.deliveryStatus = 'not_delivered'
            update.emailStatus = 'failed'
          }
        } else if (type === 'email.delivery_delayed') {
          // Delayed does not mean permanently undelivered.
          if (!order.emailDeliveredAt) {
            update.emailStatus = 'delayed'
          }
        }

        const applied = await updateOrderForPayment(
          paymentId,
          update as any,
          orderResult.updateTime,
        )

        if (applied) {
          updateApplied = true
          break
        }
      }

      if (!updateApplied) {
        const latest = await getOrderForPayment(paymentId)

        if (!latest || latest.order.resendEmailId === emailId) {
          throw new Error(
            `Order update failed after three attempts: ${paymentId}`,
          )
        }

        order = latest.order
      }
    }

    await recordActivityForPayment(
      {
        paymentId,
        reportId: emailActivity?.reportId ?? order.reportId,
        resendEmailId: emailId,
        type,
        source: 'resend',
        occurredAt,
        buyerEmail: emailActivity?.buyerEmail ?? order.email,
        ipAddress: null,
        detail: type === 'email.clicked' ? 'report_access_link' : null,
      },
      eventId,
    )
  } catch (error) {
    console.error('Resend webhook processing failed', {
      name: error instanceof Error ? error.name : 'UnknownError',
      message: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    })
    return new Response('Webhook processing failed', { status: 500 })
  }

  return new Response('ok')
}
