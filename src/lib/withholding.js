import { roundMoney } from '@/lib/pricing'

const WITHHOLDING_AMOUNT_FIELDS = [
  'withholdingVatAmount',
  'withholding_vat_amount',
  'withholdingAmount',
  'withholding_amount',
  'withholdingTaxAmount',
  'withholding_tax_amount',
]

function finiteAmount(value) {
  if (value === null || value === undefined || value === '') return null
  const amount = Number(value)
  return Number.isFinite(amount) ? amount : null
}

export function getWithholdingVatAmount(financeData, transactionType) {
  for (const field of WITHHOLDING_AMOUNT_FIELDS) {
    const directAmount = finiteAmount(financeData?.[field])
    if (directAmount === null) continue
    if (directAmount > 0) return roundMoney(directAmount)
  }

  const isSale = String(transactionType || '').toUpperCase() === 'SALE'
  const journal = isSale
    ? financeData?.sales_journal ?? financeData?.salesJournal
    : financeData?.purchase_journal ?? financeData?.purchaseJournal
  const journalEntries = Array.isArray(journal?.journal_entries)
    ? journal.journal_entries
    : Array.isArray(journal?.journalEntries)
      ? journal.journalEntries
      : []

  const total = journalEntries.reduce((sum, entry) => {
    const accountName = String(entry?.account?.name || entry?.account_name || '').toLowerCase()
    const description = String(entry?.description || '').toLowerCase()
    if (!accountName.includes('withhold') && !description.includes('withhold')) return sum

    const debit = finiteAmount(entry?.debit) || 0
    const credit = finiteAmount(entry?.credit) || 0
    const preferredAmount = isSale ? debit : credit
    const fallbackAmount = isSale ? credit : debit
    const amount = preferredAmount > 0
      ? preferredAmount
      : fallbackAmount > 0
        ? fallbackAmount
        : finiteAmount(entry?.amount) || 0
    return sum + Math.max(0, amount)
  }, 0)

  return Math.max(0, roundMoney(total))
}
