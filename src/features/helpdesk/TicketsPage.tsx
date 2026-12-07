import { Inbox, LifeBuoy, MessageSquare, Paperclip, Plus, UserCheck } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import {
  ACTIVE_TICKET_STATUSES,
  type Ticket,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketStatus,
  useTicketAssignees,
  useTicketCategories,
  useTickets,
  useTicketStats,
} from '@/api/helpdesk'
import { useCan } from '@/app/guards'
import { Button, Card, CardBody, EmptyState, Pagination, SearchInput, Select, Skeleton, Stat, Table, Tabs, TBody, THead } from '@/components/ui'
import { cn, fmtDateTime, fmtRelative } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { RaiseTicketModal } from './components/RaiseTicketModal'
import { EmployeeCell, EmployeeSelect, HelpdeskHeader, PriorityBadge, TicketStatusBadge } from './components/shared'
import { HELPDESK_BASE } from './utils'

const PAGE = 20

/** `active` = open / in progress / waiting; `done` = resolved / closed. */
type StatusFilter = 'active' | 'done' | 'all' | TicketStatus

function statusParams(s: StatusFilter): Record<string, string> {
  if (s === 'all') return {}
  if (s === 'active') return { status__in: ACTIVE_TICKET_STATUSES.join(',') }
  if (s === 'done') return { status__in: 'resolved,closed' }
  return { status: s }
}

function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms)
    return () => window.clearTimeout(t)
  }, [value, ms])
  return v
}

export function TicketsPage() {
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const navigate = useNavigate()
  const [raiseOpen, setRaiseOpen] = React.useState(false)
  const open = (t: Ticket) => navigate(`${HELPDESK_BASE}/tickets/${t.id}`)
  const raise = () => setRaiseOpen(true)

  return (
    <div>
      <HelpdeskHeader
        description={isStaff ? 'Triage employee tickets, reply to questions and keep track of HR requests.' : 'Ask HR a question or report a problem, and follow the conversation.'}
        actions={employeeId ? <Button onClick={raise}><Plus className="h-4 w-4" /> Raise ticket</Button> : undefined}
      />
      {isStaff ? <StaffQueue onOpen={open} onRaise={raise} /> : <MyTickets onOpen={open} onRaise={raise} />}
      <RaiseTicketModal open={raiseOpen} onClose={() => setRaiseOpen(false)} onCreated={open} />
    </div>
  )
}

function TicketTitle({ t }: { t: Ticket }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <span className="shrink-0 font-mono text-xs text-slate-500">{t.code}</span>
        <span className="truncate font-medium text-slate-800">{t.subject}</span>
      </div>
      <div className="mt-0.5 flex items-center gap-3 text-xs text-slate-400">
        <span title={fmtDateTime(t.created_at)}>Raised {fmtRelative(t.created_at)}</span>
        {!!t.comment_count && <span className="inline-flex items-center gap-1"><MessageSquare className="h-3 w-3" />{t.comment_count}</span>}
        {t.attachment && <Paperclip className="h-3 w-3" aria-label="Has attachment" />}
      </div>
    </div>
  )
}

function LastActivity({ t }: { t: Ticket }) {
  const at = t.last_activity_at ?? t.created_at
  return <td className="whitespace-nowrap text-xs text-slate-500" title={fmtDateTime(at)}>{fmtRelative(at)}</td>
}

/* ====================================================================== employee view (also "Raised by me" for HR) */
function MyTickets({ onOpen, onRaise, mine = false }: { onOpen: (t: Ticket) => void; onRaise: () => void; mine?: boolean }) {
  const employeeId = useAuthStore((s) => s.employeeId)
  const [tab, setTab] = React.useState<'active' | 'done' | 'all'>('active')
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const q = useDebounced(search.trim())
  const tickets = useTickets({ page, page_size: PAGE, ordering: '-last_activity_at', ...(mine ? { mine: 1 } : {}), ...statusParams(tab), ...(q ? { search: q } : {}) }, !!employeeId)

  if (!employeeId) {
    return <Card><EmptyState icon={<LifeBuoy className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so you cannot raise tickets yet. Ask HR to link your profile." /></Card>
  }
  const rows = tickets.data?.results ?? []
  return (
    <Card>
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-3">
        <Tabs value={tab} onChange={(v) => { setTab(v); setPage(1) }} className="border-b-0" tabs={[{ value: 'active', label: 'Active' }, { value: 'done', label: 'Resolved & closed' }, { value: 'all', label: 'All' }]} />
        <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search tickets…" className="mb-2 w-full sm:w-64" />
      </div>
      {tickets.isPending ? (
        <CardBody><Skeleton className="h-48 w-full" /></CardBody>
      ) : !rows.length ? (
        q ? <EmptyState title="No matching tickets" description="Try a different search term." />
          : tab === 'active' ? <EmptyState icon={<Inbox className="h-8 w-8" />} title="No open tickets" description="Need help with payroll, leave, documents or IT access? Raise a ticket and HR will get back to you." action={<Button onClick={onRaise}><Plus className="h-4 w-4" /> Raise ticket</Button>} />
          : <EmptyState icon={<Inbox className="h-8 w-8" />} title="Nothing here yet" description={tab === 'done' ? 'Resolved and closed tickets will appear here.' : 'You have not raised any tickets.'} />
      ) : (
        <>
          <Table className="rounded-none border-0 border-t">
            <THead><tr><th>Ticket</th><th>Category</th><th>Priority</th><th>Status</th><th>Handled by</th><th>Last activity</th></tr></THead>
            <TBody>
              {rows.map((t) => (
                <tr key={t.id} className="cursor-pointer" onClick={() => onOpen(t)}>
                  <td className="max-w-md"><TicketTitle t={t} /></td>
                  <td className="whitespace-nowrap text-slate-600">{t.category_name ?? <span className="text-slate-400">—</span>}</td>
                  <td><PriorityBadge priority={t.priority} /></td>
                  <td className="whitespace-nowrap"><TicketStatusBadge status={t.status} /></td>
                  <td className="whitespace-nowrap text-slate-600">{t.assignee_name ?? <span className="text-slate-400">HR team</span>}</td>
                  <LastActivity t={t} />
                </tr>
              ))}
            </TBody>
          </Table>
          <div className="px-4"><Pagination page={page} pageSize={PAGE} count={tickets.data?.count ?? 0} onPage={setPage} /></div>
        </>
      )}
    </Card>
  )
}

/* ====================================================================== HR / admin queue */
function StaffQueue({ onOpen, onRaise }: { onOpen: (t: Ticket) => void; onRaise: () => void }) {
  const employeeId = useAuthStore((s) => s.employeeId)
  const [scope, setScope] = React.useState<'queue' | 'raised'>('queue')
  return (
    <>
      {employeeId && (
        <Tabs className="mb-4" value={scope} onChange={setScope} tabs={[{ value: 'queue', label: 'All tickets' }, { value: 'raised', label: 'Raised by me' }]} />
      )}
      {scope === 'queue' || !employeeId ? <Queue onOpen={onOpen} /> : <MyTickets mine onOpen={onOpen} onRaise={onRaise} />}
    </>
  )
}

interface QueueFilters {
  status: StatusFilter
  priority: string
  category: string
  /** '', 'none' (unassigned), 'me' or a user id */
  assignee: string
  employee: string
  search: string
}
const DEFAULT_FILTERS: QueueFilters = { status: 'active', priority: '', category: '', assignee: '', employee: '', search: '' }

function Queue({ onOpen }: { onOpen: (t: Ticket) => void }) {
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const stats = useTicketStats()
  const categories = useTicketCategories()
  const assignees = useTicketAssignees()
  const [f, setF] = React.useState<QueueFilters>(DEFAULT_FILTERS)
  const [ordering, setOrdering] = React.useState('-last_activity_at')
  const [page, setPage] = React.useState(1)
  const q = useDebounced(f.search.trim())
  const update = (patch: Partial<QueueFilters>) => {
    setF((prev) => ({ ...prev, ...patch }))
    setPage(1)
  }
  const reset = () => update(DEFAULT_FILTERS)

  const assigneeParams: Record<string, unknown> =
    f.assignee === 'none' ? { assignee__isnull: true } : f.assignee === 'me' ? { assignee: userId } : f.assignee ? { assignee: f.assignee } : {}
  const tickets = useTickets({
    page,
    page_size: PAGE,
    ordering,
    ...statusParams(f.status),
    ...(f.priority ? { priority: f.priority } : {}),
    ...(f.category ? { category: f.category } : {}),
    ...(f.employee ? { employee: f.employee } : {}),
    ...assigneeParams,
    ...(q ? { search: q } : {}),
  })

  const by = stats.data?.by_status ?? {}
  const only = (status: StatusFilter, assignee = '') => update({ ...DEFAULT_FILTERS, status, assignee })
  const isOnly = (status: StatusFilter, assignee = '') =>
    f.status === status && f.assignee === assignee && !f.priority && !f.category && !f.employee && !f.search
  const tiles: { label: string; value?: number; status: StatusFilter; assignee?: string; hint: string }[] = [
    { label: 'Open', value: by.open ?? 0, status: 'open', hint: 'New, not yet picked up' },
    { label: 'In progress', value: by.in_progress ?? 0, status: 'in_progress', hint: 'Being worked on' },
    { label: 'Waiting on employee', value: by.waiting_on_employee ?? 0, status: 'waiting_on_employee', hint: 'Needs a reply from them' },
    { label: 'Unassigned', value: stats.data?.unassigned, status: 'active', assignee: 'none', hint: 'Active, nobody assigned' },
    { label: 'Assigned to me', value: stats.data?.mine, status: 'active', assignee: 'me', hint: 'Active tickets on your plate' },
  ]

  const rows = tickets.data?.results ?? []
  const filtered = !isOnly('active')

  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {stats.isPending
          ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)
          : tiles.map((t) => {
              const active = isOnly(t.status, t.assignee)
              return (
                <button key={t.label} type="button" aria-pressed={active} onClick={() => (active ? reset() : only(t.status, t.assignee))}
                  className={cn('rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500', active && 'ring-2 ring-primary-500')}>
                  <Stat label={t.label} value={t.value ?? '—'} hint={t.hint} className="h-full transition-colors hover:border-primary-300" />
                </button>
              )
            })}
      </div>

      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-7">
          <SearchInput value={f.search} onChange={(search) => update({ search })} placeholder="Subject, description or employee…" className="md:col-span-3 xl:col-span-2" />
          <Select value={f.status} onChange={(e) => update({ status: e.target.value as StatusFilter })} aria-label="Status">
            <option value="active">Active (open, in progress, waiting)</option>
            <option value="done">Resolved &amp; closed</option>
            <option value="all">All statuses</option>
            {TICKET_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <Select value={f.priority} onChange={(e) => update({ priority: e.target.value })} aria-label="Priority">
            <option value="">All priorities</option>
            {TICKET_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </Select>
          <Select value={f.category} onChange={(e) => update({ category: e.target.value })} aria-label="Category">
            <option value="">All categories</option>
            {(categories.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (inactive)'}</option>)}
          </Select>
          <Select value={f.assignee} onChange={(e) => update({ assignee: e.target.value })} aria-label="Assignee">
            <option value="">Any assignee</option>
            <option value="none">Unassigned</option>
            <option value="me">Assigned to me</option>
            {(assignees.data ?? []).filter((u) => u.id !== userId).map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
          </Select>
          <EmployeeSelect value={f.employee} onChange={(employee) => update({ employee })} placeholder="All employees" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
          <span>{tickets.data ? `${tickets.data.count} ticket${tickets.data.count === 1 ? '' : 's'}` : ''}</span>
          <div className="flex items-center gap-2">
            {filtered && <Button variant="ghost" size="sm" onClick={reset}>Clear filters</Button>}
            <Select value={ordering} onChange={(e) => { setOrdering(e.target.value); setPage(1) }} className="h-8 w-48 text-xs" aria-label="Sort by">
              <option value="-last_activity_at">Recent activity first</option>
              <option value="-created_at">Newest first</option>
              <option value="created_at">Oldest first</option>
              <option value="-number">Ticket number (desc)</option>
            </Select>
          </div>
        </div>
      </Card>

      {tickets.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : !rows.length ? (
        <Card>
          {filtered ? (
            <EmptyState icon={<Inbox className="h-8 w-8" />} title="No tickets match these filters" description="Widen the filters or clear them to see the whole queue." action={<Button variant="secondary" onClick={reset}>Clear filters</Button>} />
          ) : (
            <EmptyState icon={<UserCheck className="h-8 w-8" />} title="The queue is clear" description="No active tickets right now. New tickets raised by employees will appear here." />
          )}
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Ticket</th><th>Employee</th><th>Category</th><th>Priority</th><th>Status</th><th>Assignee</th><th>Last activity</th></tr></THead>
            <TBody>
              {rows.map((t) => (
                <tr key={t.id} className="cursor-pointer" onClick={() => onOpen(t)}>
                  <td className="max-w-sm"><TicketTitle t={t} /></td>
                  <td className="max-w-[220px]"><EmployeeCell e={t.employee_detail} /></td>
                  <td className="whitespace-nowrap text-slate-600">{t.category_name ?? <span className="text-slate-400">—</span>}</td>
                  <td><PriorityBadge priority={t.priority} /></td>
                  <td className="whitespace-nowrap"><TicketStatusBadge status={t.status} /></td>
                  <td className="whitespace-nowrap">
                    {!t.assignee ? <span className="text-amber-700">Unassigned</span>
                      : t.assignee === userId ? <span className="font-medium text-primary-700">You</span>
                      : t.assignee_name}
                  </td>
                  <LastActivity t={t} />
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={tickets.data?.count ?? 0} onPage={setPage} />
        </>
      )}
    </>
  )
}
