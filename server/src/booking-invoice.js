import PDFDocument from 'pdfkit'
import { brand } from './config.js'

const money = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const formatAmount = (paise) => 'INR ' + money.format(paise / 100)
const formatDate = (date) => date.toISOString().slice(0, 10)

export function invoicePaymentLines(invoice, payment) {
  if (payment?.status === 'refund_pending')
    return ['Payment status: Refund pending']
  if (payment?.status === 'refunded') return ['Payment status: Refunded']
  const paid = payment?.status === 'paid' ? payment.amountPaise : 0
  const balance = Math.max(0, invoice.totalPaise - paid)
  return [
    'Payment status: ' +
      (balance === 0
        ? 'Paid in full'
        : paid > 0
          ? 'Partially paid'
          : 'Payment due'),
    'Amount paid: ' + formatAmount(paid),
    'Balance due: ' + formatAmount(balance),
  ]
}

export function bookingInvoicePdf(bookingId, recipient, invoice, paymentLines) {
  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({
      margin: 50,
      info: { Title: 'Booking invoice ' + bookingId },
    })
    const chunks = []
    pdf.on('data', (chunk) => chunks.push(chunk))
    pdf.once('error', reject)
    pdf.once('end', () => resolve(Buffer.concat(chunks)))

    pdf
      .fillColor('#26483c')
      .fontSize(20)
      .text(brand + ' booking invoice')
    pdf.moveDown().fillColor('#222222').fontSize(11)
    pdf.text('Booking reference: ' + bookingId)
    pdf.text('Customer: ' + invoice.customer)
    pdf.text('Email: ' + recipient)
    pdf.moveDown()
    pdf.text('Branch: ' + invoice.branch)
    if (invoice.address) pdf.text('Address: ' + invoice.address)
    pdf.text('Room: ' + invoice.room + ' | Bed: ' + invoice.bed)
    pdf.text('Move-in: ' + formatDate(invoice.start))
    pdf.text('Move-out: ' + formatDate(invoice.end))
    pdf.text('Stay duration: ' + invoice.duration)
    pdf.moveDown()
    pdf.text('Initial rent charge: ' + formatAmount(invoice.rentPaise))
    pdf.text('Security deposit: ' + formatAmount(invoice.depositPaise))
    pdf.text('Fees: ' + formatAmount(invoice.feePaise))
    pdf
      .font('Helvetica-Bold')
      .text('Initial booking total: ' + formatAmount(invoice.totalPaise))
    pdf.font('Helvetica').moveDown()
    for (const line of paymentLines) pdf.text(line)
    pdf.end()
  })
}
