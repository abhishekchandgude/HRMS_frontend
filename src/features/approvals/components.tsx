/* Building blocks shared by the inbox sections. */
import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react'
import type * as React from 'react'
import { Link } from 'react-router'

import type { InboxKind } from '@/api/approvals'
import { errorMessage } from '@/api/client'
import { Alert, Button, Card, CardHeader, Skeleton, Stat } from '@/components/ui'
import { cn } from '@/lib/utils'

import { cappedNote, INBOX_META } from './meta'

/** Card shell for one inbox type: header with count and module link, loading / error / empty states. */
export function SectionCard({ kind, count, isPending, error, shown, children }: {
  kind: InboxKind
  count: number | undefined
  isPending: boolean
  error?: unknown
  /** Rows actually listed (when the API caps the list below `count`). */
  shown?: number
  children: React.ReactNode
}) {
  const meta = INBOX_META[kind]
  const Icon = meta.icon
  const note = shown !== undefined && count !== undefined ? cappedNote(shown, count) : null
  return (
    <Card className={cn(meta.todo && 'border-dashed bg-slate-50/60 shadow-none')}>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Icon className={cn('h-4 w-4', meta.todo ? 'text-slate-400' : 'text-primary-600')} />
            {meta.title}
            {count !== undefined && !isPending && (
              <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', count ? (meta.todo ? 'bg-slate-200 text-slate-700' : 'bg-amber-100 text-amber-800') : 'bg-slate-100 text-slate-500')}>{count}</span>
            )}
          </span>
        }
        action={<Link to={meta.link} className="inline-flex shrink-0 items-center gap-1 text-sm text-primary-600 hover:underline">{meta.linkLabel} <ArrowRight className="h-3.5 w-3.5" /></Link>}
      />
      {isPending ? (
        <div className="space-y-3 p-5">
          <Skeleton className="h-10" />
          <Skeleton className="h-10" />
          <Skeleton className="h-10 w-2/3" />
        </div>
      ) : error ? (
        <div className="p-5"><Alert kind="error">{errorMessage(error, `Could not load ${meta.title.toLowerCase()}.`)}</Alert></div>
      ) : !count ? (
        <div className="flex items-center gap-2 px-5 py-6 text-sm text-slate-500"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> {meta.empty}</div>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">{children}</ul>
          {note && <p className="border-t border-slate-100 px-5 py-2 text-xs text-slate-500">{note} <Link to={meta.link} className="text-primary-600 hover:underline">See all</Link></p>}
        </>
      )}
    </Card>
  )
}

/** One inbox row: who · what · actions. */
export function InboxRow({ who, children, actions }: { who: React.ReactNode; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3">
      <div className="min-w-[180px] flex-1">{who}</div>
      <div className="min-w-[200px] flex-[1.4] text-sm">{children}</div>
      {actions && <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">{actions}</div>}
    </li>
  )
}

/** Compact approve / reject buttons. */
export function QuickDecision({ onApprove, onReject, approveLabel = 'Approve', rejectLabel = 'Reject' }: { onApprove?: () => void; onReject?: () => void; approveLabel?: string; rejectLabel?: string }) {
  return (
    <>
      {onApprove && <Button size="sm" variant="success" onClick={onApprove} title={approveLabel} aria-label={approveLabel}><CheckCircle2 className="h-4 w-4" /></Button>}
      {onReject && <Button size="sm" variant="secondary" className="text-rose-600" onClick={onReject} title={rejectLabel} aria-label={rejectLabel}><XCircle className="h-4 w-4" /></Button>}
    </>
  )
}

/** Stat tile that doubles as the inbox type filter. */
export function FilterTile({ label, value, hint, icon, active, muted, onClick }: { label: string; value: React.ReactNode; hint?: React.ReactNode; icon: React.ReactNode; active: boolean; muted?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn('rounded-lg text-left transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500', active ? 'ring-2 ring-primary-500' : 'hover:shadow-md')}>
      <Stat label={label} value={value} hint={hint} icon={icon} className={cn('h-full', muted && 'border-dashed bg-slate-50/60 shadow-none')} />
    </button>
  )
}

/** Small "Open" link to the item in its module. */
export function OpenLink({ to, state, label = 'Open' }: { to: string; state?: unknown; label?: string }) {
  return (
    <Link to={to} state={state} className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-primary-600 hover:bg-primary-50">
      {label} <ArrowRight className="h-3.5 w-3.5" />
    </Link>
  )
}
