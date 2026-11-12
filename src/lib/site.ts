import { previewVehicle } from '#/lib/checkout'

export const SUPPORT_EMAIL = 'admin@genevin.com'
export const PHONE = '+1 753 727 1020'

export async function checkVinAvailability(vin: string) {
  const result = await previewVehicle({ data: { vin } })
  if (!result.ok) throw new Error(result.error)
  return result.vehicle
}
