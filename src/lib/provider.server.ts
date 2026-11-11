import { env as workerEnv } from 'cloudflare:workers'

function env() {
  return workerEnv as any
}

/** Provider base URL. Set the API_BASE_URL secret to switch providers without a code change. */
function base() {
  return ((env().API_BASE_URL as string | undefined) || 'https://api.allreports.tools/wp-json/v1').replace(/\/+$/, '')
}

export class VehicleNotFoundError extends Error {
  constructor() {
    super('We could not find a report for this VIN. Please double-check it and try again.')
  }
}

export function parseVin(raw: unknown): string {
  const vin = String(raw ?? '').trim().toUpperCase()
  if (!/^[A-HJ-NPR-Z0-9]{11,17}$/.test(vin)) {
    throw new Error('Please enter a valid Vehicle Identification Number (VIN).')
  }
  return vin
}

export type VehicleCheck = {
  vin: string
  vehicle: string
  year?: string
  autocheck: number
  carfax: number
}

/**
 * The provider refuses VIN checks from some networks (Cloudflare included) with 403 "Access is closed",
 * while the GeneVin Vercel project is allowed. When the direct call is refused, ask that server.
 * Override the address with the VIN_CHECK_RELAY_URL secret.
 */
async function checkViaRelay(vin: string): Promise<VehicleCheck> {
  const url = (env().VIN_CHECK_RELAY_URL as string | undefined) || 'https://genevin.vercel.app/api/vin/check'
  let res: Response
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ vin }),
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new Error('The VIN check service is temporarily unavailable. Please try again.')
  }
  const body: any = await res.json().catch(() => null)
  if (res.status === 404) throw new VehicleNotFoundError()
  // The relay answers 503 "incomplete vehicle data" when the provider holds no records for the VIN.
  if (res.status === 503 && /incomplete vehicle data/i.test(String(body?.message ?? ''))) throw new VehicleNotFoundError()
  if (!res.ok || !body?.vehicle) throw new Error('The VIN check service is temporarily unavailable. Please try again.')
  const v = body.vehicle
  const pa = v.providerAvailability ?? {}
  return {
    vin,
    vehicle: typeof v.vehicle === 'string' ? v.vehicle : 'Vehicle details unavailable',
    year: v.year !== undefined ? String(v.year) : undefined,
    autocheck: Number(pa.autocheck?.records ?? 0),
    carfax: Number(pa.carfax?.records ?? 0),
  }
}

export async function checkVehicle(rawVin: unknown): Promise<VehicleCheck> {
  const vin = parseVin(rawVin)
  let res: Response | null = null
  try {
    res = await fetch(`${base()}/get_report_check/${encodeURIComponent(vin)}`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    res = null
  }
  if (!res || res.status === 401 || res.status === 403) return checkViaRelay(vin)
  if (res.status === 404) throw new VehicleNotFoundError()
  if (!res.ok) throw new Error('The VIN check service is temporarily unavailable. Please try again.')
  const body: any = await res.json().catch(() => null)
  const cf = body?.carfax
  const ac = body?.autocheck
  const carfax = Number(cf?.records ?? 0)
  const autocheck = Number(ac?.records ?? 0)
  if (!cf && !ac) throw new Error('The VIN provider returned an invalid response.')
  if (carfax === 0 && autocheck === 0) throw new VehicleNotFoundError()
  const pick = cf?.vehicle ? cf : ac?.vehicle ? ac : cf ?? ac
  return {
    vin,
    vehicle: typeof pick?.vehicle === 'string' ? pick.vehicle : 'Vehicle details unavailable',
    year: pick?.year !== undefined ? String(pick.year) : undefined,
    autocheck,
    carfax,
  }
}

async function assertProviderCredit(key: string) {
  const res = await fetch(`${base()}/get_client_payment_balance/${encodeURIComponent(key)}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null)
  if (!res || !res.ok) throw new Error('Provider balance could not be verified.')
  const data: any = await res.json().catch(() => null)
  const cents = Number(data?.total_in_cents)
  if (!Number.isFinite(cents)) throw new Error('Provider balance response is invalid.')
  if (cents <= 0) throw new Error('Provider balance is empty. Top up the provider account first.')
}

/** Buys the report from the provider and returns sanitized, self-contained HTML. */
export async function fetchReportHtml(vin: string, provider?: 'autocheck' | 'carfax'): Promise<string> {
  const key = env().API_KEY_CARFAX_PRO as string | undefined
  if (!key) throw new Error('API_KEY_CARFAX_PRO is not set')
  await assertProviderCredit(key)
  const apiReport = provider ?? (env().API_REPORTS as string | undefined) ?? 'autocheck'
  const url = `${base()}/get_report_by_wholesaler/${encodeURIComponent(vin)}/${encodeURIComponent(key)}/${encodeURIComponent(apiReport)}/en`
  const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(45_000) })
  if (!res.ok) throw new Error(`The report provider returned status ${res.status}.`)
  const body: any = await res.json().catch(() => null)
  const content = body?.report?.report
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('The report provider response did not include report content.')
  }
  return prepareReportDocument(content)
}

function decodeReportContent(content: string): string {
  const trimmed = content.trim()
  if (/^<!doctype\s+html|^<html[\s>]|^<body[\s>]/i.test(trimmed)) return trimmed
  const bin = atob(trimmed.replace(/\s/g, ''))
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  const decoded = new TextDecoder().decode(bytes).trim()
  if (!/<(?:!doctype\s+html|html|body)[\s>]/i.test(decoded)) {
    throw new Error('The report provider returned malformed HTML content.')
  }
  return decoded
}

function removeActiveContent(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, '')
    .replace(/<script\b[^>]*\/?\s*>/gi, '')
    .replace(/<(?:iframe|object|embed)\b[^>]*>[\s\S]*?<\/(?:iframe|object|embed)\s*>/gi, '')
    .replace(/<(?:iframe|object|embed)\b[^>]*\/?\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src)\s*=\s*(["'])\s*javascript:[\s\S]*?\2/gi, ' $1="#"')
    .replace(/<meta\b[^>]*http-equiv\s*=\s*(["'])?refresh\1?[^>]*>/gi, '')
}

function removeBalancedDiv(html: string, predicate: (tag: string) => boolean): string {
  const opening = /<div\b[^>]*>/gi
  const tracking = /<\/?div\b[^>]*>/gi
  let match: RegExpExecArray | null
  while ((match = opening.exec(html)) !== null) {
    if (!predicate(match[0])) continue
    let depth = 1
    tracking.lastIndex = opening.lastIndex
    let inner: RegExpExecArray | null
    while ((inner = tracking.exec(html)) !== null) {
      depth += inner[0].startsWith('</') ? -1 : 1
      if (depth === 0) return html.slice(0, match.index) + html.slice(tracking.lastIndex)
    }
  }
  return html
}

function removeWindowSticker(html: string): string {
  html = removeBalancedDiv(html, (tag) => /\bid="stickerModal"/i.test(tag))
  html = html.replace(/<!--\s*Custom Modal\s*-->/gi, '')
  return removeBalancedDiv(html, (tag) => /\bclass="[^"]*\bwindowStickerLink\b/i.test(tag))
}

function addDocumentPolicy(html: string): string {
  const policy = [
    "default-src 'none'",
    'img-src data: blob: https:',
    "style-src 'unsafe-inline' https:",
    'font-src data: https:',
    "form-action 'none'",
    "object-src 'none'",
  ].join('; ')
  const additions = `<meta http-equiv="Content-Security-Policy" content="${policy}"><meta name="referrer" content="no-referrer"><style>#nav,#printModal{display:none!important}html,body{max-width:100%;overflow-x:auto}</style>`
  if (/<head(?:\s[^>]*)?>/i.test(html)) return html.replace(/<head(?:\s[^>]*)?>/i, (head) => `${head}${additions}`)
  return `<!doctype html><html><head>${additions}</head><body>${html}</body></html>`
}

export function prepareReportDocument(content: string): string {
  return addDocumentPolicy(removeWindowSticker(removeActiveContent(decodeReportContent(content))))
}
