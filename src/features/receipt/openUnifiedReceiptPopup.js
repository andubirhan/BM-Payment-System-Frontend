import { receiptTemplateAPI, transactionAPI } from '@/lib/api'
import { formatCurrency, formatDateTime, getStatusLabel } from '@/lib/format'

function finiteAmount(value) {
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : 0
}

function normalizeReceipt({ transaction, payment, businessTransactionType }) {
  const type = String(
    transaction?.businessTransactionType
    || transaction?.transactionType
    || businessTransactionType
    || 'SALE',
  ).toUpperCase()
  const isPurchase = type === 'PURCHASE'
  const lineItems = transaction?.lineItems?.length ? transaction.lineItems : payment?.lineItems?.length ? payment.lineItems : []
  const paymentTenders = transaction?.paymentTenders?.length ? transaction.paymentTenders : payment?.paymentTenders?.length ? payment.paymentTenders : []
  return {
    type,
    isPurchase,
    lineItems,
    paymentTenders,
    partyName: transaction?.customerName || transaction?.vendorName || payment?.customerName || payment?.vendor?.name || payment?.customer?.name || (isPurchase ? 'Vendor' : 'Customer'),
    partyTin: transaction?.customerTin || transaction?.tin || payment?.customerTin || payment?.tin || payment?.vendor?.tin || payment?.customer?.tin || '',
    currencyCode: transaction?.currencyCode || payment?.currencyCode || 'ETB',
    netAmount: transaction?.netAmount ?? payment?.netAmount ?? 0,
    grossAmount: transaction?.grossAmount ?? payment?.grossAmount ?? transaction?.netAmount ?? payment?.netAmount ?? 0,
    vatAmount: transaction?.vatAmount ?? transaction?.totalVat ?? payment?.vatAmount ?? payment?.totalVat ?? 0,
    serviceFeeAmount: transaction?.serviceFeeAmount ?? payment?.serviceFeeAmount ?? 0,
    withholdingVatAmount: transaction?.withholdingVatAmount ?? payment?.withholdingVatAmount ?? 0,
    transactionId: transaction?.transactionId || '',
    befaPaymentId: transaction?.befaPaymentId || payment?.befaPaymentId || '',
    bankTransactionId: transaction?.bankTransactionId || payment?.bankTransactionId || '',
    status: transaction?.status || '',
    createdAt: transaction?.createdAt || payment?.createdAt || '',
    company: payment?.financeCompany || payment?.company || 'BM Technology PLC',
    receiptPrintCount: transaction?.receiptPrintCount ?? payment?.receiptPrintCount ?? 0,
  }
}

function itemRows(receipt) {
  return receipt.lineItems.map((item, index) => ({
    key: `${item?.itemCode || item?.item_code || 'item'}-${index}`,
    code: item?.itemCode || item?.item_code || item?.item?.item_id || 'MISC',
    name: item?.itemName || item?.item_name || item?.item?.name || item?.description || 'Payment item',
    quantity: finiteAmount(item?.quantity),
    unitPrice: finiteAmount(item?.unitPrice ?? item?.unit_price ?? item?.price),
    amount: finiteAmount(item?.lineNetAmount ?? item?.line_net_amount)
      || finiteAmount(item?.unitPrice ?? item?.unit_price ?? item?.price) * finiteAmount(item?.quantity),
  }))
}

function tenderRows(receipt) {
  return receipt.paymentTenders.map((tender, index) => ({
    key: `${tender?.paymentMethod || tender?.payment_method || 'tender'}-${index}`,
    method: tender?.paymentMethod || tender?.payment_method || 'UNKNOWN',
    provider: tender?.paymentProvider || tender?.payment_provider || '',
    amount: finiteAmount(tender?.amountApplied ?? tender?.amount_tendered ?? tender?.amountTendered),
  }))
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;')
}

function buildReceiptHtml(receipt, items, tenders, template) {
  const itemHtml = items.map((item) => `
    <tr>
      <td><strong>${escapeHtml(item.name)}</strong><br><small>${escapeHtml(item.code)}</small></td>
      <td class="text-right">${item.quantity}</td>
      <td class="text-right">${formatCurrency(item.unitPrice, receipt.currencyCode)}</td>
      <td class="text-right">${formatCurrency(item.amount, receipt.currencyCode)}</td>
    </tr>`).join('')
  const tenderHtml = tenders.map((tender) => `
    <div class="tender-row"><span>${escapeHtml(tender.method)}${tender.provider ? ` · ${escapeHtml(tender.provider)}` : ''}</span><strong>${formatCurrency(tender.amount, receipt.currencyCode)}</strong></div>`
  ).join('')
  const transactionIdForJs = JSON.stringify(receipt.transactionId)
  const printOnclick = `window.opener && window.opener.postMessage({type:"POS_RECEIPT_PRINT",transactionId:${transactionIdForJs}}, window.location.origin); window.print()`
  const DEFAULT_FIELD_IDS = [
    'company','transactionId','befaReference','bankReference','date','status','party','tin',
    'lineItems','invoiceTotal','vat','withholding','serviceFee','amountDue','paymentMethods','printCount',
  ]
  const fields = template?.fields?.length
    ? template.fields.filter((field) => field.enabled !== false)
    : DEFAULT_FIELD_IDS.map((id) => ({ id, enabled: true }))
  const enabled = new Set(fields.map((field) => field.id))
  const customText = fields.find((field) => field.id === 'customText')?.customText || 'Thank you for your payment.'
  const metaMap = {
    transactionId: `<div><span class="muted small">Transaction ID</span><p>${escapeHtml(receipt.transactionId || '-')}</p></div>`,
    befaReference: `<div><span class="muted small">BEFA reference</span><p>${escapeHtml(receipt.befaPaymentId || '-')}</p></div>`,
    bankReference: `<div><span class="muted small">Bank reference</span><p>${escapeHtml(receipt.bankTransactionId || '-')}</p></div>`,
    date: `<div><span class="muted small">Date</span><p>${escapeHtml(formatDateTime(receipt.createdAt))}</p></div>`,
    status: `<div><span class="muted small">Status</span><p>${escapeHtml(getStatusLabel(receipt.status))}</p></div>`,
    party: `<div><span class="muted small">${receipt.isPurchase ? 'Vendor' : 'Customer'}</span><p>${escapeHtml(receipt.partyName)}</p></div>`,
    tin: `<div><span class="muted small">TIN</span><p>${escapeHtml(receipt.partyTin || '-')}</p></div>`,
    printCount: `<div><span class="muted small">Print/reprint count</span><p>${receipt.receiptPrintCount}</p></div>`,
  }
  const totalMap = {
    invoiceTotal: `<div><span>Invoice total</span><strong>${formatCurrency(receipt.grossAmount, receipt.currencyCode)}</strong></div>`,
    vat: `<div><span>VAT</span><strong>${formatCurrency(receipt.vatAmount, receipt.currencyCode)}</strong></div>`,
    withholding: finiteAmount(receipt.withholdingVatAmount) > 0
      ? `<div><span>Withholding VAT</span><strong>-${formatCurrency(receipt.withholdingVatAmount, receipt.currencyCode)}</strong></div>`
      : '',
    serviceFee: `<div><span>Service fee</span><strong>${formatCurrency(receipt.serviceFeeAmount, receipt.currencyCode)}</strong></div>`,
    amountDue: `<div class="due"><span>Amount due / paid</span><strong>${formatCurrency(receipt.netAmount, receipt.currencyCode)}</strong></div>`,
  }
  const metaItems = fields.filter((field) => metaMap[field.id]).map((field) => metaMap[field.id]).join('')
  const totalItems = fields.filter((field) => totalMap[field.id]).map((field) => totalMap[field.id]).join('')
  const lineItemsHtml = enabled.has('lineItems') && items.length
    ? `<table><thead><tr><th>Item</th><th class="text-right">Qty</th><th class="text-right">Unit</th><th class="text-right">Amount</th></tr></thead><tbody>${itemHtml}</tbody></table>`
    : ''
  const paymentHtml = enabled.has('paymentMethods') && tenders.length
    ? `<div class="payment-methods"><strong>Payment methods</strong>${tenderHtml}</div>`
    : ''
  const customHtml = enabled.has('customText')
    ? `<div class="center muted small" style="margin-top:24px">${escapeHtml(customText)}</div>`
    : ''
  const dividerHtml = enabled.has('divider') ? '<hr>' : ''
  const spacerHtml = enabled.has('spacer') ? '<div style="height:24px"></div>' : ''
  const logoHtml = enabled.has('logo') ? '<div class="center muted small">[Company logo]</div>' : ''
  const companyHtml = enabled.has('company')
    ? `<div class="title">${escapeHtml(receipt.company)}</div>`
    : ''
  let metaInserted = false
  let totalInserted = false
  let headerInserted = false
  const orderedHtml = fields.map((field) => {
    if (field.id === 'company') {
      headerInserted = true
      return `<div class="center">${companyHtml}<div class="muted">Payment Receipt</div><div class="accent">${receipt.isPurchase ? 'Purchase' : 'Sale'} payment</div></div>`
    }
    if (metaMap[field.id]) {
      if (metaInserted) return ''
      metaInserted = true
      return metaItems ? `<div class="meta">${metaItems}</div>` : ''
    }
    if (totalMap[field.id]) {
      if (totalInserted) return ''
      totalInserted = true
      return totalItems ? `<div class="totals">${totalItems}</div>` : ''
    }
    if (field.id === 'lineItems') return lineItemsHtml
    if (field.id === 'paymentMethods') return paymentHtml
    if (field.id === 'customText') return customHtml
    if (field.id === 'divider') return dividerHtml
    if (field.id === 'spacer') return spacerHtml
    if (field.id === 'logo') return logoHtml
    return ''
  }).join('')
  const headerFallback = headerInserted
    ? ''
    : `<div class="center"><div class="muted">Payment Receipt</div><div class="accent">${receipt.isPurchase ? 'Purchase' : 'Sale'} payment</div></div>`
  return `<!doctype html><html><head><meta charset="utf-8"><title>Payment receipt</title><style>
    @page { size: A4 portrait; margin: 10mm; }
    body { margin: 0; color: #111; font-family: Arial, sans-serif; }
    .receipt { max-width: 760px; margin: 0 auto; padding: 24px; }
    .center { text-align: center; }
    .muted { color: #6b7280; }
    .small { font-size: 12px; }
    .title { font-size: 20px; font-weight: 700; }
    .accent { color: #9B2635; text-transform: uppercase; letter-spacing: .08em; font-size: 12px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; border-top: 1px solid #d1d5db; border-bottom: 1px solid #d1d5db; padding: 16px 0; margin-top: 24px; }
    .meta p { margin: 4px 0 0; font-weight: 600; word-break: break-all; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th { color: #6b7280; border-bottom: 1px solid #d1d5db; padding: 8px 4px; text-align: left; }
    td { border-bottom: 1px solid #e5e7eb; padding: 8px 4px; }
    .text-right { text-align: right; }
    .totals { width: 320px; margin-left: auto; margin-top: 24px; font-size: 14px; }
    .totals div, .tender-row { display: flex; justify-content: space-between; gap: 16px; margin-top: 8px; }
    .totals .due { border-top: 1px solid #d1d5db; padding-top: 8px; font-size: 16px; }
    .payment-methods { border-top: 1px solid #d1d5db; margin-top: 24px; padding-top: 16px; font-size: 14px; }
    .actions { display: flex; justify-content: flex-end; gap: 12px; margin-top: 24px; }
    button { border: 0; border-radius: 6px; padding: 10px 16px; font-weight: 600; cursor: pointer; }
    .print-btn { background: #9B2635; color: #fff; }
    .done-btn { border: 1px solid #d1d5db; background: #fff; color: #374151; }
    tr, .totals, .payment-methods { break-inside: avoid; page-break-inside: avoid; }
    @media print { .actions { display: none !important; } }
  </style></head><body><div class="receipt">
    ${headerFallback}
    ${orderedHtml}
    <div class="actions">
      <button class="done-btn" onclick="window.close()">Done</button>
      <button class="print-btn" onclick='${printOnclick}'>Print receipt</button>
    </div>
  </div></body></html>`
}

let printListenerInstalled = false
function ensurePrintListener() {
  if (printListenerInstalled || typeof window === 'undefined') return
  window.addEventListener('message', async (event) => {
    if (event.origin !== window.location.origin || event.data?.type !== 'POS_RECEIPT_PRINT') return
    const transactionId = String(event.data?.transactionId || '')
    if (!transactionId) return
    try {
      await transactionAPI.recordReceiptPrint(transactionId)
    } catch {
      // The API interceptor reports the count-save error; printing continues.
    }
  })
  printListenerInstalled = true
}

export function openReceiptPopupWindow() {
  if (typeof window === 'undefined') return null
  ensurePrintListener()
  return window.open('', 'receipt-print', 'width=900,height=700,scrollbars=yes,resizable=yes')
}

export async function openUnifiedReceiptPopup({
  transaction,
  payment,
  businessTransactionType,
  popup,
  onPopupClose,
  autoPrint = false,
}) {
  const receipt = normalizeReceipt({ transaction, payment, businessTransactionType })
  const popupWindow = popup || openReceiptPopupWindow()
  if (!popupWindow) return false
  const items = itemRows(receipt)
  const tenders = tenderRows(receipt)
  let template = null
  try {
    const response = await receiptTemplateAPI.get()
    template = response.data?.template ? JSON.parse(response.data.template) : null
  } catch {
    template = null
  }
  popupWindow.document.open()
  popupWindow.document.write(buildReceiptHtml(receipt, items, tenders, template))
  popupWindow.document.close()
  popupWindow.focus()
  popupWindow.onbeforeunload = () => onPopupClose?.()
  popupWindow.onafterprint = () => popupWindow.close()
  if (autoPrint) {
    if (receipt.transactionId) {
      transactionAPI.recordReceiptPrint(receipt.transactionId).catch(() => {
        // The API interceptor reports the count-save error; printing continues.
      })
    }
    popupWindow.print()
  }
  return true
}
