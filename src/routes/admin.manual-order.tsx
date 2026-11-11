import { createFileRoute } from '@tanstack/react-router'
import { ManualReportPage } from './admin.manual-report'

export const Route = createFileRoute('/admin/manual-order')({
  component: ManualReportPage,
})