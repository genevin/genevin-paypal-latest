
import { env as workerEnv } from 'cloudflare:workers'

// Firestore + Cloud Storage over REST (firebase-admin does not run on Cloudflare Workers).
// Orders live in their own collection so the legacy site's fulfillment worker never sees them.

const PAYPAL_COLLECTION = 'paypal_orders'
const MANUAL_PAYMENT_COLLECTION = 'manual_payment_orders'
const COLLECTION = 'whop_orders'

function env() {
  return workerEnv as any
}

type ServiceAccount = { project_id: string; client_email: string; private_key: string }

function account(): ServiceAccount {
  const raw = env().FIREBASE_SERVICE_ACCOUNT_JSON as string | undefined
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is not set')
  const sa = JSON.parse(raw)
  if (!sa.project_id || !sa.client_email || !sa.private_key) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON is incomplete')
  return sa
}

const b64url = (data: ArrayBuffer | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

let cached: { token: string; exp: number } | null = null

async function accessToken(): Promise<string> {
  if (cached && cached.exp > Date.now() + 60_000) return cached.token
  const sa = account()
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))
  const claim = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/devstorage.read_write',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  )
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s/g, '')
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${claim}`))
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${claim}.${b64url(sig)}` }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!res.ok) throw new Error(`Firebase auth failed (${res.status})`)
  const data: any = await res.json()
  cached = { token: data.access_token, exp: Date.now() + (data.expires_in ?? 3600) * 1000 }
  return cached.token
}

function docsBase() {
  const db = (env().FIREBASE_DATABASE_ID as string | undefined) || '(default)'
  return `https://firestore.googleapis.com/v1/projects/${account().project_id}/databases/${encodeURIComponent(db)}/documents`
}

async function api(url: string, init: RequestInit = {}) {
  const token = await accessToken()
  return fetch(url, {
    ...init,
    signal: init.signal ?? AbortSignal.timeout(30_000),
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  })
}

export type Order = {
  paymentId: string
  paypalCaptureId?: string | null
  amount?: string | null
  currency?: string | null
  paymentMethod?: string | null
  buyerName?: string | null
  vehicle?: string | null
  claimToken?: string | null
  claimExpiresAt?: string | null
  emailClaimToken?: string | null
  vin: string
  email: string | null
  status: 'processing' | 'completed' | 'failed'
  reportId: string | null
  lastError: string | null
  emailStatus: string | null
  deliveryStatus: 'delivered' | 'not_delivered' | 'unknown'
  resendEmailId: string | null
  emailSentAt: string | null
  emailDeliveredAt: string | null
  emailOpenedAt: string | null
  emailClickedAt: string | null
  attemptCount: number
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

function encode(fields: Record<string, unknown>) {
  const out: Record<string, any> = {}
  for (const [k, v] of Object.entries(fields)) {
    if (v === null || v === undefined) out[k] = { nullValue: null }
    else if (typeof v === 'number') out[k] = { integerValue: String(Math.trunc(v)) }
    else out[k] = { stringValue: String(v) }
  }
  return out
}

function decode(doc: any): Order {
  const f = doc.fields ?? {}
  const str = (k: string) => (f[k]?.stringValue as string | undefined) ?? null
  return {
    paymentId: String(doc.name).split('/').pop() as string,
    paypalCaptureId: str('paypalCaptureId'),
    amount: str('amount'),
    currency: str('currency'),
    paymentMethod: str('paymentMethod'),
    buyerName: str('buyerName'),
    vehicle: str('vehicle'),
    claimToken: str('claimToken'),
    claimExpiresAt: str('claimExpiresAt'),
    emailClaimToken: str('emailClaimToken'),
    vin: str('vin') ?? '',
    email: str('email'),
    status: (str('status') as Order['status']) ?? 'processing',
    reportId: str('reportId'),
    lastError: str('lastError'),
    emailStatus: str('emailStatus'),
    deliveryStatus: (str('deliveryStatus') as Order['deliveryStatus']) ?? 'unknown',
    resendEmailId: str('resendEmailId'),
    emailSentAt: str('emailSentAt'),
    emailDeliveredAt: str('emailDeliveredAt'),
    emailOpenedAt: str('emailOpenedAt'),
    emailClickedAt: str('emailClickedAt'),
    attemptCount: Number(f.attemptCount?.integerValue ?? 0),
    createdAt: str('createdAt') ?? '',
    updatedAt: str('updatedAt') ?? '',
    completedAt: str('completedAt'),
  }
}

export async function getOrder(paymentId: string): Promise<{ order: Order; updateTime: string } | null> {
  const res = await api(`${docsBase()}/${COLLECTION}/${encodeURIComponent(paymentId)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Database read failed (${res.status})`)
  const doc: any = await res.json()
  return { order: decode(doc), updateTime: doc.updateTime }
}

/** Atomic create. Returns false when the order already exists. */
export async function createOrder(order: Order): Promise<boolean> {
  const { paymentId, ...fields } = order
  const res = await api(`${docsBase()}/${COLLECTION}?documentId=${encodeURIComponent(paymentId)}`, {
    method: 'POST',
    body: JSON.stringify({ fields: encode(fields) }),
  })
  if (res.status === 409) return false
  if (!res.ok) throw new Error(`Database write failed (${res.status})`)
  return true
}

/** Partial update. With `ifUpdateTime` it only applies if nobody changed the order since it was read. */
export async function updateOrder(paymentId: string, fields: Partial<Omit<Order, 'paymentId'>>, ifUpdateTime?: string): Promise<boolean> {
  const mask = Object.keys(fields).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`)
  const precond = ifUpdateTime ? [`currentDocument.updateTime=${encodeURIComponent(ifUpdateTime)}`] : ['currentDocument.exists=true']
  const res = await api(`${docsBase()}/${COLLECTION}/${encodeURIComponent(paymentId)}?${[...mask, ...precond].join('&')}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encode(fields) }),
  })
  if (res.status === 409 || res.status === 400 || res.status === 412) {
    if (ifUpdateTime) return false
  }
  if (!res.ok) throw new Error(`Database write failed (${res.status})`)
  return true
}


// ---------- PayPal checkout request idempotency ----------

export type PaypalCheckoutRequest = {
  requestId: string
  payloadHash: string
  status: 'creating' | 'created'
  paypalOrderId: string | null
  approvalUrl: string | null
  createdAt: string
  updatedAt: string
  lockToken?: string | null
  leaseExpiresAt?: string | null
}

const PAYPAL_CHECKOUT_REQUESTS_COLLECTION = 'paypal_checkout_requests'

function decodePaypalCheckoutRequest(doc: any): PaypalCheckoutRequest {
  const f = doc.fields ?? {}
  const str = (key: string) => (f[key]?.stringValue as string | undefined) ?? null

  return {
    requestId: String(doc.name).split('/').pop() as string,
    payloadHash: str('payloadHash') ?? '',
    status: (str('status') as PaypalCheckoutRequest['status']) ?? 'creating',
    paypalOrderId: str('paypalOrderId'),
    approvalUrl: str('approvalUrl'),
    createdAt: str('createdAt') ?? '',
    updatedAt: str('updatedAt') ?? '',
    lockToken: str('lockToken'),
    leaseExpiresAt: str('leaseExpiresAt'),
  }
}

export async function getPaypalCheckoutRequest(
  requestId: string,
): Promise<{ request: PaypalCheckoutRequest; updateTime: string } | null> {
  const res = await api(
    `${docsBase()}/${PAYPAL_CHECKOUT_REQUESTS_COLLECTION}/${encodeURIComponent(requestId)}`,
  )

  if (res.status === 404) return null

  if (!res.ok) {
    const responseBody = await res.text()
    let detail = 'No error details returned.'

    try {
      const parsed = JSON.parse(responseBody)
      detail = String(parsed?.error?.message ?? detail)
    } catch {
      detail = responseBody.slice(0, 500) || detail
    }

    throw new Error(
      `PayPal checkout request read failed (${res.status}): ${detail.slice(0, 500)}`,
    )
  }

  const doc: any = await res.json()
  return { request: decodePaypalCheckoutRequest(doc), updateTime: doc.updateTime }
}

export async function createPaypalCheckoutRequest(
  request: PaypalCheckoutRequest,
): Promise<boolean> {
  const { requestId, ...fields } = request
  const res = await api(
    `${docsBase()}/${PAYPAL_CHECKOUT_REQUESTS_COLLECTION}?documentId=${encodeURIComponent(requestId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ fields: encode(fields) }),
    },
  )

  if (res.status === 409) return false
  if (!res.ok) throw new Error(`PayPal checkout request creation failed (${res.status})`)
  return true
}

export async function updatePaypalCheckoutRequest(
  requestId: string,
  fields: Partial<Omit<PaypalCheckoutRequest, 'requestId'>>,
  ifUpdateTime: string,
): Promise<boolean> {
  const keys = Object.keys(fields)
  if (!keys.length) return true

  const mask = keys.map((key) => `updateMask.fieldPaths=${encodeURIComponent(key)}`)
  const res = await api(
    `${docsBase()}/${PAYPAL_CHECKOUT_REQUESTS_COLLECTION}/${encodeURIComponent(requestId)}?${[...mask, `currentDocument.updateTime=${encodeURIComponent(ifUpdateTime)}`].join('&')}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ fields: encode(fields) }),
    },
  )

  if (res.status === 409 || res.status === 412) return false

  if (res.status === 400) {
    const errorBody = await res.json().catch(() => null)
    const errorStatus = String(errorBody?.error?.status ?? '').toUpperCase()

    if (errorStatus === 'FAILED_PRECONDITION') return false

    throw new Error(`PayPal checkout request update failed (${res.status}): ${errorStatus || 'Invalid request'}`)
  }

  if (!res.ok) throw new Error(`PayPal checkout request update failed (${res.status})`)
  return true
}
// Atomically claims a PayPal checkout request with a time-limited lease.
export async function claimPaypalCheckoutRequest(
  requestId: string,
  lockToken: string,
  staleAfterMs = 3 * 60_000,
): Promise<boolean> {
  if (!lockToken.trim()) throw new Error('A checkout lock token is required.')

  const current = await getPaypalCheckoutRequest(requestId)
  if (!current || current.request.status === 'created') return false

  const leaseExpiry = Date.parse(current.request.leaseExpiresAt ?? '')
  const lockActive =
    Boolean(current.request.lockToken) &&
    Number.isFinite(leaseExpiry) &&
    leaseExpiry > Date.now()

  if (lockActive) return false

  const now = Date.now()

  return updatePaypalCheckoutRequest(
    requestId,
    {
      lockToken,
      leaseExpiresAt: new Date(now + staleAfterMs).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    current.updateTime,
  )
}

// Saves the PayPal order only if the caller still owns the checkout lease.
export async function completePaypalCheckoutRequest(
  requestId: string,
  lockToken: string,
  paypalOrderId: string,
  approvalUrl: string,
): Promise<boolean> {
  if (!lockToken.trim()) throw new Error('A checkout lock token is required.')

  const current = await getPaypalCheckoutRequest(requestId)

  if (
    !current ||
    current.request.status !== 'creating' ||
    current.request.lockToken !== lockToken
  ) {
    return false
  }

  return updatePaypalCheckoutRequest(
    requestId,
    {
      status: 'created',
      paypalOrderId,
      approvalUrl,
      lockToken: null,
      leaseExpiresAt: null,
      updatedAt: new Date().toISOString(),
    },
    current.updateTime,
  )
}
// ---------- PayPal orders (separate from legacy Whop orders) ----------

export async function getPaypalOrder(paymentId: string): Promise<{ order: Order; updateTime: string } | null> {
  const res = await api(`${docsBase()}/${PAYPAL_COLLECTION}/${encodeURIComponent(paymentId)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`PayPal order read failed (${res.status})`)
  const doc: any = await res.json()
  return { order: decode(doc), updateTime: doc.updateTime }
}

/** Atomic create in paypal_orders. */
export async function createPaypalOrder(order: Order): Promise<boolean> {
  const { paymentId, ...fields } = order
  const res = await api(`${docsBase()}/${PAYPAL_COLLECTION}?documentId=${encodeURIComponent(paymentId)}`, {
    method: 'POST',
    body: JSON.stringify({ fields: encode(fields) }),
  })
  if (res.status === 409) return false
  if (!res.ok) throw new Error(`PayPal order creation failed (${res.status})`)
  return true
}

/** Partial update in paypal_orders. */
export async function updatePaypalOrder(
  paymentId: string,
  fields: Partial<Omit<Order, 'paymentId'>>,
  ifUpdateTime?: string,
): Promise<boolean> {
  const keys = Object.keys(fields)
  if (!keys.length) return true
  const mask = keys.map((key) => `updateMask.fieldPaths=${encodeURIComponent(key)}`)
  const precond = ifUpdateTime
    ? [`currentDocument.updateTime=${encodeURIComponent(ifUpdateTime)}`]
    : ['currentDocument.exists=true']

  const res = await api(`${docsBase()}/${PAYPAL_COLLECTION}/${encodeURIComponent(paymentId)}?${[...mask, ...precond].join('&')}`, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encode(fields) }),
  })

  if (res.status === 409 || res.status === 400 || res.status === 412) {
    if (ifUpdateTime) return false
  }
  if (!res.ok) throw new Error(`PayPal order update failed (${res.status})`)
  return true
}

export const PAYPAL_ORDER_CLAIM_LEASE_MS = 3 * 60_000

/** Atomically claims a PayPal order using Firestore updateTime. */
export async function claimPaypalOrder(
  paymentId: string,
  claimToken: string,
  staleAfterMs = 3 * 60_000,
): Promise<boolean> {
  if (!claimToken.trim()) throw new Error('A claim token is required.')

  const current = await getPaypalOrder(paymentId)
  if (!current) return false

  const { order, updateTime } = current

  if (order.status === 'completed' && order.reportId) return false

  const claimExpiry = Date.parse(order.claimExpiresAt ?? '')
  const fallbackExpiry = Date.now() - Date.parse(order.updatedAt || order.createdAt) > staleAfterMs
  const stale =
    order.status === 'processing' &&
    Boolean(order.claimToken) &&
    (Number.isFinite(claimExpiry) ? Date.now() >= claimExpiry : fallbackExpiry)

  const claimable =
    order.status === 'failed' ||
    (order.status === 'processing' && (!order.claimToken || stale))

  if (!claimable) return false

  return updatePaypalOrder(
    paymentId,
    {
      claimToken,
      claimExpiresAt: new Date(Date.now() + staleAfterMs).toISOString(),
      status: 'processing',
      attemptCount: order.attemptCount + 1,
      updatedAt: new Date().toISOString(),
      lastError: null,
    },
    updateTime,
  )
}
/** Updates a PayPal order only while the caller still owns its claim. */
export async function updatePaypalOrderIfClaimed(
  paymentId: string,
  claimToken: string,
  fields: Partial<Omit<Order, 'paymentId' | 'claimToken'>>,
): Promise<boolean> {
  if (!claimToken.trim()) throw new Error('A claim token is required.')

  const current = await getPaypalOrder(paymentId)
  if (!current || current.order.claimToken !== claimToken) return false

  return updatePaypalOrder(paymentId, fields, current.updateTime)
}
/** Atomically claims a retry of a completed PayPal order email. */
export async function claimPaypalEmailRetry(
  paymentId: string,
  emailClaimToken: string,
  staleAfterMs = 3 * 60_000,
): Promise<boolean> {
  if (!emailClaimToken.trim()) throw new Error('An email claim token is required.')

  const current = await getPaypalOrder(paymentId)
  if (!current) return false

  const { order, updateTime } = current

  if (order.status !== 'completed' || !order.reportId) return false

  const staleSending =
    order.emailStatus === 'sending' &&
    Date.now() - Date.parse(order.updatedAt || order.completedAt || order.createdAt) > staleAfterMs

  const claimable =
    !order.emailStatus ||
    order.emailStatus === 'missing_recipient' ||
    order.emailStatus === 'failed' ||
    order.emailStatus === 'sent' ||
    staleSending

  if (!claimable) return false

  return updatePaypalOrder(
    paymentId,
    {
      emailClaimToken,
      emailStatus: 'sending',
      updatedAt: new Date().toISOString(),
    },
    updateTime,
  )
}

/** Updates email delivery fields only while the caller owns the email claim. */
export async function updatePaypalOrderIfEmailClaimed(
  paymentId: string,
  emailClaimToken: string,
  fields: Partial<Omit<Order, 'paymentId' | 'claimToken' | 'emailClaimToken'>>,
): Promise<boolean> {
  if (!emailClaimToken.trim()) throw new Error('An email claim token is required.')

  const current = await getPaypalOrder(paymentId)
  if (!current || current.order.emailClaimToken !== emailClaimToken) return false

  return updatePaypalOrder(paymentId, fields, current.updateTime)
}
export async function findCompletedPaypalOrder(vin: string, email: string): Promise<Order | null> {
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: PAYPAL_COLLECTION }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'vin' }, op: 'EQUAL', value: { stringValue: vin } } },
              { fieldFilter: { field: { fieldPath: 'email' }, op: 'EQUAL', value: { stringValue: email } } },
            ],
          },
        },
        limit: 20,
      },
    }),
  })
  if (!res.ok) throw new Error(`PayPal order query failed (${res.status})`)
  const rows: any[] = await res.json()
  const orders = rows
    .filter((row) => row.document)
    .map((row) => decode(row.document))
    .filter((order) => order.status === 'completed' && order.reportId)

  orders.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
  return orders[0] ?? null
}

async function findPaypalOrderByField(
  field: 'resendEmailId' | 'reportId',
  value: string,
): Promise<{ order: Order; updateTime: string } | null> {
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: PAYPAL_COLLECTION }],
        where: {
          fieldFilter: {
            field: { fieldPath: field },
            op: 'EQUAL',
            value: { stringValue: value },
          },
        },
        limit: 1,
      },
    }),
  })
  if (!res.ok) throw new Error(`PayPal order activity lookup failed (${res.status})`)
  const rows: any[] = await res.json()
  const doc = rows.find((row) => row.document)?.document
  return doc ? { order: decode(doc), updateTime: doc.updateTime } : null
}

export async function findPaypalOrderByResendEmailId(emailId: string): Promise<{ order: Order; updateTime: string } | null> {
  return findPaypalOrderByField('resendEmailId', emailId)
}

export async function findPaypalOrderByReportId(reportId: string): Promise<Order | null> {
  const result = await findPaypalOrderByField('reportId', reportId)
  return result?.order ?? null
}
export async function findCompletedOrder(vin: string, email: string): Promise<Order | null> {
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: COLLECTION }],
        where: {
          compositeFilter: {
            op: 'AND',
            filters: [
              { fieldFilter: { field: { fieldPath: 'vin' }, op: 'EQUAL', value: { stringValue: vin } } },
              { fieldFilter: { field: { fieldPath: 'email' }, op: 'EQUAL', value: { stringValue: email } } },
            ],
          },
        },
        limit: 20,
      },
    }),
  })
  if (!res.ok) throw new Error(`Database query failed (${res.status})`)
  const rows: any[] = await res.json()
  const orders = rows.filter((r) => r.document).map((r) => decode(r.document)).filter((o) => o.status === 'completed' && o.reportId)
  orders.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''))
  return orders[0] ?? null
}

// ---------- report delivery and access activity ----------

const PAYPAL_ACTIVITY_COLLECTION = 'paypal_report_activity'
const ACTIVITY_COLLECTION = 'whop_report_activity'

async function findOrderByField(field: 'resendEmailId' | 'reportId', value: string): Promise<{ order: Order; updateTime: string } | null> {
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: COLLECTION }],
        where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } },
        limit: 1,
      },
    }),
  })
  if (!res.ok) throw new Error(`Order activity lookup failed (${res.status})`)
  const rows: any[] = await res.json()
  const doc = rows.find((row) => row.document)?.document
  return doc ? { order: decode(doc), updateTime: doc.updateTime } : null
}

export async function findOrderByResendEmailId(emailId: string): Promise<{ order: Order; updateTime: string } | null> {
  return findOrderByField('resendEmailId', emailId)
}

export async function findOrderByReportId(reportId: string): Promise<Order | null> {
  const result = await findOrderByField('reportId', reportId)
  return result?.order ?? null
}

export type ReportActivity = {
  paymentId: string
  reportId: string | null
  type: string
  source: string
  occurredAt: string
  detail?: string | null
  buyerEmail?: string | null
  ipAddress?: string | null
  userAgent?: string | null
  country?: string | null
  resendEmailId?: string | null
}

function decodeReportActivity(doc: any): ReportActivity {
  const fields = doc.fields ?? {}
  const str = (key: string) => (fields[key]?.stringValue as string | undefined) ?? null

  return {
    paymentId: str('paymentId') ?? '',
    reportId: str('reportId'),
    type: str('type') ?? '',
    source: str('source') ?? '',
    occurredAt: str('occurredAt') ?? '',
    detail: str('detail'),
    buyerEmail: str('buyerEmail'),
    ipAddress: str('ipAddress'),
    userAgent: str('userAgent'),
    country: str('country'),
    resendEmailId: str('resendEmailId'),
  }
}

/** Find an individual email delivery record without relying on the order's latest email ID. */
export async function findReportActivityByResendEmailId(emailId: string): Promise<ReportActivity | null> {
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: ACTIVITY_COLLECTION }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'resendEmailId' },
            op: 'EQUAL',
            value: { stringValue: emailId },
          },
        },
        limit: 1,
      },
    }),
  })

  if (!res.ok) throw new Error(`Email activity lookup failed (${res.status})`)

  const rows: any[] = await res.json()
  const doc = rows.find((row) => row.document)?.document
  return doc ? decodeReportActivity(doc) : null
}

/** Append-only activity record; order/payment documents remain untouched except for summary fields. */
export async function recordReportActivity(activity: ReportActivity, eventId?: string): Promise<void> {
  const sourceId = eventId || crypto.randomUUID()
  const documentKey = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${activity.paymentId}:${sourceId}`),
  )
  const documentId = Array.from(new Uint8Array(documentKey))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')

  const res = await api(`${docsBase()}/${ACTIVITY_COLLECTION}?documentId=${documentId}`, {
    method: 'POST',
    body: JSON.stringify({ fields: encode(activity as unknown as Record<string, unknown>) }),
  })

  if (res.status === 409) return
  if (!res.ok) throw new Error(`Activity write failed (${res.status})`)
}


/** Find an individual PayPal email delivery record. */
export async function findPaypalReportActivityByResendEmailId(emailId: string): Promise<ReportActivity | null> {
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: PAYPAL_ACTIVITY_COLLECTION }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'resendEmailId' },
            op: 'EQUAL',
            value: { stringValue: emailId },
          },
        },
        limit: 1,
      },
    }),
  })

  if (!res.ok) {
    const errorBody = await res.text()
    throw new Error(`PayPal email activity lookup failed (${res.status}): ${errorBody}`)
  }
  const rows: any[] = await res.json()
  const doc = rows.find((row) => row.document)?.document
  return doc ? decodeReportActivity(doc) : null
}

/** Append-only activity record in paypal_report_activity. */
export async function recordPaypalReportActivity(activity: ReportActivity, eventId?: string): Promise<void> {
  const sourceId = eventId || crypto.randomUUID()
  const documentKey = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${activity.paymentId}:${sourceId}`),
  )
  const documentId = Array.from(new Uint8Array(documentKey))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')

  const res = await api(`${docsBase()}/${PAYPAL_ACTIVITY_COLLECTION}?documentId=${documentId}`, {
    method: 'POST',
    body: JSON.stringify({ fields: encode(activity as unknown as Record<string, unknown>) }),
  })

  if (res.status === 409) return
  if (!res.ok) throw new Error(`PayPal activity write failed (${res.status})`)
}
// ---- report files (Firebase Storage / Google Cloud Storage) ----

function bucket() {
  const b = env().FIREBASE_STORAGE_BUCKET as string | undefined
  if (!b) throw new Error('FIREBASE_STORAGE_BUCKET is not set')
  return b
}

export async function saveReportFile(reportId: string, html: string) {
  const res = await api(`https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket())}/o?uploadType=media&name=${encodeURIComponent(`whop-reports/${reportId}.html`)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
    body: html,
  })
  if (!res.ok) throw new Error(`Report storage failed (${res.status})`)
}

export async function loadReportFile(reportId: string): Promise<string | null> {
  const res = await api(`https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket())}/o/${encodeURIComponent(`whop-reports/${reportId}.html`)}?alt=media`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Report read failed (${res.status})`)
  return res.text()
}

/**
 * Stores a manually recovered PDF report separately from the existing HTML report
 * object. The existing saveReportFile/loadReportFile behavior remains unchanged.
 */
export async function saveReportPdf(reportId: string, pdf: Uint8Array): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) {
    throw new Error('Invalid report ID.')
  }
  if (!(pdf instanceof Uint8Array) || pdf.byteLength === 0) {
    throw new Error('A non-empty PDF file is required.')
  }

  // Copy into a standalone ArrayBuffer so it is accepted as Fetch BodyInit.
  const pdfBuffer = new ArrayBuffer(pdf.byteLength)
  new Uint8Array(pdfBuffer).set(pdf)

  const res = await api(
    `https://storage.googleapis.com/upload/storage/v1/b/${encodeURIComponent(bucket())}/o?uploadType=media&name=${encodeURIComponent(`whop-reports/${reportId}.pdf`)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/pdf' },
      body: pdfBuffer,
    },
  )
  if (!res.ok) throw new Error(`PDF report storage failed (${res.status})`)
}

/**
 * Loads a manually recovered PDF report. Returns null when no PDF object exists.
 */
export async function loadReportPdf(reportId: string): Promise<Uint8Array | null> {
  if (!/^[0-9a-f-]{36}$/i.test(reportId)) {
    throw new Error('Invalid report ID.')
  }

  const res = await api(
    `https://storage.googleapis.com/storage/v1/b/${encodeURIComponent(bucket())}/o/${encodeURIComponent(`whop-reports/${reportId}.pdf`)}?alt=media`,
  )
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`PDF report read failed (${res.status})`)
  return new Uint8Array(await res.arrayBuffer())
}

// ---------- manual admin report orders (separate from paid Whop orders) ----------

export type ManualOrder = {
  vin: string
  name: string
  email: string
  provider: 'autocheck' | 'carfax'
  status: 'processing' | 'completed' | 'failed'
  reportId: string | null
  lastError: string | null
  emailStatus: string | null
  createdAt: string
  updatedAt: string
  completedAt: string | null
}

const MANUAL_COLLECTION = 'whop_manual_orders'
// ---------- manual payment orders (separate from PayPal, Whop, and manual reports) ----------

export type ManualPaymentOrder = {
  orderId: string
  requestId: string
  vin: string
  vehicle: string | null
  firstName: string
  lastName: string
  email: string
  phone: string
  amount: string | null
  currency: string
  paymentMethod: string | null
  paymentLink: string | null
  invoiceStatus: 'DRAFT' | 'SENT'
  paymentStatus: 'PAYMENT_PENDING' | 'PAID'
  fulfillmentStatus: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED'
  reportId: string | null
  lastError: string | null
  emailStatus: string | null
  resendEmailId: string | null
  emailSentAt: string | null
  emailDeliveredAt: string | null
  invoiceSentAt: string | null
  paidAt: string | null
  completedAt: string | null
  attemptCount: number
  claimToken: string | null
  claimExpiresAt: string | null
  emailClaimToken: string | null
  createdAt: string
  updatedAt: string
}

function decodeManualPaymentOrder(doc: any): ManualPaymentOrder {
  const f = doc.fields ?? {}
  const str = (key: string) => (f[key]?.stringValue as string | undefined) ?? null

  return {
    orderId: String(doc.name).split('/').pop() ?? '',
    requestId: str('requestId') ?? '',
    vin: str('vin') ?? '',
    vehicle: str('vehicle'),
    firstName: str('firstName') ?? '',
    lastName: str('lastName') ?? '',
    email: str('email') ?? '',
    phone: str('phone') ?? '',
    amount: str('amount'),
    currency: str('currency') ?? 'USD',
    paymentMethod: str('paymentMethod'),
    paymentLink: str('paymentLink'),
    invoiceStatus: (str('invoiceStatus') as ManualPaymentOrder['invoiceStatus']) ?? 'DRAFT',
    paymentStatus: (str('paymentStatus') as ManualPaymentOrder['paymentStatus']) ?? 'PAYMENT_PENDING',
    fulfillmentStatus: (str('fulfillmentStatus') as ManualPaymentOrder['fulfillmentStatus']) ?? 'PENDING',
    reportId: str('reportId'),
    lastError: str('lastError'),
    emailStatus: str('emailStatus'),
    resendEmailId: str('resendEmailId'),
    emailSentAt: str('emailSentAt'),
    emailDeliveredAt: str('emailDeliveredAt'),
    invoiceSentAt: str('invoiceSentAt'),
    paidAt: str('paidAt'),
    completedAt: str('completedAt'),
    attemptCount: Number(f.attemptCount?.integerValue ?? 0),
    claimToken: str('claimToken'),
    claimExpiresAt: str('claimExpiresAt'),
    emailClaimToken: str('emailClaimToken'),
    createdAt: str('createdAt') ?? '',
    updatedAt: str('updatedAt') ?? '',
  }
}

export async function getManualPaymentOrder(
  orderId: string,
): Promise<{ order: ManualPaymentOrder; updateTime: string } | null> {
  const res = await api(`${docsBase()}/${MANUAL_PAYMENT_COLLECTION}/${encodeURIComponent(orderId)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Manual payment order lookup failed (${res.status})`)

  const doc: any = await res.json()
  return { order: decodeManualPaymentOrder(doc), updateTime: doc.updateTime }
}

/** Finds an existing order for an idempotent checkout request. */
export async function findManualPaymentOrderByRequestId(
  requestId: string,
): Promise<ManualPaymentOrder | null> {
  const result = await getManualPaymentOrder(requestId)
  return result?.order ?? null
}

/** Atomic create. The order ID is unique and is not based on the VIN. */
export async function createManualPaymentOrder(order: ManualPaymentOrder): Promise<boolean> {
  if (!order.requestId || order.orderId !== order.requestId) {
    throw new Error('Manual payment order ID must match its checkout request ID.')
  }

  const { orderId, ...fields } = order
  const res = await api(
    `${docsBase()}/${MANUAL_PAYMENT_COLLECTION}?documentId=${encodeURIComponent(order.requestId)}`,
    {
      method: 'POST',
      body: JSON.stringify({ fields: encode(fields as Record<string, unknown>) }),
    },
  )

  if (res.status === 409) return false
  if (!res.ok) throw new Error(`Manual payment order creation failed (${res.status})`)
  return true
}

/** Partial update with an optional Firestore updateTime precondition. */
export async function updateManualPaymentOrder(
  orderId: string,
  fields: Partial<Omit<ManualPaymentOrder, 'orderId'>>,
  ifUpdateTime?: string,
): Promise<boolean> {
  const keys = Object.keys(fields)
  if (!keys.length) return true

  const mask = keys.map((key) => `updateMask.fieldPaths=${encodeURIComponent(key)}`)
  const precondition = ifUpdateTime
    ? [`currentDocument.updateTime=${encodeURIComponent(ifUpdateTime)}`]
    : ['currentDocument.exists=true']

  const res = await api(
    `${docsBase()}/${MANUAL_PAYMENT_COLLECTION}/${encodeURIComponent(orderId)}?${[...mask, ...precondition].join('&')}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ fields: encode(fields as Record<string, unknown>) }),
    },
  )

  if (res.status === 404 || res.status === 409 || res.status === 412) return false
  if (!res.ok) throw new Error(`Manual payment order update failed (${res.status})`)
  return true
}

export const MANUAL_PAYMENT_ORDER_CLAIM_LEASE_MS = 3 * 60_000

/** Claims a paid order for report fulfillment using Firestore updateTime. */
export async function claimManualPaymentOrder(
  orderId: string,
  claimToken: string,
  staleAfterMs = MANUAL_PAYMENT_ORDER_CLAIM_LEASE_MS,
): Promise<boolean> {
  if (!claimToken.trim()) throw new Error('A claim token is required.')

  const current = await getManualPaymentOrder(orderId)
  if (!current) return false

  const { order, updateTime } = current

  if (order.paymentStatus !== 'PAID') return false
  if (order.fulfillmentStatus === 'COMPLETED' && order.reportId) return false

  const claimExpiry = Date.parse(order.claimExpiresAt ?? '')
  const fallbackExpiry = Date.now() - Date.parse(order.updatedAt || order.createdAt) > staleAfterMs
  const stale =
    order.fulfillmentStatus === 'PROCESSING' &&
    Boolean(order.claimToken) &&
    (Number.isFinite(claimExpiry) ? Date.now() >= claimExpiry : fallbackExpiry)

  const claimable =
    order.fulfillmentStatus === 'FAILED' ||
    (order.fulfillmentStatus === 'PENDING' && !order.claimToken) ||
    (order.fulfillmentStatus === 'PROCESSING' && (!order.claimToken || stale))

  if (!claimable) return false

  const now = new Date().toISOString()
  return updateManualPaymentOrder(
    orderId,
    {
      fulfillmentStatus: 'PROCESSING',
      claimToken,
      claimExpiresAt: new Date(Date.now() + MANUAL_PAYMENT_ORDER_CLAIM_LEASE_MS).toISOString(),
      attemptCount: order.attemptCount + 1,
      updatedAt: now,
      lastError: null,
    },
    updateTime,
  )
}

/** Updates a manual payment order only while the caller still owns its claim. */
export async function updateManualPaymentOrderIfClaimed(
  orderId: string,
  claimToken: string,
  fields: Partial<Omit<ManualPaymentOrder, 'orderId' | 'claimToken'>>,
): Promise<boolean> {
  if (!claimToken.trim()) throw new Error('A claim token is required.')

  const current = await getManualPaymentOrder(orderId)
  if (!current || current.order.claimToken !== claimToken) return false

  return updateManualPaymentOrder(orderId, fields, current.updateTime)
}

function decodeManualOrder(doc: any): ManualOrder {
  const f = doc.fields ?? {}
  const str = (key: string) => (f[key]?.stringValue as string | undefined) ?? null
  return {
    vin: str('vin') ?? String(doc.name).split('/').pop() ?? '',
    name: str('name') ?? '',
    email: str('email') ?? '',
    provider: (str('provider') as ManualOrder['provider']) ?? 'autocheck',
    status: (str('status') as ManualOrder['status']) ?? 'processing',
    reportId: str('reportId'),
    lastError: str('lastError'),
    emailStatus: str('emailStatus'),
    createdAt: str('createdAt') ?? '',
    updatedAt: str('updatedAt') ?? '',
    completedAt: str('completedAt'),
  }
}

/** Uses the VIN as the document ID so concurrent manual requests cannot buy the same VIN twice. */
export async function getManualOrder(
  vin: string,
): Promise<{ order: ManualOrder; updateTime: string } | null> {
  const res = await api(`${docsBase()}/${MANUAL_COLLECTION}/${encodeURIComponent(vin)}`)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`Manual order lookup failed (${res.status})`)
  const doc: any = await res.json()
  return { order: decodeManualOrder(doc), updateTime: doc.updateTime }
}

/** Atomic create. Returns false if a manual order for this VIN already exists. */
export async function createManualOrder(order: ManualOrder): Promise<boolean> {
  const res = await api(
    `${docsBase()}/${MANUAL_COLLECTION}?documentId=${encodeURIComponent(order.vin)}`,
    {
      method: 'POST',
      body: JSON.stringify({ fields: encode(order as unknown as Record<string, unknown>) }),
    },
  )
  if (res.status === 409) return false
  if (!res.ok) throw new Error(`Manual order creation failed (${res.status})`)
  return true
}

/** Updates only the fields provided; the VIN itself remains the document key. */
export async function updateManualOrder(
  vin: string,
  fields: Partial<Omit<ManualOrder, 'vin'>>,
): Promise<boolean> {
  const keys = Object.keys(fields)
  if (!keys.length) return true
  const mask = keys.map((key) => `updateMask.fieldPaths=${encodeURIComponent(key)}`)
  const res = await api(
    `${docsBase()}/${MANUAL_COLLECTION}/${encodeURIComponent(vin)}?${[
      ...mask,
      'currentDocument.exists=true',
    ].join('&')}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        fields: encode(fields as Record<string, unknown>),
      }),
    },
  )
  if (res.status === 404 || res.status === 409 || res.status === 412) return false
  if (!res.ok) throw new Error(`Manual order update failed (${res.status})`)
  return true
}

const MANUAL_ACTIVITY_COLLECTION = 'manual_report_activity'

export async function findManualOrderByReportId(reportId: string): Promise<ManualOrder | null> {
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: MANUAL_COLLECTION }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'reportId' },
            op: 'EQUAL',
            value: { stringValue: reportId },
          },
        },
        limit: 1,
      },
    }),
  })

  if (!res.ok) throw new Error(`Manual report lookup failed (${res.status})`)

  const rows: any[] = await res.json()
  const doc = rows.find((row) => row.document)?.document
  return doc ? decodeManualOrder(doc) : null
}

export type ManualReportActivity = {
  vin: string
  reportId: string
  type: string
  source: string
  occurredAt: string
  buyerEmail: string
  ipAddress: string | null
  userAgent: string | null
  country: string | null
  detail: string
}

export async function recordManualReportActivity(
  activity: ManualReportActivity,
): Promise<void> {
  const documentId = crypto.randomUUID()
  const res = await api(
    `${docsBase()}/${MANUAL_ACTIVITY_COLLECTION}?documentId=${encodeURIComponent(documentId)}`,
    {
      method: 'POST',
      body: JSON.stringify({
        fields: encode(activity as unknown as Record<string, unknown>),
      }),
    },
  )

  if (!res.ok) throw new Error(`Manual report activity write failed (${res.status})`)
}
/** Read a bounded list of the newest Whop orders for the internal tracking page. */
export async function listRecentOrders(limit = 50): Promise<Order[]> {
  const safeLimit = Math.min(50, Math.max(1, Math.trunc(limit) || 50))
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: COLLECTION }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit: safeLimit,
      },
    }),
  })

  if (!res.ok) throw new Error(`Recent orders query failed (${res.status})`)
  const rows: any[] = await res.json()
  return rows.filter((row) => row.document).map((row) => decode(row.document))
}


/** Read recent PayPal orders for the internal tracking page. */
export async function listRecentPaypalOrders(limit = 50): Promise<Order[]> {
  const safeLimit = Math.min(50, Math.max(1, Math.trunc(limit) || 50))
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: PAYPAL_COLLECTION }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit: safeLimit,
      },
    }),
  })

  if (!res.ok) throw new Error(`Recent PayPal orders query failed (${res.status})`)
  const rows: any[] = await res.json()
  return rows.filter((row) => row.document).map((row) => decode(row.document))
}
/** Read a bounded list of the newest report activities for the internal tracking page. */

/** Read recent PayPal report activities for the internal tracking page. */
export async function listRecentPaypalReportActivities(limit = 250): Promise<ReportActivity[]> {
  const safeLimit = Math.min(250, Math.max(1, Math.trunc(limit) || 250))
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: PAYPAL_ACTIVITY_COLLECTION }],
        orderBy: [{ field: { fieldPath: 'occurredAt' }, direction: 'DESCENDING' }],
        limit: safeLimit,
      },
    }),
  })

  if (!res.ok) throw new Error(`Recent PayPal report activities query failed (${res.status})`)
  const rows: any[] = await res.json()
  return rows.filter((row) => row.document).map((row) => decodeReportActivity(row.document))
}
export async function listRecentReportActivities(limit = 250): Promise<ReportActivity[]> {
  const safeLimit = Math.min(250, Math.max(1, Math.trunc(limit) || 250))
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: ACTIVITY_COLLECTION }],
        orderBy: [{ field: { fieldPath: 'occurredAt' }, direction: 'DESCENDING' }],
        limit: safeLimit,
      },
    }),
  })

  if (!res.ok) throw new Error(`Recent report activities query failed (${res.status})`)
  const rows: any[] = await res.json()
  return rows.filter((row) => row.document).map((row) => decodeReportActivity(row.document))
}

/** Read recent manual payment orders for the internal tracking page. */
export async function listRecentManualPaymentOrders(limit = 50): Promise<ManualPaymentOrder[]> {
  const safeLimit = Math.min(50, Math.max(1, Math.trunc(limit) || 50))
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: MANUAL_PAYMENT_COLLECTION }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit: safeLimit,
      },
    }),
  })

  if (!res.ok) throw new Error(`Recent manual payment orders query failed (${res.status})`)
  const rows: any[] = await res.json()
  return rows.filter((row) => row.document).map((row) => decodeManualPaymentOrder(row.document))
}
/** Read a bounded list of the newest manual reports for the internal tracking page. */
export async function listRecentManualOrders(limit = 50): Promise<ManualOrder[]> {
  const safeLimit = Math.min(50, Math.max(1, Math.trunc(limit) || 50))
  const res = await api(`${docsBase()}:runQuery`, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: MANUAL_COLLECTION }],
        orderBy: [{ field: { fieldPath: 'createdAt' }, direction: 'DESCENDING' }],
        limit: safeLimit,
      },
    }),
  })

  if (!res.ok) throw new Error(`Recent manual orders query failed (${res.status})`)
  const rows: any[] = await res.json()
  return rows.filter((row) => row.document).map((row) => decodeManualOrder(row.document))
}


/** Read every document in a tracking collection using Firestore REST pagination. */
async function listAllDocuments(collectionId: string): Promise<any[]> {
  const documents: any[] = []
  let pageToken = ''
  let pages = 0

  do {
    const params = new URLSearchParams({ pageSize: '1000' })
    if (pageToken) params.set('pageToken', pageToken)
    const res = await api(`${docsBase()}/${collectionId}?${params.toString()}`)
    if (!res.ok) throw new Error(`Full collection read failed (${res.status})`)
    const data: any = await res.json()
    if (Array.isArray(data.documents)) documents.push(...data.documents)
    pageToken = typeof data.nextPageToken === 'string' ? data.nextPageToken : ''
    pages += 1
    if (pages >= 100 && pageToken) {
      throw new Error(`Collection ${collectionId} exceeds the 100,000-record export safety limit`)
    }
  } while (pageToken)

  return documents
}

/** Full, paginated datasets used only by the admin evidence export. */
export async function listAllOrders(): Promise<Order[]> {
  const rows = await listAllDocuments(COLLECTION)
  return rows.map(decode).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}


export async function listAllPaypalOrders(): Promise<Order[]> {
  const rows = await listAllDocuments(PAYPAL_COLLECTION)
  return rows.map(decode).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function listAllPaypalReportActivities(): Promise<ReportActivity[]> {
  const rows = await listAllDocuments(PAYPAL_ACTIVITY_COLLECTION)
  return rows.map(decodeReportActivity).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}
export async function listAllManualPaymentOrders(): Promise<ManualPaymentOrder[]> {
  const rows = await listAllDocuments(MANUAL_PAYMENT_COLLECTION)
  return rows
    .map(decodeManualPaymentOrder)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}
export async function listAllManualOrders(): Promise<ManualOrder[]> {
  const rows = await listAllDocuments(MANUAL_COLLECTION)
  return rows.map(decodeManualOrder).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export async function listAllReportActivities(): Promise<ReportActivity[]> {
  const rows = await listAllDocuments(ACTIVITY_COLLECTION)
  return rows.map(decodeReportActivity).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
}
