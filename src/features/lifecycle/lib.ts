/* Labels, colours and small helpers for the lifecycle module (mirrors apps/lifecycle/models.py). */
import type {
  AssigneeRole,
  ChecklistStatus,
  ExitReason,
  LifecycleKind,
  Resignation,
  ResignationStatus,
  SettlementFields,
  SettlementStatus,
} from '@/api/lifecycle'
import { fmtDate } from '@/lib/utils'

export const KIND_LABEL: Record<LifecycleKind, string> = { onboarding: 'Onboarding', offboarding: 'Offboarding' }
export const KIND_COLOR: Record<LifecycleKind, string> = {
  onboarding: 'bg-teal-100 text-teal-800',
  offboarding: 'bg-orange-100 text-orange-800',
}

export const ASSIGNEE_ROLES: [AssigneeRole, string][] = [
  ['hr', 'HR'],
  ['manager', 'Reporting manager'],
  ['employee', 'Employee'],
  ['admin', 'Admin'],
]
export const ASSIGNEE_LABEL = Object.fromEntries(ASSIGNEE_ROLES) as Record<AssigneeRole, string>

export const CHECKLIST_STATUS: Record<ChecklistStatus, [string, string]> = {
  in_progress: ['In progress', 'bg-sky-100 text-sky-800'],
  completed: ['Completed', 'bg-emerald-100 text-emerald-800'],
  cancelled: ['Cancelled', 'bg-slate-100 text-slate-600'],
}

export const RESIGNATION_STATUS: Record<ResignationStatus, [string, string]> = {
  pending: ['Pending approval', 'bg-amber-100 text-amber-800'],
  approved: ['Manager approved', 'bg-sky-100 text-sky-800'],
  rejected: ['Rejected', 'bg-rose-100 text-rose-800'],
  withdrawn: ['Withdrawn', 'bg-slate-100 text-slate-600'],
  accepted: ['Serving notice', 'bg-violet-100 text-violet-800'],
  completed: ['Exit completed', 'bg-slate-200 text-slate-700'],
}
export const RESIGNATION_STATUSES = Object.keys(RESIGNATION_STATUS) as ResignationStatus[]
/** Mirrors Resignation.OPEN. */
export const OPEN_RESIGNATION: ResignationStatus[] = ['pending', 'approved', 'accepted']

export const SETTLEMENT_STATUS: Record<SettlementStatus, [string, string]> = {
  draft: ['Draft', 'bg-slate-100 text-slate-700'],
  approved: ['Approved', 'bg-indigo-100 text-indigo-800'],
  paid: ['Paid', 'bg-emerald-100 text-emerald-800'],
}

export const EXIT_REASONS: [ExitReason, string][] = [
  ['career_growth', 'Better career opportunity'],
  ['compensation', 'Compensation'],
  ['manager', 'Relationship with manager'],
  ['work_life', 'Work-life balance'],
  ['role', 'Role / work content'],
  ['culture', 'Company culture'],
  ['relocation', 'Relocation'],
  ['higher_studies', 'Higher studies'],
  ['personal', 'Personal / family reasons'],
  ['health', 'Health'],
  ['other', 'Other'],
]
export const EXIT_REASON_LABEL = Object.fromEntries(EXIT_REASONS) as Record<ExitReason, string>

export const RATING_FIELDS = [
  ['rating_manager', 'Your manager'],
  ['rating_role', 'Your role and work'],
  ['rating_culture', 'Company culture'],
  ['rating_pay', 'Pay and benefits'],
] as const

export function anchorLabel(kind: LifecycleKind) {
  return kind === 'onboarding' ? 'Joining date' : 'Last working day'
}

/** "3 days before joining", "On the last working day", "7 days after joining"… */
export function offsetLabel(days: number, kind: LifecycleKind) {
  const anchor = kind === 'onboarding' ? 'joining' : 'the last working day'
  if (!days) return kind === 'onboarding' ? 'On the joining day' : 'On the last working day'
  const n = Math.abs(days)
  return `${n} day${n === 1 ? '' : 's'} ${days < 0 ? 'before' : 'after'} ${anchor}`
}

export function pct(done: number, total: number) {
  return total > 0 ? Math.round((done / total) * 100) : 0
}

/** Format an API decimal string as money; currency is the tenant currency when known. */
export function fmtMoney(value: string | number | null | undefined, currency?: string) {
  const n = Number(value ?? 0)
  if (!Number.isFinite(n)) return '—'
  if (currency) {
    try {
      return new Intl.NumberFormat(undefined, { style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n)
    } catch {
      /* unknown currency code: fall through */
    }
  }
  return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** Same formula as Settlement.compute(). Used for the live preview only; the server stores the real figure. */
export function computeSettlement(f: Pick<SettlementFields, 'per_day_salary' | 'pending_salary_days' | 'leave_encashment_days' | 'notice_recovery_days' | 'other_earnings' | 'other_deductions'>) {
  const n = (v: string) => (Number.isFinite(Number(v)) ? Number(v) : 0)
  const days = n(f.pending_salary_days) + n(f.leave_encashment_days) - n(f.notice_recovery_days)
  const amount = n(f.per_day_salary) * days + n(f.other_earnings) - n(f.other_deductions)
  return { days, amount: Math.round(amount * 100) / 100 }
}

/** Per-row errors for nested template tasks: DRF answers {errors: {tasks: [{title: [..]}, {}]}}. */
export function nestedTaskErrors(err: unknown): Record<number, Record<string, string>> {
  const tasks = (err as { response?: { data?: { errors?: { tasks?: unknown } } } } | null)?.response?.data?.errors?.tasks
  const out: Record<number, Record<string, string>> = {}
  if (!Array.isArray(tasks)) return out
  tasks.forEach((row, i) => {
    if (row && typeof row === 'object' && !Array.isArray(row)) {
      const entries = Object.entries(row as Record<string, unknown>)
        .map(([k, v]) => [k, Array.isArray(v) ? String(v[0]) : String(v)] as const)
      if (entries.length) out[i] = Object.fromEntries(entries)
    }
  })
  return out
}

/** Tasks-level message when the API rejects the task list itself (e.g. "This field must be a list"). */
export function taskListError(err: unknown): string | undefined {
  const tasks = (err as { response?: { data?: { errors?: { tasks?: unknown } } } } | null)?.response?.data?.errors?.tasks
  return Array.isArray(tasks) && typeof tasks[0] === 'string' ? tasks[0] : undefined
}

export type StepState = 'done' | 'current' | 'todo' | 'failed'

/** Steps of the resignation workflow: pending -> approved (manager) -> accepted (HR, notice) -> completed. */
export function journey(r: Resignation): { label: string; hint?: string; state: StepState }[] {
  const s = r.status
  const submitted = { label: 'Submitted', hint: fmtDate(r.created_at), state: 'done' as StepState }
  if (s === 'withdrawn' || s === 'rejected') {
    return [
      submitted,
      { label: s === 'withdrawn' ? 'Withdrawn' : 'Rejected', hint: r.approval_note || undefined, state: 'failed' },
      { label: 'HR acceptance', state: 'todo' },
      { label: 'Exit', state: 'todo' },
    ]
  }
  return [
    submitted,
    { label: 'Manager approval', hint: r.approved_at ? [r.approved_by_name, fmtDate(r.approved_at)].filter(Boolean).join(' · ') : 'Waiting', state: s === 'pending' ? 'current' : 'done' },
    { label: 'HR acceptance', hint: r.accepted_at ? [r.accepted_by_name, fmtDate(r.accepted_at)].filter(Boolean).join(' · ') : s === 'approved' ? 'Waiting' : undefined, state: s === 'approved' ? 'current' : s === 'pending' ? 'todo' : 'done' },
    { label: s === 'completed' ? 'Exit completed' : 'Notice period', hint: r.last_working_day ? `Last day ${fmtDate(r.last_working_day)}` : undefined, state: s === 'completed' ? 'done' : s === 'accepted' ? 'current' : 'todo' },
  ]
}
