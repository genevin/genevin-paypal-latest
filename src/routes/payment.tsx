import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { createManualVinCheckout } from '#/lib/checkout'

export const Route = createFileRoute('/payment')({
  validateSearch: (search: Record<string, unknown>) => ({
    vin: typeof search.vin === 'string' ? search.vin : '',
    payment: typeof search.payment === 'string' ? search.payment : '',
    vehicle: typeof search.vehicle === 'string' ? search.vehicle : '',
  }),
  head: () => ({ meta: [{ title: 'Complete Your Vehicle Report Purchase | GeneVin' }, { name: 'robots', content: 'noindex' }] }),
  component: PaymentPage,
})

type Customer = { firstName: string; lastName: string; email: string; phone: string }
const PRICE = '42.99'

async function getOrCreateManualCheckoutRequestId(fingerprint: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(fingerprint))
  const fingerprintHash = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('')
  const storageKey = 'genevin:manual-checkout-request:v1'

  try {
    const stored = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
    if (
      stored?.fingerprintHash === fingerprintHash &&
      typeof stored?.requestId === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored.requestId)
    ) return stored.requestId

    const requestId = crypto.randomUUID()
    sessionStorage.setItem(storageKey, JSON.stringify({ fingerprintHash, requestId }))
    return requestId
  } catch {
    return crypto.randomUUID()
  }
}

function PaymentPage() {
  const { vin, vehicle } = Route.useSearch()
  const [customer, setCustomer] = useState<Customer>({ firstName: '', lastName: '', email: '', phone: '' })
  const [accepted, setAccepted] = useState(false)
  const [busy, setBusy] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState('')

  if (!/^[A-HJ-NPR-Z0-9]{11,17}$/.test(vin)) return <main className="page-offset grid min-h-[65vh] place-items-center p-6"><div className="text-center"><h1 className="text-3xl font-bold">Start with your VIN</h1><p className="mt-3">Check VIN availability before starting checkout.</p><Link to="/order-now" className="btn-primary mt-6 inline-flex h-12 items-center px-6">Check VIN</Link></div></main>

  function update(field: keyof Customer, value: string) {
    setCustomer((current) => ({ ...current, [field]: value }))
  }

  async function submitOrder() {
    if (!customer.firstName.trim() || !customer.lastName.trim() ||
        !/^\S+@\S+\.\S+$/.test(customer.email) || !customer.phone.trim()) {
      setError('Complete all customer details with a valid email address and phone number.')
      return
    }

    if (!accepted) {
      setError('You must agree to the Terms of Service and Privacy Policy.')
      return
    }

    setBusy(true)
    setError('')

    const normalizedCustomer = {
      firstName: customer.firstName.trim(),
      lastName: customer.lastName.trim(),
      email: customer.email.trim().toLowerCase(),
      phone: customer.phone.trim(),
    }

    const fingerprint = JSON.stringify({
      vin: vin.trim().toUpperCase(),
      vehicle: vehicle.trim(),
      customer: normalizedCustomer,
    })

    try {
      const requestId = await getOrCreateManualCheckoutRequestId(fingerprint)
      const result = await createManualVinCheckout({
        data: { vin, requestId, customer: normalizedCustomer },
      })

      if (!result.ok) throw new Error(result.error)

      setSubmitted(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit your order. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return <main id="main-content" className="page-offset bg-[#f4f8fd] py-10 sm:py-14"><div className="container-x mt-6 max-w-5xl">
    <ol className="mx-auto mb-9 grid max-w-2xl grid-cols-3 text-center text-sm"><li className="font-semibold text-[#0877ee]"><span className="mx-auto grid size-10 place-items-center rounded-full bg-[#0877ee] text-white">1</span><span className="mt-2 block">Vehicle</span></li><li className="font-semibold text-[#0877ee]"><span className="mx-auto grid size-10 place-items-center rounded-full bg-[#0877ee] text-white">2</span><span className="mt-2 block">Payment</span></li><li className="text-slate-400"><span className="mx-auto grid size-10 place-items-center rounded-full bg-slate-300 text-white">3</span><span className="mt-2 block">Report</span></li></ol>
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
      <section className="rounded-lg bg-white p-6 shadow-lg sm:p-8"><h1 className="border-b pb-4 text-2xl font-bold text-[#102b4e] sm:text-3xl">Complete Your Purchase</h1>
        <div className="mt-6 space-y-5">
          <div><label className="text-sm font-medium">VIN Number</label><div className="mt-2 flex min-h-12 items-center rounded-lg border bg-[#f5f8fc] px-3 text-sm">{vin}</div></div>
          <div className="grid gap-5 sm:grid-cols-2"><Field label="First Name" value={customer.firstName} onChange={(v) => update('firstName', v)}/><Field label="Last Name" value={customer.lastName} onChange={(v) => update('lastName', v)}/></div>
          <div className="grid gap-5 sm:grid-cols-2"><Field label="Email Address" type="email" value={customer.email} onChange={(v) => update('email', v)}/><Field label="Phone Number" type="tel" value={customer.phone} onChange={(v) => update('phone', v)}/></div>
          <label className="flex gap-3 rounded-lg border border-[#d8e3f2] bg-[#f5f8fc] p-4 text-sm"><input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} className="mt-1 size-4"/>By continuing, you agree to the <Link to="/terms" className="text-blue-600 underline">Terms of Service</Link> and <Link to="/privacy-policy" className="text-blue-600 underline">Privacy Policy</Link>.</label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <div className="w-full">
            <button type="button" onClick={submitOrder} disabled={busy || submitted} className="flex min-h-14 w-full items-center justify-center rounded-lg bg-[#ffc439] px-4 font-semibold text-[#003087] transition hover:bg-[#f5b92f] disabled:cursor-not-allowed disabled:opacity-70">
              {busy ? 'Submitting Order...' : submitted ? 'Order Submitted' : 'Submit Order'}
            </button>
            {busy && <p className="mt-2 text-center text-sm text-slate-500">Submitting your order securely...</p>}
            {submitted && <p role="status" className="mt-2 text-center text-sm text-green-700">Your order has been received. GeneVin will send your payment invoice to your email address.</p>}
          </div>
          <p className="text-xs text-slate-500">Your payment invoice will be sent by GeneVin. No physical shipment is required.</p>
        </div>
      </section>
      <aside className="h-fit rounded-lg bg-white p-6 shadow-lg"><h2 className="border-b pb-4 text-xl font-bold text-[#102b4e]">Order Summary</h2><p className="mt-5 flex justify-between gap-3 text-sm"><span className="text-slate-500">Vehicle</span><strong className="text-right">{vehicle || 'Vehicle history report'}</strong></p><p className="mt-3 flex justify-between gap-3 text-sm"><span className="text-slate-500">VIN</span><strong className="break-all text-right">{vin}</strong></p><div className="mt-6 rounded-lg bg-[#0877ee] p-5 text-center text-white"><p className="font-semibold">Vehicle history report</p><p className="mt-2 text-4xl font-bold">${PRICE}</p></div><div className="mt-5 flex justify-between border-t pt-4 text-sm"><span>Total</span><strong className="text-[#0877ee]">${PRICE} USD</strong></div><p className="mt-6 text-center text-sm text-slate-500">🔒 Secure online payment</p></aside>
    </div>
  </div></main>
}

function Field({ label, value, onChange, type = 'text' }: { label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return <div><label className="text-sm font-medium">{label}*</label><input required type={type} value={value} onChange={(event) => onChange(event.target.value)} className="mt-2 min-h-12 w-full rounded-lg border border-[#d8e3f2] px-3 outline-none focus:border-blue-500"/></div>
}
