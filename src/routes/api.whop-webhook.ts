import { createFileRoute } from '@tanstack/react-router'

// Safety net: fulfils an order even if the buyer closes the tab before returning to the site.
// The payload is never trusted. The payment is re-read from Whop and must be paid before anything is bought.
export const Route = createFileRoute('/api/whop-webhook')({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const body: any = await request.json().catch(() => null)
        const id = body?.data?.id ?? body?.data?.payment?.id
        if (typeof id === 'string' && id.startsWith('pay_')) {
          const { fulfillPayment } = await import('#/lib/orders.server')
          try {
            await fulfillPayment(id, new URL(request.url).origin)
          } catch (e) {
            console.error('webhook fulfillment failed', id, e)
            return new Response('error', { status: 500 })
          }
        }
        return new Response('ok')
      },
    },
  },
})
