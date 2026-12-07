/* Non-component helpers shared by the payroll pages. */
import * as React from 'react'

import type { AdjustmentCategory, ComponentCalculation, ComponentKind, Money, PayRunStatus, SalaryComponent } from '@/api/payroll'

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function toNum(v: Money | null | undefined): number {
  if (v === null || v === undefined || v === '') return 0
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) ? n : 0
}

const formatters = new Map<string, Intl.NumberFormat>()

function formatter(currency: string | undefined, decimals: number) {
  const key = `${currency ?? ''}:${decimals}`
  let f = formatters.get(key)
  if (!f) {
    const locale = currency === 'INR' ? 'en-IN' : undefined
    try {
      f = new Intl.NumberFormat(locale, currency
        ? { style: 'currency', currency, minimumFractionDigits: decimals, maximumFractionDigits: decimals }
        : { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    } catch {
      // unknown ISO code: plain number (the code is appended by fmtMoney)
      f = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    }
    formatters.set(key, f)
  }
  return f
}

/** Format an amount in the tenant currency. `decimals: 0` for headline totals. */
export function fmtMoney(v: Money | null | undefined, currency?: string, decimals: 0 | 2 = 2): string {
  if (v === null || v === undefined || v === '') return '—'
  const f = formatter(currency, decimals)
  const out = f.format(toNum(v))
  return currency && f.resolvedOptions().style !== 'currency' ? `${out} ${currency}` : out
}

/** Plain number with grouping, no currency symbol (inputs, slabs). */
export function fmtNumber(v: Money | null | undefined, decimals: 0 | 2 = 0): string {
  if (v === null || v === undefined || v === '') return '—'
  return formatter(undefined, decimals).format(toNum(v))
}

/** "12.000" -> "12", "0.750" -> "0.75". */
export function fmtRate(v: Money | null | undefined): string {
  if (v === null || v === undefined || v === '') return '—'
  return String(toNum(v))
}

/** Days are DecimalField(1 dp): "30.0" -> "30", "1.5" -> "1.5". */
export function fmtDays(v: Money | null | undefined): string {
  return v === null || v === undefined || v === '' ? '—' : String(toNum(v))
}

export const RUN_STATUS: Record<PayRunStatus, { label: string; color: string; hint: string }> = {
  draft: { label: 'Draft', color: 'bg-amber-100 text-amber-800', hint: 'Payslips are computed but hidden from employees.' },
  processed: { label: 'Processed', color: 'bg-sky-100 text-sky-800', hint: 'Employees can see their payslips. Mark it paid once salaries are transferred.' },
  paid: { label: 'Paid', color: 'bg-emerald-100 text-emerald-800', hint: 'Salaries are paid and the pay run is locked.' },
}

export const KIND_LABEL: Record<ComponentKind, string> = { earning: 'Earning', deduction: 'Deduction' }

export const CALCULATIONS: { value: ComponentCalculation; label: string; kinds: ComponentKind[] }[] = [
  { value: 'fixed', label: 'Fixed monthly amount', kinds: ['earning', 'deduction'] },
  { value: 'percent_ctc', label: '% of monthly CTC', kinds: ['earning'] },
  { value: 'percent_basic', label: '% of basic', kinds: ['earning', 'deduction'] },
  { value: 'balancing', label: 'Balancing (remainder of CTC)', kinds: ['earning'] },
]

/** Human description of how a component is computed, e.g. "50% of monthly CTC". */
export function calculationText(c: Pick<SalaryComponent, 'calculation' | 'value'>, currency?: string): string {
  switch (c.calculation) {
    case 'fixed':
      return `${fmtMoney(c.value, currency)} per month`
    case 'percent_ctc':
      return `${fmtRate(c.value)}% of monthly CTC`
    case 'percent_basic':
      return `${fmtRate(c.value)}% of basic`
    case 'balancing':
      return 'Remainder of CTC'
  }
}

/** Mirrors services.ADJUSTMENT_CATEGORIES: label, forced kind (null = HR chooses), default taxability. */
export const ADJUSTMENT_CATEGORIES: Record<AdjustmentCategory, { label: string; kind: ComponentKind | null; taxable: boolean; hint: string }> = {
  bonus: { label: 'Bonus', kind: 'earning', taxable: true, hint: 'One-off earning, taxed in this month' },
  arrears: { label: 'Arrears', kind: 'earning', taxable: true, hint: 'Back pay from earlier months' },
  reimbursement: { label: 'Reimbursement', kind: 'earning', taxable: false, hint: 'Usually not taxable' },
  recovery: { label: 'Recovery', kind: 'deduction', taxable: false, hint: 'Deducted from net pay' },
  other: { label: 'Other', kind: null, taxable: true, hint: 'Earning or deduction' },
}

/** Statutory codes the backend reserves (components cannot use them). */
export const RESERVED_CODES = ['PF', 'ESI', 'PT', 'TDS', 'PF_ER', 'ESI_ER']
export const BASIC_CODE = 'BASIC'

export function periodLabel(year: number, month: number) {
  return `${MONTHS[month - 1]} ${year}`
}

/** Start year of the financial year containing (year, month), for an FY starting in `fyStartMonth`. */
export function fyStartYear(year: number, month: number, fyStartMonth: number) {
  return month >= fyStartMonth ? year : year - 1
}

export function fyLabel(startYear: number, fyStartMonth: number) {
  return fyStartMonth > 1 ? `FY ${startYear}-${String(startYear + 1).slice(-2)}` : String(startYear)
}

/** Keep a decimal-looking string while typing: digits and one dot, max 2 decimals. */
export function cleanDecimal(v: string, decimals = 2): string {
  const s = v.replace(/[^\d.]/g, '')
  const [int, ...rest] = s.split('.')
  if (!rest.length) return int
  return `${int}.${rest.join('').slice(0, decimals)}`
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}
