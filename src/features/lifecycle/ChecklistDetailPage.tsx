import { ArrowLeft, Ban, ClipboardCheck, ExternalLink } from 'lucide-react'
import * as React from 'react'
import { Link, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { useCancelChecklist, useChecklist } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, Skeleton, Tabs } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { ChecklistStatusBadge, KindBadge, Progress } from './components/shared'
import { TaskList } from './components/TaskList'
import { anchorLabel, pct } from './lib'

type Filter = 'all' | 'open' | 'done' | 'mine'

export default function ChecklistDetailPage() {
  const { id } = useParams()
  const { isStaff, isApprover } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const q = useChecklist(id)
  const cancel = useCancelChecklist()
  const [confirmCancel, setConfirmCancel] = React.useState(false)
  const [filter, setFilter] = React.useState<Filter>('all')

  if (q.isPending) return <div className="space-y-4"><Skeleton className="h-36 w-full" /><Skeleton className="h-72 w-full" /></div>
  if (q.isError || !q.data) {
    return (
      <Card>
        <EmptyState icon={<ClipboardCheck className="h-8 w-8" />} title="Checklist not found" description={q.isError ? errorMessage(q.error) : 'It may have been removed, or you may not have access to it.'}
          action={<Link to="/lifecycle" className="text-sm text-primary-600 hover:underline">Back to my tasks</Link>} />
      </Card>
    )
  }

  const c = q.data
  const isOwn = !!employeeId && employeeId === c.employee
  const back = isApprover ? (c.kind === 'onboarding' ? '/lifecycle/onboarding' : '/lifecycle/exits?view=offboarding') : '/lifecycle'
  const tasks = c.tasks
  const open = tasks.filter((t) => !t.is_done)
  const mine = tasks.filter((t) => t.can_act)
  const shown = filter === 'open' ? open : filter === 'done' ? tasks.filter((t) => t.is_done) : filter === 'mine' ? mine : tasks
  const resignationLink = c.resignation ? (isApprover && !isOwn ? `/lifecycle/exits/${c.resignation}` : isOwn ? '/lifecycle/resignation' : null) : null

  const doCancel = async () => {
    try {
      await cancel.mutateAsync(c.id)
      toast.success('Checklist cancelled')
      setConfirmCancel(false)
    } catch (err) {
      toast.error('Could not cancel the checklist', errorMessage(err))
    }
  }

  return (
    <div className="space-y-6">
      <Link to={back} className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> Back</Link>

      <Card>
        <CardHeader
          title={<span className="flex flex-wrap items-center gap-2">{c.name} <KindBadge kind={c.kind} /> <ChecklistStatusBadge status={c.status} /></span>}
          description={c.template_name ? `From template “${c.template_name}”` : 'Template since removed'}
          action={isStaff && c.status === 'in_progress' ? <Button variant="secondary" className="text-rose-600" onClick={() => setConfirmCancel(true)}><Ban className="h-4 w-4" /> Cancel checklist</Button> : undefined}
        />
        <CardBody className="grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <EmployeeCell e={c.employee_detail} />
            <DL cols={3} items={[
              { label: anchorLabel(c.kind), value: fmtDate(c.anchor_date) },
              { label: 'Started', value: <>{fmtDateTime(c.created_at)}{c.started_by_name && <span className="text-slate-500"> by {c.started_by_name}</span>}</> },
              { label: 'Completed', value: c.completed_at ? fmtDateTime(c.completed_at) : '—' },
              ...(resignationLink ? [{ label: 'Resignation', value: <Link to={resignationLink} className="inline-flex items-center gap-1 text-primary-600 hover:underline">View resignation <ExternalLink className="h-3 w-3" /></Link> }] : []),
            ]} />
          </div>
          <div className="rounded-lg bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Progress</p>
            <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">{pct(c.done, c.total)}%</p>
            <Progress done={c.done} total={c.total} overdue={c.status === 'in_progress' ? c.overdue : 0} className="mt-2" />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Tasks" description={c.status === 'in_progress' ? 'Tick a task when it is done. You can act on tasks assigned to you; HR and admins can act on all of them.' : undefined} />
        {c.status === 'cancelled' && <div className="px-5 pt-4"><Alert kind="warning">This checklist was cancelled. Its tasks can no longer be changed.</Alert></div>}
        {c.status === 'completed' && <div className="px-5 pt-4"><Alert kind="success">Every task is done. Reopening a task puts the checklist back in progress.</Alert></div>}
        <div className="px-5 pt-2">
          <Tabs value={filter} onChange={setFilter} tabs={[
            { value: 'all', label: 'All', count: tasks.length },
            { value: 'open', label: 'Open', count: open.length },
            { value: 'done', label: 'Done', count: tasks.length - open.length },
            ...(c.status === 'in_progress' ? [{ value: 'mine' as const, label: 'I can act on', count: mine.length }] : []),
          ]} />
        </div>
        {!shown.length ? (
          <EmptyState title={filter === 'open' ? 'Nothing left to do' : filter === 'done' ? 'No task is done yet' : filter === 'mine' ? 'No task here is yours to act on' : 'This checklist has no tasks'} className="py-10" />
        ) : <TaskList tasks={shown} checklistStatus={c.status} />}
      </Card>

      <ConfirmDialog open={confirmCancel} onClose={() => setConfirmCancel(false)} onConfirm={doCancel} loading={cancel.isPending} danger confirmLabel="Cancel checklist"
        title="Cancel this checklist?" description={`${c.employee_detail.full_name}'s ${c.kind} checklist will stop. Open tasks can no longer be completed and assignees won't see them in their task list. This cannot be undone; start a new checklist if needed.`} />
    </div>
  )
}
