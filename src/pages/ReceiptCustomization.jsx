import { useEffect, useMemo, useRef, useState } from 'react'
import { GripVertical, Plus, Trash2 } from 'lucide-react'
import { paymentPageFields } from 'virtual:payment-page-fields'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import ErrorNotice from '@/components/ErrorNotice'
import { receiptTemplateAPI } from '@/lib/api'
import { getApiErrorMessage } from '@/lib/apiError'

const BASE_FIELDS = [
  { id:'company', label:'Company name', type:'field' },
  { id:'transactionId', label:'Transaction ID', type:'field' },
  { id:'befaReference', label:'BEFA reference', type:'field' },
  { id:'bankReference', label:'Bank reference', type:'field' },
  { id:'date', label:'Date / time', type:'field' },
  { id:'status', label:'Status', type:'field' },
  { id:'party', label:'Customer / vendor', type:'field' },
  { id:'tin', label:'TIN', type:'field' },
  { id:'lineItems', label:'Line items', type:'field' },
  { id:'invoiceTotal', label:'Invoice total', type:'field' },
  { id:'vat', label:'VAT', type:'field' },
  { id:'withholding', label:'Withholding VAT', type:'field' },
  { id:'serviceFee', label:'Service fee', type:'field' },
  { id:'amountDue', label:'Amount due / paid', type:'field' },
  { id:'paymentMethods', label:'Payment methods', type:'field' },
  { id:'printCount', label:'Print/reprint count', type:'field' },
  { id:'customText', label:'Custom text', type:'customText' },
  { id:'divider', label:'Divider', type:'divider' },
  { id:'spacer', label:'Spacer', type:'spacer' },
  { id:'logo', label:'Logo', type:'logo' },
]

const DEFAULT_ADDED = [
  'company','transactionId','befaReference','date','party','lineItems','invoiceTotal','vat','serviceFee','amountDue','paymentMethods','customText','divider'
]

function defaultTemplate() {
  return {
    fields: DEFAULT_ADDED.map((id) => ({
      id,
      enabled: true,
      customText: id === 'customText' ? 'Thank you for your payment.' : '',
    })),
    layout: { rows: [{ id: 'row-1', columns: [[], []] }] },
  }
}

function normalizeTemplate(value) {
  if (!value?.fields?.length) return defaultTemplate()
  return {
    fields: value.fields.map((field) => ({ ...field, enabled: field.enabled !== false })),
    layout: value.layout?.rows?.length
      ? value.layout
      : { rows: [{ id: 'row-1', columns: [[], []] }] },
  }
}

const PREVIEW_META = {
  transactionId: ['Transaction ID', 'TXN-20261225-101534-cd3162c8'],
  befaReference: ['BEFA reference', 'BILL/2026/12/16/000002'],
  bankReference: ['Bank reference', 'BANK-TXN-20261225-101535-4'],
  date: ['Date / time', 'Dec 25, 2026 10:15'],
  status: ['Status', 'Settled'],
  party: ['Customer / vendor', 'BAMACO PLC'],
  tin: ['TIN', '1760279910'],
  printCount: ['Print/reprint count', '0'],
}

const PREVIEW_TOTALS = {
  invoiceTotal: ['Invoice total', 'ETB 5,449,946.60'],
  vat: ['VAT', 'ETB 0.00'],
  withholding: ['Withholding VAT', '-ETB 111,223.40'],
  serviceFee: ['Service fee', 'ETB 0.00'],
  amountDue: ['Amount due / paid', 'ETB 5,338,723.20'],
}

function ReceiptPreview({ template, fieldLabel }) {
  const fields = template.fields.filter((field) => field.enabled)
  const metaIds = new Set(Object.keys(PREVIEW_META))
  const totalIds = new Set(Object.keys(PREVIEW_TOTALS))
  const metaItems = fields.filter((field) => metaIds.has(field.id))
  const totalItems = fields.filter((field) => totalIds.has(field.id))
  let metaInserted = false
  let totalInserted = false
  let headerInserted = false
  const ordered = fields.map((field) => {
    if (field.id === 'company') {
      headerInserted = true
      return (
        <div key="header" className="text-center">
          <p className="text-xl font-bold">BM Technology PLC</p>
          <p className="mt-1 text-sm text-gray-500">Payment Receipt</p>
          <p className="mt-1 text-xs uppercase tracking-wide text-[#9B2635]">Sale / Purchase payment</p>
        </div>
      )
    }
    if (metaIds.has(field.id)) {
      if (metaInserted) return null
      metaInserted = true
      return (
        <div key="meta" className="mt-6 grid grid-cols-1 gap-3 border-y border-gray-200 py-4 text-sm sm:grid-cols-2">
          {metaItems.map((item) => {
            const [label, value] = PREVIEW_META[item.id]
            return <div key={item.id}><span className="text-gray-500">{label}</span><p className="font-semibold break-all">{value}</p></div>
          })}
        </div>
      )
    }
    if (totalIds.has(field.id)) {
      if (totalInserted) return null
      totalInserted = true
      return (
        <div key="totals" className="mt-6 ml-auto max-w-sm space-y-2 text-sm">
          {totalItems.map((item) => {
            const [label, value] = PREVIEW_TOTALS[item.id]
            return <div key={item.id} className={`flex justify-between ${item.id === 'amountDue' ? 'border-t border-gray-300 pt-2 text-base' : ''}`}><span>{label}</span><strong>{value}</strong></div>
          })}
        </div>
      )
    }
    if (field.id === 'lineItems') {
      return (
        <div key="lineItems" className="mt-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-gray-300 text-gray-500"><tr><th className="py-2">Item</th><th className="py-2 text-right">Qty</th><th className="py-2 text-right">Unit</th><th className="py-2 text-right">Amount</th></tr></thead>
            <tbody><tr className="border-b border-gray-100"><td className="py-2"><strong>Bill Payment</strong><span className="block text-xs text-gray-500">MISC</span></td><td className="py-2 text-right">1</td><td className="py-2 text-right">ETB 10,773,189.00</td><td className="py-2 text-right">ETB 10,773,189.00</td></tr></tbody>
          </table>
        </div>
      )
    }
    if (field.id === 'paymentMethods') {
      return <div key="paymentMethods" className="mt-6 border-t border-gray-200 pt-4 text-sm"><p className="font-semibold">Payment methods</p><div className="mt-2 flex justify-between"><span>Bank Transfer</span><strong>ETB 5,338,723.20</strong></div></div>
    }
    if (field.id === 'customText') return <p key="customText" className="mt-6 text-center text-sm text-gray-600">{field.customText || 'Thank you for your payment.'}</p>
    if (field.id === 'divider') return <hr key="divider" className="my-6 border-gray-300" />
    if (field.id === 'spacer') return <div key="spacer" className="h-6" />
    if (field.id === 'logo') return <div key="logo" className="mt-6 text-center text-xs text-gray-500">[Company logo]</div>
    return null
  })
  return (
    <div className="mx-auto max-w-[760px] rounded-lg border border-gray-200 bg-white p-6 text-gray-900 shadow-sm sm:p-8">
      {!headerInserted && <div className="text-center"><p className="text-sm text-gray-500">Payment Receipt</p><p className="mt-1 text-xs uppercase tracking-wide text-[#9B2635]">Sale / Purchase payment</p></div>}
      {ordered}
      <p className="mt-8 text-center text-xs text-gray-500">Thank you for your payment.</p>
    </div>
  )
}

export default function ReceiptCustomization() {
  const [template, setTemplate] = useState(defaultTemplate)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [draggedId, setDraggedId] = useState('')
  const addedListRef = useRef(null)
  const available = useMemo(() => {
    const merged = [...BASE_FIELDS, ...paymentPageFields]
    return [...new Map(merged.map((field) => [field.id, field])).values()]
  }, [])
  const addedIds = new Set(template.fields.map((field) => field.id))
  const layoutRows = template.layout?.rows || []
  const layoutAssigned = new Set(layoutRows.flatMap((row) => row.columns.flat()))

  useEffect(() => {
    receiptTemplateAPI.get()
      .then(({ data }) => {
        const parsed = data?.template ? JSON.parse(data.template) : defaultTemplate()
        setTemplate(normalizeTemplate(parsed))
      })
      .catch((requestError) => setError(getApiErrorMessage(requestError, 'Unable to load receipt template.')))
      .finally(() => setLoading(false))
  }, [])

  const addField = (field) => {
    if (addedIds.has(field.id)) return
    setTemplate((current) => ({
      fields: [...current.fields, { id: field.id, enabled: true, customText: field.type === 'customText' ? 'Custom text' : '' }],
      layout: current.layout,
    }))
  }

  const moveAdded = (targetId) => {
    if (!draggedId || draggedId === targetId) return
    setTemplate((current) => {
      const fields = [...current.fields]
      const from = fields.findIndex((field) => field.id === draggedId)
      const to = fields.findIndex((field) => field.id === targetId)
      if (from < 0 || to < 0) return current
      const [moved] = fields.splice(from, 1)
      fields.splice(to, 0, moved)
      return { ...current, fields }
    })
  }

  const handleAddedDragOver = (event) => {
    const container = addedListRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const threshold = 52
    if (event.clientY < rect.top + threshold) container.scrollTop -= 14
    else if (event.clientY > rect.bottom - threshold) container.scrollTop += 14
  }

  const updateField = (id, changes) => setTemplate((current) => ({
    ...current,
    fields: current.fields.map((field) => field.id === id ? { ...field, ...changes } : field),
  }))

  const removeField = (id) => setTemplate((current) => ({
    fields: current.fields.filter((field) => field.id !== id),
    layout: {
      rows: current.layout.rows.map((row) => ({
        ...row,
        columns: row.columns.map((column) => column.filter((fieldId) => fieldId !== id)),
      })),
    },
  }))

  const addLayoutRow = () => setTemplate((current) => ({
    ...current,
    layout: {
      rows: [...current.layout.rows, { id: `row-${Date.now()}`, columns: [[], []] }],
    },
  }))

  const removeLayoutRow = (rowId) => setTemplate((current) => ({
    ...current,
    layout: { rows: current.layout.rows.filter((row) => row.id !== rowId) },
  }))

  const setRowColumns = (rowId, count) => setTemplate((current) => ({
    ...current,
    layout: {
      rows: current.layout.rows.map((row) => row.id === rowId
        ? { ...row, columns: Array.from({ length: count }, (_, index) => row.columns[index] || []) }
        : row),
    },
  }))

  const assignFieldToColumn = (rowId, columnIndex) => {
    if (!draggedId) return
    const availableField = available.find((field) => field.id === draggedId)
    setTemplate((current) => {
      const fields = addedIds.has(draggedId) || !availableField
        ? current.fields
        : [...current.fields, { id: draggedId, enabled: true, customText: availableField.type === 'customText' ? 'Custom text' : '' }]
      const rows = current.layout.rows.map((row) => {
        const columns = row.columns.map((column) => column.filter((id) => id !== draggedId))
        if (row.id === rowId) columns[columnIndex] = [...columns[columnIndex], draggedId]
        return { ...row, columns }
      })
      return { fields, layout: { rows } }
    })
  }

  const removeFieldFromLayout = (rowId, columnIndex, fieldId) => setTemplate((current) => ({
    ...current,
    layout: {
      rows: current.layout.rows.map((row) => row.id === rowId
        ? { ...row, columns: row.columns.map((column, index) => index === columnIndex ? column.filter((id) => id !== fieldId) : column) }
        : row),
    },
  }))

  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await receiptTemplateAPI.update(template)
    } catch (requestError) {
      setError(getApiErrorMessage(requestError, 'Unable to save receipt template.'))
    } finally {
      setSaving(false)
    }
  }

  const fieldLabel = (id) => available.find((field) => field.id === id)?.label || id

  return (
    <div className="mx-auto max-w-[1440px] space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div><h1 className="text-3xl font-bold text-gray-900">Receipt customization</h1><p className="mt-1 text-gray-600">One shared template for sale and purchase receipts.</p></div>
        <Button type="button" onClick={save} disabled={saving || loading}>{saving ? 'Saving...' : 'Save template'}</Button>
      </div>
      <ErrorNotice message={error} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Available fields</CardTitle></CardHeader>
          <CardContent>
            <p className="mb-3 text-xs text-gray-500">Payment-page fields are discovered from TerminalPurchase and NewTransaction labels at build/HMR update.</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {available.map((field) => (
                <button key={field.id} type="button" draggable onDragStart={() => setDraggedId(field.id)} onClick={() => addField(field)} disabled={addedIds.has(field.id)} className="rounded-lg border border-gray-200 p-3 text-left text-sm hover:border-[#9B2635] disabled:cursor-not-allowed disabled:opacity-50">
                  <span className="font-medium">{field.label}</span><span className="block text-xs text-gray-500">{field.source || 'Receipt field'}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Added fields — drag to sort</CardTitle></CardHeader>
          <CardContent
            ref={addedListRef}
            onDragOver={handleAddedDragOver}
            className="receipt-scrollbar max-h-[520px] space-y-2 overflow-y-auto"
          >
            {template.fields.map((field) => (
              <div key={field.id} draggable onDragStart={() => setDraggedId(field.id)} onDragOver={(event) => event.preventDefault()} onDrop={() => moveAdded(field.id)} className="flex items-center gap-3 rounded-lg border border-gray-200 p-3">
                <GripVertical className="h-5 w-5 cursor-grab text-gray-400" />
                <div className="min-w-0 flex-1"><p className="font-medium">{fieldLabel(field.id)}</p>{field.id === 'customText' && <Input className="mt-2" value={field.customText || ''} onChange={(event) => updateField(field.id, { customText: event.target.value })} />}</div>
                <label className="flex items-center gap-2 text-xs text-gray-600"><input type="checkbox" checked={field.enabled} onChange={(event) => updateField(field.id, { enabled: event.target.checked })} />Enabled</label>
                <button type="button" onClick={() => removeField(field.id)} aria-label={`Remove ${fieldLabel(field.id)}`}><Trash2 className="h-4 w-4 text-red-600" /></button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle>Live receipt preview</CardTitle></CardHeader>
        <CardContent>
          <ReceiptPreview template={template} fieldLabel={fieldLabel} />
        </CardContent>
      </Card>
    </div>
  )
}
