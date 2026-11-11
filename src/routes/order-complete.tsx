import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { completePaypalOrder } from '#/lib/checkout'
import { SUPPORT_EMAIL } from '#/lib/site'

export const Route = createFileRoute('/order-complete')({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search.token === 'string' ? search.token : '',
  }),
  head: () => ({ meta: [{ title: 'Your Order | GeneVin' }, { name: 'robots', content: 'noindex' }] }),
  component: OrderComplete,
})

type View =
  | { kind: 'loading' }
  | { kind: 'unpaid' }
  | { kind: 'failed'; message: string }
  | { kind: 'done'; href: string; vin: string }

function OrderComplete() {
  const { token } = Route.useSearch()
  const [view, setView] = useState<View>({ kind: 'loading' })

  useEffect(() => {
    if (!token) {
      setView({ kind: 'unpaid' })
      return
    }
    let stop = false
    let tries = 0
    async function run() {
      try {
        const s = await completePaypalOrder({ data: { orderId: token } })
        if (stop) return
        if (s.status === 'completed') {

          setView({ kind: 'done', href: `/report/${s.reportId}?token=${s.token}`, vin: s.vin })
          return
        }
        if (s.status === 'failed') return setView({ kind: 'failed', message: s.message })
        if (s.status === 'unpaid' && ++tries > 8) return setView({ kind: 'unpaid' })
      } catch {
        if (++tries > 8) return setView({ kind: 'failed', message: 'We could not load your order. Your payment is safe. Contact support and we will send your report.' })
      }
      setTimeout(run, 3000)
    }
    run()
    return () => {
      stop = true
    }
  }, [token])

  return (
    <>
      <section className="page-hero">
        <h1>{view.kind === 'done' ? 'Your report is ready' : view.kind === 'unpaid' ? 'We could not find your payment' : 'Preparing your report'}</h1>
        <p>{view.kind === 'done' ? `Vehicle History Report for VIN ${view.vin}` : 'This usually takes under a minute.'}</p>
      </section>
      <section className="py-16" style={{ background: '#f6f9fe' }}>
        <div className="container-x">
          <div className="mx-auto max-w-[640px] rounded-xl bg-white p-10 text-center shadow-lg max-sm:p-6">
            {view.kind === 'loading' && <p className="text-[17px]" role="status">Confirming your payment and retrieving your reportâ€¦</p>}
            {view.kind === 'done' && (
              <>
                <p className="text-[17px] leading-7">Thank you for your order. You can open and download your report now. We also emailed you a private link to it.</p>
                <a href={view.href} className="btn-primary mt-8 inline-flex h-12 items-center px-8 text-[16px] font-semibold">View &amp; download report</a>
              </>
            )}
            {view.kind === 'failed' && <p className="text-[17px] leading-7">{view.message} Questions? Email {SUPPORT_EMAIL}.</p>}
            {view.kind === 'unpaid' && (
              <>
                <p className="text-[17px] leading-7">We could not confirm a completed payment for this order. If you were charged, email {SUPPORT_EMAIL} and we will sort it out.</p>
                <Link to="/order-now" className="btn-primary mt-8 inline-flex h-12 items-center px-8 text-[16px] font-semibold">Back to order page</Link>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  )
}
