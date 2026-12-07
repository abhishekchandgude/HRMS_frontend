/* Small presentational pieces shared by the lifecycle pages. */
import { Check } from 'lucide-react'
import type * as React from 'react'

import type { AssigneeRole, ChecklistStatus, LifecycleKind, ResignationStatus, SettlementStatus } from '@/api/lifecycle'
import { Badge } from '@/components/ui'
import { cn, fmtDate } from '@/lib/utils'

import { ASSIGNEE_LABEL, CHECKLIST_STATUS, KIND_COLOR, KIND_LABEL, pct, RESIGNATION_STATUS, SETTLEMENT_STATUS } from '../lib'

export function KindBadge({ kind, className }: { kind: LifecycleKind; className?: string }) {
  return <Badge color={KIND_COLOR[kind]} className={className}>{KIND_LABEL[kind]}</Badge>
}

export function ChecklistStatusBadge({ status }: { status: ChecklistStatus }) {
  const [label, color] = CHECKLIST_STATUS[status] ?? [status, undefined]
  return <Badge color={color}>{label}</Badge>
}

export function ResignationStatusBadge({ status }: { status: ResignationStatus }) {
  const [label, color] = RESIGNATION_STATUS[status] ?? [status, undefined]
  return <Badge color={color}>{label}</Badge>
}

export function SettlementStatusBadge({ status }: { status: SettlementStatus }) {
  const [label, color] = SETTLEMENT_STATUS[status] ?? [status, undefined]
  return <Badge color={color}>{label}</Badge>
}

export function RoleBadge({ role }: { role: AssigneeRole }) {
  return <Badge className="bg-slate-100 text-slate-600">{ASSIGNEE_LABEL[role] ?? role}</Badge>
}

/** Thin progress bar with "done / total" caption. */
export function Progress({ done, total, overdue, className, showLabel = true }: { done: number; total: number; overdue?: number; className?: string; showLabel?: boolean }) {
  const p = pct(done, total)
  return (
    <div className={cn('min-w-[120px]', className)}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}>
        <div className={cn('h-1.5 rounded-full transition-all', p === 100 ? 'bg-emerald-500' : 'bg-primary-500')} style={{ width: `${p}%` }} />
      </div>
      {showLabel && (
        <p className="mt-1 text-xs text-slate-500">
          <span className="tabular-nums">{done}/{total}</span> done · {p}%
          {!!overdue && <span className="ml-1 font-medium text-rose-600">· {overdue} overdue</span>}
        </p>
      )}
    </div>
  )
}

/** Due-date text, red when overdue and still open. */
export function DueDate({ date, done, today }: { date: string | null; done: boolean; today: string }) {
  if (!date) return <span className="text-slate-400">No due date</span>
  const overdue = !done && date < today
  const dueToday = !done && date === today
  return (
    <span className={cn(overdue ? 'font-medium text-rose-600' : dueToday ? 'font-medium text-amber-700' : 'text-slate-500')}>
      {overdue ? 'Overdue · ' : dueToday ? 'Due today · ' : 'Due '}{fmtDate(date)}
    </span>
  )
}

/** Horizontal stepper used for the resignation journey. */
export function Stepper({ steps }: { steps: { label: string; hint?: React.ReactNode; state: 'done' | 'current' | 'todo' | 'failed' }[] }) {
  return (
    <ol className="flex flex-col gap-4 sm:flex-row sm:gap-0">
      {steps.map((s, i) => (
        <li key={s.label} className="relative flex flex-1 items-start gap-3 sm:flex-col sm:items-center sm:text-center">
          {i > 0 && <span className={cn('absolute left-0 top-3.5 hidden h-0.5 w-full -translate-x-1/2 sm:block', s.state === 'todo' ? 'bg-slate-200' : 'bg-primary-300')} aria-hidden />}
          <span
            className={cn(
              'relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold',
              s.state === 'done' && 'border-primary-600 bg-primary-600 text-white',
              s.state === 'current' && 'border-primary-600 bg-white text-primary-700',
              s.state === 'todo' && 'border-slate-300 bg-white text-slate-400',
              s.state === 'failed' && 'border-rose-500 bg-rose-500 text-white',
            )}
          >
            {s.state === 'done' ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <div className="sm:mt-2 sm:px-2">
            <p className={cn('text-sm font-medium', s.state === 'todo' ? 'text-slate-400' : s.state === 'failed' ? 'text-rose-700' : 'text-slate-800')}>{s.label}</p>
            {s.hint && <p className="mt-0.5 text-xs text-slate-500">{s.hint}</p>}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** 1–5 rating shown as filled dots. */
export function RatingDots({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={cn('h-2.5 w-2.5 rounded-full', n <= value ? 'bg-primary-500' : 'bg-slate-200')} />
      ))}
      <span className="ml-1 text-xs tabular-nums text-slate-500">{value}/5</span>
    </span>
  )
}
