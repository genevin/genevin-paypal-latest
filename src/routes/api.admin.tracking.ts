import { createFileRoute } from '@tanstack/react-router'
import { handleTrackingRequest } from '../lib/tracking.server'

export const Route = createFileRoute('/api/admin/tracking')({
  server: {
    handlers: {
      POST: async ({ request }) => handleTrackingRequest(request),
    },
  },
})
