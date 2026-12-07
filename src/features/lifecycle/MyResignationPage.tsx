import { ClipboardCheck, DoorOpen, MessageSquareText, Undo2 } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { errorMessage } from '@/api/client'
import { type Resignation, useExitInterview, useMyResignations, useResignationDecision } from '@/api/lifecycle'
import { useMyEmployee } from '@/api/settings'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { ExitInterviewModal, SubmitResignationModal } from './components/EmployeeModals'
import { Progress, ResignationStatusBadge, Stepper } from './components/shared'
import { journey, OPEN_RESIGNATION } from './lib'

export default function MyResignationPage() {
  const employeeId = useAuthStore((s) => s.employeeId)
  const mine = useMyResignations(!!employeeId)
  const me = useMyEmployee()
  const [submitOpen, setSubmitOpen] = React.useState(false)

  if (!employeeId) {
    return <Card><EmptyState icon={<DoorOpen className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so you cannot submit a resignation here." /></Card>
  }
  if (mine.isPending) return <div className="space-y-4"><Skeleton className="h-48 w-full" /><Skeleton className="h-32 w-full" /></div>
  if (mine.isError) return <Card><EmptyState title="Could not load your resignation" description={errorMessage(mine.error)} /></Card>

  const list = mine.data ?? []
  const current = list.find((r) => OPEN_RESIGNATION.includes(r.status)) ?? null
  const history = list.filter((r) => r.id !== current?.id)
  const empStatus = me.data?.status
  const blocked = empStatus === 'notice' || empStatus === 'exited'

  return (
    <div className="space-y-6">
      {current ? <CurrentResignation r={current} /> : (
        <Card>
          <CardBody className="flex flex-wrap items-center justify-between gap-4 py-6">
            <div className="flex items-start gap-3">
              <div className="rounded-md bg-slate-100 p-2 text-slate-500"><DoorOpen className="h-5 w-5" /></div>
              <div>
                <p className="font-medium text-slate-800">No open resignation</p>
                <p className="mt-0.5 max-w-xl text-sm text-slate-500">
                  {blocked ? 'You are already serving notice or have exited, so a new resignation cannot be submitted.' : 'If you decide to move on, submit your resignation here. Your manager reviews it first and HR then confirms your last working day.'}
                </p>
              </div>
            </div>
            {!blocked && <Button variant="secondary" className="text-rose-600" onClick={() => setSubmitOpen(true)} disabled={me.isPending}>Submit resignation</Button>}
          </CardBody>
        </Card>
      )}

      {history.length > 0 && (
        <Card>
          <CardHeader title="Earlier resignations" />
          <Table className="rounded-none border-0">
            <THead><tr><th>Submitted</th><th>Requested last day</th><th>Last working day</th><th>Status</th><th>Note</th></tr></THead>
            <TBody>
              {history.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{fmtDate(r.created_at)}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.requested_last_day)}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.last_working_day)}</td>
                  <td><ResignationStatusBadge status={r.status} /></td>
                  <td className="max-w-sm text-xs text-slate-500">{r.approval_note || r.hr_note || '—'}</td>
                </tr>
              ))}
            </TBody>
          </Table>
        </Card>
      )}

      <SubmitResignationModal open={submitOpen} onClose={() => setSubmitOpen(false)} />
    </div>
  )
}

function CurrentResignation({ r }: { r: Resignation }) {
  const { isStaff } = useCan()
  const decide = useResignationDecision()
  const [withdrawOpen, setWithdrawOpen] = React.useState(false)
  const [interviewOpen, setInterviewOpen] = React.useState(false)
  // Exit interviews can only be read back by HR / admin.
  const interview = useExitInterview(r.id, isStaff && r.exit_interview_submitted)

  const withdraw = async () => {
    try {
      await decide.mutateAsync({ id: r.id, action: 'withdraw' })
      toast.success('Resignation withdrawn')
      setWithdrawOpen(false)
    } catch (err) {
      toast.error('Could not withdraw', errorMessage(err))
    }
  }

  return (
    <>
      <Card>
        <CardHeader title={<span className="flex items-center gap-2">My resignation <ResignationStatusBadge status={r.status} /></span>} description={`Submitted ${fmtDateTime(r.created_at)}`}
          action={r.status === 'pending' ? <Button variant="secondary" onClick={() => setWithdrawOpen(true)}><Undo2 className="h-4 w-4" /> Withdraw</Button> : undefined} />
        <CardBody className="space-y-6">
          <Stepper steps={journey(r)} />
          {r.status === 'accepted' && r.last_working_day && (
            <Alert kind="info">Your resignation has been accepted. Your last working day is <b>{fmtDate(r.last_working_day)}</b>.{r.hr_note ? ` HR: “${r.hr_note}”` : ''}</Alert>
          )}
          <DL cols={3} items={[
            { label: 'Requested last day', value: fmtDate(r.requested_last_day) },
            { label: 'Confirmed last working day', value: r.last_working_day ? <b>{fmtDate(r.last_working_day)}</b> : 'Set by HR on acceptance' },
            { label: 'Reporting manager', value: r.manager_name ?? '—' },
            ...(r.approval_note ? [{ label: 'Manager note', value: r.approval_note }] : []),
            ...(r.hr_note ? [{ label: 'HR note', value: r.hr_note }] : []),
          ]} />
          <div>
            <p className="text-xs text-slate-500">Reason</p>
            <p className="mt-0.5 whitespace-pre-line text-sm text-slate-800">{r.reason}</p>
          </div>
        </CardBody>
      </Card>

      {(r.status === 'accepted' || r.offboarding) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {r.status === 'accepted' && (
            <Card>
              <CardHeader title="Exit interview" description="Shared with HR only." />
              <CardBody>
                {r.exit_interview_submitted ? (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="flex items-center gap-2 text-sm text-emerald-700"><MessageSquareText className="h-4 w-4" /> Submitted. Thank you for your feedback.</p>
                    <Button variant="secondary" size="sm" onClick={() => setInterviewOpen(true)} disabled={isStaff && interview.isPending}>Update answers</Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-600">Please share your feedback before your last working day. It takes about two minutes.</p>
                    <Button size="sm" onClick={() => setInterviewOpen(true)}>Fill exit interview</Button>
                  </div>
                )}
              </CardBody>
            </Card>
          )}
          {r.offboarding && (
            <Card>
              <CardHeader title="Offboarding checklist" description="Handover, asset return and access removal before you leave." />
              <CardBody className="space-y-3">
                <Progress done={r.offboarding.done} total={r.offboarding.total} />
                <Link to={`/lifecycle/checklists/${r.offboarding.id}`} className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline"><ClipboardCheck className="h-4 w-4" /> View checklist</Link>
                <p className="text-xs text-slate-500">Tasks assigned to you also appear under My tasks.</p>
              </CardBody>
            </Card>
          )}
        </div>
      )}

      <ConfirmDialog open={withdrawOpen} onClose={() => setWithdrawOpen(false)} onConfirm={withdraw} loading={decide.isPending} confirmLabel="Withdraw resignation"
        title="Withdraw your resignation?" description="Your manager will be told that you are staying. You can submit a new resignation later if needed." />
      <ExitInterviewModal open={interviewOpen} onClose={() => setInterviewOpen(false)} resignationId={r.id} resubmit={r.exit_interview_submitted} initial={interview.data ?? null} />
    </>
  )
}
