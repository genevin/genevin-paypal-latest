import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/report/$reportId')({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: { reportId: string } }) => {
        const { getReportHtml, verifyReportToken } = await import('#/lib/orders.server')
        const { findOrderByReportId, recordReportActivity, updateOrder } = await import('#/lib/db.server')
        const url = new URL(request.url)
        const token = url.searchParams.get('token') ?? ''
        const notFound = () => new Response('Report not found.', { status: 404, headers: { 'Cache-Control': 'no-store' } })
        if (!/^[0-9a-f-]{36}$/.test(params.reportId)) return notFound()
        if (!(await verifyReportToken(params.reportId, token))) return notFound()
        const report = await getReportHtml(params.reportId)
        if (!report) return notFound()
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
        // Activity logging is best-effort: analytics must never prevent a valid report from loading.
        try {
          const order = await findOrderByReportId(params.reportId)
          if (order) {
            await recordReportActivity({
              paymentId: order.paymentId,
              reportId: params.reportId,
              type: isDownload ? 'report.downloaded' : 'report.opened',
              source: 'report_endpoint',
              occurredAt: new Date().toISOString(),
              buyerEmail: order.email,
              // Cloudflare-provided client IP; do not trust arbitrary X-Forwarded-For values.
              ipAddress: request.headers.get('cf-connecting-ip'),
              userAgent: request.headers.get('user-agent'),
              country: request.headers.get('cf-ipcountry'),
            })
            if (!isDownload) {
              await updateOrder(order.paymentId, { deliveryStatus: 'delivered' })
            }
          }
        } catch (error) {
          console.error('Report activity logging failed', error)
        }
        return new Response(report.html, { headers })
      },
    },
  },
})
