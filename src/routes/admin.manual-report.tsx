import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/admin/manual-report')({
  component: ManualReportPage,
})

type VehicleCheck = {
  vin: string
  vehicle: string
  year?: string
  autocheck: number
  carfax: number
}

type ApiResult = {
  ok?: boolean
  message?: string
  vehicle?: VehicleCheck
  reportUrl?: string
  emailSent?: boolean
}

export function ManualReportPage() {
  const [adminSecret, setAdminSecret] = useState('')
  const [vin, setVin] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [provider, setProvider] = useState<'autocheck' | 'carfax'>('autocheck')
  const [vehicle, setVehicle] = useState<VehicleCheck | null>(null)
  const [message, setMessage] = useState('')
  const [reportUrl, setReportUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [messageIsError, setMessageIsError] = useState(false)

  async function submit(action: 'check' | 'create') {
    setBusy(true)
    setMessage('')
    setReportUrl('')
    setMessageIsError(false)

    try {
      const response = await fetch('/api/admin/manual-report', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action,
          adminSecret,
          vin,
          name,
          email,
          provider,
        }),
      })

      const result = await response.json() as ApiResult
      if (!response.ok || !result.ok) {
        setMessage(result.message ?? 'The request failed.')
        setMessageIsError(true)
        if (action === 'check') setVehicle(null)
        return
      }

      if (action === 'check' && result.vehicle) {
        setVehicle(result.vehicle)
        setMessage('VIN check completed. Review provider availability before creating the report.')
        return
      }

      setMessage(result.message ?? 'Request completed.')
      setReportUrl(result.reportUrl ?? '')
      setVehicle(null)
    } catch {
      setMessage('The server could not be reached. Please try again.')
      setMessageIsError(true)
    } finally {
      setBusy(false)
    }
  }

  const normalizedVin = vin.trim().toUpperCase()
  const selectedRecords = provider === 'autocheck'
    ? vehicle?.autocheck ?? 0
    : vehicle?.carfax ?? 0
  const canCreate = Boolean(
    !busy
    && vehicle
    && vehicle.vin === normalizedVin
    && selectedRecords > 0
    && name.trim()
    && email.trim(),
  )

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 text-slate-900">
      <h1 className="text-3xl font-bold">Manual Vehicle History Report</h1>
      <p className="mt-2 text-sm text-slate-600">
        Create and deliver a report without creating a customer checkout or payment.
      </p>

      <form
        className="mt-8 space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        onSubmit={(event) => event.preventDefault()}
      >
        <div>
          <label htmlFor="adminSecret" className="mb-1 block text-sm font-semibold">
            Admin Code
          </label>
          <input
            id="adminSecret"
            type="password"
            autoComplete="current-password"
            value={adminSecret}
            onChange={(event) => setAdminSecret(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
            required
          />
          <p className="mt-1 text-xs text-slate-500">
            The code is checked by the server and is not saved in the browser.
          </p>
        </div>

        <div>
          <label htmlFor="vin" className="mb-1 block text-sm font-semibold">
            Vehicle Identification Number (VIN)
          </label>
          <input
            id="vin"
            value={vin}
            onChange={(event) => {
              setVin(event.target.value.toUpperCase())
              setVehicle(null)
            }}
            maxLength={17}
            autoCapitalize="characters"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 uppercase"
            required
          />
        </div>

        <button
          type="button"
          disabled={busy || !adminSecret.trim() || !vin.trim()}
          onClick={() => submit('check')}
          className="rounded-lg bg-slate-800 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Processing…' : 'Check VIN'}
        </button>

        {vehicle && (
          <section className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h2 className="font-semibold">Vehicle Details</h2>
            <p className="mt-2 text-sm">VIN: {vehicle.vin}</p>
            <p className="text-sm">Vehicle: {vehicle.vehicle}</p>
            {vehicle.year && <p className="text-sm">Year: {vehicle.year}</p>}
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-md bg-white p-3">
                <p className="text-xs text-slate-500">AutoCheck Records</p>
                <p className="text-xl font-bold">{vehicle.autocheck}</p>
              </div>
              <div className="rounded-md bg-white p-3">
                <p className="text-xs text-slate-500">Carfax Records</p>
                <p className="text-xl font-bold">{vehicle.carfax}</p>
              </div>
            </div>
          </section>
        )}

        <hr className="border-slate-200" />

        <div>
          <label htmlFor="provider" className="mb-1 block text-sm font-semibold">
            Report Provider
          </label>
          <select
            id="provider"
            value={provider}
            onChange={(event) => setProvider(event.target.value as 'autocheck' | 'carfax')}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
          >
            <option value="autocheck">AutoCheck</option>
            <option value="carfax">Carfax</option>
          </select>
          {vehicle && (
            <p className="mt-1 text-xs text-slate-500">
              Selected provider records available: {selectedRecords}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="customerName" className="mb-1 block text-sm font-semibold">
            Customer Name
          </label>
          <input
            id="customerName"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={120}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
            required
          />
        </div>

        <div>
          <label htmlFor="customerEmail" className="mb-1 block text-sm font-semibold">
            Customer Email
          </label>
          <input
            id="customerEmail"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2"
            required
          />
        </div>

        <button
          type="button"
          disabled={!canCreate}
          onClick={() => submit('create')}
          className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Processing…' : 'Generate and Email Report'}
        </button>
      </form>

      {message && (
        <div
          role="status"
          className={`mt-5 rounded-lg border p-4 text-sm ${
            messageIsError
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-slate-200 bg-slate-50 text-slate-800'
          }`}
        >
          {message}
          {reportUrl && (
            <p className="mt-3">
              <a
                href={reportUrl}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-blue-700 underline"
              >
                Open Vehicle History Report
              </a>
            </p>
          )}
        </div>
      )}
    </main>
  )
}