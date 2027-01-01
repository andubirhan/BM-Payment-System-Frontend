import { useEffect, useRef, useState } from 'react'
import { Plus, Trash2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { paymentMethodAPI } from '@/lib/api'

export default function PaymentMethodSelector({
  tenders,
  onTendersChange,
  amountDue,
  currencyCode,
  dark = false
}) {
  const [availableMethods, setAvailableMethods] = useState([])
  const [loading, setLoading] = useState(true)
  const [showAddDropdown, setShowAddDropdown] = useState(false)
  const addDropdownRef = useRef(null)

  // Initialize default BANK_TRANSFER with amount due on first render or when amountDue changes
  useEffect(() => {
    if (tenders.length === 1 && tenders[0].paymentMethod === 'BANK_TRANSFER' && !tenders[0].amountTendered && amountDue > 0) {
      onTendersChange([{ ...tenders[0], amountTendered: String(amountDue.toFixed(2)) }])
    }
  }, [amountDue, tenders])

  useEffect(() => {
    const fetchPaymentMethods = async () => {
      try {
        const response = await paymentMethodAPI.getActive()
        const methods = Array.isArray(response.data) ? response.data : []
        setAvailableMethods(methods.map(m => ({
          value: m.code,
          label: m.name
        })))
      } catch (error) {
        console.error('Failed to load payment methods:', error)
        // Fallback to hardcoded options
        setAvailableMethods([
          { value: 'CASH', label: 'Cash' },
          { value: 'CARD', label: 'Card' },
          { value: 'MOBILE_MONEY', label: 'Mobile Money' },
          { value: 'QR', label: 'QR Code' },
          { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
          { value: 'CHECK', label: 'Check' },
          { value: 'VOUCHER', label: 'Voucher' },
        ])
      } finally {
        setLoading(false)
      }
    }
    fetchPaymentMethods()
  }, [])

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!showAddDropdown) return undefined
    const handleClickOutside = (event) => {
      if (addDropdownRef.current && !addDropdownRef.current.contains(event.target)) {
        setShowAddDropdown(false)
      }
    }
    document.addEventListener('pointerdown', handleClickOutside)
    return () => document.removeEventListener('pointerdown', handleClickOutside)
  }, [showAddDropdown])

  const totalTendered = tenders.reduce((sum, t) => sum + (Number(t.amountTendered) || 0), 0)
  const remainingAmount = Math.max(0, amountDue - totalTendered)
  const changeDue = Math.max(0, totalTendered - amountDue)
  const hasCashTender = tenders.some((tender) =>
    String(tender.paymentMethod || '').toUpperCase() === 'CASH')
  const isFullyPaid = remainingAmount === 0
  const isOverpaid = changeDue > 0

  const handleAddClick = () => {
    setShowAddDropdown(true)
  }

  const handleMethodSelect = (method) => {
    // Prevent duplicate payment methods
    if (tenders.some(t => t.paymentMethod === method)) {
      setShowAddDropdown(false)
      return
    }
    
    const newTender = { 
      paymentMethod: method, 
      paymentProvider: '', 
      amountTendered: remainingAmount > 0 ? String(remainingAmount.toFixed(2)) : ''
    }
    // If this is the first tender being added (only default exists), replace it
    // Otherwise, add to the list
    if (tenders.length === 1 && tenders[0].paymentMethod === 'BANK_TRANSFER' && !tenders[0].amountTendered) {
      onTendersChange([newTender])
    } else {
      onTendersChange([...tenders, newTender])
    }
    setShowAddDropdown(false)
  }

  const updateTender = (index, field, value) => {
    const updated = [...tenders]
    updated[index] = { ...updated[index], [field]: value }
    
    // Auto-adjust the FIRST tender (default) when any OTHER tender amount changes
    if (field === 'amountTendered' && tenders.length > 1 && index !== 0) {
      // Calculate sum of all tenders except the first one
      const otherTendersTotal = updated
        .slice(1)
        .reduce((sum, t) => sum + (Number(t.amountTendered) || 0), 0)
      
      // Auto-adjust first tender to maintain total
      const newFirstAmount = Math.max(0, amountDue - otherTendersTotal)
      updated[0] = { 
        ...updated[0], 
        amountTendered: String(newFirstAmount.toFixed(2)) 
      }
    }
    
    onTendersChange(updated)
  }

  const removeTender = (index) => {
    const updated = tenders.filter((_, i) => i !== index)
    
    // Auto-adjust the FIRST tender when a tender is removed
    if (updated.length > 1) {
      // Calculate sum of all tenders except the first one
      const otherTendersTotal = updated
        .slice(1)
        .reduce((sum, t) => sum + (Number(t.amountTendered) || 0), 0)
      
      // Auto-adjust first tender to maintain total
      const newFirstAmount = Math.max(0, amountDue - otherTendersTotal)
      updated[0] = { 
        ...updated[0], 
        amountTendered: String(newFirstAmount.toFixed(2)) 
      }
    }
    
    onTendersChange(updated)
  }

  const getPaymentMethodLabel = (method) => {
    const found = availableMethods.find(m => m.value === method)
    return found?.label || method
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <label className={cn('text-sm font-medium', dark ? 'text-slate-200' : 'text-gray-700')}>
          Payment Methods
        </label>
        <div className="relative" ref={addDropdownRef}>
          <button
            type="button"
            onClick={handleAddClick}
            className={cn(
              'flex items-center gap-2 text-sm transition-colors rounded-lg px-4 py-2 border',
              dark
                ? 'text-cyan-300 hover:text-cyan-200 border-slate-600 hover:bg-slate-700'
                : 'text-[#9B2635] hover:text-[#7D1E2A] border-gray-300 hover:bg-[#F8ECEE]'
            )}
          >
            <Plus className="h-4 w-4" />
            Add Payment Method
          </button>

          {/* Add Payment Method Dropdown */}
          {showAddDropdown && (
            <div className={cn(
              'absolute right-0 top-full mt-2 z-50 w-48 rounded-lg border shadow-lg',
              dark
                ? 'border-slate-600 bg-slate-900'
                : 'border-gray-200 bg-white'
            )}>
              <div className="p-2">
                <div className="flex items-center justify-between mb-2">
                  <span className={cn('text-xs font-medium', dark ? 'text-slate-400' : 'text-gray-500')}>
                    Select Payment Method
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddDropdown(false)}
                    className={cn('transition-colors', dark ? 'text-slate-400 hover:text-slate-200' : 'text-gray-400 hover:text-gray-600')}
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
                <div className="space-y-1">
                  {availableMethods.map((method) => (
                    <button
                      key={method.value}
                      type="button"
                      onClick={() => handleMethodSelect(method.value)}
                      className={cn(
                        'w-full text-left px-3 py-2 text-sm rounded-md transition-colors',
                        dark
                          ? 'text-slate-100 hover:bg-slate-700'
                          : 'text-gray-900 hover:bg-[#F8ECEE]'
                      )}
                    >
                      {method.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Payment Methods Table */}
      <div className={cn(
        'rounded-lg border overflow-hidden',
        dark ? 'border-slate-700' : 'border-gray-200'
      )}>
        {/* Table Header */}
        <div className={cn(
          'grid grid-cols-12 gap-4 px-4 py-3 text-xs font-medium uppercase tracking-wide',
          dark ? 'bg-slate-800 text-slate-400' : 'bg-gray-50 text-gray-500'
        )}>
          <div className="col-span-4">Payment Method</div>
          <div className="col-span-4">Amount</div>
          <div className="col-span-3">Provider</div>
          <div className="col-span-1 text-right">Actions</div>
        </div>

        {/* Table Body */}
        <div className={cn(
          'divide-y',
          dark ? 'divide-slate-700' : 'divide-gray-200'
        )}>
          {tenders.map((tender, index) => (
            <div key={index} className={cn(
              'grid grid-cols-12 gap-4 px-4 py-3 items-center',
              dark ? 'bg-slate-800/50' : 'bg-white'
            )}>
              {/* Payment Method */}
              <div className="col-span-4">
                <span className={cn('text-sm font-medium', dark ? 'text-slate-100' : 'text-gray-900')}>
                  {getPaymentMethodLabel(tender.paymentMethod)}
                </span>
              </div>

              {/* Amount */}
              <div className="col-span-4">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={amountDue}
                  value={tender.amountTendered}
                  onChange={(e) => {
                    const value = e.target.value
                    // Prevent negative values
                    if (value && Number(value) < 0) return
                    updateTender(index, 'amountTendered', value)
                  }}
                  placeholder="0.00"
                  className={cn(
                    'w-full rounded-md px-3 py-2 text-sm font-semibold outline-none focus:ring-2',
                    dark
                      ? 'border-slate-600 bg-slate-950 text-white placeholder:text-slate-500 focus:border-cyan-400 focus:ring-cyan-400'
                      : 'border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:border-[#9B2635] focus:ring-[#9B2635]/20'
                  )}
                />
                {tender.amountTendered && Number(tender.amountTendered) > amountDue && tender.paymentMethod !== 'CASH' && (
                  <p className={cn('text-xs mt-1', dark ? 'text-red-400' : 'text-red-600')}>
                    Amount exceeds total due
                  </p>
                )}
              </div>

              {/* Provider */}
              <div className="col-span-3">
                {tender.paymentMethod !== 'CASH' ? (
                  <input
                    type="text"
                    value={tender.paymentProvider}
                    onChange={(e) => updateTender(index, 'paymentProvider', e.target.value)}
                    placeholder={tender.paymentMethod === 'CARD' ? 'VISA, MASTERCARD' : 'Provider name'}
                    className={cn(
                      'w-full rounded-md px-3 py-2 text-sm outline-none focus:ring-2',
                      dark
                        ? 'border-slate-600 bg-slate-950 text-white placeholder:text-slate-500 focus:border-cyan-400 focus:ring-cyan-400'
                        : 'border-gray-300 bg-white text-gray-900 placeholder:text-gray-400 focus:border-[#9B2635] focus:ring-[#9B2635]/20'
                    )}
                  />
                ) : (
                  <span className={cn('text-sm', dark ? 'text-slate-500' : 'text-gray-400')}>
                    —
                  </span>
                )}
              </div>

              {/* Actions */}
              <div className="col-span-1 flex justify-end">
                {tenders.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeTender(index)}
                    className={cn('transition-colors', dark ? 'text-slate-400 hover:text-red-400' : 'text-gray-400 hover:text-red-500')}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Summary Section */}
      <div className={cn(
        'rounded-lg border p-4 space-y-2',
        dark
          ? 'border-slate-700 bg-slate-800/60'
          : 'border-gray-200 bg-gray-50'
      )}>
        <div className="flex justify-between items-center">
          <span className={cn('text-sm', dark ? 'text-slate-300' : 'text-gray-600')}>
            Total Tendered:
          </span>
          <span className={cn('font-semibold', dark ? 'text-slate-100' : 'text-gray-900')}>
            {currencyCode} {totalTendered.toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className={cn('text-sm', dark ? 'text-slate-300' : 'text-gray-600')}>
            Amount Due:
          </span>
          <span className={cn('font-semibold', dark ? 'text-slate-100' : 'text-gray-900')}>
            {currencyCode} {amountDue.toFixed(2)}
          </span>
        </div>
        <div className={cn(
          'flex justify-between items-center pt-2 border-t',
          isFullyPaid
            ? dark ? 'border-emerald-900' : 'border-green-200'
            : dark ? 'border-slate-700' : 'border-gray-200'
        )}>
          <span className={cn(
            'text-sm font-medium',
            isFullyPaid
              ? dark ? 'text-emerald-400' : 'text-green-600'
              : dark ? 'text-orange-400' : 'text-orange-600'
          )}>
            {isFullyPaid ? 'Fully Paid' : 'Remaining:'}
          </span>
          <span className={cn(
            'font-bold',
            isFullyPaid
              ? dark ? 'text-emerald-400' : 'text-green-600'
              : dark ? 'text-orange-400' : 'text-orange-600'
          )}>
            {currencyCode} {remainingAmount.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Change Due */}
      {isOverpaid && (
        <div className={cn(
          'text-sm rounded-lg border p-3',
          dark
            ? 'text-emerald-400 border-emerald-900 bg-emerald-950/30'
            : 'text-green-600 border-green-200 bg-green-50'
        )}>
          Change due: {currencyCode} {changeDue.toFixed(2)}
        </div>
      )}
      {isOverpaid && !hasCashTender && (
        <p className={cn('text-xs', dark ? 'text-red-400' : 'text-red-600')}>
          Overpayment is allowed only when a cash payment tender is used.
        </p>
      )}
      {isOverpaid && hasCashTender && changeDue >= 200 && (
        <p className={cn('text-xs', dark ? 'text-red-400' : 'text-red-600')}>
          Cash change must be less than 200 birr.
        </p>
      )}
    </div>
  )
}
