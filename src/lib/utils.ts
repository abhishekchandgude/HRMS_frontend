import { type ClassValue, clsx } from 'clsx'
import { format, formatDistanceToNow, parseISO } from 'date-fns'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function fmtDate(value?: string | Date | null, pattern = 'dd MMM yyyy') {
  if (!value) return '—'
  const d = typeof value === 'string' ? parseISO(value) : value
  return Number.isNaN(d.getTime()) ? '—' : format(d, pattern)
}

export function fmtDateTime(value?: string | Date | null) {
  return fmtDate(value, 'dd MMM yyyy, HH:mm')
}

export function fmtTime(value?: string | Date | null) {
  if (!value) return '—'
  const d = typeof value === 'string' ? parseISO(value) : value
  return Number.isNaN(d.getTime()) ? '—' : format(d, 'HH:mm')
}

export function fmtRelative(value?: string | null) {
  if (!value) return ''
  return formatDistanceToNow(parseISO(value), { addSuffix: true })
}

export function minutesToHours(min?: number | null) {
  if (!min) return '0h'
  const h = Math.floor(min / 60)
  const m = min % 60
  return m ? `${h}h ${m}m` : `${h}h`
}

export function initials(name?: string | null) {
  if (!name) return '?'
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

export function titleCase(s?: string | null) {
  if (!s) return ''
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

const ROLE_LABELS: Record<string, string> = { admin: 'Admin', hr: 'HR', manager: 'Manager', employee: 'Employee', owner: 'Owner' }
/** Display name for a tenant role ("hr" -> "HR", not "Hr"). */
export function roleLabel(role?: string | null) {
  return role ? (ROLE_LABELS[role] ?? titleCase(role)) : ''
}

export function todayISO() {
  return format(new Date(), 'yyyy-MM-dd')
}

export const STATUS_COLORS: Record<string, string> = {
  present: 'bg-emerald-100 text-emerald-800',
  half_day: 'bg-amber-100 text-amber-800',
  absent: 'bg-rose-100 text-rose-800',
  on_leave: 'bg-sky-100 text-sky-800',
  holiday: 'bg-violet-100 text-violet-800',
  weekend: 'bg-slate-100 text-slate-600',
  missing_checkout: 'bg-orange-100 text-orange-800',
  not_marked: 'bg-slate-100 text-slate-500',
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  cancelled: 'bg-slate-100 text-slate-600',
  active: 'bg-emerald-100 text-emerald-800',
  trial: 'bg-sky-100 text-sky-800',
  suspended: 'bg-rose-100 text-rose-800',
  probation: 'bg-sky-100 text-sky-800',
  notice: 'bg-amber-100 text-amber-800',
  exited: 'bg-slate-200 text-slate-600',
  accepted: 'bg-emerald-100 text-emerald-800',
  expired: 'bg-slate-100 text-slate-500',
  paid: 'bg-emerald-100 text-emerald-800',
  admin: 'bg-violet-100 text-violet-800',
  hr: 'bg-indigo-100 text-indigo-800',
  manager: 'bg-sky-100 text-sky-800',
  employee: 'bg-slate-100 text-slate-700',
}
