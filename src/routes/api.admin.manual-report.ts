import { createFileRoute } from '@tanstack/react-router'
import { handleManualReportRequest } from '../lib/manual-report.server'

export const Route = createFileRoute('/api/admin/manual-report')({
  server: {
    handlers: {
      POST: async ({ request }) => handleManualReportRequest(request),
    },
  },
})