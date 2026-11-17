import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/report/$reportId')({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: { reportId: string } }) => {
        const { getReportHtml, getReportPdf, verifyReportToken } = await import('#/lib/orders.server')
        const {
          findOrderByReportId,
          findPaypalOrderByReportId,
          findManualOrderByReportId,
          recordManualReportActivity,
          recordReportActivity,
          recordPaypalReportActivity,
          updateOrder,
          updatePaypalOrder,
        } = await import('#/lib/db.server')

        const url = new URL(request.url)
        const token = url.searchParams.get('token') ?? ''
        const notFound = () => new Response('Report not found.', {
          status: 404,
          headers: { 'Cache-Control': 'no-store' },
        })

        if (!/^[0-9a-f-]{36}$/i.test(params.reportId)) return notFound()
        if (!(await verifyReportToken(params.reportId, token))) return notFound()

        const report = await getReportHtml(params.reportId)

        // If no HTML report exists, serve the recovered PDF using the same access token.
        if (!report) {
          const pdf = await getReportPdf(params.reportId)
          if (!pdf) return notFound()

          const pdfBuffer = new ArrayBuffer(pdf.byteLength)
          new Uint8Array(pdfBuffer).set(pdf)

          const isDownload = url.searchParams.get('download') === '1'
          const pdfHeaders: Record<string, string> = {
            'Content-Type': 'application/pdf',
            'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="GeneVin-report-${params.reportId}.pdf"`,
            'Cache-Control': 'private, no-store',
            'X-Robots-Tag': 'noindex, nofollow',
            'X-Content-Type-Options': 'nosniff',
          }

          // Manual PDF activity is recorded separately from PayPal and Whop.
          try {
            const manualOrder = await findManualOrderByReportId(params.reportId)

            if (manualOrder) {
              await recordManualReportActivity({
                vin: manualOrder.vin,
                reportId: params.reportId,
                type: isDownload ? 'report.downloaded' : 'report.opened',
                source: 'manual_report_endpoint',
                occurredAt: new Date().toISOString(),
                buyerEmail: manualOrder.email,
                ipAddress: request.headers.get('cf-connecting-ip'),
                userAgent: request.headers.get('user-agent'),
                country: request.headers.get('cf-ipcountry'),
                detail: isDownload
                  ? 'The manual PDF download endpoint successfully returned the report.'
                  : 'The manual PDF endpoint successfully returned the report.',
              })
            }
          } catch (error) {
            console.error('Manual report activity logging failed', error)
          }

          return new Response(pdfBuffer, { headers: pdfHeaders })
        }

        const headers: Record<string, string> = {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'private, no-store',
          'X-Robots-Tag': 'noindex, nofollow',
          'X-Frame-Options': 'SAMEORIGIN',
          'X-Content-Type-Options': 'nosniff',
        }

        const isDownload = url.searchParams.get('download') === '1'
        if (isDownload) {
          headers['Content-Disposition'] = `attachment; filename="GeneVin-report-${report.vin}.html"`
        }

        // Activity logging is best-effort. A Firestore analytics failure must
        // never prevent an authorized customer from receiving the report.
        // Search the payment collections independently so one outage does not
        // hide valid report ownership in the other collection.
        const [paypalResult, whopResult] = await Promise.allSettled([
          findPaypalOrderByReportId(params.reportId),
          findOrderByReportId(params.reportId),
        ])

        const paypalOrder = paypalResult.status === 'fulfilled' ? paypalResult.value : null
        const whopOrder = whopResult.status === 'fulfilled' ? whopResult.value : null

        if (paypalResult.status === 'rejected') {
          console.error('PayPal report activity lookup failed', paypalResult.reason)
        }
        if (whopResult.status === 'rejected') {
          console.error('Whop report activity lookup failed', whopResult.reason)
        }

        const order = paypalOrder ?? whopOrder
        const isPaypalOrder = Boolean(paypalOrder)

        if (order) {
          const occurredAt = new Date().toISOString()
          const activity = {
            paymentId: order.paymentId,
            reportId: params.reportId,
            type: isDownload ? 'report.downloaded' : 'report.opened',
            source: 'report_endpoint',
            occurredAt,
            buyerEmail: order.email,
            detail: isDownload
              ? 'The report download endpoint successfully returned the report.'
              : 'The report endpoint successfully returned the report.',
            ipAddress: request.headers.get('cf-connecting-ip'),
            userAgent: request.headers.get('user-agent'),
            country: request.headers.get('cf-ipcountry'),
          }

          const recordActivity = isPaypalOrder
            ? recordPaypalReportActivity(activity)
            : recordReportActivity(activity)
          const updateDelivery = isPaypalOrder
            ? updatePaypalOrder(order.paymentId, { deliveryStatus: 'delivered' })
            : updateOrder(order.paymentId, { deliveryStatus: 'delivered' })

          const [activityResult, deliveryResult] = await Promise.allSettled([
            recordActivity,
            updateDelivery,
          ])

          if (activityResult.status === 'rejected') {
            console.error('Report access activity write failed', activityResult.reason)
          }
          if (deliveryResult.status === 'rejected') {
            console.error('Report delivery status update failed', deliveryResult.reason)
          }
        }

        return new Response(report.html, { headers })
      },
    },
  },
})
