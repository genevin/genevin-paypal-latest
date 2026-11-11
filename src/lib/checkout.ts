import { createServerFn } from '@tanstack/react-start'
import { getRequestUrl } from '@tanstack/react-start/server'

/** Creates a PayPal checkout after validating the vehicle VIN. */
export const createPaypalVinCheckout = createServerFn({ method: 'POST' })
  .validator((data: { vin: string; requestId: string }) => ({
    vin: String(data?.vin ?? ''),
    requestId: String(data?.requestId ?? ''),
  }))
  .handler(async ({ data }) => {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.requestId)) {
      return { ok: false as const, error: 'Invalid checkout request. Please try again.' }
    }

    const { checkVehicle } = await import('./provider.server')
    const { createPaypalCheckoutOrder } = await import('./orders.server')

    let vehicle
    try {
      vehicle = await checkVehicle(data.vin)
    } catch (e) {
      return {
        ok: false as const,
        error: e instanceof Error ? e.message : 'Could not check this VIN.',
      }
    }

    const origin = getRequestUrl().origin
    const checkout = await createPaypalCheckoutOrder(
      vehicle.vin,
      vehicle.vehicle,
      origin,
      data.requestId,
    )

    return {
      ok: true as const,
      id: checkout.id,
      url: checkout.approvalUrl,
    }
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
