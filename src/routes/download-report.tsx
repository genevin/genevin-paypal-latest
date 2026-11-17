import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { resendReport } from '#/lib/checkout'
import { SUPPORT_EMAIL } from '#/lib/site'

export const Route = createFileRoute('/download-report')({
  head: () => ({
    meta: [
      { title: 'Access Your GeneVin Vehicle History Report | GeneVin' },
      { name: 'description', content: 'Access a completed GeneVin vehicle history report or request a fresh report link using your VIN and purchase email.' },
      { name: 'robots', content: 'noindex, follow' },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/download-report' }],
  }),
  component: Download,
})

function Download() {
  const [vin, setVin] = useState('')
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const res = await resendReport({ data: { vin, email } })
      if (res.ok) setSent(true)
      else setError(res.error)
    } catch {
      setError('Something went wrong. Please try again.')
    }
    setBusy(false)
  }

  return (
    <>
      <section className="page-hero">
  <h1>Download Your Report</h1>
  <p>Access your vehicle history report quickly and easily</p>
</section>
      <section className="py-20 max-sm:py-10" style={{ background: '#f6f9fe' }}>
        <div className="container-x">
          <div className="grid overflow-hidden rounded-xl bg-white shadow-lg md:grid-cols-2">
            <form onSubmit={submit} className="p-12 max-sm:p-6">
              <h2 className="text-[28px] font-bold">Access Your Report</h2>
              <p className="mt-4 text-[17px] leading-7">Enter your VIN and purchase email and we will email you a fresh link to your completed report.</p>
              <p
                className="mt-6 rounded-lg border border-[#dce6f5] p-4 text-[15px] leading-5"
                style={{ background: 'var(--tint)', color: '#14305a' }}
              >
                Reports are generally delivered by email within five minutes after a completed purchase. You can also use this page to
                locate a previously completed order.
              </p>
              <label htmlFor="vin" className="mt-8 block font-semibold text-[var(--ink)]">Vehicle Identification Number (VIN)</label>
              <input id="vin" required className="input mt-3" placeholder="Enter your VIN number" value={vin} onChange={(e) => setVin(e.target.value)} />
              <label htmlFor="pp" className="mt-6 block font-semibold text-[var(--ink)]">Purchase email</label>
              <input id="pp" type="email" required className="input mt-3" placeholder="Enter your purchase email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <button type="submit" disabled={busy} className="btn-primary mt-6 h-12 w-full text-[16px] uppercase disabled:opacity-70">{busy ? 'Sending&#8230;' : 'Email me my report'}</button>
              {error && <p role="alert" className="mt-3 text-[14px] text-red-600">{error}</p>}
              {sent && <p role="status" className="mt-3 text-[14px] text-[var(--muted)]">If a completed order matches that VIN and email, a fresh report link will be sent. If nothing arrives, please contact {SUPPORT_EMAIL}.</p>}
            </form>
            <div className="relative min-h-[560px] overflow-hidden bg-[#073F86] max-md:min-h-[420px]">
              <img
                src="/feature-cards/lien-loan.jpg"
                alt="Lien and Loan Info - Potential liens and loans"
                className="absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#062B58]/95 via-[#073F86]/25 to-transparent" />

              <div className="relative z-10 flex h-full min-h-[560px] flex-col justify-end p-10 max-md:min-h-[420px] max-sm:p-6">
                <span className="absolute left-10 top-10 z-10 inline-flex w-fit rounded-full border border-white/30 bg-white/15 px-4 py-2 text-xs font-bold uppercase tracking-widest text-white backdrop-blur-sm max-sm:left-6 max-sm:top-6">
                  Vehicle History Report
                </span>
                <h3 className="mt-5 text-[32px] font-extrabold leading-tight text-white max-sm:text-[27px]">
                  Lien &amp; Loan Info
                </h3>
                <p className="mt-3 max-w-[390px] text-[16px] leading-7 text-white/90">
                  Potential liens and loans. Review available information
                  that may help you make a more informed vehicle decision.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}





