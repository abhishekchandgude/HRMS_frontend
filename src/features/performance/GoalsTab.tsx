import { MessageSquarePlus, Pencil, Plus, Target, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type Goal, GOAL_STATUSES, useAllCycles, useDeleteGoal, useGoals, useTeamMembers } from '@/api/performance'
import { useCan } from '@/app/guards'
import { Badge, Button, Card, ConfirmDialog, EmptyState, Pagination, SearchInput, Select, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell, EmployeePicker } from '@/features/attendance/components/shared'
import { CheckInModal, GoalFormModal } from './components/GoalModals'
import { GoalStatusBadge, ProgressBar, TableSkeleton } from './components/shared'
import { BASE, cleanParams, isOverdue, pickView, useDebounced, useKeyedState, usePage } from './utils'

const PAGE = 20
type View = 'mine' | 'team' | 'all'

const ORDERINGS = [
  { value: 'due_date', label: 'Due date (soonest)' },
  { value: '-created_at', label: 'Newest first' },
  { value: 'progress', label: 'Least progress' },
  { value: '-progress', label: 'Most progress' },
  { value: '-weight', label: 'Highest weight' },
]

export function GoalsTab() {
  const { isStaff, isApprover } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const navigate = useNavigate()
  const team = useTeamMembers(employeeId)
  const hasTeam = !!employeeId && (isApprover || (team.data?.length ?? 0) > 0)
  const [sp, setSp] = useSearchParams()

  const views: { value: View; label: string }[] = [
    ...(employeeId ? [{ value: 'mine' as const, label: 'My goals' }] : []),
    ...(hasTeam ? [{ value: 'team' as const, label: 'My team' }] : []),
    ...(isStaff ? [{ value: 'all' as const, label: 'All goals' }] : []),
  ]
  const view = pickView(sp.get('view'), views.map((v) => v.value))
  const setView = (v: View) => setSp((p) => { const n = new URLSearchParams(p); n.set('view', v); return n }, { replace: true })

  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [cycle, setCycle] = React.useState('')
  const [employee, setEmployee] = useKeyedState('', view ?? '')
  const [ordering, setOrdering] = React.useState('due_date')
  const q = useDebounced(search)
  const [page, setPage] = usePage(view, q, status, cycle, employee, ordering)

  const cycles = useAllCycles()
  const goals = useGoals(
    cleanParams({ page, page_size: PAGE, ordering, scope: view === 'all' ? undefined : view, search: q, status, cycle, employee: view === 'mine' ? undefined : employee }),
    !!view,
  )

  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Goal | null>(null)
  const [checkIn, setCheckIn] = React.useState<Goal | null>(null)
  const [deleting, setDeleting] = React.useState<Goal | null>(null)
  const del = useDeleteGoal()

  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success('Goal deleted')
      setDeleting(null)
    } catch (err) {
      toast.error('Could not delete goal', errorMessage(err))
    }
  }

  if (!view) {
    return <Card><EmptyState icon={<Target className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so there are no goals to show. Ask HR to link your profile." /></Card>
  }

  const showOwner = view !== 'mine'
  const filtered = !!(q || status || cycle || employee)
  const rows = goals.data?.results ?? []

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        {views.length > 1 ? <Tabs value={view} onChange={setView} tabs={views} /> : <div />}
        <Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus className="h-4 w-4" /> New goal</Button>
      </div>

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <SearchInput value={search} onChange={setSearch} placeholder={showOwner ? 'Search goal or person…' : 'Search goals…'} className="lg:col-span-1" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">All statuses</option>
            {GOAL_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
          <Select value={cycle} onChange={(e) => setCycle(e.target.value)} aria-label="Review cycle">
            <option value="">All cycles</option>
            {(cycles.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          {view === 'all' ? (
            <EmployeePicker value={employee} onChange={(id) => setEmployee(id)} placeholder="All employees" />
          ) : view === 'team' ? (
            <Select value={employee} onChange={(e) => setEmployee(e.target.value)} aria-label="Team member">
              <option value="">Whole team</option>
              {[...(team.data ?? [])].sort((a, b) => a.full_name.localeCompare(b.full_name)).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </Select>
          ) : null}
          <Select value={ordering} onChange={(e) => setOrdering(e.target.value)} aria-label="Sort by" className={cn(view === 'mine' && 'lg:col-span-2')}>
            {ORDERINGS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
        </div>
      </Card>

      {goals.isPending ? <TableSkeleton /> : !rows.length ? (
        <Card>
          <EmptyState icon={<Target className="h-8 w-8" />}
            title={filtered ? 'No goals match these filters' : view === 'mine' ? 'You have no goals yet' : view === 'team' ? 'Your team has no goals yet' : 'No goals yet'}
            description={filtered ? 'Try clearing a filter or searching for something else.' : view === 'mine' ? 'Set a goal with a measurable key result, then check in as you make progress.' : 'Goals your direct reports set, or that you set for them, appear here.'}
            action={!filtered ? <Button onClick={() => { setEditing(null); setFormOpen(true) }}><Plus className="h-4 w-4" /> New goal</Button> : undefined} />
        </Card>
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th>Goal</th>
                {showOwner && <th>Owner</th>}
                <th>Cycle</th>
                <th className="text-right">Weight</th>
                <th>Due</th>
                <th className="w-48">Progress</th>
                <th>Status</th>
                <th />
              </tr>
            </THead>
            <TBody>
              {rows.map((g) => (
                <tr key={g.id} className="cursor-pointer" onClick={() => navigate(`${BASE}/goals/${g.id}`)}>
                  <td className="max-w-sm">
                    <p className="truncate font-medium text-slate-800">{g.title}</p>
                    {g.key_result && <p className="truncate text-xs text-slate-500" title={g.key_result}>{g.key_result}</p>}
                  </td>
                  {showOwner && <td><EmployeeCell e={g.employee_detail} /></td>}
                  <td className="text-xs text-slate-600">{g.cycle_name ?? <span className="text-slate-400">—</span>}</td>
                  <td className="text-right tabular-nums">{g.weight ? `${g.weight}%` : <span className="text-slate-400">—</span>}</td>
                  <td className="whitespace-nowrap text-xs">
                    {g.due_date ? <span className={cn(isOverdue(g.due_date, g.status) ? 'font-medium text-rose-700' : 'text-slate-600')}>{fmtDate(g.due_date)}</span> : <span className="text-slate-400">—</span>}
                    {isOverdue(g.due_date, g.status) && <Badge color="bg-rose-50 text-rose-700" className="ml-1">Overdue</Badge>}
                  </td>
                  <td><ProgressBar value={g.progress} status={g.status} /></td>
                  <td><GoalStatusBadge status={g.status} /></td>
                  <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                    <Button variant="ghost" size="sm" onClick={() => setCheckIn(g)} title="Check in"><MessageSquarePlus className="h-4 w-4" /> Check in</Button>
                    <Button variant="ghost" size="sm" onClick={() => { setEditing(g); setFormOpen(true) }} aria-label="Edit goal" title="Edit"><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setDeleting(g)} aria-label="Delete goal" title="Delete"><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={goals.data?.count ?? 0} onPage={setPage} />
        </>
      )}

      <GoalFormModal open={formOpen} onClose={() => setFormOpen(false)} goal={editing} defaultEmployee={view === 'team' && employee ? employee : undefined} />
      <CheckInModal goal={checkIn} onClose={() => setCheckIn(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={confirmDelete} loading={del.isPending} danger confirmLabel="Delete goal"
        title="Delete this goal?" description={deleting ? `"${deleting.title}" and all of its check-ins will be permanently removed.` : undefined} />
    </div>
  )
}
