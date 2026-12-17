
import { useState } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import type { Order, ManualOrder, ManualPaymentOrder, ReportActivity } from '../lib/db.server'

export const Route = createFileRoute('/admin/tracking')({
  component: TrackingPage,
})

type TrackingResult = {
  ok?: boolean
  message?: string
  orders?: Order[]
  paypalOrders?: Order[]
  manualOrders?: ManualOrder[]
  manualPaymentOrders?: ManualPaymentOrder[]
  activities?: ReportActivity[]
  generatedAt?: string
}

function formatDate(value?: string | null) {
  if (!value) return '-'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString()
}

function isWithinDateRange(value: string | null | undefined, from: string, to: string) {
  if (!from && !to) return true
  if (!value) return false

  const timestamp = new Date(value).getTime()
  if (Number.isNaN(timestamp)) return false

  const start = from ? new Date(`${from}T00:00:00`).getTime() : Number.NEGATIVE_INFINITY
  const end = to ? new Date(`${to}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY

  return timestamp >= start && timestamp <= end
}

function Status({ value }: { value?: string | null }) {
  const status = value || 'unknown'
  const normalizedStatus = status.toLowerCase()
  const color = normalizedStatus === 'completed' || normalizedStatus === 'delivered' || normalizedStatus === 'sent' || normalizedStatus === 'paid'
    ? 'bg-green-100 text-green-800'
    : normalizedStatus === 'failed' || normalizedStatus === 'bounced' || normalizedStatus === 'suppressed' || normalizedStatus === 'not_delivered'
      ? 'bg-red-100 text-red-800'
      : 'bg-slate-100 text-slate-700'

  return (
    <span className={`inline-block rounded-full px-2 py-1 text-xs font-semibold ${color}`}>
      {status.replaceAll('_', ' ')}
    </span>
  )
}

function uniqueValues(values: Array<string | null | undefined>) {
  return [...new Set(values.map((value) => value?.trim()).filter((value): value is string => Boolean(value)))]
    .sort((a, b) => a.localeCompare(b))
}

const inputClassName = 'w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900'
const filterLabelClassName = 'mb-1 block text-xs font-semibold text-slate-600'

export function TrackingPage() {
  const [adminSecret, setAdminSecret] = useState('')
  const [data, setData] = useState<TrackingResult | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [manualPaymentBusyId, setManualPaymentBusyId] = useState('')
  const [manualPaymentForm, setManualPaymentForm] = useState<Record<string, { amount: string; paymentMethod: string; paymentLink: string }>>({})
  const [showOrderFilters, setShowOrderFilters] = useState(false)
  const [showPaypalFilters, setShowPaypalFilters] = useState(false)
  const [showManualFilters, setShowManualFilters] = useState(false)
  const [showActivityFilters, setShowActivityFilters] = useState(false)
  const [messageIsError, setMessageIsError] = useState(false)

  const [orderSearch, setOrderSearch] = useState('')
  const [orderStatusFilter, setOrderStatusFilter] = useState('all')
  const [deliveryStatusFilter, setDeliveryStatusFilter] = useState('all')
  const [orderEmailStatusFilter, setOrderEmailStatusFilter] = useState('all')

  const [paypalSearch, setPaypalSearch] = useState('')
  const [paypalStatusFilter, setPaypalStatusFilter] = useState('all')
  const [paypalDeliveryFilter, setPaypalDeliveryFilter] = useState('all')
  const [paypalEmailStatusFilter, setPaypalEmailStatusFilter] = useState('all')

  const [manualSearch, setManualSearch] = useState('')
  const [manualProviderFilter, setManualProviderFilter] = useState('all')
  const [manualStatusFilter, setManualStatusFilter] = useState('all')
  const [manualEmailStatusFilter, setManualEmailStatusFilter] = useState('all')

  const [activitySearch, setActivitySearch] = useState('')
  const [activityTypeFilter, setActivityTypeFilter] = useState('all')
  const [activitySourceFilter, setActivitySourceFilter] = useState('all')
  const [activityCountryFilter, setActivityCountryFilter] = useState('all')
  const [activityCountryExcludeFilter, setActivityCountryExcludeFilter] = useState<string[]>([])

  const [orderDateFrom, setOrderDateFrom] = useState('')
  const [orderDateTo, setOrderDateTo] = useState('')
  const [paypalDateFrom, setPaypalDateFrom] = useState('')
  const [paypalDateTo, setPaypalDateTo] = useState('')
  const [manualDateFrom, setManualDateFrom] = useState('')
  const [manualDateTo, setManualDateTo] = useState('')
  const [activityDateFrom, setActivityDateFrom] = useState('')
  const [activityDateTo, setActivityDateTo] = useState('')

  async function loadTracking() {
    setBusy(true)
    setMessage('')
    setMessageIsError(false)

    try {
      const response = await fetch('/api/admin/tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminSecret }),
      })

      const result = await response.json() as TrackingResult

      if (!response.ok || !result.ok) {
        setMessage(result.message ?? 'Unable to load tracking data.')
        setMessageIsError(true)
        setData(null)
        return
      }

      setData(result)
      setMessage('Tracking data loaded successfully.')
    } catch {
      setMessage('The server could not be reached. Please try again.')
      setMessageIsError(true)
      setData(null)
    } finally {
      setBusy(false)
    }
  }

  function updateManualPaymentForm(
    orderId: string,
    field: 'amount' | 'paymentMethod' | 'paymentLink',
    value: string,
  ) {
    setManualPaymentForm((current) => ({
      ...current,
      [orderId]: {
        amount: current[orderId]?.amount ?? '',
        paymentMethod: current[orderId]?.paymentMethod ?? '',
        paymentLink: current[orderId]?.paymentLink ?? '',
        [field]: value,
      },
    }))
  }

  async function runManualPaymentAction(
    action: 'send-manual-invoice' | 'mark-manual-payment-paid',
    orderId: string,
  ) {
    const form = manualPaymentForm[orderId]
    if (action === 'send-manual-invoice') {
      if (!form?.amount.trim() || !form.paymentMethod.trim() || !form.paymentLink.trim()) {
        setMessage('Enter the amount, payment method, and payment link before sending the invoice.')
        setMessageIsError(true)
        return
      }
      if (!/^https:\/\//i.test(form.paymentLink.trim())) {
        setMessage('The payment link must start with https://.')
        setMessageIsError(true)
        return
      }
    }

    if (action === 'mark-manual-payment-paid' &&
      !window.confirm('Confirm that payment has been received and verified? This will start report fulfillment.')) {
      return
    }

    setManualPaymentBusyId(orderId)
    setMessage('')
    setMessageIsError(false)

    try {
      const response = await fetch('/api/admin/tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adminSecret,
          action,
          orderId,
          ...(action === 'send-manual-invoice' ? {
            amount: form.amount.trim(),
            paymentMethod: form.paymentMethod.trim(),
            paymentLink: form.paymentLink.trim(),
          } : {}),
        }),
      })
      const result = await response.json() as { ok?: boolean; message?: string }
      if (!response.ok || !result.ok) {
        throw new Error(result.message ?? 'The manual payment action could not be completed.')
      }

      await loadTracking()
      setMessage(result.message ?? (
        action === 'send-manual-invoice'
          ? 'Invoice email sent successfully.'
          : 'Payment marked as paid. Report fulfillment has started.'
      ))
      setMessageIsError(false)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'The manual payment action could not be completed.')
      setMessageIsError(true)
    } finally {
      setManualPaymentBusyId('')
    }
  }

  async function downloadPdf(action: string, identifier?: { paymentId?: string; vin?: string; orderId?: string }) {
    setPdfBusy(true)
    setMessage('')
    setMessageIsError(false)

    try {
      const response = await fetch('/api/admin/tracking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminSecret, action, ...identifier }),
      })

      const contentType = response.headers.get('content-type') ?? ''

      if (!response.ok || !contentType.includes('application/pdf')) {
        const result = await response.json().catch(() => ({})) as { message?: string }
        throw new Error(result.message ?? 'Unable to generate the PDF evidence.')
      }

      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = response.headers.get('content-disposition')?.match(/filename="?([^";]+)"?/i)?.[1]
        ?? 'GeneVin-Evidence.pdf'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(objectUrl)

      setMessage('PDF generated and downloaded successfully.')
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Unable to generate the PDF evidence.')
      setMessageIsError(true)
    } finally {
      setPdfBusy(false)
    }
  }

  function logout() {
    setAdminSecret('')
    setData(null)
    setMessage('')
    setOrderSearch('')
    setOrderStatusFilter('all')
    setDeliveryStatusFilter('all')
    setOrderEmailStatusFilter('all')
    setPaypalSearch('')
    setPaypalStatusFilter('all')
    setPaypalDeliveryFilter('all')
    setPaypalEmailStatusFilter('all')
    setPaypalDateFrom('')
    setPaypalDateTo('')
    setManualSearch('')
    setManualProviderFilter('all')
    setManualStatusFilter('all')
    setManualEmailStatusFilter('all')
    setActivitySearch('')
    setActivityTypeFilter('all')
    setActivitySourceFilter('all')
    setActivityCountryFilter('all')
  }

  const orders = data?.orders ?? []
  const paypalOrders = data?.paypalOrders ?? []
  const manualOrders = data?.manualOrders ?? []
  const manualPaymentOrders = data?.manualPaymentOrders ?? []
  const activities = data?.activities ?? []

  const orderEmailStatuses = uniqueValues(orders.map((order) => order.emailStatus))
  const paypalEmailStatuses = uniqueValues(paypalOrders.map((order) => order.emailStatus))
  const manualEmailStatuses = uniqueValues(manualOrders.map((order) => order.emailStatus))
  const activityTypes = uniqueValues(activities.map((activity) => activity.type))
  const activitySources = uniqueValues(activities.map((activity) => activity.source))
  const activityCountries = uniqueValues(activities.map((activity) => activity.country))

  const normalizedOrderSearch = orderSearch.trim().toLowerCase()
  const filteredOrders = orders.filter((order) => {
    const matchesSearch = !normalizedOrderSearch || [
      order.paymentId,
      order.vin,
      order.email,
      order.reportId,
    ].some((value) => value?.toLowerCase().includes(normalizedOrderSearch))

    return matchesSearch
      && (orderStatusFilter === 'all' || order.status === orderStatusFilter)
      && (deliveryStatusFilter === 'all' || order.deliveryStatus === deliveryStatusFilter)
      && (orderEmailStatusFilter === 'all' || (order.emailStatus || 'unknown') === orderEmailStatusFilter)
      && isWithinDateRange(order.createdAt, orderDateFrom, orderDateTo)
  })

  const normalizedPaypalSearch = paypalSearch.trim().toLowerCase()
  const filteredPaypalOrders = paypalOrders.filter((order) => {
    const matchesSearch = !normalizedPaypalSearch || [
      order.paymentId,
      order.paypalCaptureId,
      order.vin,
      order.email,
      order.buyerName,
      order.vehicle,
      order.reportId,
    ].some((value) => value?.toLowerCase().includes(normalizedPaypalSearch))

    return matchesSearch
      && (paypalStatusFilter === 'all' || order.status === paypalStatusFilter)
      && (paypalDeliveryFilter === 'all' || order.deliveryStatus === paypalDeliveryFilter)
      && (paypalEmailStatusFilter === 'all' || (order.emailStatus || 'unknown') === paypalEmailStatusFilter)
      && isWithinDateRange(order.createdAt, paypalDateFrom, paypalDateTo)
  })

  const normalizedManualSearch = manualSearch.trim().toLowerCase()
  const filteredManualOrders = manualOrders.filter((order) => {
    const matchesSearch = !normalizedManualSearch || [
      order.vin,
      order.name,
      order.email,
      order.reportId,
    ].some((value) => value?.toLowerCase().includes(normalizedManualSearch))

    return matchesSearch
      && (manualProviderFilter === 'all' || order.provider === manualProviderFilter)
      && (manualStatusFilter === 'all' || order.status === manualStatusFilter)
      && (manualEmailStatusFilter === 'all' || (order.emailStatus || 'unknown') === manualEmailStatusFilter)
      && isWithinDateRange(order.createdAt, manualDateFrom, manualDateTo)
  })

  const normalizedActivitySearch = activitySearch.trim().toLowerCase()
  const filteredActivities = activities.filter((activity) => {
    const matchesSearch = !normalizedActivitySearch || [
      activity.paymentId,
      activity.reportId,
      activity.buyerEmail,
      activity.ipAddress,
      activity.userAgent,
      activity.detail,
      activity.type,
      activity.source,
      activity.country,
    ].some((value) => value?.toLowerCase().includes(normalizedActivitySearch))

    return matchesSearch
      && (activityTypeFilter === 'all' || activity.type === activityTypeFilter)
      && (activitySourceFilter === 'all' || activity.source === activitySourceFilter)
      && (activityCountryFilter === 'all' || (activity.country || '').trim() === activityCountryFilter)
      && !activityCountryExcludeFilter.includes((activity.country || '').trim())
      && isWithinDateRange(activity.occurredAt, activityDateFrom, activityDateTo)
  })

  return (
    <main className="mx-auto w-full max-w-7xl px-5 py-10 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Order & Report Tracking</h1>
          <p className="mt-2 text-sm text-slate-600">
            Internal monitoring for orders, report delivery, email events, and report access.
          </p>
        </div>

        {data && (
          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold"
          >
            Logout
          </button>
        )}
      </div>

      <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label htmlFor="trackingAdminSecret" className="mb-1 block text-sm font-semibold">
          Admin Code
        </label>
        <input
          id="trackingAdminSecret"
          type="password"
          autoComplete="current-password"
          value={adminSecret}
          onChange={(event) => setAdminSecret(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !busy && adminSecret.trim()) void loadTracking()
          }}
          className="w-full rounded-lg border border-slate-300 px-3 py-2"
          placeholder="Enter admin code"
        />

        <p className="mt-1 text-xs text-slate-500">
          The code is sent to the server for verification and is not saved in the browser.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy || !adminSecret.trim()}
            onClick={() => void loadTracking()}
            className="rounded-lg bg-slate-900 px-5 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy ? 'Loading...' : 'Load Tracking'}
          </button>

          {data && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadTracking()}
              className="rounded-lg border border-slate-300 px-5 py-2 font-semibold disabled:opacity-50"
            >
              Refresh
            </button>
          )}
        </div>
      </section>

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
        </div>
      )}

      {data && (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">Whop Orders</p>
              <p className="mt-1 text-3xl font-bold">{orders.length}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">PayPal Orders</p>
              <p className="mt-1 text-3xl font-bold">{paypalOrders.length}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">Manual Reports</p>
              <p className="mt-1 text-3xl font-bold">{manualOrders.length}</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-sm text-slate-500">Activity Events</p>
              <p className="mt-1 text-3xl font-bold">{activities.length}</p>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            Showing up to 50 recent Whop orders, 50 PayPal orders, 50 manual reports, and up to 500 combined activity events.
            Last loaded: {formatDate(data.generatedAt)}
          </p>

          <div className="mt-4">
            <button
              type="button"
              disabled={pdfBusy || busy}
              onClick={() => void downloadPdf('full-transaction-recap-pdf')}
              aria-label={pdfBusy ? 'Generating PDF' : 'Download Full Transaction Recap PDF'}
              title={pdfBusy ? 'Generating PDF' : 'Download Full Transaction Recap PDF'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></svg>
            </button>
          </div>

          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">PayPal Paid Orders</h2>
              <button type="button" aria-expanded={showPaypalFilters} onClick={() => setShowPaypalFilters((value) => !value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
                {showPaypalFilters ? 'Hide Filters' : 'Show Filters'}
              </button>
            </div>

            {showPaypalFilters && (
              <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="sm:col-span-2">
                  <label htmlFor="paypalSearch" className={filterLabelClassName}>Search PayPal Orders</label>
                  <input
                    id="paypalSearch"
                    type="search"
                    value={paypalSearch}
                    onChange={(event) => setPaypalSearch(event.target.value)}
                    placeholder="Payment ID, Capture ID, VIN, buyer, email, or Report ID"
                    className={inputClassName}
                  />
                </div>

                <div>
                  <label htmlFor="paypalStatusFilter" className={filterLabelClassName}>Order Status</label>
                  <select id="paypalStatusFilter" value={paypalStatusFilter} onChange={(event) => setPaypalStatusFilter(event.target.value)} className={inputClassName}>
                    <option value="all">All statuses</option>
                    <option value="processing">Processing</option>
                    <option value="completed">Completed</option>
                    <option value="failed">Failed</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="paypalDeliveryFilter" className={filterLabelClassName}>Delivery Status</label>
                  <select id="paypalDeliveryFilter" value={paypalDeliveryFilter} onChange={(event) => setPaypalDeliveryFilter(event.target.value)} className={inputClassName}>
                    <option value="all">All delivery statuses</option>
                    <option value="delivered">Delivered</option>
                    <option value="not_delivered">Not delivered</option>
                    <option value="unknown">Unknown</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="paypalEmailStatusFilter" className={filterLabelClassName}>Email Status</label>
                  <select id="paypalEmailStatusFilter" value={paypalEmailStatusFilter} onChange={(event) => setPaypalEmailStatusFilter(event.target.value)} className={inputClassName}>
                    <option value="all">All email statuses</option>
                    <option value="unknown">Unknown / empty</option>
                    {paypalEmailStatuses.filter((status) => status !== 'unknown').map((status) => (
                      <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="paypalDateFrom" className={filterLabelClassName}>Created From</label>
                  <input id="paypalDateFrom" type="date" value={paypalDateFrom} onChange={(event) => setPaypalDateFrom(event.target.value)} className={inputClassName} />
                </div>

                <div>
                  <label htmlFor="paypalDateTo" className={filterLabelClassName}>Created To</label>
                  <input id="paypalDateTo" type="date" min={paypalDateFrom || undefined} value={paypalDateTo} onChange={(event) => setPaypalDateTo(event.target.value)} className={inputClassName} />
                </div>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => {
                      setPaypalSearch('')
                      setPaypalStatusFilter('all')
                      setPaypalDeliveryFilter('all')
                      setPaypalEmailStatusFilter('all')
                      setPaypalDateFrom('')
                      setPaypalDateTo('')
                    }}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                  >
                    Clear Filters
                  </button>
                </div>
              </div>
            )}

            <p className="mt-2 text-xs text-slate-500">
              Showing {filteredPaypalOrders.length} of {paypalOrders.length} recent PayPal orders. PayPal records are stored separately from historical Whop orders.
            </p>
            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[1450px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3">PayPal Order ID</th>
                    <th className="p-3">Capture ID</th>
                    <th className="p-3">Buyer</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">VIN</th>
                    <th className="p-3">Vehicle</th>
                    <th className="p-3">Amount</th>
                    <th className="p-3">Method</th>
                    <th className="p-3">Report ID</th>
                    <th className="p-3">Order Status</th>
                    <th className="p-3">Delivery</th>
                    <th className="p-3">Email Status</th>
                    <th className="p-3">Created</th>
                    <th className="p-3">Evidence PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPaypalOrders.map((order) => (
                    <tr key={`paypal-${order.paymentId}`} className="border-t border-slate-100 align-top">
                      <td className="max-w-40 break-all p-3 font-mono text-xs">{order.paymentId}</td>
                      <td className="max-w-40 break-all p-3 font-mono text-xs">{order.paypalCaptureId ?? '-'}</td>
                      <td className="p-3">{order.buyerName ?? '-'}</td>
                      <td className="p-3">{order.email ?? '-'}</td>
                      <td className="p-3 font-mono">{order.vin}</td>
                      <td className="p-3">{order.vehicle ?? '-'}</td>
                      <td className="whitespace-nowrap p-3">{order.amount ? `${order.currency ?? 'USD'} ${order.amount}` : '-'}</td>
                      <td className="p-3">{order.paymentMethod ?? 'PayPal'}</td>
                      <td className="max-w-36 break-all p-3 font-mono text-xs">{order.reportId ?? '-'}</td>
                      <td className="p-3"><Status value={order.status} /></td>
                      <td className="p-3"><Status value={order.deliveryStatus} /></td>
                      <td className="p-3"><Status value={order.emailStatus} /></td>
                      <td className="whitespace-nowrap p-3">{formatDate(order.createdAt)}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          disabled={pdfBusy}
                          onClick={() => void downloadPdf('individual-paypal-pdf', { paymentId: order.paymentId })}
                          aria-label={`Download PDF for PayPal order ${order.paymentId}`}
                          title={`Download PDF for PayPal order ${order.paymentId}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 disabled:opacity-50"
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></svg>
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredPaypalOrders.length === 0 && (
                    <tr>
                      <td colSpan={14} className="p-6 text-center text-slate-500">
                        No PayPal orders match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Whop Paid Orders</h2>
              <button type="button" aria-expanded={showOrderFilters} onClick={() => setShowOrderFilters((value) => !value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
                {showOrderFilters ? 'Hide Filters' : 'Show Filters'}
              </button>
            </div>

            {showOrderFilters && (
            <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="orderSearch" className={filterLabelClassName}>Search Orders</label>
                <input
                  id="orderSearch"
                  type="search"
                  value={orderSearch}
                  onChange={(event) => setOrderSearch(event.target.value)}
                  placeholder="Payment ID, VIN, email, or Report ID"
                  className={inputClassName}
                />
              </div>

              <div>
                <label htmlFor="orderStatusFilter" className={filterLabelClassName}>Order Status</label>
                <select id="orderStatusFilter" value={orderStatusFilter} onChange={(event) => setOrderStatusFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All statuses</option>
                  <option value="processing">Processing</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                </select>
              </div>

              <div>
                <label htmlFor="deliveryStatusFilter" className={filterLabelClassName}>Delivery Status</label>
                <select id="deliveryStatusFilter" value={deliveryStatusFilter} onChange={(event) => setDeliveryStatusFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All delivery statuses</option>
                  <option value="delivered">Delivered</option>
                  <option value="not_delivered">Not delivered</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>

              <div>
                <label htmlFor="orderEmailStatusFilter" className={filterLabelClassName}>Email Status</label>
                <select id="orderEmailStatusFilter" value={orderEmailStatusFilter} onChange={(event) => setOrderEmailStatusFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All email statuses</option>
                  <option value="unknown">Unknown / empty</option>
                  {orderEmailStatuses.filter((status) => status !== 'unknown').map((status) => (
                    <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="orderDateFrom" className={filterLabelClassName}>Created From</label>
                <input id="orderDateFrom" type="date" value={orderDateFrom} onChange={(event) => setOrderDateFrom(event.target.value)} className={inputClassName} />
              </div>
              <div>
                <label htmlFor="orderDateTo" className={filterLabelClassName}>Created To</label>
                <input id="orderDateTo" type="date" min={orderDateFrom || undefined} value={orderDateTo} onChange={(event) => setOrderDateTo(event.target.value)} className={inputClassName} />
              </div>
              
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setOrderSearch('')
                    setOrderDateFrom('')
                    setOrderDateTo('')
                    setOrderStatusFilter('all')
                    setDeliveryStatusFilter('all')
                    setOrderEmailStatusFilter('all')
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  Clear Filters
                </button>
              </div>
            </div>
            )}

            <p className="mt-2 text-xs text-slate-500">
              Showing {filteredOrders.length} of {orders.length} orders.
            </p>

            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[1150px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Payment ID</th>
                    <th className="p-3">VIN</th>
                    <th className="p-3">Buyer Email</th>
                    <th className="p-3">Report ID</th>
                    <th className="p-3">Order Status</th>
                    <th className="p-3">Delivery</th>
                    <th className="p-3">Email Status</th>
                    <th className="p-3">Created</th>
                    <th className="p-3">Updated</th>
                    <th className="p-3">Evidence PDF</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.paymentId} className="border-t border-slate-100 align-top">
                      <td className="max-w-40 break-all p-3 font-mono text-xs">{order.paymentId}</td>
                      <td className="p-3 font-mono">{order.vin}</td>
                      <td className="p-3">{order.email ?? '-'}</td>
                      <td className="max-w-36 break-all p-3 font-mono text-xs">{order.reportId ?? '-'}</td>
                      <td className="p-3"><Status value={order.status} /></td>
                      <td className="p-3"><Status value={order.deliveryStatus} /></td>
                      <td className="p-3"><Status value={order.emailStatus} /></td>
                      <td className="whitespace-nowrap p-3">{formatDate(order.createdAt)}</td>
                      <td className="whitespace-nowrap p-3">{formatDate(order.updatedAt)}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          disabled={pdfBusy}
                          onClick={() => void downloadPdf('individual-whop-pdf', { paymentId: order.paymentId })}
                          aria-label={`Download PDF for order ${order.paymentId}`}
                          title={`Download PDF for order ${order.paymentId}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 disabled:opacity-50"
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></svg>
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-slate-500">
                        No Whop orders match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Manual Payment Orders</h2>
              <span className="text-sm text-slate-500">{manualPaymentOrders.length} orders</span>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              New checkout requests awaiting manual invoice and payment verification. Mark an order as paid only after confirming the payment in your payment provider.
            </p>

            <div className="mt-3 space-y-4">
              {manualPaymentOrders.map((order) => {
                const form = manualPaymentForm[order.orderId] ?? {
                  amount: order.amount ?? '',
                  paymentMethod: order.paymentMethod ?? '',
                  paymentLink: order.paymentLink ?? '',
                }
                const isBusy = manualPaymentBusyId === order.orderId
                const canMarkPaid = order.invoiceStatus === 'SENT' && order.paymentStatus === 'PAYMENT_PENDING'

                return (
                  <article key={order.orderId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">{order.firstName} {order.lastName}</p>
                        <p className="mt-1 text-sm text-slate-600">{order.email} · {order.phone || 'No phone'}</p>
                        <p className="mt-2 font-mono text-sm font-semibold">{order.vin}</p>
                        {order.vehicle && <p className="text-sm text-slate-600">{order.vehicle}</p>}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Status value={order.paymentStatus} />
                        <Status value={order.invoiceStatus} />
                        <Status value={order.fulfillmentStatus} />
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                      <div>
                        <p className="text-xs text-slate-500">Order ID</p>
                        <p className="break-all font-mono text-xs">{order.orderId}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Amount</p>
                        <p className="font-semibold">{order.amount ? `${order.currency || 'USD'} ${order.amount}` : 'Not set'}</p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Payment Method</p>
                        <p>{order.paymentMethod || 'Not set'}</p>
                      </div>
                      <div className="flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs text-slate-500">Created</p>
                          <p>{formatDate(order.createdAt)}</p>
                        </div>
                        <button
                          type="button"
                          disabled={pdfBusy}
                          onClick={() => downloadPdf('individual-manual-payment-pdf', { orderId: order.orderId })}
                          className="shrink-0 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {pdfBusy ? 'Generating...' : 'Download PDF'}
                        </button>
                      </div>
                    </div>

                    {order.paymentLink && (
                      <p className="mt-3 break-all text-sm">
                        Payment link: <a href={order.paymentLink} target="_blank" rel="noreferrer" className="text-blue-700 underline">Open payment link</a>
                      </p>
                    )}
                    {order.lastError && (
                      <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">Last error: {order.lastError}</p>
                    )}

                    {order.paymentStatus === 'PAYMENT_PENDING' && (
                      <div className="mt-5 border-t border-slate-100 pt-4">
                        <h3 className="text-sm font-semibold">Manual Invoice</h3>
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div>
                            <label htmlFor={`manual-amount-${order.orderId}`} className={filterLabelClassName}>Amount (USD)</label>
                            <input
                              id={`manual-amount-${order.orderId}`}
                              type="number"
                              min="0.01"
                              step="0.01"
                              value={form.amount}
                              onChange={(event) => updateManualPaymentForm(order.orderId, 'amount', event.target.value)}
                              className={inputClassName}
                              placeholder="42.99"
                              disabled={order.invoiceStatus === 'SENT' || isBusy}
                            />
                          </div>
                          <div>
                            <label htmlFor={`manual-method-${order.orderId}`} className={filterLabelClassName}>Payment Method</label>
                            <input
                              id={`manual-method-${order.orderId}`}
                              type="text"
                              value={form.paymentMethod}
                              onChange={(event) => updateManualPaymentForm(order.orderId, 'paymentMethod', event.target.value)}
                              className={inputClassName}
                              placeholder="PayPal, Stripe, bank transfer..."
                              disabled={order.invoiceStatus === 'SENT' || isBusy}
                            />
                          </div>
                          <div>
                            <label htmlFor={`manual-link-${order.orderId}`} className={filterLabelClassName}>Payment Link (HTTPS)</label>
                            <input
                              id={`manual-link-${order.orderId}`}
                              type="url"
                              value={form.paymentLink}
                              onChange={(event) => updateManualPaymentForm(order.orderId, 'paymentLink', event.target.value)}
                              className={inputClassName}
                              placeholder="https://..."
                              disabled={order.invoiceStatus === 'SENT' || isBusy}
                            />
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap gap-2">
                          {order.invoiceStatus !== 'SENT' && (
                            <button
                              type="button"
                              disabled={Boolean(manualPaymentBusyId) || busy || !adminSecret.trim()}
                              onClick={() => void runManualPaymentAction('send-manual-invoice', order.orderId)}
                              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isBusy ? 'Processing...' : 'Send Invoice Email'}
                            </button>
                          )}
                          {canMarkPaid && (
                            <button
                              type="button"
                              disabled={Boolean(manualPaymentBusyId) || busy || !adminSecret.trim()}
                              onClick={() => void runManualPaymentAction('mark-manual-payment-paid', order.orderId)}
                              className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {isBusy ? 'Processing...' : 'Mark as Paid'}
                            </button>
                          )}
                        </div>
                        {order.invoiceStatus === 'SENT' && order.paymentStatus === 'PAYMENT_PENDING' && (
                          <p className="mt-2 text-xs text-amber-700">
                            Invoice sent. Verify the payment with the provider before selecting Mark as Paid.
                          </p>
                        )}
                      </div>
                    )}
                  </article>
                )
              })}
              {manualPaymentOrders.length === 0 && (
                <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                  No manual payment orders found.
                </div>
              )}
            </div>
          </section>

          <section className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Manual Reports</h2>
              <button type="button" aria-expanded={showManualFilters} onClick={() => setShowManualFilters((value) => !value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
                {showManualFilters ? 'Hide Filters' : 'Show Filters'}
              </button>
            </div>

            {showManualFilters && (
            <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="manualSearch" className={filterLabelClassName}>Search Manual Reports</label>
                <input
                  id="manualSearch"
                  type="search"
                  value={manualSearch}
                  onChange={(event) => setManualSearch(event.target.value)}
                  placeholder="VIN, customer name, email, or Report ID"
                  className={inputClassName}
                />
              </div>

              <div>
                <label htmlFor="manualProviderFilter" className={filterLabelClassName}>Provider</label>
                <select id="manualProviderFilter" value={manualProviderFilter} onChange={(event) => setManualProviderFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All providers</option>
                  <option value="autocheck">AutoCheck</option>
                  <option value="carfax">Carfax</option>
                </select>
              </div>

              <div>
                <label htmlFor="manualStatusFilter" className={filterLabelClassName}>Report Status</label>
                <select id="manualStatusFilter" value={manualStatusFilter} onChange={(event) => setManualStatusFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All statuses</option>
                  <option value="processing">Processing</option>
                  <option value="completed">Completed</option>
                  <option value="failed">Failed</option>
                </select>
              </div>

              <div>
                <label htmlFor="manualEmailStatusFilter" className={filterLabelClassName}>Email Status</label>
                <select id="manualEmailStatusFilter" value={manualEmailStatusFilter} onChange={(event) => setManualEmailStatusFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All email statuses</option>
                  <option value="unknown">Unknown / empty</option>
                  {manualEmailStatuses.filter((status) => status !== 'unknown').map((status) => (
                    <option key={status} value={status}>{status.replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="manualDateFrom" className={filterLabelClassName}>Created From</label>
                <input id="manualDateFrom" type="date" value={manualDateFrom} onChange={(event) => setManualDateFrom(event.target.value)} className={inputClassName} />
              </div>
              <div>
                <label htmlFor="manualDateTo" className={filterLabelClassName}>Created To</label>
                <input id="manualDateTo" type="date" min={manualDateFrom || undefined} value={manualDateTo} onChange={(event) => setManualDateTo(event.target.value)} className={inputClassName} />
              </div>
              
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setManualSearch('')
                    setManualDateFrom('')
                    setManualDateTo('')
                    setManualProviderFilter('all')
                    setManualStatusFilter('all')
                    setManualEmailStatusFilter('all')
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  Clear Filters
                </button>
              </div>
            </div>
            )}

            <p className="mt-2 text-xs text-slate-500">
              Showing {filteredManualOrders.length} of {manualOrders.length} manual reports.
            </p>

            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[1000px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3">VIN</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Provider</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Email Status</th>
                    <th className="p-3">Report ID</th>
                    <th className="p-3">Created</th>
                    <th className="p-3">Updated</th>
                    <th className="p-3">Evidence PDF</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredManualOrders.map((order, index) => (
                    <tr key={`${order.vin}-${index}`} className="border-t border-slate-100 align-top">
                      <td className="p-3 font-mono">{order.vin}</td>
                      <td className="p-3">{order.name}</td>
                      <td className="p-3">{order.email}</td>
                      <td className="p-3 uppercase">{order.provider}</td>
                      <td className="p-3"><Status value={order.status} /></td>
                      <td className="p-3"><Status value={order.emailStatus} /></td>
                      <td className="max-w-36 break-all p-3 font-mono text-xs">{order.reportId ?? '-'}</td>
                      <td className="whitespace-nowrap p-3">{formatDate(order.createdAt)}</td>
                      <td className="whitespace-nowrap p-3">{formatDate(order.updatedAt)}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          disabled={pdfBusy}
                          onClick={() => void downloadPdf('individual-manual-pdf', { vin: order.vin })}
                          aria-label={`Download PDF for VIN ${order.vin}`}
                          title={`Download PDF for VIN ${order.vin}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-300 disabled:opacity-50"
                        >
                          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m7 10 5 5 5-5" /><path d="M12 15V3" /></svg>
                        </button>
                      </td>
                    </tr>
                  ))}

                  {filteredManualOrders.length === 0 && (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-slate-500">
                        No manual reports match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <p className="mt-2 text-xs text-slate-500">
              Manual report records are shown separately and are not matched to Whop email events.
            </p>
          </section>

          <section className="mt-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold">Email & Report Access Activity</h2>
              <button type="button" aria-expanded={showActivityFilters} onClick={() => setShowActivityFilters((value) => !value)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold">
                {showActivityFilters ? 'Hide Filters' : 'Show Filters'}
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Events include both historical Whop and PayPal report activity records, associated by payment ID or report ID.
            </p>

            {showActivityFilters && (
            <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label htmlFor="activitySearch" className={filterLabelClassName}>Search Activity</label>
                <input
                  id="activitySearch"
                  type="search"
                  value={activitySearch}
                  onChange={(event) => setActivitySearch(event.target.value)}
                  placeholder="Payment ID, Report ID, email, IP, or details"
                  className={inputClassName}
                />
              </div>

              <div>
                <label htmlFor="activityTypeFilter" className={filterLabelClassName}>Event Type</label>
                <select id="activityTypeFilter" value={activityTypeFilter} onChange={(event) => setActivityTypeFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All event types</option>
                  {activityTypes.map((type) => (
                    <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="activitySourceFilter" className={filterLabelClassName}>Source</label>
                <select id="activitySourceFilter" value={activitySourceFilter} onChange={(event) => setActivitySourceFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All sources</option>
                  {activitySources.map((source) => (
                    <option key={source} value={source}>{source}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="activityCountryFilter" className={filterLabelClassName}>Country</label>
                <select id="activityCountryFilter" value={activityCountryFilter} onChange={(event) => setActivityCountryFilter(event.target.value)} className={inputClassName}>
                  <option value="all">All countries</option>
                  {activityCountries.map((country) => (
                    <option key={country} value={country}>{country}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="activityDateFrom" className={filterLabelClassName}>Event From</label>
                <input id="activityDateFrom" type="date" value={activityDateFrom} onChange={(event) => setActivityDateFrom(event.target.value)} className={inputClassName} />
              </div>
              <div>
                <label htmlFor="activityDateTo" className={filterLabelClassName}>Event To</label>
                <input id="activityDateTo" type="date" min={activityDateFrom || undefined} value={activityDateTo} onChange={(event) => setActivityDateTo(event.target.value)} className={inputClassName} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="activityCountryExcludeFilter" className={filterLabelClassName}>Country Exclude (select multiple)</label>
                <select
                  id="activityCountryExcludeFilter"
                  multiple
                  value={activityCountryExcludeFilter}
                  onChange={(event) => setActivityCountryExcludeFilter(Array.from(event.target.selectedOptions, (option) => option.value))}
                  className={`${inputClassName} min-h-28`}
                >
                  {activityCountries.map((country) => (
                    <option key={country} value={country}>{country}</option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">Hold Ctrl (Windows) or Command (Mac) to select multiple countries.</p>
              </div>
              
              <div className="flex items-end">
                <button
                  type="button"
                  onClick={() => {
                    setActivitySearch('')
                    setActivityDateFrom('')
                    setActivityDateTo('')
                    setActivityCountryExcludeFilter([])
                    setActivityTypeFilter('all')
                    setActivitySourceFilter('all')
                    setActivityCountryFilter('all')
                  }}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold"
                >
                  Clear Filters
                </button>
              </div>
            </div>
            )}

            <p className="mt-2 text-xs text-slate-500">
              Showing {filteredActivities.length} of {activities.length} activity events.
            </p>

            <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="w-full min-w-[1050px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-3">Time</th>
                    <th className="p-3">Event</th>
                    <th className="p-3">Source</th>
                    <th className="p-3">Payment ID</th>
                    <th className="p-3">Report ID</th>
                    <th className="p-3">Buyer Email</th>
                    <th className="p-3">IP Address</th>
                    <th className="p-3">Country</th>
                    <th className="p-3">Details / User Agent</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredActivities.map((activity, index) => (
                    <tr key={`${activity.paymentId}-${activity.occurredAt}-${activity.type}-${index}`} className="border-t border-slate-100 align-top">
                      <td className="whitespace-nowrap p-3">{formatDate(activity.occurredAt)}</td>
                      <td className="p-3"><Status value={activity.type} /></td>
                      <td className="p-3">{activity.source}</td>
                      <td className="max-w-40 break-all p-3 font-mono text-xs">{activity.paymentId || '-'}</td>
                      <td className="max-w-36 break-all p-3 font-mono text-xs">{activity.reportId ?? '-'}</td>
                      <td className="p-3">{activity.buyerEmail ?? '-'}</td>
                      <td className="p-3">{activity.ipAddress ?? '-'}</td>
                      <td className="p-3">{activity.country ?? '-'}</td>
                      <td className="max-w-xs whitespace-normal p-3 text-xs">
                        <div>{activity.detail ?? '-'}</div>
                        {activity.userAgent && (
                          <div className="mt-1 break-all text-slate-500">{activity.userAgent}</div>
                        )}
                      </td>
                    </tr>
                  ))}

                  {filteredActivities.length === 0 && (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-500">
                        No activity events match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  )
}






