/* Display building blocks shared by the expense pages. Components only. */
import { Banknote, CheckCircle2, Circle, FilePlus2, Send, UserCheck, XCircle } from 'lucide-react'
import type { ComponentType } from 'react'

import type { ClaimStatus, ExpenseClaim, ExpenseEvent, Money } from '@/api/expenses'
import { PrivateFileLink } from '@/components/PrivateFileLink'
import { Badge } from '@/components/ui'
import { cn, fmtDate, fmtDateTime, titleCase } from '@/lib/utils'

import { type CategoryUsage, fmtAmount, fmtMoney, receiptFileName, STATUS_META } from '../utils'

export function ClaimStatusBadge({ status, className }: { status: ClaimStatus; className?: string }) {
  const meta = STATUS_META[status] ?? { label: titleCase(status), color: undefined }
  return <Badge color={meta.color} className={className}>{meta.label}</Badge>
}

export function MoneyText({ value, currency, className }: { value: Money | null | undefined; currency?: string; className?: string }) {
  return <span className={cn('tabular-nums', className)}>{fmtMoney(value, currency)}</span>
}

/** Receipts are private: opened through the authenticated API, never a public URL. */
export function ReceiptLink({ url, name, compact = false }: { url: string; name?: string | null; compact?: boolean }) {
  const label = name || receiptFileName(url)
  return (
    <PrivateFileLink url={url} name={name} title={label} className="max-w-[180px]">
      <span className="truncate">{compact ? 'View' : label}</span>
    </PrivateFileLink>
  )
}

/* ---------------------------------------------------------------- Workflow progress */
type StepState = 'done' | 'current' | 'rejected' | 'todo'
interface Step {
  label: string
  state: StepState
  detail?: string
}

function buildSteps(c: ExpenseClaim): Step[] {
  const hasManager = !!c.manager_user || !!c.manager_approved_at
  const steps: Step[] = [
    { label: 'Submitted', state: c.submitted_at && c.status !== 'draft' ? 'done' : 'todo', detail: c.submitted_at ? fmtDateTime(c.submitted_at) : undefined },
  ]
  if (hasManager) {
    steps.push({
      label: 'Manager approval',
      state: c.manager_approved_at && c.status !== 'draft' ? 'done' : 'todo',
      detail: c.manager_approved_at ? `${c.manager_approved_by_name ?? ''} · ${fmtDate(c.manager_approved_at)}` : c.manager_name ?? undefined,
    })
  }
  steps.push({
    label: 'HR approval',
    state: c.approved_at && c.status !== 'draft' && c.status !== 'rejected' ? 'done' : 'todo',
    detail: c.approved_at ? `${c.approved_by_name ?? ''} · ${fmtDate(c.approved_at)}` : undefined,
  })
  steps.push({
    label: 'Reimbursed',
    state: c.status === 'reimbursed' ? 'done' : 'todo',
    detail: c.reimbursed_on ? `${fmtDate(c.reimbursed_on)}${c.payment_reference ? ` · ${c.payment_reference}` : ''}` : undefined,
  })
  const next = steps.findIndex((s) => s.state === 'todo')
  if (next > 0 && c.status === 'rejected') {
    steps[next] = { ...steps[next], state: 'rejected', detail: c.rejected_by_name ? `${c.rejected_by_name} · ${fmtDate(c.rejected_at)}` : 'Rejected' }
  } else if (next >= 0 && c.status !== 'draft' && c.status !== 'rejected') {
    steps[next] = { ...steps[next], state: 'current' }
  }
  return steps
}

const STEP_STYLE: Record<StepState, { dot: string; text: string }> = {
  done: { dot: 'bg-emerald-500 text-white', text: 'text-slate-900' },
  current: { dot: 'bg-amber-100 text-amber-700 ring-2 ring-amber-400', text: 'text-slate-900' },
  rejected: { dot: 'bg-rose-500 text-white', text: 'text-rose-700' },
  todo: { dot: 'bg-slate-100 text-slate-400', text: 'text-slate-400' },
}

export function ClaimProgress({ claim }: { claim: ExpenseClaim }) {
  const steps = buildSteps(claim)
  return (
    <ol className="grid gap-4 sm:grid-flow-col sm:auto-cols-fr">
      {steps.map((s, i) => {
        const style = STEP_STYLE[s.state]
        return (
          <li key={s.label} className="flex items-start gap-2.5">
            <span className={cn('mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold', style.dot)}>
              {s.state === 'done' ? <CheckCircle2 className="h-4 w-4" /> : s.state === 'rejected' ? <XCircle className="h-4 w-4" /> : i + 1}
            </span>
            <div className="min-w-0">
              <p className={cn('text-sm font-medium', style.text)}>{s.state === 'rejected' ? 'Rejected' : s.label}</p>
              {s.detail ? <p className="truncate text-xs text-slate-500" title={s.detail}>{s.detail}</p> : s.state === 'current' ? <p className="text-xs text-amber-700">In progress</p> : null}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------------------------------------------------------------- Event history */
const EVENT_META: Record<string, { label: string; icon: ComponentType<{ className?: string }>; color: string }> = {
  created: { label: 'Created', icon: FilePlus2, color: 'bg-slate-100 text-slate-600' },
  submitted: { label: 'Submitted for approval', icon: Send, color: 'bg-amber-100 text-amber-700' },
  manager_approved: { label: 'Approved by manager', icon: UserCheck, color: 'bg-sky-100 text-sky-700' },
  approved: { label: 'Approved', icon: CheckCircle2, color: 'bg-emerald-100 text-emerald-700' },
  rejected: { label: 'Rejected', icon: XCircle, color: 'bg-rose-100 text-rose-700' },
  reimbursed: { label: 'Reimbursed', icon: Banknote, color: 'bg-violet-100 text-violet-700' },
}

export function EventTimeline({ events }: { events: ExpenseEvent[] }) {
  if (!events.length) return <p className="text-sm text-slate-500">No activity yet.</p>
  return (
    <ol className="relative space-y-5 before:absolute before:bottom-2 before:left-[13px] before:top-2 before:w-px before:bg-slate-200">
      {events.map((e) => {
        const meta = EVENT_META[e.action] ?? { label: titleCase(e.action), icon: Circle, color: 'bg-slate-100 text-slate-600' }
        const Icon = meta.icon
        return (
          <li key={e.id} className="relative flex gap-3">
            <span className={cn('relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-white', meta.color)}>
              <Icon className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-medium text-slate-800">{meta.label}</p>
              <p className="text-xs text-slate-500">{e.actor_name ?? 'System'} · {fmtDateTime(e.created_at)}</p>
              {e.note && <p className="mt-1 whitespace-pre-line rounded-md bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700">{e.note}</p>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ---------------------------------------------------------------- Per-claim category limits (meter list) */
export function CategoryLimits({ usage }: { usage: CategoryUsage[] }) {
  if (!usage.length) return null
  return (
    <ul className="space-y-3">
      {usage.map(({ category, used, limit }) => {
        const pct = limit > 0 ? (used / limit) * 100 : 0
        const tone = pct > 100 ? { fill: 'bg-rose-500', track: 'bg-rose-100', text: 'text-rose-700' } : pct >= 80 ? { fill: 'bg-amber-500', track: 'bg-amber-100', text: 'text-amber-700' } : { fill: 'bg-primary-500', track: 'bg-primary-100', text: 'text-slate-500' }
        return (
          <li key={category.id} title={`${category.name}: ${fmtAmount(used)} of ${fmtAmount(limit)} used (${Math.round(pct)}%)`}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-slate-700">{category.name}</span>
              <span className={cn('shrink-0 text-xs tabular-nums', tone.text)}>{fmtAmount(used)} / {fmtAmount(limit)}</span>
            </div>
            <div className={cn('h-2 w-full overflow-hidden rounded-full', tone.track)}>
              <div className={cn('h-2 rounded-full', tone.fill)} style={{ width: `${Math.min(100, pct)}%` }} />
            </div>
            {pct > 100 && <p className="mt-1 text-xs text-rose-700">Over the per-claim limit. Reduce the amount or the claim cannot be submitted.</p>}
          </li>
        )
      })}
    </ul>
  )
}
