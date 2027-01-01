import { Printer, X } from 'lucide-react'
import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import { formatCurrency, formatDateTime, getStatusLabel } from '@/lib/format'
import { transactionAPI } from '@/lib/api'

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
  const lineItems = transaction?.lineItems?.length
    ? transaction.lineItems
    : payment?.lineItems?.length
      ? payment.lineItems
      : []
  const paymentTenders = transaction?.paymentTenders?.length
    ? transaction.paymentTenders
    : payment?.paymentTenders?.length
      ? payment.paymentTenders
      : []
  const partyName = transaction?.customerName
    || transaction?.vendorName
    || payment?.customerName
    || payment?.vendor?.name
    || payment?.customer?.name
    || (isPurchase ? 'Vendor' : 'Customer')
  const partyTin = transaction?.customerTin
    || transaction?.tin
    || payment?.customerTin
    || payment?.tin
    || payment?.vendor?.tin
    || payment?.customer?.tin
    || ''
  const currencyCode = transaction?.currencyCode || payment?.currencyCode || 'ETB'
  const netAmount = transaction?.netAmount ?? payment?.netAmount ?? 0
  const grossAmount = transaction?.grossAmount ?? payment?.grossAmount ?? netAmount
  const vatAmount = transaction?.vatAmount ?? transaction?.totalVat ?? payment?.vatAmount ?? payment?.totalVat ?? 0
  const serviceFeeAmount = transaction?.serviceFeeAmount ?? payment?.serviceFeeAmount ?? 0
  const withholdingVatAmount = transaction?.withholdingVatAmount ?? payment?.withholdingVatAmount ?? 0

  return {
    type,
    isPurchase,
    lineItems,
    paymentTenders,
    partyName,
    partyTin,
    currencyCode,
    netAmount,
    grossAmount,
    vatAmount,
    serviceFeeAmount,
    withholdingVatAmount,
    receiptPrintCount: transaction?.receiptPrintCount ?? payment?.receiptPrintCount ?? 0,
    transactionId: transaction?.transactionId || '',
    befaPaymentId: transaction?.befaPaymentId || payment?.befaPaymentId || '',
    bankTransactionId: transaction?.bankTransactionId || payment?.bankTransactionId || '',
    status: transaction?.status || '',
    createdAt: transaction?.createdAt || payment?.createdAt || '',
    company: payment?.financeCompany || payment?.company || 'BM Technology PLC',
  }
}

export default function UnifiedReceiptModal({
  open,
  onClose,
  transaction,
  payment,
  businessTransactionType,
}) {
  const receipt = normalizeReceipt({ transaction, payment, businessTransactionType })
  const receiptRef = useRef(null)
  const [printCount, setPrintCount] = useState(receipt.receiptPrintCount)
  const [countError, setCountError] = useState('')
  useEffect(() => {
    setPrintCount(receipt.receiptPrintCount)
  }, [receipt.receiptPrintCount])
  if (!open) return null
  const itemRows = receipt.lineItems.map((item, index) => ({
    key: `${item?.itemCode || item?.item_code || 'item'}-${index}`,
    code: item?.itemCode || item?.item_code || item?.item?.item_id || 'MISC',
    name: item?.itemName || item?.item_name || item?.item?.name || item?.description || 'Payment item',
    quantity: finiteAmount(item?.quantity),
    unitPrice: finiteAmount(item?.unitPrice ?? item?.unit_price ?? item?.price),
    amount: finiteAmount(item?.lineNetAmount ?? item?.line_net_amount)
      || finiteAmount(item?.unitPrice ?? item?.unit_price ?? item?.price) * finiteAmount(item?.quantity),
  }))
  const tenderRows = receipt.paymentTenders.map((tender, index) => ({
    key: `${tender?.paymentMethod || tender?.payment_method || 'tender'}-${index}`,
    method: tender?.paymentMethod || tender?.payment_method || 'UNKNOWN',
    provider: tender?.paymentProvider || tender?.payment_provider || '',
    amount: finiteAmount(tender?.amountApplied ?? tender?.amount_tendered ?? tender?.amountTendered),
  }))

  const printReceipt = async () => {
    setCountError('')
    const popup = window.open('', 'receipt-print', 'width=900,height=700,scrollbars=yes,resizable=yes')
    if (!popup) {
      setCountError('The browser blocked the receipt popup. Allow popups and try again.')
      return
    }
    if (!receipt.transactionId) {
      setCountError('Receipt print count could not be saved because the transaction ID is missing.')
    } else {
      try {
        const response = await transactionAPI.recordReceiptPrint(receipt.transactionId)
        const nextCount = response.data?.receiptPrintCount ?? printCount + 1
        setPrintCount(nextCount)
        const countLabel = receiptRef.current?.querySelector('[data-print-count]')
        if (countLabel) countLabel.textContent = `Print/reprint count: ${nextCount}`
      } catch {
        setCountError('Receipt print count could not be saved. The receipt will still print.')
      }
    }

    const clone = receiptRef.current?.cloneNode(true)
    if (!clone) {
      popup.close()
      setCountError('The receipt could not be prepared for printing.')
      return
    }
    clone.querySelectorAll('.receipt-no-print').forEach((element) => element.remove())
    const stylesheetLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map((link) => `<link rel="stylesheet" href="${link.href}">`)
      .join('')
    popup.document.open()
    popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Payment receipt</title>${stylesheetLinks}<style>
      @page { size: A4 portrait; margin: 10mm; }
      body { margin: 0; color: #111; font-family: Arial, sans-serif; }
      .unified-receipt-print {
        width: 100% !important;
        max-width: none !important;
        max-height: none !important;
        overflow: visible !important;
        border: 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }
      table { width: 100%; border-collapse: collapse; }
      th, td { padding: 8px 4px; }
      tr { break-inside: avoid; page-break-inside: avoid; }
      .receipt-totals, .receipt-payment-methods { break-inside: avoid; page-break-inside: avoid; }
      .text-gray-500 { color: #6b7280; }
      .font-semibold { font-weight: 600; }
      .font-medium { font-weight: 500; }
      .text-right { text-align: right; }
      .text-center { text-align: center; }
      .border-b { border-bottom: 1px solid #d1d5db; }
      .border-t { border-top: 1px solid #d1d5db; }
      .break-all { word-break: break-all; }
    </style></head><body>${clone.outerHTML}</body></html>`)
    popup.document.close()
    popup.focus()
    popup.onafterprint = () => popup.close()
    popup.print()
    setTimeout(() => {
      if (!popup.closed) popup.close()
    }, 1000)
  }

  return createPortal(
    <>
      <div className="unified-receipt-portal fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
        <div ref={receiptRef} className="unified-receipt-print max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white shadow-2xl">
          <div className="receipt-no-print flex items-center justify-between border-b border-gray-200 px-5 py-4">
            <h2 className="text-lg font-semibold text-gray-900">Payment receipt</h2>
            <button type="button" onClick={onClose} aria-label="Close receipt" className="rounded p-2 text-gray-500 hover:bg-gray-100">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="p-6 text-gray-900 sm:p-8">
            <div className="text-center">
              <p className="text-lg font-bold">{receipt.company}</p>
              <p className="mt-1 text-sm text-gray-500">Payment Receipt</p>
              <p className="mt-1 text-xs uppercase tracking-wide text-[#9B2635]">
                {receipt.isPurchase ? 'Purchase' : 'Sale'} payment
              </p>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3 border-y border-gray-200 py-4 text-sm sm:grid-cols-2">
              <div><span className="text-gray-500">Transaction ID</span><p className="font-semibold break-all">{receipt.transactionId || '-'}</p></div>
              <div><span className="text-gray-500">Status</span><p className="font-semibold">{getStatusLabel(receipt.status)}</p></div>
              <div><span className="text-gray-500">BEFA reference</span><p className="font-semibold break-all">{receipt.befaPaymentId || '-'}</p></div>
              <div><span className="text-gray-500">Bank reference</span><p className="font-semibold break-all">{receipt.bankTransactionId || '-'}</p></div>
              <div><span className="text-gray-500">{receipt.isPurchase ? 'Vendor' : 'Customer'}</span><p className="font-semibold">{receipt.partyName}</p></div>
              <div><span className="text-gray-500">TIN</span><p className="font-semibold">{receipt.partyTin || '-'}</p></div>
              <div className="sm:col-span-2"><span className="text-gray-500">Date</span><p className="font-semibold">{formatDateTime(receipt.createdAt)}</p></div>
            </div>

            {itemRows.length > 0 && (
              <div className="mt-6 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-gray-300 text-gray-500">
                    <tr><th className="py-2">Item</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit</th><th className="py-2 text-right">Amount</th></tr>
                  </thead>
                  <tbody>
                    {itemRows.map((item) => (
                      <tr key={item.key} className="border-b border-gray-100">
                        <td className="py-2"><span className="font-medium">{item.name}</span><span className="block text-xs text-gray-500">{item.code}</span></td>
                        <td className="py-2 text-right">{item.quantity}</td>
                        <td className="py-2 text-right">{formatCurrency(item.unitPrice, receipt.currencyCode)}</td>
                        <td className="py-2 text-right">{formatCurrency(item.amount, receipt.currencyCode)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="receipt-totals mt-6 ml-auto max-w-sm space-y-2 text-sm">
              <div className="flex justify-between"><span>Invoice total</span><strong>{formatCurrency(receipt.grossAmount, receipt.currencyCode)}</strong></div>
              <div className="flex justify-between"><span>VAT</span><strong>{formatCurrency(receipt.vatAmount, receipt.currencyCode)}</strong></div>
              <div className="flex justify-between"><span>Service fee</span><strong>{formatCurrency(receipt.serviceFeeAmount, receipt.currencyCode)}</strong></div>
              {finiteAmount(receipt.withholdingVatAmount) > 0 && (
                <div className="flex justify-between"><span>Withholding VAT</span><strong>-{formatCurrency(receipt.withholdingVatAmount, receipt.currencyCode)}</strong></div>
              )}
              <div className="flex justify-between border-t border-gray-300 pt-2 text-base"><span>Amount due / paid</span><strong>{formatCurrency(receipt.netAmount, receipt.currencyCode)}</strong></div>
            </div>

            {tenderRows.length > 0 && (
              <div className="receipt-payment-methods mt-6 border-t border-gray-200 pt-4 text-sm">
                <p className="font-semibold">Payment methods</p>
                {tenderRows.map((tender) => (
                  <div key={tender.key} className="mt-2 flex justify-between gap-4">
                    <span>{tender.method}{tender.provider ? ` · ${tender.provider}` : ''}</span>
                    <strong>{formatCurrency(tender.amount, receipt.currencyCode)}</strong>
                  </div>
                ))}
              </div>
            )}

            <p className="mt-8 text-center text-xs text-gray-500">Thank you for your payment.</p>
            <p data-print-count className="mt-2 text-center text-xs text-gray-500">Print/reprint count: {printCount}</p>
          </div>

          <div className="receipt-no-print flex justify-end gap-3 border-t border-gray-200 px-5 py-4">
            <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Done</button>
            <button type="button" onClick={printReceipt} className="inline-flex items-center gap-2 rounded-lg bg-[#9B2635] px-4 py-2 text-sm font-medium text-white hover:bg-[#7D1E2A]">
              <Printer className="h-4 w-4" /> Print receipt
            </button>
            {countError && <p className="text-xs text-red-700" role="alert">{countError}</p>}
          </div>
        </div>
      </div>
    </>,
    document.body,
  )
}
