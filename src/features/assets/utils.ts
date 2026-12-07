/* Non-component helpers for the assets module (kept apart so component files only export components). */
import * as React from 'react'

import { type AssetCondition, type AssetRequestStatus, type AssetStatus, ASSET_STATUSES, CONDITIONS, REQUEST_STATUSES } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { todayISO } from '@/lib/utils'

export const ASSET_STATUS_COLORS: Record<AssetStatus, string> = {
  in_stock: 'bg-emerald-100 text-emerald-800',
  assigned: 'bg-sky-100 text-sky-800',
  in_repair: 'bg-amber-100 text-amber-800',
  retired: 'bg-slate-200 text-slate-600',
  lost: 'bg-rose-100 text-rose-800',
}

export const REQUEST_STATUS_COLORS: Record<AssetRequestStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  fulfilled: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  cancelled: 'bg-slate-100 text-slate-600',
}

export const CONDITION_COLORS: Record<AssetCondition, string> = {
  new: 'text-emerald-700',
  good: 'text-emerald-700',
  fair: 'text-amber-700',
  poor: 'text-orange-700',
  damaged: 'text-rose-700',
}

const label = <T extends string>(list: [T, string][], v: T | '' | null | undefined) => (v ? (list.find(([k]) => k === v)?.[1] ?? v) : '')
export const assetStatusLabel = (s: AssetStatus) => label(ASSET_STATUSES, s)
export const requestStatusLabel = (s: AssetRequestStatus) => label(REQUEST_STATUSES, s)
export const conditionLabel = (c: AssetCondition | '' | null | undefined) => label(CONDITIONS, c)

/** Open assignment whose expected return date has passed. */
export function isOverdue(a: { expected_return: string | null; returned_at?: string | null }) {
  return !!a.expected_return && !a.returned_at && a.expected_return < todayISO()
}

export function fmtMoney(v: string | null | undefined) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isNaN(n) ? v : n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export const blankToNull = (v: string) => (v.trim() === '' ? null : v)

/**
 * Message for an error that is not tied to one of the form's own fields
 * (so it can be shown in an Alert instead of under an input).
 */
export function formLevelError(err: unknown, fields: string[]): string | null {
  if (!err) return null
  const errs = fieldErrors(err)
  if (fields.some((f) => errs[f])) return null
  return errorMessage(err)
}

export function useDebounced<T>(value: T, delay = 300) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}
