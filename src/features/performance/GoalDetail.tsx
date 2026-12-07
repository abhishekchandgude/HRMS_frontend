import { ArrowLeft, History, MessageSquarePlus, Pencil, Target, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type GoalCheckIn, useDeleteGoal, useGoal } from '@/api/performance'
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, PageHeader, Skeleton } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate, fmtDateTime, fmtRelative } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { CheckInModal, GoalFormModal } from './components/GoalModals'
import { GoalStatusBadge, ProgressBar } from './components/shared'
import { BASE, isOverdue } from './utils'

export function GoalDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const q = useGoal(id)
  const [editOpen, setEditOpen] = React.useState(false)
  const [checkInOpen, setCheckInOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const del = useDeleteGoal()

  const back = <Link to={`${BASE}/goals`} className="inline-flex items-center gap-1 hover:text-slate-700"><ArrowLeft className="h-3 w-3" /> Goals</Link>

  if (q.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      </div>
    )
  }
  if (q.isError || !q.data) {
    return (
      <>
        <PageHeader breadcrumb={back} title="Goal" />
        <Card><EmptyState icon={<Target className="h-8 w-8" />} title="Goal not found" description={q.isError ? errorMessage(q.error, 'It may have been deleted, or you no longer have access to it.') : undefined} action={<Button variant="secondary" onClick={() => navigate(`${BASE}/goals`)}>Back to goals</Button>} /></Card>
      </>
    )
  }

  const g = q.data
  const overdue = isOverdue(g.due_date, g.status)
  const lastCheckIn = g.check_ins[0]

  const confirmDelete = async () => {
    try {
      await del.mutateAsync(g.id)
      toast.success('Goal deleted')
      navigate(`${BASE}/goals`, { replace: true })
    } catch (err) {
      toast.error('Could not delete goal', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader breadcrumb={back} title={g.title}
        description={<>{g.employee_detail.full_name}{g.cycle_name ? ` · ${g.cycle_name}` : ''}</>}
        actions={<>
          <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
          <Button variant="ghost" className="text-rose-600" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
          <Button onClick={() => setCheckInOpen(true)}><MessageSquarePlus className="h-4 w-4" /> Check in</Button>
        </>} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardBody>
              <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Progress</p>
                  <p className="text-3xl font-semibold tabular-nums text-slate-900">{g.progress}%</p>
                </div>
                <div className="flex items-center gap-2">
                  {overdue && <Badge color="bg-rose-50 text-rose-700">Overdue</Badge>}
                  <GoalStatusBadge status={g.status} />
                </div>
              </div>
              <ProgressBar value={g.progress} status={g.status} size="md" showLabel={false} />
              <p className="mt-2 text-xs text-slate-500">{lastCheckIn ? <>Last check-in {fmtRelative(lastCheckIn.created_at)}{lastCheckIn.author_name ? ` by ${lastCheckIn.author_name}` : ''}</> : 'No check-ins yet.'}</p>
            </CardBody>
          </Card>

          {(g.key_result || g.description) && (
            <Card>
              <CardHeader title="About this goal" />
              <CardBody className="space-y-4">
                {g.key_result && (
                  <div>
                    <p className="text-xs font-medium text-slate-500">Key result</p>
                    <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-800">{g.key_result}</p>
                  </div>
                )}
                {g.description && (
                  <div>
                    <p className="text-xs font-medium text-slate-500">Description</p>
                    <p className="mt-0.5 whitespace-pre-wrap text-sm text-slate-700">{g.description}</p>
                  </div>
                )}
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Check-ins" description="Each check-in records progress, status and a note." action={<Button size="sm" variant="secondary" onClick={() => setCheckInOpen(true)}><MessageSquarePlus className="h-4 w-4" /> Add</Button>} />
            {!g.check_ins.length ? (
              <EmptyState icon={<History className="h-7 w-7" />} title="No check-ins yet" description="Check in regularly so your manager can see how this goal is going." className="py-10"
                action={<Button size="sm" onClick={() => setCheckInOpen(true)}>First check-in</Button>} />
            ) : (
              <ol className="px-5 py-4">
                {g.check_ins.map((c, i) => <CheckInItem key={c.id} c={c} prev={g.check_ins[i + 1]} last={i === g.check_ins.length - 1} />)}
              </ol>
            )}
          </Card>
        </div>

        <Card className="self-start">
          <CardHeader title="Details" />
          <CardBody className="space-y-4">
            <EmployeeCell e={g.employee_detail} />
            <DL cols={1} items={[
              { label: 'Review cycle', value: g.cycle_name ?? 'Not linked to a cycle' },
              { label: 'Weight', value: g.weight ? <span className="tabular-nums">{g.weight}%</span> : 'Not weighted' },
              { label: 'Due date', value: g.due_date ? <span className={cn(overdue && 'font-medium text-rose-700')}>{fmtDate(g.due_date)}</span> : 'No due date' },
              { label: 'Created', value: fmtDateTime(g.created_at) },
              { label: 'Last updated', value: fmtDateTime(g.updated_at) },
            ]} />
          </CardBody>
        </Card>
      </div>

      <GoalFormModal open={editOpen} onClose={() => setEditOpen(false)} goal={g} />
      <CheckInModal goal={checkInOpen ? g : null} onClose={() => setCheckInOpen(false)} />
      <ConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={confirmDelete} loading={del.isPending} danger confirmLabel="Delete goal"
        title="Delete this goal?" description={`"${g.title}" and its ${g.check_ins.length} check-in(s) will be permanently removed.`} />
    </div>
  )
}

function CheckInItem({ c, prev, last }: { c: GoalCheckIn; prev?: GoalCheckIn; last: boolean }) {
  const delta = prev ? c.progress - prev.progress : null
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      {!last && <span className="absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-px bg-slate-200" aria-hidden />}
      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-600"><History className="h-3.5 w-3.5" /></span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold tabular-nums text-slate-900">{c.progress}%</span>
          {delta !== null && delta !== 0 && (
            <span className={cn('text-xs tabular-nums', delta > 0 ? 'text-emerald-700' : 'text-rose-700')}>{delta > 0 ? '+' : ''}{delta} pts</span>
          )}
          {c.status && <GoalStatusBadge status={c.status} />}
          <span className="text-xs text-slate-500" title={fmtDateTime(c.created_at)}>{c.author_name ?? 'Someone'} · {fmtRelative(c.created_at)}</span>
        </div>
        {c.note && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{c.note}</p>}
      </div>
    </li>
  )
}
