import { env as workerEnv } from 'cloudflare:workers'
import {
  getManualOrder,
  getManualPaymentOrder,
  getOrder,
  getPaypalOrder,
  listRecentManualPaymentOrders,
  listAllManualOrders,
  listAllOrders,
  listAllPaypalOrders,
  listAllPaypalReportActivities,
  listAllReportActivities,
  listRecentManualOrders,
  listRecentOrders,
  listRecentPaypalOrders,
  listRecentPaypalReportActivities,
  listRecentReportActivities,
} from './db.server'
import { createIndividualEvidencePdf, createManualPaymentOrderPdf, createTransactionRecapPdf } from './tracking-pdf.server'
import { markManualPaymentPaid, sendManualPaymentInvoice } from './orders.server'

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

function pdfResponse(bytes: Uint8Array, filename: string) {
  const body = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function safeFilename(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100) || 'record'
}


export async function handleTrackingRequest(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return json({ ok: false, message: 'This request method is not allowed.' }, 405)
  }

  const requestOrigin = new URL(request.url).origin
  if (
    request.headers.get('origin') !== requestOrigin
    || !request.headers.get('content-type')?.toLowerCase().startsWith('application/json')
  ) {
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

  try {
    const action = typeof body.action === 'string' ? body.action : ''

    if (action === 'send-manual-invoice') {
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : ''
      const amount = typeof body.amount === 'string' ? body.amount.trim() : ''
      const paymentMethod = typeof body.paymentMethod === 'string' ? body.paymentMethod.trim() : ''
      const paymentLink = typeof body.paymentLink === 'string' ? body.paymentLink.trim() : ''

      if (!orderId || !amount || !paymentMethod || !paymentLink) {
        return json({ ok: false, message: 'Order ID, amount, payment method, and payment link are required.' }, 400)
      }

      try {
        const result = await sendManualPaymentInvoice({ orderId, amount, paymentMethod, paymentLink })
        return json({ ok: true, emailId: result.emailId })
      } catch (error) {
        return json({
          ok: false,
          message: error instanceof Error ? error.message : 'The invoice could not be sent.',
        }, 400)
      }
    }

    if (action === 'mark-manual-payment-paid') {
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : ''
      if (!orderId) return json({ ok: false, message: 'A valid order ID is required.' }, 400)

      try {
        const state = await markManualPaymentPaid(orderId, new URL(request.url).origin)
        return json({ ok: true, state })
      } catch (error) {
        return json({
          ok: false,
          message: error instanceof Error ? error.message : 'The payment could not be confirmed.',
        }, 400)
      }
    }

    if (action === 'individual-whop-pdf') {
      const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : ''
      if (!paymentId || paymentId.length > 256) return json({ ok: false, message: 'A valid payment ID is required.' }, 400)
      const [found, activities] = await Promise.all([getOrder(paymentId), listAllReportActivities()])
      if (!found) return json({ ok: false, message: 'Whop order not found.' }, 404)
      const order = found.order
      const matchingActivities = activities.filter((item) =>
        item.paymentId === order.paymentId || (!item.paymentId && !!order.reportId && item.reportId === order.reportId),
      )
      const generatedAt = new Date().toISOString()
      const pdf = await createIndividualEvidencePdf({
        kind: 'whop', order, activities: matchingActivities, generatedAt,
      })
      return pdfResponse(pdf, `GeneVin-Whop-Evidence-${safeFilename(paymentId)}.pdf`)
    }

    if (action === 'individual-paypal-pdf') {
      const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : ''
      if (!paymentId || paymentId.length > 256) return json({ ok: false, message: 'A valid payment ID is required.' }, 400)
      const [found, activities] = await Promise.all([getPaypalOrder(paymentId), listAllPaypalReportActivities()])
      if (!found) return json({ ok: false, message: 'PayPal order not found.' }, 404)
      const order = found.order
      const matchingActivities = activities.filter((item) =>
        item.paymentId === order.paymentId || (!item.paymentId && !!order.reportId && item.reportId === order.reportId),
      )
      const generatedAt = new Date().toISOString()
      const pdf = await createIndividualEvidencePdf({
        kind: 'paypal', order, activities: matchingActivities, generatedAt,
      })
      return pdfResponse(pdf, `GeneVin-PayPal-Evidence-${safeFilename(paymentId)}.pdf`)
    }

    if (action === 'individual-manual-payment-pdf') {
      const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : ''
      if (!orderId || orderId.length > 256 || /[\u0000-\u001f]/.test(orderId)) {
        return json({ ok: false, message: 'A valid manual payment order ID is required.' }, 400)
      }
      const found = await getManualPaymentOrder(orderId)
      if (!found) return json({ ok: false, message: 'Manual payment order not found.' }, 404)
      const generatedAt = new Date().toISOString()
      const pdf = await createManualPaymentOrderPdf({ order: found.order, generatedAt })
      return pdfResponse(pdf, `GeneVin-Manual-Payment-Order-${safeFilename(orderId)}.pdf`)
    }

    if (action === 'individual-manual-pdf') {
      const vin = typeof body.vin === 'string' ? body.vin.trim() : ''
      if (!vin || vin.length > 64 || /[\u0000-\u001f]/.test(vin)) {
        return json({ ok: false, message: 'A valid VIN is required.' }, 400)
      }
      const found = await getManualOrder(vin)
      if (!found) return json({ ok: false, message: 'Manual report record not found.' }, 404)
      const order = found.order
      const activities = order.reportId
        ? (await listAllReportActivities()).filter((item) => item.reportId === order.reportId)
        : []
      const generatedAt = new Date().toISOString()
      const pdf = await createIndividualEvidencePdf({
        kind: 'manual', manualOrder: order, activities, generatedAt,
      })
      return pdfResponse(pdf, `GeneVin-Manual-Report-Evidence-${safeFilename(vin)}.pdf`)
    }

    if (action === 'full-transaction-recap-pdf') {
      const [orders, paypalOrders, manualOrders, activities, paypalActivities] = await Promise.all([
        listAllOrders(),
        listAllPaypalOrders(),
        listAllManualOrders(),
        listAllReportActivities(),
        listAllPaypalReportActivities(),
      ])
      const allActivities = [...activities, ...paypalActivities]
      const generatedAt = new Date().toISOString()
      const pdf = await createTransactionRecapPdf({
        orders, paypalOrders, manualOrders, activities: allActivities, generatedAt,
      })
      return pdfResponse(pdf, `GeneVin-Full-Transaction-Recap-${generatedAt.slice(0, 10)}.pdf`)
    }

    if (action) return json({ ok: false, message: 'Unsupported tracking export action.' }, 400)

    const [orders, paypalOrders, manualOrders, manualPaymentOrders, activities, paypalActivities] = await Promise.all([
      listRecentOrders(50),
      listRecentPaypalOrders(50),
      listRecentManualOrders(50),
      listRecentManualPaymentOrders(50),
      listRecentReportActivities(250),
      listRecentPaypalReportActivities(250),
    ])

    return json({
      ok: true,
      orders,
      paypalOrders,
      manualOrders,
      manualPaymentOrders,
      activities: [...activities, ...paypalActivities],
      generatedAt: new Date().toISOString(),
    })
  } catch (error) {
    console.error(
      '[admin-tracking] Database read failed:',
      error instanceof Error ? error.message : 'Unknown error',
    )
    return json({ ok: false, message: 'Tracking data is temporarily unavailable.' }, 503)
  }
}

