import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/report/$reportId')({
  validateSearch: (search: Record<string, unknown>) => ({ token: typeof search.token === 'string' ? search.token : '' }),
  head: () => ({ meta: [{ title: 'Your Vehicle History Report | GeneVin' }, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: ReportPage,
})

function ReportPage() {
  const { reportId } = Route.useParams()
  const { token } = Route.useSearch()
  const src = `/api/report/${reportId}?token=${encodeURIComponent(token)}`
  return (
    <section className="py-8" style={{ background: '#f6f9fe' }}>
      <div className="container-x">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[26px] font-bold text-[var(--ink)]">Your Vehicle History Report</h1>
          <div className="flex gap-3">
            <button
              type="button"
              className="h-11 rounded-lg border border-[#dce6f5] bg-white px-5 text-[15px] font-semibold text-[var(--navy)]"
              onClick={() => (document.getElementById('report-frame') as HTMLIFrameElement | null)?.contentWindow?.print()}
            >
              Print / Save PDF
            </button>
          </div>
        </div>
        <iframe
          id="report-frame"
          title="Vehicle history report"
          src={src}
          sandbox="allow-modals allow-same-origin"
          className="w-full rounded-xl border border-[#dce6f5] bg-white shadow-lg"
          style={{ height: '85vh' }}
        />
      </div>
    </section>
  )
}
