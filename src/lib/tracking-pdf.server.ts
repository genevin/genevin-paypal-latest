import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import type { ManualOrder, ManualPaymentOrder, Order, ReportActivity } from './db.server'

type EvidenceInput = {
  kind: 'whop' | 'paypal' | 'manual'
  order?: Order
  manualOrder?: ManualOrder
  activities: ReportActivity[]
  generatedAt: string
}

type RecapInput = {
  orders: Order[]
  paypalOrders: Order[]
  manualOrders: ManualOrder[]
  activities: ReportActivity[]
  generatedAt: string
}

const W = 595.28
const H = 841.89
const M = 42
const C = {
  navy: rgb(0.08, 0.16, 0.25),
  blue: rgb(0.12, 0.34, 0.52),
  green: rgb(0.12, 0.48, 0.32),
  paleGreen: rgb(0.91, 0.97, 0.93),
  paleBlue: rgb(0.94, 0.96, 0.98),
  pale: rgb(0.97, 0.98, 0.99),
  line: rgb(0.84, 0.88, 0.91),
  text: rgb(0.16, 0.20, 0.24),
  muted: rgb(0.40, 0.46, 0.51),
  white: rgb(1, 1, 1),
}

function safeText(value: unknown): string {
  if (value === null || value === undefined || value === '') return 'Not available'
  return String(value).replace(/\s+/g, ' ').trim() || 'Not available'
}

function clean(value: string): string {
  return value.normalize('NFKD').replace(/[^\x20-\xFF]/g, '?')
}

function date(value?: string | null): string {
  if (!value) return 'Not available'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString().replace('T', ' ').replace(/\.\d{3}Z$/, ' UTC')
}

function wrap(text: string, font: PDFFont, size: number, max: number): string[] {
  const words = clean(text).split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const word of words) {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) <= max) line = next
    else {
      if (line) lines.push(line)
      if (font.widthOfTextAtSize(word, size) <= max) line = word
      else {
        let part = ''
        for (const char of word) {
          if (font.widthOfTextAtSize(part + char, size) > max && part) {
            lines.push(part)
            part = char
          } else part += char
        }
        line = part
      }
    }
  }
  if (line) lines.push(line)
  return lines.length ? lines : ['']
}

async function loadLogo(doc: PDFDocument): Promise<PDFImage | null> {
  try {
    const bytes = await readFile(path.join(process.cwd(), 'public', 'genevin-logo.png'))
    return await doc.embedPng(bytes)
  } catch {
    return null
  }
}

class PdfWriter {
  private page!: PDFPage
  private y = H - M
  private pageNumber = 0
  private readonly regular: PDFFont
  private readonly bold: PDFFont
  private readonly logo: PDFImage | null

  constructor(
    private readonly doc: PDFDocument,
    regular: PDFFont,
    bold: PDFFont,
    logo: PDFImage | null,
  ) {
    this.regular = regular
    this.bold = bold
    this.logo = logo
    this.newPage()
  }

  private newPage() {
    this.page = this.doc.addPage([W, H])
    this.pageNumber += 1
    this.y = H - M
    if (this.logo) {
      const scale = Math.min(112 / this.logo.width, 34 / this.logo.height)
      this.page.drawImage(this.logo, {
        x: M, y: H - 67, width: this.logo.width * scale, height: this.logo.height * scale,
      })
    } else {
      this.page.drawText('GENEVIN', { x: M, y: H - 49, size: 17, font: this.bold, color: C.navy })
    }
    this.page.drawText('VEHICLE HISTORY REPORTS', {
      x: M, y: H - 78, size: 6.5, font: this.bold, color: C.muted,
    })
    this.page.drawLine({
      start: { x: M, y: H - 91 }, end: { x: W - M, y: H - 91 },
      thickness: 0.8, color: C.line,
    })
    this.y = H - 111
  }

  private ensure(height: number) {
    if (this.y - height < 66) this.newPage()
  }

  heading(title: string, subtitle: string, dateText: string) {
    const titleSize = 18
    const titleMaxWidth = W - 2 * M
    const lines = wrap(title, this.bold, titleSize, titleMaxWidth)

    const titleHeight = lines.length * 21
    const requiredHeight = 18 + titleHeight + 17 + 12
    this.ensure(requiredHeight + 5)

    const dateClean = clean(dateText)
    const dateWidth = this.regular.widthOfTextAtSize(dateClean, 7.5)
    this.page.drawText(dateClean, {
      x: W - M - dateWidth,
      y: this.y - 10,
      size: 7.5,
      font: this.regular,
      color: C.muted,
    })

    lines.forEach((line, i) => {
      const lineWidth = this.bold.widthOfTextAtSize(line, titleSize)
      this.page.drawText(line, {
        x: W - M - lineWidth,
        y: this.y - 34 - i * 21,
        size: titleSize,
        font: this.bold,
        color: C.navy,
      })
    })

    const subtitleText = clean(subtitle)
    const subtitleLines = wrap(subtitleText, this.regular, 8, titleMaxWidth)
    const subtitleStartY = this.y - 42 - titleHeight

    subtitleLines.forEach((line, i) => {
      const lineWidth = this.regular.widthOfTextAtSize(line, 8)
      this.page.drawText(line, {
        x: W - M - lineWidth,
        y: subtitleStartY - i * 11,
        size: 8,
        font: this.regular,
        color: C.muted,
      })
    })

    this.y -= 58 + titleHeight + subtitleLines.length * 11
  }

  statusStrip(status: string, type: string, paymentDate: string) {
    this.ensure(53)
    const x = M
    const y = this.y - 42
    this.page.drawRectangle({ x, y, width: W - 2 * M, height: 42, color: C.paleGreen })
    this.page.drawText('GENEVIN ORDER STATUS', { x: x + 12, y: y + 27, size: 6.5, font: this.bold, color: C.muted })
    this.page.drawText(clean(status.toUpperCase()), { x: x + 12, y: y + 11, size: 10, font: this.bold, color: C.green })
    this.page.drawText('PURCHASE TYPE', { x: x + 190, y: y + 27, size: 6.5, font: this.bold, color: C.muted })
    this.page.drawText(clean(type), { x: x + 190, y: y + 11, size: 8, font: this.bold, color: C.text })
    this.page.drawText('ORDER / RECORD DATE', { x: x + 365, y: y + 27, size: 6.5, font: this.bold, color: C.muted })
    const d = wrap(paymentDate, this.regular, 7, 105)
    this.page.drawText(d[0] ?? '', { x: x + 365, y: y + 11, size: 7, font: this.regular, color: C.text })
    this.y -= 55
  }

  section(title: string, number?: number, keepSpace = 190) {
    this.ensure(keepSpace + 32)
    this.y -= 5
    const label = number ? `${number}.  ${title}` : title
    this.page.drawText(clean(label.toUpperCase()), {
      x: M, y: this.y - 10, size: 8.5, font: this.bold, color: C.blue,
    })
    this.page.drawLine({
      start: { x: M, y: this.y - 17 }, end: { x: W - M, y: this.y - 17 },
      thickness: 0.55, color: C.line,
    })
    this.y -= 27
  }

  infoGrid(items: Array<[string, unknown]>, columns = 2) {
    if (!items.length) return

    const gap = 14
    const colWidth = (W - 2 * M - gap * (columns - 1)) / columns
    const rows = Math.ceil(items.length / columns)

    const preparedRows = Array.from({ length: rows }, (_, r) => {
      const rowItems = items.slice(r * columns, (r + 1) * columns)
      const wrapped = rowItems.map(([label, value]) => ({
        label,
        valLines: wrap(safeText(value), this.regular, 7.5, colWidth - 12),
      }))
      const rowHeight = Math.max(
        ...wrapped.map(v => 27 + Math.max(1, v.valLines.length) * 9),
      )
      return { rowItems, wrapped, rowHeight }
    })

    const totalHeight = preparedRows.reduce(
      (sum, row) => sum + row.rowHeight + 7, 0,
    )
    this.ensure(totalHeight + 5)

    for (const row of preparedRows) {
      row.rowItems.forEach(([label], c) => {
        const x = M + c * (colWidth + gap)
        const v = row.wrapped[c]
        this.page.drawRectangle({
          x, y: this.y - row.rowHeight, width: colWidth, height: row.rowHeight,
          color: C.pale, borderColor: C.line, borderWidth: 0.45,
        })
        this.page.drawText(clean(label.toUpperCase()), {
          x: x + 7, y: this.y - 12, size: 6.2, font: this.bold, color: C.muted,
        })
        v.valLines.forEach((line, i) => {
          this.page.drawText(line, {
            x: x + 7, y: this.y - 24 - i * 9,
            size: 7.5, font: this.regular, color: C.text,
          })
        })
      })
      this.y -= row.rowHeight + 7
    }
  }
  table(headers: string[], rows: string[][], widths?: number[]) {
    const totalWidth = W - 2 * M
    const ws = widths ?? headers.map(() => totalWidth / headers.length)
    const drawRow = (cells: string[], header: boolean) => {
      const size = header ? 6.3 : 7
      const wrapped = cells.map((cell, i) => wrap(cell, header ? this.bold : this.regular, size, ws[i] - 12))
      const height = Math.max(24, ...wrapped.map(lines => 10 + lines.length * 8))
      this.ensure(height + 2)
      let x = M
      cells.forEach((_, i) => {
        this.page.drawRectangle({
          x, y: this.y - height, width: ws[i], height,
          color: header ? C.paleBlue : C.white,
          borderColor: C.line, borderWidth: 0.45,
        })
        wrapped[i].forEach((line, j) => {
          this.page.drawText(line, {
            x: x + 6, y: this.y - 14 - j * 8, size,
            font: header ? this.bold : this.regular,
            color: header ? C.blue : C.text,
          })
        })
        x += ws[i]
      })
      this.y -= height
    }
    drawRow(headers, true)
    rows.forEach(row => drawRow(row, false))
    this.y -= 9
  }

  paragraph(text: string, size = 7.5) {
    const lines = wrap(text, this.regular, size, W - 2 * M)
    for (const line of lines) {
      this.ensure(11)
      this.page.drawText(line, {
        x: M, y: this.y - 9, size, font: this.regular, color: C.text,
      })
      this.y -= 11
    }
  }

  field(label: string, value: unknown) {
    this.paragraph(`${label}: ${safeText(value)}`, 7.5)
  }

  blank() { this.y -= 5 }

  pageBreak() { this.newPage() }

  footer() {
    this.doc.getPages().forEach((page, index) => {
      page.drawLine({
        start: { x: M, y: 48 }, end: { x: W - M, y: 48 },
        thickness: 0.55, color: C.line,
      })
      page.drawText('GeneVin  |  Digital Fulfillment Evidence', {
        x: M, y: 34, size: 6.5, font: this.regular, color: C.muted,
      })
      const label = `PAGE ${index + 1} OF ${this.doc.getPageCount()}`
      page.drawText(label, {
        x: W - M - this.bold.widthOfTextAtSize(label, 6.5),
        y: 34, size: 6.5, font: this.bold, color: C.muted,
      })
    })
  }
}

async function createDocument(title: string, generatedAt: string) {
  const doc = await PDFDocument.create()
  doc.setTitle(title)
  doc.setAuthor('GeneVin')
  doc.setSubject('Digital fulfillment and report access evidence')
  doc.setCreationDate(new Date(generatedAt))
  doc.setModificationDate(new Date(generatedAt))
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const logo = await loadLogo(doc)
  return { doc, writer: new PdfWriter(doc, regular, bold, logo) }
}

function addActivities(writer: PdfWriter, activities: ReportActivity[]) {
  writer.section('Recorded Activity Events', 4, 260)
  if (!activities.length) {
    writer.paragraph('No matching activity events were found in the stored GeneVin activity records.')
    return
  }
  const sorted = [...activities].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
  writer.table(
    ['DATE / TIME', 'EVENT / SOURCE', 'IP / COUNTRY'],
    sorted.map(a => [
      date(a.occurredAt),
      `${safeText(a.type)} / ${safeText(a.source)}`,
      `${safeText(a.ipAddress)} / ${safeText(a.country)}`,
    ]),
    [150, 190, 171.28],
  )
  sorted.forEach((a, i) => {
    writer.infoGrid([
      [`Event ${i + 1} - Payment ID`, a.paymentId],
      ['Report ID', a.reportId],
      ['Buyer email', a.buyerEmail],
      ['Resend email ID', a.resendEmailId],
      ['Event details', a.detail],
      ['User agent', a.userAgent],
    ])
  })
}

export async function createManualPaymentOrderPdf(input: {
  order: ManualPaymentOrder
  generatedAt: string
}): Promise<Uint8Array> {
  const order = input.order
  const customerName = `${order.firstName} ${order.lastName}`.trim()
  const { doc, writer } = await createDocument(
    `GeneVin Manual Payment Order - ${order.orderId}`,
    input.generatedAt,
  )

  writer.heading(
    'MANUAL PAYMENT ORDER RECORD',
    'Checkout request, invoice details, payment verification and digital fulfillment status',
    date(input.generatedAt),
  )
  writer.statusStrip(
    order.paymentStatus === 'PAID' ? 'PAID' : 'PAYMENT PENDING',
    'Manual payment',
    date(order.createdAt),
  )

  writer.section('Order and Customer Details', 1)
  writer.infoGrid([
    ['GeneVin order ID', order.orderId],
    ['Checkout request ID', order.requestId],
    ['Customer name', customerName],
    ['Customer email', order.email],
    ['Phone number', order.phone],
    ['Order created', date(order.createdAt)],
    ['Last updated', date(order.updatedAt)],
    ['Currency', order.currency],
  ])

  writer.section('Vehicle and Purchased Product', 2)
  writer.infoGrid([
    ['Vehicle', order.vehicle],
    ['Vehicle identification number (VIN)', order.vin],
    ['Product', 'GeneVin Vehicle History Report'],
    ['Report ID', order.reportId],
  ])

  writer.section('Invoice and Payment Details', 3)
  writer.infoGrid([
    ['Invoice status', order.invoiceStatus],
    ['Invoice sent', date(order.invoiceSentAt)],
    ['Invoice amount', order.amount ? `${order.amount} ${order.currency}` : null],
    ['Payment method', order.paymentMethod],
    ['Payment link', order.paymentLink],
    ['Payment status', order.paymentStatus],
    ['Payment confirmed at', date(order.paidAt)],
  ])

  writer.section('Digital Fulfillment and Delivery', 4)
  writer.infoGrid([
    ['Fulfillment status', order.fulfillmentStatus],
    ['Report ID', order.reportId],
    ['Customer email status', order.emailStatus],
    ['Report email sent', date(order.emailSentAt)],
    ['Report email delivered', date(order.emailDeliveredAt)],
    ['Completed at', date(order.completedAt)],
    ['Resend email ID', order.resendEmailId],
    ['Fulfillment attempts', order.attemptCount],
  ])
  if (order.lastError) {
    writer.section('Recorded Processing Error')
    writer.paragraph(order.lastError)
  }

  writer.section('Record Notes', 5)
  writer.paragraph(
    'This document is generated from the GeneVin manual payment order record. An invoice being sent does not establish that payment was received. The payment status reflects the verification state recorded by GeneVin.',
  )
  writer.paragraph(
    'This record is not a payment processor receipt, bank statement, or independent proof of settlement. Payment confirmation is represented only when the GeneVin order record has been marked as PAID.',
  )
  writer.field('Evidence generated', date(input.generatedAt))
  writer.footer()
  return doc.save()
}

export async function createIndividualEvidencePdf(input: EvidenceInput): Promise<Uint8Array> {
  const isWhop = input.kind === 'whop'
  const isPaypal = input.kind === 'paypal'
  const order = input.order
  const manual = input.manualOrder
  const identity = isWhop || isPaypal ? order?.paymentId : manual?.vin
  const reportId = order?.reportId ?? manual?.reportId
  const email = order?.email ?? manual?.email
  const createdAt = order?.createdAt ?? manual?.createdAt
  const completedAt = order?.completedAt ?? manual?.completedAt
  const status = order?.status ?? manual?.status ?? 'Not available'
  const vin = order?.vin ?? manual?.vin
  const { doc, writer } = await createDocument(
    `${isWhop ? 'Whop Order' : isPaypal ? 'PayPal Order' : 'Manual Report'} Evidence - ${identity ?? 'record'}`,
    input.generatedAt,
  )

  writer.heading(
    'DIGITAL FULFILLMENT RECORD',
    'Transaction, customer, product and delivery evidence',
    date(input.generatedAt),
  )
  writer.statusStrip(
    isWhop || isPaypal ? safeText(status) : 'MANUAL RECORD',
    isWhop ? 'Whop digital purchase' : isPaypal ? 'PayPal digital purchase' : 'Manual report fulfillment',
    date(createdAt),
  )

  writer.section('Transaction and Customer Details', 1)
  writer.infoGrid([
    ['Customer email', email],
    ['Payment / transaction ID', order?.paymentId],
    ['Customer name', order?.buyerName ?? manual?.name],
    ['PayPal capture ID', isPaypal ? order?.paypalCaptureId : null],
    ['Vehicle', order?.vehicle],
    ['Payment amount', order?.amount ? `${order.amount}` : 'Not available in stored GeneVin order record'],
    ['Order created', date(createdAt)],
    ['Currency', order?.currency],
    ['Order completed', date(completedAt)],
    ['Payment method', order?.paymentMethod ?? (isPaypal ? 'PayPal' : 'Not available in stored GeneVin order record')],
    ['Last updated', date(order?.updatedAt ?? manual?.updatedAt)],
    ['Refund / dispute status', 'Not available in stored GeneVin order record'],
    ['Record type', isWhop ? 'Whop order' : isPaypal ? 'PayPal order' : 'Manual report'],
    ['Payment verification', 'Not independently confirmed by this GeneVin record'],
  ])

  writer.section('Purchased Digital Product', 2)
  writer.table(
    ['PRODUCT', 'VEHICLE', 'VIN', 'REPORT ID'],
    [[
      'GeneVin Vehicle History Report',
      'Vehicle details are contained in the report',
      safeText(vin),
      safeText(reportId),
    ]],
    [145, 130, 145, 91.28],
  )

  writer.section('Product Delivery', 3, 230)
  writer.infoGrid([
    ['Delivery email', email],
    ['Delivery status', order?.deliveryStatus ?? manual?.emailStatus],
    ['Email status', order?.emailStatus ?? manual?.emailStatus],
    ['Email sent', date(order?.emailSentAt)],
    ['Email delivered', date(order?.emailDeliveredAt)],
    ['Email opened', date(order?.emailOpenedAt)],
    ['Email link clicked', date(order?.emailClickedAt)],
    ['Resend email ID', order?.resendEmailId],
    ['Fulfillment attempts', order?.attemptCount],
    ['Report storage reference', reportId ? `whop-reports/${reportId}.html` : null],
  ])
  writer.paragraph('The report is delivered electronically. The stored GeneVin order record does not contain a physical shipment or tracking number.')
  writer.paragraph('Payment amount, currency, payment method and processor settlement are not inferred when they are absent from the stored order record.')

  writer.pageBreak()
  writer.heading(
    'REPORT ACTIVITY & FILE REFERENCE',
    'Recorded operational activity and report file reference events',
    date(input.generatedAt),
  )
  addActivities(writer, input.activities)

  writer.section('Report File Reference', 5)
  writer.infoGrid([
    ['Report file name', reportId ? `${reportId}.html` : null],
    ['Report storage reference', reportId ? `whop-reports/${reportId}.html` : null],
    ['File size', 'Not tracked for the stored HTML report'],
    ['Report pages', 'Not tracked for the stored HTML report'],
    ['Vehicle VIN', vin],
    ['Report run / completion', date(completedAt)],
    ['Report ID', reportId],
  ])

  writer.section('Transaction Reference', 6, 190)
  writer.table(
    ['REFERENCE', 'VALUE'],
    [
      ['Payment / transaction ID', safeText(order?.paymentId)],
      ['PayPal capture ID', safeText(isPaypal ? order?.paypalCaptureId : null)],
      ['Payment amount', safeText(order?.amount)],
      ['Currency', safeText(order?.currency)],
      ['Payment method', safeText(order?.paymentMethod ?? (isPaypal ? 'PayPal' : null))],
      ['Report ID', safeText(reportId)],
      ['Customer email', safeText(email)],
      ['GeneVin record identifier', safeText(identity)],
      ['Evidence generated', date(input.generatedAt)],
    ],
    [190, 321.28],
  )
  writer.paragraph('Evidence note: This document reflects GeneVin application storage, not a payment processor receipt, bank statement, proof of settlement, or independent confirmation of payment authorization. An email link click alone does not prove that a report loaded. A report.opened event records a successful report endpoint response; report.downloaded records a request to the report download endpoint. The source report contents are retained separately.')
  writer.footer()
  return doc.save()
}

export async function createTransactionRecapPdf(input: RecapInput): Promise<Uint8Array> {
  const { doc, writer } = await createDocument('GeneVin Full Transaction and Report Activity Recap', input.generatedAt)
  writer.heading('FULL TRANSACTION & REPORT RECAP', 'GeneVin operational records and report activity', date(input.generatedAt))
  writer.statusStrip('GENERATED', 'Full transaction recap', date(input.generatedAt))
  writer.section('Recap Summary')
  writer.infoGrid([
    ['Whop paid order records', input.orders.length],
    ['PayPal paid order records', input.paypalOrders.length],
    ['Manual report records', input.manualOrders.length],
    ['Activity events', input.activities.length],
  ])
  writer.section('Whop Paid Orders')
  if (!input.orders.length) writer.paragraph('No Whop order records found.')
  for (const order of input.orders) {
    writer.section(`Payment ${order.paymentId}`, undefined, 250)
    writer.infoGrid([
      ['Buyer email', order.email],
      ['VIN', order.vin],
      ['Report ID', order.reportId],
      ['Order status', order.status],
      ['Delivery status', order.deliveryStatus],
      ['Email status', order.emailStatus],
      ['Created', date(order.createdAt)],
      ['Completed', date(order.completedAt)],
      ['Resend email ID', order.resendEmailId],
      ['Fulfillment attempts', order.attemptCount],
      ['Amount / currency / method', 'Not available in stored order record'],
    ])
  }
  writer.section('PayPal Paid Orders', undefined, 450)
  if (!input.paypalOrders.length) writer.paragraph('No PayPal order records found.')
  for (const order of input.paypalOrders) {
    writer.section(`PayPal ${order.paymentId}`, undefined, 260)
    writer.infoGrid([
      ['Buyer email', order.email],
      ['Buyer name', order.buyerName],
      ['VIN', order.vin],
      ['Vehicle', order.vehicle],
      ['Report ID', order.reportId],
      ['Order status', order.status],
      ['Delivery status', order.deliveryStatus],
      ['Email status', order.emailStatus],
      ['Payment amount', order.amount],
      ['Currency', order.currency],
      ['Payment method', order.paymentMethod ?? 'PayPal'],
      ['PayPal capture ID', order.paypalCaptureId],
      ['Created', date(order.createdAt)],
      ['Completed', date(order.completedAt)],
      ['Resend email ID', order.resendEmailId],
      ['Fulfillment attempts', order.attemptCount],
    ])
  }
  writer.section('Manual Reports', undefined, 450)
  if (!input.manualOrders.length) writer.paragraph('No manual report records found.')
  for (const order of input.manualOrders) {
    writer.section(`Manual record ${order.vin}`, undefined, 190)
    writer.infoGrid([
      ['Customer name', order.name],
      ['Customer email', order.email],
      ['Provider', order.provider],
      ['Report ID', order.reportId],
      ['Status', order.status],
      ['Email status', order.emailStatus],
      ['Created', date(order.createdAt)],
      ['Completed', date(order.completedAt)],
    ])
  }
  writer.section(`All Report Activity Events (${input.activities.length})`)
  const sorted = [...input.activities].sort((a, b) => a.occurredAt.localeCompare(b.occurredAt))
  if (!sorted.length) writer.paragraph('No activity events found.')
  sorted.forEach((activity, index) => {
    writer.paragraph(`${index + 1}. ${date(activity.occurredAt)} | ${safeText(activity.type)} | ${safeText(activity.source)}`)
    writer.infoGrid([
      ['Payment ID', activity.paymentId],
      ['Report ID', activity.reportId],
      ['Buyer email', activity.buyerEmail],
      ['IP / country', `${safeText(activity.ipAddress)} / ${safeText(activity.country)}`],
      ['Resend email ID', activity.resendEmailId],
      ['Details', activity.detail],
      ['User agent', activity.userAgent],
    ])
  })
  writer.paragraph('Evidence limitations: This recap summarizes GeneVin records only. It does not independently verify payment authorization, settlement, refunds, or chargebacks. Missing amount, currency, and payment method are not inferred.')
  writer.footer()
  return doc.save()
}










