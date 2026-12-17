import { createServerFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'

/** Checks a VIN and returns vehicle availability without creating a payment order. */
export const previewVehicle = createServerFn({ method: 'POST' })
  .validator((data: { vin: string }) => ({ vin: String(data?.vin ?? '') }))
  .handler(async ({ data }) => {
    try {
      const { checkVehicle } = await import('./provider.server')
      const vehicle = await checkVehicle(data.vin)
      return { ok: true as const, vehicle }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'Could not check this VIN.' }
    }
  })

/** Creates a pending manual-payment order after the customer completes the checkout form. */
export const createManualVinCheckout = createServerFn({ method: 'POST' })
  .validator((data: { vin: string; requestId: string; customer: { firstName: string; lastName: string; email: string; phone: string } }) => ({
    vin: String(data?.vin ?? ''),
    requestId: String(data?.requestId ?? ''),
    customer: {
      firstName: String(data?.customer?.firstName ?? '').trim(),
      lastName: String(data?.customer?.lastName ?? '').trim(),
      email: String(data?.customer?.email ?? '').trim(),
      phone: String(data?.customer?.phone ?? '').trim(),
    },
  }))
  .handler(async ({ data }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId)) {
      return { ok: false as const, error: 'Invalid checkout request. Please try again.' }
    }

    const { parseVin, checkVehicle } = await import('./provider.server')
    const { createManualPaymentCheckoutOrder } = await import('./orders.server')

    const { firstName, lastName, email, phone } = data.customer

    if (!firstName || !lastName || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !phone) {
      return { ok: false as const, error: 'Please complete all customer details with a valid email address.' }
    }

    try {
      const vin = parseVin(data.vin)
      const vehicle = await checkVehicle(vin)

      const order = await createManualPaymentCheckoutOrder({
        requestId: data.requestId,
        vin: vehicle.vin,
        vehicle: vehicle.vehicle,
        firstName,
        lastName,
        email,
        phone,
      })

      return { ok: true as const, orderId: order.orderId }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'Could not create the order.' }
    }
  })
/** Returns the public PayPal application client ID for the browser SDK. */
export const getPaypalPublicClientId = createServerFn({ method: 'GET' })
  .handler(async () => {
    const { getPaypalPublicClientId: readClientId } = await import('./orders.server')
    return readClientId()
  })

/** Creates the PayPal order only after the customer completes the order summary form. */
export const createPaypalVinCheckout = createServerFn({ method: 'POST' })
  .validator((data: { vin: string; requestId: string; customer: { firstName: string; lastName: string; email: string; phone: string } }) => ({
    vin: String(data?.vin ?? ''),
    requestId: String(data?.requestId ?? ''),
    customer: {
      firstName: String(data?.customer?.firstName ?? '').trim(),
      lastName: String(data?.customer?.lastName ?? '').trim(),
      email: String(data?.customer?.email ?? '').trim(),
      phone: String(data?.customer?.phone ?? '').trim(),
    },
  }))
  .handler(async ({ data }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId)) {
      return { ok: false as const, error: 'Invalid checkout request. Please try again.' }
    }
    const { parseVin } = await import('./provider.server')
    const { createPaypalCheckoutOrder } = await import('./orders.server')
    let vin: string
    try { vin = parseVin(data.vin) } catch (e) { return { ok: false as const, error: e instanceof Error ? e.message : 'Invalid VIN.' } }
    const { firstName, lastName, email, phone } = data.customer
    if (!firstName || !lastName || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !phone) {
      return { ok: false as const, error: 'Please complete all customer details with a valid email address.' }
    }
    const origin = getRequestUrl().origin
    try {
      const { checkVehicle } = await import('./provider.server')
      const vehicle = await checkVehicle(vin)
      const checkout = await createPaypalCheckoutOrder(vehicle.vin, vehicle.vehicle, origin, data.requestId, data.customer)
      return { ok: true as const, id: checkout.id, url: checkout.approvalUrl }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'Could not start PayPal checkout.' }
    }
  })


/** Returns the public PayPal client ID required by the browser JavaScript SDK. */
export const getPaypalSdkConfig = createServerFn({ method: 'GET' })
  .handler(async () => {
    const { getPaypalPublicClientId } = await import('./orders.server')
    return { clientId: getPaypalPublicClientId() }
  })

/** Called after PayPal redirects the buyer back with the PayPal order ID. */
export const completePaypalOrder = createServerFn({ method: 'POST' })
  .validator((data: { orderId: string }) => ({
    orderId: String(data?.orderId ?? ''),
  }))
  .handler(async ({ data }) => {
    if (!data.orderId.trim()) {
      return { status: 'unpaid' as const }
    }

    const { fulfillPaypalPayment } = await import('./orders.server')
    return fulfillPaypalPayment(data.orderId, getRequestUrl().origin)
  })
/** Called by /download-report: re-sends the report link to the purchase email. */
export const resendReport = createServerFn({ method: 'POST' })
  .validator((data: { vin: string; email: string }) => ({ vin: String(data?.vin ?? ''), email: String(data?.email ?? '') }))
  .handler(async ({ data }) => {
    const { resendByVinEmail } = await import('./orders.server')
    try {
      await resendByVinEmail(data.vin, data.email, getRequestUrl().origin)
      return { ok: true as const }
    } catch (e) {
      return { ok: false as const, error: e instanceof Error ? e.message : 'Something went wrong.' }
    }
  })
