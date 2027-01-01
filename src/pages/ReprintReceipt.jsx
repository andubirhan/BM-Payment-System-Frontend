import { useState } from 'react'
import { Printer, Search as SearchIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { openReceiptPopupWindow, openUnifiedReceiptPopup } from '@/features/receipt/openUnifiedReceiptPopup'
import ErrorNotice from '@/components/ErrorNotice'
import { searchAPI, transactionAPI } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/apiError'
import { formatCurrency, getStatusClasses, getStatusLabel } from '@/lib/format'

const INITIAL_FILTERS = {
  transactionId: '',
  befaPaymentId: '',
  bankTransactionId: '',
  customerName: '',
  amount: '',
  date: '',
}

const COMPLETED_STATUSES = ['SETTLED', 'COMPLETED', 'SUCCESS', 'PAID']

function completedSaleOrPurchase(record) {
  const type = String(record?.businessTransactionType || record?.transactionType || '').toUpperCase()
  const status = String(record?.status || '').toUpperCase()
  return ['SALE', 'PURCHASE'].includes(type) && COMPLETED_STATUSES.includes(status)
}

export default function ReprintReceipt() {
  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const updateFilter = (key, value) => setFilters((current) => ({ ...current, [key]: value }))

  const handleSearch = async (event) => {
    event.preventDefault()
    const params = {
      transactionId: filters.transactionId.trim() || undefined,
      befaPaymentId: filters.befaPaymentId.trim() || undefined,
      bankTransactionId: filters.bankTransactionId.trim() || undefined,
      customerName: filters.customerName.trim() || undefined,
      amount: filters.amount.trim().replace(/,/g, '') || undefined,
      date: filters.date.trim() || undefined,
      page: 0,
      size: 100,
    }
    if (!Object.values(params).some((value) => value !== undefined && value !== 0 && value !== 100)) {
      setError('Enter at least one receipt search value.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const response = await searchAPI.transactions(params)
      const records = response.data?.content || response.data || []
      setResults(records.filter(completedSaleOrPurchase))
      if (records.filter(completedSaleOrPurchase).length === 0) {
        setError('No completed sale or purchase receipt matches the search.')
      }
    } catch (requestError) {
      setResults([])
      setError(getApiErrorMessage(requestError, 'Unable to search receipts.'))
    } finally {
      setLoading(false)
    }
  }

  const openReceipt = async (record) => {
    const popup = openReceiptPopupWindow()
    setError('')
    let countError = ''
    try {
      await transactionAPI.recordReceiptPrint(record.transactionId)
    } catch {
      countError = 'Reprint request count could not be saved.'
    }
    try {
      const response = await transactionAPI.getById(record.transactionId)
      const transaction = response.data?.body ?? response.data?.data ?? response.data
      const opened = openUnifiedReceiptPopup({
        popup,
        transaction,
        businessTransactionType: record.businessTransactionType || record.transactionType,
      })
      if (!opened) setError('The browser blocked the receipt popup. Allow popups and try again.')
      if (countError) setError(countError)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to load the receipt transaction.'))
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Reprint receipt</h1>
        <p className="mt-1 text-gray-600">Search completed sale or purchase transactions and print the receipt again.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><SearchIcon className="h-5 w-5" />Find a receipt</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSearch} className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Field label="Transaction ID"><Input value={filters.transactionId} onChange={(event) => updateFilter('transactionId', event.target.value)} placeholder="Partial transaction ID" /></Field>
            <Field label="BEFA reference"><Input value={filters.befaPaymentId} onChange={(event) => updateFilter('befaPaymentId', event.target.value)} placeholder="Partial BEFA reference" /></Field>
            <Field label="Bank transaction ID"><Input value={filters.bankTransactionId} onChange={(event) => updateFilter('bankTransactionId', event.target.value)} placeholder="Partial bank reference" /></Field>
            <Field label="Customer / vendor name"><Input value={filters.customerName} onChange={(event) => updateFilter('customerName', event.target.value)} placeholder="Partial name" /></Field>
            <Field label="Amount"><Input value={filters.amount} onChange={(event) => updateFilter('amount', event.target.value)} placeholder="e.g. 338723 or 5338723.20" /></Field>
            <Field label="Date"><Input value={filters.date} onChange={(event) => updateFilter('date', event.target.value)} placeholder="e.g. 2026-12-25" /></Field>
            <div className="md:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={loading}>{loading ? 'Searching...' : 'Search receipts'}</Button>
            </div>
          </form>
          <ErrorNotice message={error} />
        </CardContent>
      </Card>

      {results.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Matching receipts ({results.length})</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-gray-200 text-gray-500"><tr><th className="py-2">Transaction ID</th><th className="py-2">Type</th><th className="py-2">Customer / vendor</th><th className="py-2 text-right">Amount</th><th className="py-2">Status</th><th className="py-2">Date</th><th className="py-2 text-right">Action</th></tr></thead>
              <tbody>
                {results.map((record) => (
                  <tr key={record.transactionId} className="border-b border-gray-100">
                    <td className="py-3 font-medium">{record.transactionId}</td>
                    <td className="py-3">{record.businessTransactionType || record.transactionType}</td>
                    <td className="py-3">{record.customerName || '-'}</td>
                    <td className="py-3 text-right">{formatCurrency(record.netAmount, record.currencyCode)}</td>
                    <td className="py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${getStatusClasses(record.status)}`}>{getStatusLabel(record.status)}</span></td>
                    <td className="py-3">{record.createdAt ? new Date(record.createdAt).toLocaleString() : '-'}</td>
                    <td className="py-3 text-right"><Button type="button" variant="outline" size="sm" onClick={() => openReceipt(record)}><Printer className="mr-2 h-4 w-4" />Reprint</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

    </div>
  )
}

function Field({ label, children }) {
  return <div className="space-y-1.5"><label className="block text-sm font-medium text-gray-700">{label}{children}</label></div>
}
