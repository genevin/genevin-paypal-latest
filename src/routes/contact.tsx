import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { SUPPORT_EMAIL } from '#/lib/site'

export const Route = createFileRoute('/contact')({
  head: () => ({
    meta: [
      { title: 'Contact GeneVin Support | Vehicle History Reports' },
      { name: 'description', content: 'Contact GeneVin for help with vehicle history reports, orders, VIN submissions, or digital report delivery.' },
    ],
    links: [{ rel: 'canonical', href: 'https://genevin.com/contact' }],
  }),
  component: Contact,
})

function Contact() {
  const [tab, setTab] = useState<'contact' | 'missing'>('contact')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [vin, setVin] = useState('')
  const [message, setMessage] = useState('')
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (answer.trim() !== '10') {
      setError('Please answer the quick check correctly.')
      return
    }
    setError('')
    const subject = encodeURIComponent(tab === 'missing' ? 'Report not received' : 'Support request')
    const body = encodeURIComponent(
      `Name: ${name}\nEmail: ${email}\n${tab === 'missing' ? `VIN: ${vin}\n` : ''}\n${message}`,
    )
    window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`
    setSent(true)
  }

  const tabCls = (active: boolean) =>
    `px-4 py-3 text-[16px] font-semibold -mb-px border-b-2 ${active ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-transparent text-[var(--body)]'}`

  return (
    <>
      <section className="page-hero">
  <h1>Contact Us</h1>
  <p>Have questions or need assistance? We're here to help.</p>
</section>
      <section className="py-20 max-sm:py-10" style={{ background: '#f6f9fe' }}>
        <div className="container-x">
          <div className="grid overflow-hidden rounded-xl bg-white shadow-lg md:grid-cols-2">
            <form onSubmit={submit} className="p-12 max-sm:p-6">
              <h2 className="text-[28px] font-bold">Contact &amp; Support</h2>
              <p className="mt-4 text-[17px]">Choose an option below to get in touch with our team.</p>
              <div className="mt-8 flex border-b border-[#e3e8f0]" role="tablist">
                <button type="button" role="tab" aria-selected={tab === 'contact'} className={tabCls(tab === 'contact')} onClick={() => setTab('contact')}>
                  Contact Us
                </button>
                <button type="button" role="tab" aria-selected={tab === 'missing'} className={tabCls(tab === 'missing')} onClick={() => setTab('missing')}>
                  Report Not Received
                </button>
              </div>
              <div className="mt-6 space-y-4">
                <div>
                  <label htmlFor="n" className="block font-semibold text-[var(--ink)]">Your Name</label>
                  <input id="n" required className="input mt-2" value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="e" className="block font-semibold text-[var(--ink)]">Email Address</label>
                  <input id="e" type="email" required className="input mt-2" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                {tab === 'missing' && (
                  <div>
                    <label htmlFor="v" className="block font-semibold text-[var(--ink)]">Vehicle Identification Number (VIN)</label>
                    <input id="v" required className="input mt-2" value={vin} onChange={(e) => setVin(e.target.value)} />
                  </div>
                )}
                <div>
                  <label htmlFor="m" className="block font-semibold text-[var(--ink)]">Message</label>
                  <textarea
                    id="m"
                    required
                    rows={4}
                    className="input mt-2 !h-[112px] py-3"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="q" className="block font-semibold text-[var(--ink)]">Quick check: 6 + 4</label>
                  <input id="q" required inputMode="numeric" className="input mt-2" value={answer} onChange={(e) => setAnswer(e.target.value)} />
                </div>
              </div>
              <p className="mt-3 text-[14px] text-[var(--muted)]">Please do not include passwords or payment card details.</p>
              {error && <p role="alert" className="mt-2 text-[14px] text-red-600">{error}</p>}
              <button type="submit" className="btn-primary mt-5 h-12 w-full text-[16px]">Send Message</button>
              {sent && <p className="mt-3 text-[14px] text-[var(--muted)]">Your email app should open with your message ready to send.</p>}
              <p className="mt-4 text-[14px] text-[var(--muted)]">
                Or email{' '}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="underline" style={{ color: 'var(--accent)' }}>{SUPPORT_EMAIL}</a> directly.
              </p>
            </form>
            <div className="relative min-h-[520px] overflow-hidden bg-[#eaf1fa] max-md:min-h-[400px]">
              <iframe
                src="https://maps.google.com/maps?q=2544%20Weston%20Rd%2C%20North%20York%2C%20ON%20M9N%202A6%2C%20Canada&output=embed"
                title="GeneVin office location"
                className="absolute inset-0 h-full w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </section>
    </>
  )
}







