import { env as workerEnv } from 'cloudflare:workers'
import {
  createManualOrder,
  getManualOrder,
  saveReportFile, saveReportPdf,
  updateManualOrder,
} from './db.server'
import { emailManualReport, emailManualReportPdf, reportLink } from './orders.server'
import { checkVehicle, fetchReportHtml, parseVin } from './provider.server'

function env() {
  return workerEnv as any
}

function json(data: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function constantTimeEqual(input: unknown, expected: string): boolean {
  if (typeof input !== 'string') return false
  const left = new TextEncoder().encode(input)
  const right = new TextEncoder().encode(expected)
  if (left.length !== right.length) return false
  let difference = 0
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i]
  return difference === 0
}

function validEmail(value: unknown): value is string {
  return typeof value === 'string'
    && value.length <= 254
    && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim())
}

async function notifyManualReportTelegram(input: {
  name: string
  email: string
  vin: string
  provider: 'autocheck' | 'carfax'
  reportUrl: string
  reused: boolean
  emailSent: boolean
}): Promise<void> {
  const config = env()
  const token = config.TELEGRAM_BOT_TOKEN as string | undefined
  const chat = config.TELEGRAM_CHAT_ID as string | undefined

  if (!token || !chat) {
    console.error('[manual-report] Telegram configuration missing')
    return
  }

  const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character] as string)

  const message = [
    `<b>${input.reused ? 'Manual report re-sent' : 'New completed manual report'}</b>`,
    `Name: ${escapeHtml(input.name || 'Not provided')}`,
    `Email: ${escapeHtml(input.email || 'Not provided')}`,
    `VIN: <code>${escapeHtml(input.vin)}</code>`,
    `Report provider: ${escapeHtml(input.provider === 'autocheck' ? 'AutoCheck' : 'Carfax')}`,
    `Email delivery: ${input.emailSent ? 'Sent' : 'Failed'}`,
    'Source: <code>Admin manual report</code>',
    `<a href="${escapeHtml(input.reportUrl)}">Open report</a>`,
  ].join('\n')

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chat,
          text: message,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
        signal: AbortSignal.timeout(15_000),
      },
    )

    const result = await response.json().catch(() => null) as
      | { ok?: boolean }
      | null

    if (!response.ok || result?.ok !== true) {
      console.error(
        `[manual-report] Telegram notification rejected (HTTP ${response.status})`,
      )
    }
  } catch {
    console.error(
      '[manual-report] Telegram notification failed (network or timeout)',
    )
  }
}


// Handles administrator-uploaded PDF recovery without calling the report provider.
async function handleManualReportRecoveryRequest(
  request: Request,
  origin: string,
): Promise<Response> {
  const expectedSecret = env().MANUAL_REPORT_ADMIN_SECRET as string | undefined

  if (!expectedSecret || expectedSecret.length < 32) {
    return json({ ok: false, message: 'Admin access is not configured.' }, 503)
  }

  const MAX_REQUEST_SIZE = 21 * 1024 * 1024
  const contentLength = Number(request.headers.get('content-length') ?? 0)

  if (contentLength > MAX_REQUEST_SIZE) {
    return json({ ok: false, message: 'The upload request exceeds the 21 MB limit.' }, 413)
  }

  if (!request.body) {
    return json({ ok: false, message: 'The upload body is missing.' }, 400)
  }

  let form: FormData

  try {
    const reader = request.body.getReader()
    const chunks: Uint8Array[] = []
    let totalBytes = 0

    while (true) {
      const { done, value } = await reader.read()
      if (done) break

      totalBytes += value.byteLength

      if (totalBytes > MAX_REQUEST_SIZE) {
        await reader.cancel()
        return json({ ok: false, message: 'The upload request exceeds the 21 MB limit.' }, 413)
      }

      chunks.push(value)
    }

    const body = new Uint8Array(totalBytes)
    let offset = 0

    for (const chunk of chunks) {
      body.set(chunk, offset)
      offset += chunk.byteLength
    }

    const boundedRequest = new Request(request.url, {
      method: 'POST',
      headers: request.headers,
      body,
    })

    form = await boundedRequest.formData()
  } catch {
    return json({ ok: false, message: 'Invalid multipart upload.' }, 400)
  }

  if (!constantTimeEqual(form.get('adminSecret'), expectedSecret)) {
    return json({ ok: false, message: 'Invalid admin code.' }, 403)
  }

  let vin: string

  try {
    vin = parseVin(form.get('vin'))
  } catch (error) {
    return json({
      ok: false,
      message: error instanceof Error ? error.message : 'Enter a valid VIN.',
    }, 400)
  }

  const provider = form.get('provider')

  if (provider !== 'autocheck' && provider !== 'carfax') {
    return json({ ok: false, message: 'Invalid report provider.' }, 400)
  }

  const file = form.get('reportPdf')

  if (!(file instanceof File)) {
    return json({ ok: false, message: 'Select a PDF report file.' }, 400)
  }

  const MAX_PDF_SIZE = 20 * 1024 * 1024

  if (file.size === 0 || file.size > MAX_PDF_SIZE) {
    return json({
      ok: false,
      message: 'The PDF must be larger than 0 bytes and no larger than 20 MB.',
    }, 413)
  }

  if (file.type !== 'application/pdf') {
    return json({ ok: false, message: 'Only PDF files are accepted.' }, 400)
  }

  let pdf: Uint8Array

  try {
    pdf = new Uint8Array(await file.arrayBuffer())
  } catch {
    return json({ ok: false, message: 'The PDF file could not be read.' }, 400)
  }

  const signature = new TextDecoder().decode(pdf.subarray(0, 5))

  if (signature !== '%PDF-') {
    return json({ ok: false, message: 'The uploaded file is not a valid PDF.' }, 400)
  }

  let existing

  try {
    existing = await getManualOrder(vin)
  } catch {
    return json({ ok: false, message: 'The manual order database is unavailable.' }, 503)
  }

  if (!existing) {
    return json({ ok: false, message: 'No existing manual order was found for this VIN.' }, 404)
  }

  if (existing.order.status !== 'failed' || existing.order.reportId) {
    return json({
      ok: false,
      message: 'Recovery is only allowed for failed orders without an existing report ID.',
    }, 409)
  }

  if (existing.order.provider !== provider) {
    return json({
      ok: false,
      message: 'The selected provider does not match the existing manual order.',
    }, 409)
  }

  const email = existing.order.email

  if (!validEmail(email)) {
    return json({
      ok: false,
      message: 'The existing customer email address is invalid.',
    }, 422)
  }

  const reportId = crypto.randomUUID()
  const now = new Date().toISOString()

  try {
    await saveReportPdf(reportId, pdf)
  } catch (error) {
    console.error('[manual-report] PDF recovery storage failed', vin, error)
    return json({
      ok: false,
      message: 'The PDF could not be saved. The existing order remains unchanged.',
    }, 503)
  }

  let markedCompleted: boolean

  try {
    markedCompleted = await updateManualOrder(vin, {
      status: 'completed',
      reportId,
      completedAt: now,
      updatedAt: now,
      lastError: null,
      emailStatus: 'pending',
    })
  } catch (error) {
    console.error('[manual-report] PDF recovery order update failed', vin, error)
    markedCompleted = false
  }

  if (!markedCompleted) {
    return json({
      ok: false,
      message: 'The PDF was stored, but the order status could not be updated. Review the order before retrying.',
    }, 503)
  }

  const reportUrl = await reportLink(origin, reportId)
  let emailSent = false

  try {
    await emailManualReportPdf(origin, vin, email, reportId)
    emailSent = true
  } catch (error) {
    console.error('[manual-report] Recovered PDF customer email failed', vin, error)
  }

  await updateManualOrder(vin, {
    emailStatus: emailSent ? 'sent' : 'failed',
    updatedAt: new Date().toISOString(),
  }).catch((error) => {
    console.error('[manual-report] PDF recovery email status update failed', vin, error)
    return false
  })

  await notifyManualReportTelegram({
    name: existing.order.name,
    email,
    vin,
    provider,
    reportUrl,
    reused: false,
    emailSent,
  })

  return json({
    ok: true,
    status: 'completed',
    recovered: true,
    emailSent,
    reportUrl,
    message: emailSent
      ? 'The recovered PDF was saved and emailed to the customer. No new provider report was purchased.'
      : 'The recovered PDF was saved, but the customer email could not be sent. The report link is available.',
  })
}
export async function handleManualReportRequest(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ ok: false, message: 'This request method is not allowed.' }, 405)
  }

  const requestOrigin = new URL(request.url).origin
  if (
    request.headers.get('origin') !== requestOrigin

  ) {
    return json({ ok: false, message: 'Request not permitted.' }, 403)
  }

  const contentType = request.headers.get('content-type')?.toLowerCase() ?? ''

  if (contentType.startsWith('multipart/form-data')) {
    return handleManualReportRecoveryRequest(request, requestOrigin)
  }

  if (!contentType.startsWith('application/json')) {
    return json({ ok: false, message: 'Request not permitted.' }, 403)
  }
  const contentLength = Number(request.headers.get('content-length') ?? 0)
  if (contentLength > 8192) {
    return json({ ok: false, message: 'The request is too large.' }, 413)
  }

  let body: any
  try {
    const raw = await request.text()
    if (new TextEncoder().encode(raw).length > 8192) {
      return json({ ok: false, message: 'The request is too large.' }, 413)
    }
    body = JSON.parse(raw)
  } catch {
    return json({ ok: false, message: 'Invalid JSON request.' }, 400)
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ ok: false, message: 'Invalid request body.' }, 400)
  }

  const expectedSecret = env().MANUAL_REPORT_ADMIN_SECRET as string | undefined
  if (!expectedSecret || expectedSecret.length < 32) {
    return json({ ok: false, message: 'Admin access is not configured.' }, 503)
  }
  if (!constantTimeEqual(body.adminSecret, expectedSecret)) {
    return json({ ok: false, message: 'Invalid admin code.' }, 403)
  }

  let vin: string
  try {
    vin = parseVin(body.vin)
  } catch (error) {
    return json({
      ok: false,
      message: error instanceof Error ? error.message : 'Enter a valid VIN.',
    }, 400)
  }

  if (body.action === 'check') {
    try {
      const vehicle = await checkVehicle(vin)
      return json({ ok: true, vehicle })
    } catch (error) {
      return json({
        ok: false,
        message: error instanceof Error ? error.message : 'The VIN check failed.',
      }, 422)
    }
  }

  if (body.action !== 'create') {
    return json({ ok: false, message: 'Unsupported action.' }, 400)
  }

  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const provider = body.provider

  if (!name || name.length > 120) {
    return json({ ok: false, message: 'Enter a customer name (maximum 120 characters).' }, 400)
  }
  if (!validEmail(email)) {
    return json({ ok: false, message: 'Enter a valid customer email address.' }, 400)
  }
  if (provider !== 'autocheck' && provider !== 'carfax') {
    return json({ ok: false, message: 'Choose AutoCheck or Carfax.' }, 400)
  }

  const origin = requestOrigin

  // Reuse a completed report instead of buying the same VIN from the provider again.
  let existing
  try {
    existing = await getManualOrder(vin)
  } catch {
    return json({ ok: false, message: 'The manual order database is unavailable.' }, 503)
  }

  if (existing) {
    if (existing.order.status !== 'completed' || !existing.order.reportId) {
      return json({
        ok: false,
        message: 'A manual order already exists for this VIN and is not completed. Review it before retrying to avoid duplicate provider charges.',
      }, 409)
    }

    if (existing.order.provider !== provider) {
      return json({
        ok: false,
        message: 'A report for this VIN already exists with a different provider. Review the existing order before proceeding.',
      }, 409)
    }

    const reportId = existing.order.reportId
    const reportUrl = await reportLink(origin, reportId)

    let emailSent = false
    try {
      await emailManualReport(origin, vin, email, reportId)
      emailSent = true
    } catch (error) {
      console.error('[manual-report] Existing report email failed', vin, error)
    }

    await updateManualOrder(vin, {
      name,
      email,
      emailStatus: emailSent ? 'sent' : 'failed',
      updatedAt: new Date().toISOString(),
    }).catch((error) => {
      console.error('[manual-report] Existing order email status update failed', vin, error)
      return false
    })

    await notifyManualReportTelegram({
      name,
      email,
      vin,
      provider,
      reportUrl,
      reused: true,
      emailSent,
    })

    return json({
      ok: true,
      status: 'completed',
      reused: true,
      emailSent,
      reportUrl,
      message: emailSent
        ? 'The existing report was emailed to the customer. No new provider report was purchased.'
        : 'The existing report is available, but the email could not be sent. No new provider report was purchased.',
    })
  }

  let vehicle
  try {
    vehicle = await checkVehicle(vin)
  } catch (error) {
    return json({
      ok: false,
      message: error instanceof Error ? error.message : 'The VIN check failed.',
    }, 422)
  }

  const availableRecords = provider === 'autocheck' ? vehicle.autocheck : vehicle.carfax
  if (!Number.isFinite(availableRecords) || availableRecords < 1) {
    return json({
      ok: false,
      message: `No ${provider === 'autocheck' ? 'AutoCheck' : 'Carfax'} report is available for this VIN.`,
    }, 422)
  }

  const now = new Date().toISOString()
  const order = {
    vin,
    name,
    email,
    provider,
    status: 'processing' as const,
    reportId: null,
    lastError: null,
    emailStatus: 'pending',
    createdAt: now,
    updatedAt: now,
    completedAt: null,
  }

  let claimed: boolean
  try {
    claimed = await createManualOrder(order)
  } catch {
    return json({ ok: false, message: 'The manual order could not be saved.' }, 503)
  }
  if (!claimed) {
    return json({
      ok: false,
      message: 'A manual request for this VIN was created at the same time. Check the existing order before trying again.',
    }, 409)
  }

  let reportId: string
  try {
    const html = await fetchReportHtml(vin, provider)
    reportId = crypto.randomUUID()
    await saveReportFile(reportId, `<!-- GeneVin-VIN:${vin} -->${html}`)
    const markedCompleted = await updateManualOrder(vin, {
      status: 'completed',
      reportId,
      completedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastError: null,
      emailStatus: 'pending',
    })

    if (!markedCompleted) {
      return json({
        ok: false,
        message: 'The report was generated, but its order status could not be saved. Review the order before retrying.',
      }, 503)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Report generation failed.'
    await updateManualOrder(vin, {
      status: 'failed',
      lastError: message.slice(0, 300),
      updatedAt: new Date().toISOString(),
    }).catch(() => false)
    return json({
      ok: false,
      message: 'Report generation could not be completed safely. Review the manual order before retrying.',
    }, 502)
  }

  const reportUrl = await reportLink(origin, reportId)

  let emailSent = false
  try {
    await emailManualReport(origin, vin, email, reportId)
    emailSent = true
  } catch (error) {
    console.error('[manual-report] New report email failed', vin, error)
  }

  await updateManualOrder(vin, {
    emailStatus: emailSent ? 'sent' : 'failed',
    updatedAt: new Date().toISOString(),
  }).catch((error) => {
    console.error('[manual-report] New order email status update failed', vin, error)
    return false
  })

  await notifyManualReportTelegram({
    name,
    email,
    vin,
    provider,
    reportUrl,
    reused: false,
    emailSent,
  })

  return json({
    ok: true,
    status: 'completed',
    reused: false,
    emailSent,
    reportUrl,
    message: emailSent
      ? 'The report was generated and emailed to the customer.'
      : 'The report was generated, but the email could not be sent. The report link is available below.',
  })
}
