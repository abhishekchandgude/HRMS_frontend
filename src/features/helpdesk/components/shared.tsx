/* Small building blocks shared by the helpdesk pages. */
import { Star } from 'lucide-react'
import * as React from 'react'
import { useLocation, useNavigate } from 'react-router'

import { type LetterRequestStatus, type TicketPriority, type TicketStatus, useLetterRequests } from '@/api/helpdesk'
import { useEmployeesLite } from '@/api/leave'
import type { EmployeeLite } from '@/api/types'
import { useCan } from '@/app/guards'
import { Avatar, Badge, PageHeader, Select, Tabs } from '@/components/ui'
import { cn, titleCase } from '@/lib/utils'

import { HELPDESK_BASE, PRIORITY_COLORS, priorityLabel, REQUEST_STATUS_COLORS, TICKET_STATUS_COLORS, ticketStatusLabel } from '../utils'

/* ---------------------------------------------------------------- header + section nav */
type Section = 'tickets' | 'letters' | 'categories' | 'templates'

function sectionOf(pathname: string): Section {
  const rest = pathname.slice(pathname.indexOf(HELPDESK_BASE) + HELPDESK_BASE.length)
  if (rest.startsWith('/letters')) return 'letters'
  if (rest.startsWith('/categories')) return 'categories'
  if (rest.startsWith('/templates')) return 'templates'
  return 'tickets'
}

export function HelpdeskHeader({ description, actions }: { description?: React.ReactNode; actions?: React.ReactNode }) {
  const { isStaff } = useCan()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const pending = useLetterRequests({ status: 'pending', page_size: 1 }, isStaff)
  const tabs: { value: Section; label: string; count?: number }[] = [
    { value: 'tickets', label: 'Tickets' },
    { value: 'letters', label: 'Letters', count: isStaff && pending.data?.count ? pending.data.count : undefined },
    ...(isStaff
      ? [
          { value: 'categories' as const, label: 'Categories' },
          { value: 'templates' as const, label: 'Letter templates' },
        ]
      : []),
  ]
  return (
    <>
      <PageHeader title="Helpdesk" description={description} actions={actions} />
      <Tabs className="mb-5" tabs={tabs} value={sectionOf(pathname)} onChange={(v) => navigate(v === 'tickets' ? HELPDESK_BASE : `${HELPDESK_BASE}/${v}`)} />
    </>
  )
}

/* ---------------------------------------------------------------- badges */
export function TicketStatusBadge({ status, className }: { status: TicketStatus; className?: string }) {
  return <Badge color={TICKET_STATUS_COLORS[status]} className={className}>{ticketStatusLabel(status)}</Badge>
}

export function PriorityBadge({ priority, className }: { priority: TicketPriority; className?: string }) {
  return <Badge color={PRIORITY_COLORS[priority]} className={className}>{priorityLabel(priority)}</Badge>
}

export function RequestStatusBadge({ status, className }: { status: LetterRequestStatus; className?: string }) {
  return <Badge color={REQUEST_STATUS_COLORS[status]} className={className}>{titleCase(status)}</Badge>
}

/* ---------------------------------------------------------------- people */
export function EmployeeCell({ e, className }: { e: EmployeeLite; className?: string }) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2', className)}>
      <Avatar name={e.full_name} src={e.avatar} size="sm" />
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-800">{e.full_name}</p>
        <p className="truncate text-xs text-slate-500">
          {e.designation_title ?? e.employee_code}
          {e.department_name ? ` · ${e.department_name}` : ''}
        </p>
      </div>
    </div>
  )
}

export function EmployeeSelect({ value, onChange, placeholder = 'All employees', allowEmpty = true, className, invalid }: { value: string; onChange: (id: string) => void; placeholder?: string; allowEmpty?: boolean; className?: string; invalid?: boolean }) {
  const { data, isPending } = useEmployeesLite()
  const sorted = React.useMemo(() => [...(data ?? [])].sort((a, b) => a.full_name.localeCompare(b.full_name)), [data])
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value)} className={className} disabled={isPending} aria-invalid={invalid || undefined}>
      {(allowEmpty || !value) && <option value="">{isPending ? 'Loading…' : allowEmpty ? placeholder : 'Select employee'}</option>}
      {sorted.map((e) => (
        <option key={e.id} value={e.id}>
          {e.full_name} ({e.employee_code})
        </option>
      ))}
    </Select>
  )
}

/* ---------------------------------------------------------------- rating */
export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn('h-4 w-4', i <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
      ))}
    </span>
  )
}

export function StarInput({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const [hover, setHover] = React.useState(0)
  const shown = hover || value
  const labels = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']
  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" onClick={() => onChange(i)} onMouseEnter={() => setHover(i)} aria-label={`${i} star${i > 1 ? 's' : ''}`} aria-pressed={value === i} className="rounded p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500">
            <Star className={cn('h-6 w-6 transition-colors', i <= shown ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
          </button>
        ))}
      </div>
      {shown > 0 && <span className="text-sm text-slate-600">{labels[shown]}</span>}
    </div>
  )
}
