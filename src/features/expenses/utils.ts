/* Non-component helpers for the expenses module (kept apart so component files only export components). */
import * as React from 'react'
import { useOutletContext } from 'react-router'

import { errorMessage } from '@/api/client'
import type { ClaimStatus, ExpenseCategory, ExpenseClaim, Money } from '@/api/expenses'
import { useCan } from '@/app/guards'
import { fmtDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

export const BASE = '/expenses'
export const claimPath = (id: string) => `${BASE}/claims/${id}`

/** Shared by the tab pages rendered inside the expenses layout. */
export interface ExpensesOutlet {
  openNewClaim: () => void
  canCreate: boolean
}
export const useExpensesOutlet = () => useOutletContext<ExpensesOutlet>()

/** Router state carried into the claim detail page so "Back" returns to the right list. */
export interface FromState {
  from?: string
}

export const STATUS_META: Record<ClaimStatus, { label: string; color: string }> = {
  draft: { label: 'Draft', color: 'bg-slate-100 text-slate-700' },
  submitted: { label: 'Submitted', color: 'bg-amber-100 text-amber-800' },
  manager_approved: { label: 'Manager approved', color: 'bg-sky-100 text-sky-800' },
  approved: { label: 'Approved', color: 'bg-emerald-100 text-emerald-800' },
  rejected: { label: 'Rejected', color: 'bg-rose-100 text-rose-800' },
  reimbursed: { label: 'Reimbursed', color: 'bg-violet-100 text-violet-800' },
}
export const CLAIM_STATUSES = Object.keys(STATUS_META) as ClaimStatus[]
/** Everything except drafts (other people's drafts are private anyway). */
export const NON_DRAFT: ClaimStatus[] = ['submitted', 'manager_approved', 'approved', 'rejected', 'reimbursed']
export const IN_REVIEW: ClaimStatus[] = ['submitted', 'manager_approved']

/* ---------------------------------------------------------------- Money */
export function toNumber(v: Money | null | undefined): number {
  const n = typeof v === 'number' ? v : Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

const moneyFormatters = new Map<string, Intl.NumberFormat>()
export function fmtMoney(v: Money | null | undefined, currency = 'INR'): string {
  let f = moneyFormatters.get(currency)
  if (!f) {
    try {
      f = new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 })
    } catch {
      f = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    }
    moneyFormatters.set(currency, f)
  }
  return f.format(toNumber(v))
}

const plain = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
/** A decimal amount without a currency symbol (e.g. category limits, which are in the tenant currency). */
export function fmtAmount(v: Money | null | undefined): string {
  return plain.format(toNumber(v))
}

/* ---------------------------------------------------------------- Who may do what (mirrors apps/expenses/views.py + services.py) */
export interface Viewer {
  userId: string | null
  employeeId: string | null
  isStaff: boolean
  isApprover: boolean
}

export function useViewer(): Viewer {
  const { isStaff, isApprover } = useCan()
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const employeeId = useAuthStore((s) => s.employeeId)
  return { userId, employeeId, isStaff, isApprover }
}

export const isOwnClaim = (c: ExpenseClaim, v: Viewer) => !!v.employeeId && c.employee === v.employeeId
/** Owner may edit details/items and submit while a claim is a draft or was rejected. */
export const isEditable = (c: ExpenseClaim) => c.status === 'draft' || c.status === 'rejected'

/** Same rules as services.decision_stage: the stage the viewer may decide now, or null. */
export function decisionStage(c: ExpenseClaim, v: Viewer): 'manager' | 'hr' | null {
  if (isOwnClaim(c, v)) return null
  if (c.status === 'submitted' && c.manager_user) return c.manager_user === v.userId ? 'manager' : null
  if (c.status === 'submitted' || c.status === 'manager_approved') return v.isStaff ? 'hr' : null
  return null
}

/** Admin/HR, approved claims, never one's own. */
export const canReimburse = (c: ExpenseClaim, v: Viewer) => v.isStaff && c.status === 'approved' && !isOwnClaim(c, v)

/** One-line description of where the claim is in the workflow. */
export function waitingOn(c: ExpenseClaim): string {
  switch (c.status) {
    case 'draft':
      return 'Not submitted yet'
    case 'submitted':
      return c.manager_user ? `Waiting for ${c.manager_name ?? 'the reporting manager'}` : 'Waiting for HR'
    case 'manager_approved':
      return 'Manager approved · waiting for HR'
    case 'approved':
      return 'Approved · awaiting payment'
    case 'rejected':
      return c.rejected_by_name ? `Rejected by ${c.rejected_by_name}` : 'Rejected'
    case 'reimbursed':
      return `Paid on ${fmtDate(c.reimbursed_on)}`
    default:
      return ''
  }
}

/* ---------------------------------------------------------------- Receipts (mirrors services.validate_upload) */
export const RECEIPT_ACCEPT = '.pdf,.jpg,.jpeg,.png'
const RECEIPT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']
const MAX_RECEIPT_BYTES = 5 * 1024 * 1024

export function receiptProblem(file: File): string | null {
  const name = file.name.toLowerCase()
  if (!RECEIPT_EXTENSIONS.some((ext) => name.endsWith(ext))) return 'Only PDF, JPG and PNG files are allowed.'
  if (file.size > MAX_RECEIPT_BYTES) return 'The file must be 5 MB or smaller.'
  return null
}

export function receiptFileName(url: string): string {
  try {
    const path = new URL(url, window.location.origin).pathname
    return decodeURIComponent(path.split('/').pop() || 'receipt')
  } catch {
    return 'receipt'
  }
}

/* ---------------------------------------------------------------- Category limits */
export interface CategoryUsage {
  category: ExpenseCategory
  used: number
  limit: number
}

/** Per-category totals on one claim, for categories that have a per-claim limit. */
export function categoryUsage(items: { category: string; amount: string }[], categories: ExpenseCategory[]): CategoryUsage[] {
  const used = new Map<string, number>()
  for (const it of items) used.set(it.category, (used.get(it.category) ?? 0) + toNumber(it.amount))
  return categories
    .filter((c) => c.max_per_claim !== null && used.has(c.id))
    .map((c) => ({ category: c, used: used.get(c.id) ?? 0, limit: toNumber(c.max_per_claim) }))
}

/* ---------------------------------------------------------------- Errors & misc */
/**
 * errorMessage(), but never the bare axios "Request failed with status code …" text,
 * which is what a non-JSON (HTML) error page from the server turns into.
 */
export function friendlyError(err: unknown, fallback: string): string {
  const msg = errorMessage(err, fallback)
  return /^Request failed with status code/.test(msg) ? fallback : msg
}

export function useDebounced<T>(value: T, delay = 300): T {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}

/** Page number that falls back to 1 whenever `key` (the active filters) changes, without an effect. */
export function usePageFor(key: string): [number, (page: number) => void] {
  const [state, setState] = React.useState({ key, page: 1 })
  const page = state.key === key ? state.page : 1
  const setPage = React.useCallback((p: number) => setState({ key, page: p }), [key])
  return [page, setPage]
}

/** Drop empty values so they are not sent as query params. */
export function compact(params: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== '' && v !== null && v !== undefined))
}
