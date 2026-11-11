import { createPaypalVinCheckout } from '#/lib/checkout'

export const SUPPORT_EMAIL = 'admin@genevin.com'
export const PHONE = '+1 753 727 1020'

/** Checks the VIN, then sends the buyer to PayPal checkout. */
export async function goToCheckout(vin: string, requestId: string) {
  const res = await createPaypalVinCheckout({ data: { vin, requestId } })
  if (!res.ok) throw new Error(res.error)
  window.location.href = res.url
}

