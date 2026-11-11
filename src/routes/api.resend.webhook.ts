import { createFileRoute } from '@tanstack/react-router'
import { handleResendWebhook } from '#/lib/resend-webhook.server'

export const Route = createFileRoute('/api/resend/webhook')({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        return handleResendWebhook(request)
      },
    },
  },
})