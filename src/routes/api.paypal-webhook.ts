import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/paypal-webhook')({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        let event: any

        try {
          event = await request.json()
        } catch {
          return new Response('Invalid JSON payload', { status: 400 })
        }

        if (!event || typeof event !== 'object' || typeof event.event_type !== 'string') {
          return new Response('Invalid webhook event', { status: 400 })
        }

        try {
          const {
            verifyPaypalWebhookSignature,
            fulfillPaypalPayment,
          } = await import('#/lib/orders.server')

          const verified = await verifyPaypalWebhookSignature(
            request.headers,
            event,
          )

          if (!verified) {
            console.error('PayPal webhook signature verification failed')
            return new Response('Invalid signature', { status: 401 })
          }

          const eventType = event.event_type

          if (
            eventType === 'PAYMENT.CAPTURE.PENDING' ||
            eventType === 'PAYMENT.CAPTURE.DENIED'
          ) {
            return new Response('Event acknowledged')
          }

          let orderId: string | null = null

          if (eventType === 'CHECKOUT.ORDER.APPROVED') {
            const id = event.resource?.id
            orderId = typeof id === 'string' ? id : null
          } else if (eventType === 'PAYMENT.CAPTURE.COMPLETED') {
            const id = event.resource?.supplementary_data?.related_ids?.order_id
            orderId = typeof id === 'string' ? id : null
          } else {
            return new Response('Event ignored')
          }

          if (!orderId) {
            console.error('PayPal webhook is missing the related order ID', eventType)
            return new Response('Missing PayPal order ID', { status: 400 })
          }

          const result = await fulfillPaypalPayment(
            orderId,
            new URL(request.url).origin,
          )

          if (result.status !== 'completed') {
            console.error(
              'PayPal webhook fulfillment requires retry',
              eventType,
              orderId,
              result.status,
            )
            return new Response('Fulfillment incomplete; retry required', {
              status: 500,
            })
          }

          return new Response('PayPal event processed')
        } catch (error) {
          console.error('PayPal webhook processing failed', error)
          return new Response('Webhook processing failed', { status: 500 })
        }
      },
    },
  },
})