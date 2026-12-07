/* Small building blocks shared by the performance pages. */
import { Check, Lock, Sparkles, ThumbsUp } from 'lucide-react'
import type * as React from 'react'

import type { CycleStatus, FeedbackKind, FeedbackVisibility, GoalStatus, ReviewStatus } from '@/api/performance'
import { Badge, Card, Skeleton } from '@/components/ui'
import { cn } from '@/lib/utils'

import { cycleStatusLabel, goalStatusLabel, reviewStatusLabel } from '../utils'

/* ---------------------------------------------------------------- status badges */
const GOAL_BADGE: Record<GoalStatus, string> = {
  not_started: 'bg-slate-100 text-slate-700',
  on_track: 'bg-sky-100 text-sky-800',
  at_risk: 'bg-amber-100 text-amber-800',
  behind: 'bg-rose-100 text-rose-800',
  completed: 'bg-emerald-100 text-emerald-800',
}
/** Fill colour of a goal's progress bar, by status (always shown next to a labelled badge or %). */
const GOAL_BAR: Record<GoalStatus, string> = {
  not_started: 'bg-slate-400',
  on_track: 'bg-primary-500',
  at_risk: 'bg-amber-500',
  behind: 'bg-rose-500',
  completed: 'bg-emerald-500',
}
const CYCLE_BADGE: Record<CycleStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  active: 'bg-emerald-100 text-emerald-800',
  closed: 'bg-slate-200 text-slate-600',
}
const REVIEW_BADGE: Record<ReviewStatus, string> = {
  pending_self: 'bg-amber-100 text-amber-800',
  pending_manager: 'bg-sky-100 text-sky-800',
  completed: 'bg-emerald-100 text-emerald-800',
}

export function GoalStatusBadge({ status }: { status: GoalStatus }) {
  return <Badge color={GOAL_BADGE[status]}>{goalStatusLabel(status)}</Badge>
}
export function CycleStatusBadge({ status }: { status: CycleStatus }) {
  return <Badge color={CYCLE_BADGE[status]}>{cycleStatusLabel(status)}</Badge>
}
export function ReviewStatusBadge({ status }: { status: ReviewStatus }) {
  return <Badge color={REVIEW_BADGE[status]}>{reviewStatusLabel(status)}</Badge>
}

export function FeedbackKindBadge({ kind }: { kind: FeedbackKind }) {
  return kind === 'praise' ? (
    <Badge color="bg-emerald-50 text-emerald-700" className="gap-1"><ThumbsUp className="h-3 w-3" /> Praise</Badge>
  ) : (
    <Badge color="bg-amber-50 text-amber-800" className="gap-1"><Sparkles className="h-3 w-3" /> Suggestion</Badge>
  )
}
export function VisibilityBadge({ visibility }: { visibility: FeedbackVisibility }) {
  if (visibility !== 'manager_only') return null
  return <Badge color="bg-slate-100 text-slate-600" className="gap-1"><Lock className="h-3 w-3" /> Private to manager</Badge>
}

/* ---------------------------------------------------------------- progress */
export function ProgressBar({ value, status, className, size = 'sm', showLabel = true, barClassName }: { value: number; status?: GoalStatus; className?: string; size?: 'sm' | 'md'; showLabel?: boolean; barClassName?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)))
  const h = size === 'md' ? 'h-2.5' : 'h-1.5'
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className={cn('w-full min-w-16 flex-1 overflow-hidden rounded-full bg-slate-100', h)} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className={cn('rounded-full transition-[width]', h, barClassName ?? (status ? GOAL_BAR[status] : 'bg-primary-500'))} style={{ width: `${pct}%` }} />
      </div>
      {showLabel && <span className="w-10 shrink-0 text-right text-xs tabular-nums text-slate-600">{pct}%</span>}
    </div>
  )
}

/* ---------------------------------------------------------------- ratings */
export function RatingValue({ value, scale, className }: { value: number | null | undefined; scale: number; className?: string }) {
  if (value === null || value === undefined) return <span className={cn('text-slate-400', className)}>—</span>
  return (
    <span className={cn('tabular-nums', className)}>
      <span className="font-semibold text-slate-900">{value}</span>
      <span className="text-slate-400">/{scale}</span>
    </span>
  )
}

export function RatingPicker({ value, scale, onChange, disabled, invalid }: { value: number | null; scale: number; onChange: (v: number | null) => void; disabled?: boolean; invalid?: boolean }) {
  return (
    <div>
      <div className={cn('inline-flex flex-wrap gap-1.5 rounded-md', invalid && 'ring-2 ring-rose-300 ring-offset-2')} role="radiogroup">
        {Array.from({ length: scale }, (_, i) => i + 1).map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            disabled={disabled}
            onClick={() => onChange(value === n ? null : n)}
            className={cn(
              'h-9 w-9 rounded-md border text-sm font-semibold tabular-nums transition-colors disabled:opacity-50',
              value === n ? 'border-primary-600 bg-primary-600 text-white shadow-sm' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
            )}
          >
            {n}
          </button>
        ))}
      </div>
      <p className="mt-1 text-xs text-slate-500">1 = lowest, {scale} = highest</p>
    </div>
  )
}

/* ---------------------------------------------------------------- workflow stepper */
export function Steps({ steps }: { steps: { label: string; done: boolean; current?: boolean; hint?: React.ReactNode }[] }) {
  return (
    <ol className="flex flex-wrap items-start gap-x-2 gap-y-3">
      {steps.map((s, i) => (
        <li key={s.label} className="flex items-start gap-2">
          {i > 0 && <span className={cn('mt-3 hidden h-px w-8 sm:block', s.done || s.current ? 'bg-primary-300' : 'bg-slate-200')} />}
          <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
            s.done ? 'border-emerald-500 bg-emerald-500 text-white' : s.current ? 'border-primary-600 bg-primary-50 text-primary-700' : 'border-slate-300 bg-white text-slate-400')}>
            {s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span className="min-w-0">
            <span className={cn('block text-sm font-medium', s.done || s.current ? 'text-slate-800' : 'text-slate-500')}>{s.label}</span>
            {s.hint && <span className="block text-xs text-slate-500">{s.hint}</span>}
          </span>
        </li>
      ))}
    </ol>
  )
}

/* ---------------------------------------------------------------- misc */
export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <Card className="space-y-3 p-5">
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
    </Card>
  )
}

export function QA({ index, question, answer }: { index: number; question: string; answer?: string }) {
  return (
    <div>
      <p className="text-sm font-medium text-slate-800">{index + 1}. {question}</p>
      <p className={cn('mt-1 whitespace-pre-wrap text-sm', answer?.trim() ? 'text-slate-700' : 'italic text-slate-400')}>{answer?.trim() || 'No answer'}</p>
    </div>
  )
}
