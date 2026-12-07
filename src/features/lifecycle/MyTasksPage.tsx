import { addDays, format, parseISO } from 'date-fns'
import { AlarmClock, CalendarClock, CheckCircle2, ClipboardList, ListTodo } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { type ChecklistTask, type TaskScope, useChecklists, useMyTasks } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Card, CardBody, CardHeader, EmptyState, Skeleton, Stat, Tabs } from '@/components/ui'
import { fmtDate, todayISO } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { ChecklistStatusBadge, KindBadge, Progress } from './components/shared'
import { TaskList } from './components/TaskList'
import { anchorLabel } from './lib'

export default function MyTasksPage() {
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const [scope, setScope] = React.useState<TaskScope>('open')
  const openTasks = useMyTasks('open')
  const tasks = useMyTasks(scope)
  const today = todayISO()
  const weekAhead = format(addDays(parseISO(today), 7), 'yyyy-MM-dd')
  const open = openTasks.data ?? []
  const overdue = open.filter((t) => t.due_date && t.due_date < today).length
  const dueSoon = open.filter((t) => t.due_date && t.due_date >= today && t.due_date <= weekAhead).length

  const groups = React.useMemo(() => {
    const map = new Map<string, ChecklistTask[]>()
    for (const t of tasks.data ?? []) {
      const list = map.get(t.checklist)
      if (list) list.push(t)
      else map.set(t.checklist, [t])
    }
    return [...map.values()]
  }, [tasks.data])

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Open tasks" value={openTasks.isPending ? '…' : open.length} icon={<ListTodo className="h-5 w-5" />} hint={isStaff ? 'Assigned to you or the HR pool' : 'Assigned to you'} />
        <Stat label="Overdue" value={openTasks.isPending ? '…' : <span className={overdue ? 'text-rose-600' : undefined}>{overdue}</span>} icon={<AlarmClock className="h-5 w-5" />} hint="Past their due date" />
        <Stat label="Due this week" value={openTasks.isPending ? '…' : dueSoon} icon={<CalendarClock className="h-5 w-5" />} hint="Within the next 7 days" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card className="self-start">
          <CardHeader title="Tasks for you" description={isStaff ? 'Onboarding and offboarding tasks assigned to you, plus the shared HR / admin pool, on checklists in progress.' : 'Onboarding and offboarding tasks assigned to you on checklists in progress.'} />
          <div className="px-5 pt-2">
            <Tabs value={scope} onChange={setScope} tabs={[{ value: 'open', label: 'To do', count: openTasks.data?.length }, { value: 'done', label: 'Done' }, { value: 'all', label: 'All' }]} />
          </div>
          {tasks.isPending ? <CardBody><Skeleton className="h-48 w-full" /></CardBody> : tasks.isError ? (
            <EmptyState title="Could not load your tasks" description="Please refresh the page to try again." />
          ) : !groups.length ? (
            <EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title={scope === 'open' ? 'All caught up' : scope === 'done' ? 'Nothing completed yet' : 'No tasks'}
              description={scope === 'open' ? 'No onboarding or offboarding task is waiting for you. You will be notified when one is assigned.' : 'Tasks you complete on active checklists appear here.'} />
          ) : (
            <div className="divide-y divide-slate-200">
              {groups.map((list) => {
                const first = list[0]
                return (
                  <section key={first.checklist}>
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 px-5 py-2.5">
                      {first.employee_detail ? <EmployeeCell e={first.employee_detail} /> : <span />}
                      <span className="flex items-center gap-2 text-xs">
                        <KindBadge kind={first.checklist_kind} />
                        <Link to={`/lifecycle/checklists/${first.checklist}`} className="font-medium text-primary-600 hover:underline">{first.checklist_name}</Link>
                      </span>
                    </div>
                    <TaskList tasks={list} />
                  </section>
                )
              })}
            </div>
          )}
        </Card>

        <MyChecklists employeeId={employeeId} />
      </div>
    </div>
  )
}

/** The caller's own onboarding / offboarding checklists (employees can always see their own). */
function MyChecklists({ employeeId }: { employeeId: string | null }) {
  const q = useChecklists({ employee: employeeId, page_size: 10, ordering: '-created_at' }, !!employeeId)
  const rows = [...(q.data?.results ?? [])].sort((a, b) => Number(b.status === 'in_progress') - Number(a.status === 'in_progress'))
  return (
    <Card className="self-start">
      <CardHeader title="My checklists" description="Your own joining and exit steps, including the ones HR and your manager handle." />
      {!employeeId ? (
        <EmptyState title="No employee profile" description="Your account is not linked to an employee record, so there is no checklist for you." className="py-10" />
      ) : q.isPending ? <CardBody><Skeleton className="h-28 w-full" /></CardBody> : !rows.length ? (
        <EmptyState icon={<ClipboardList className="h-7 w-7" />} title="No checklists for you" description="Your onboarding checklist appears here when you join, and an offboarding one if you resign." className="py-10" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((c) => (
            <li key={c.id}>
              <Link to={`/lifecycle/checklists/${c.id}`} className="block px-5 py-3 hover:bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-slate-800">{c.name}</p>
                  <ChecklistStatusBadge status={c.status} />
                </div>
                <p className="mt-0.5 flex items-center gap-2 text-xs text-slate-500"><KindBadge kind={c.kind} /> {anchorLabel(c.kind)}: {fmtDate(c.anchor_date)}</p>
                <Progress done={c.done} total={c.total} overdue={c.status === 'in_progress' ? c.overdue : 0} className="mt-2" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
