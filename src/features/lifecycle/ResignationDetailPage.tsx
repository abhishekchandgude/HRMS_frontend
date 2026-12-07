import { ArrowLeft, ClipboardCheck, DoorOpen, FileText, MessageSquareText, Plus, ThumbsDown, ThumbsUp } from 'lucide-react'
import * as React from 'react'
import { Link, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type ExitInterview, type Resignation, useExitInterview, useResignation, useSettlements } from '@/api/lifecycle'
import { useTenant } from '@/api/settings'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, CardBody, CardHeader, DL, EmptyState, Skeleton } from '@/components/ui'
import { fmtDate, fmtDateTime } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { ResignationActions } from './components/ResignationActions'
import { SettlementActions, SettlementModal } from './components/Settlement'
import { ChecklistStatusBadge, Progress, RatingDots, ResignationStatusBadge, SettlementStatusBadge, Stepper } from './components/shared'
import { StartChecklistModal } from './components/StartChecklistModal'
import { EXIT_REASON_LABEL, fmtMoney, journey, RATING_FIELDS } from './lib'

/** One resignation, for HR / admin and the reporting manager chain. */
export default function ResignationDetailPage() {
  const { id } = useParams()
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const q = useResignation(id)
  const [startOpen, setStartOpen] = React.useState(false)

  if (q.isPending) return <div className="space-y-4"><Skeleton className="h-44 w-full" /><Skeleton className="h-64 w-full" /></div>
  if (q.isError || !q.data) {
    return (
      <Card>
        <EmptyState icon={<DoorOpen className="h-8 w-8" />} title="Resignation not found" description={q.isError ? errorMessage(q.error) : undefined}
          action={<Link to="/lifecycle/exits?view=all" className="text-sm text-primary-600 hover:underline">Back to resignations</Link>} />
      </Card>
    )
  }

  const r = q.data
  const isOwn = !!employeeId && employeeId === r.employee
  const canStartOffboarding = isStaff && !isOwn && r.status === 'accepted' && !r.offboarding

  return (
    <div className="space-y-6">
      <Link to="/lifecycle/exits?view=all" className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800"><ArrowLeft className="h-4 w-4" /> All resignations</Link>

      <Card>
        <CardHeader
          title={<span className="flex flex-wrap items-center gap-2">Resignation <ResignationStatusBadge status={r.status} /></span>}
          description={`Submitted ${fmtDateTime(r.created_at)}`}
          action={<ResignationActions r={r} size="md" />}
        />
        <CardBody className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <EmployeeCell e={r.employee_detail} />
            <Link to={`/employees/${r.employee}`} className="text-sm text-primary-600 hover:underline">Open profile</Link>
          </div>
          <Stepper steps={journey(r)} />
          {isOwn && <Alert kind="info">This is your own resignation. Someone else has to decide on it; track it under My resignation.</Alert>}
          <DL cols={3} items={[
            { label: 'Requested last day', value: fmtDate(r.requested_last_day) },
            { label: 'Last working day', value: r.last_working_day ? <b>{fmtDate(r.last_working_day)}</b> : 'Set when HR accepts' },
            { label: 'Reporting manager', value: r.manager_name ?? '—' },
            { label: 'Manager decision', value: r.approved_at ? <>{r.approved_by_name ?? '—'} · {fmtDateTime(r.approved_at)}{r.approval_note && <div className="text-xs italic text-slate-500">“{r.approval_note}”</div>}</> : '—' },
            { label: 'HR acceptance', value: r.accepted_at ? <>{r.accepted_by_name ?? '—'} · {fmtDateTime(r.accepted_at)}{r.hr_note && <div className="text-xs italic text-slate-500">“{r.hr_note}”</div>}</> : '—' },
            { label: 'Exit completed', value: r.completed_at ? fmtDateTime(r.completed_at) : '—' },
          ]} />
          <div>
            <p className="text-xs text-slate-500">Reason</p>
            <p className="mt-0.5 whitespace-pre-line text-sm text-slate-800">{r.reason}</p>
          </div>
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="self-start">
          <CardHeader title="Offboarding checklist" action={canStartOffboarding ? <Button size="sm" onClick={() => setStartOpen(true)}><Plus className="h-4 w-4" /> Start offboarding</Button> : undefined} />
          <CardBody>
            {r.offboarding ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2"><ChecklistStatusBadge status={r.offboarding.status} /></div>
                <Progress done={r.offboarding.done} total={r.offboarding.total} />
                <Link to={`/lifecycle/checklists/${r.offboarding.id}`} className="inline-flex items-center gap-1 text-sm text-primary-600 hover:underline"><ClipboardCheck className="h-4 w-4" /> Open checklist</Link>
              </div>
            ) : (
              <p className="text-sm text-slate-500">
                {r.status === 'accepted' ? 'No offboarding checklist is running. One normally starts automatically on acceptance (if an active offboarding template exists).' : r.status === 'pending' || r.status === 'approved' ? 'Starts automatically when HR accepts the resignation.' : 'No offboarding checklist.'}
              </p>
            )}
          </CardBody>
        </Card>

        <ExitInterviewCard r={r} />

        {isStaff && <SettlementCard r={r} />}
      </div>

      {canStartOffboarding && (
        <StartChecklistModal open={startOpen} onClose={() => setStartOpen(false)} kind="offboarding" employee={r.employee_detail} anchorDate={r.last_working_day} navigateOnStart={false} />
      )}
    </div>
  )
}

function ExitInterviewCard({ r }: { r: Resignation }) {
  const { isStaff } = useCan()
  const q = useExitInterview(r.id, isStaff && r.exit_interview_submitted)
  return (
    <Card className="self-start">
      <CardHeader title="Exit interview" description={isStaff ? 'Filled by the employee while serving notice.' : 'Answers are visible to HR only.'} />
      <CardBody>
        {!r.exit_interview_submitted ? (
          <p className="text-sm text-slate-500">{r.status === 'accepted' ? 'Not submitted yet. The employee can fill it until the exit is completed.' : r.status === 'completed' ? 'The employee did not submit an exit interview.' : 'Opens for the employee once the resignation is accepted.'}</p>
        ) : !isStaff ? (
          <p className="flex items-center gap-2 text-sm text-emerald-700"><MessageSquareText className="h-4 w-4" /> Submitted</p>
        ) : q.isPending ? <Skeleton className="h-32 w-full" /> : q.isError ? (
          <Alert kind="error">{errorMessage(q.error)}</Alert>
        ) : !q.data ? (
          <p className="text-sm text-slate-500">Not submitted yet.</p>
        ) : <InterviewAnswers ei={q.data} />}
      </CardBody>
    </Card>
  )
}

function InterviewAnswers({ ei }: { ei: ExitInterview }) {
  return (
    <div className="space-y-4">
      <DL cols={2} items={[
        { label: 'Main reason', value: EXIT_REASON_LABEL[ei.primary_reason] ?? ei.primary_reason },
        { label: 'Would recommend us', value: ei.would_recommend ? <span className="inline-flex items-center gap-1 text-emerald-700"><ThumbsUp className="h-4 w-4" /> Yes</span> : <span className="inline-flex items-center gap-1 text-rose-700"><ThumbsDown className="h-4 w-4" /> No</span> },
      ]} />
      <div className="space-y-2">
        {RATING_FIELDS.map(([k, label]) => (
          <div key={k} className="flex items-center justify-between gap-2 text-sm"><span className="text-slate-600">{label}</span><RatingDots value={ei[k]} /></div>
        ))}
      </div>
      {ei.comments && (
        <div>
          <p className="text-xs text-slate-500">Comments</p>
          <p className="mt-0.5 whitespace-pre-line text-sm text-slate-800">{ei.comments}</p>
        </div>
      )}
      <p className="text-xs text-slate-400">Submitted {fmtDateTime(ei.created_at)}{ei.updated_at !== ei.created_at ? ` · updated ${fmtDateTime(ei.updated_at)}` : ''}</p>
    </div>
  )
}

function SettlementCard({ r }: { r: Resignation }) {
  const eligible = r.status === 'accepted' || r.status === 'completed'
  const q = useSettlements({ resignation: r.id }, !!r.settlement)
  const tenant = useTenant()
  const [createOpen, setCreateOpen] = React.useState(false)
  const s = q.data?.results[0]
  return (
    <Card className="self-start">
      <CardHeader title="Full and final settlement" action={eligible && !r.settlement ? <Button size="sm" onClick={() => setCreateOpen(true)}><FileText className="h-4 w-4" /> Prepare settlement</Button> : undefined} />
      <CardBody>
        {!r.settlement ? (
          <p className="text-sm text-slate-500">{eligible ? 'No settlement yet. Prepare a draft: day counts are suggested from the last working day, leave balance and notice period.' : 'Available once the resignation is accepted.'}</p>
        ) : q.isPending ? <Skeleton className="h-24 w-full" /> : !s ? (
          <p className="text-sm text-slate-500">Could not load the settlement.</p>
        ) : (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <SettlementStatusBadge status={s.status} />
              <span className="text-2xl font-semibold tabular-nums">{fmtMoney(s.final_amount, tenant.data?.currency)}</span>
            </div>
            <DL cols={2} items={[
              { label: 'Payable days', value: <span className="tabular-nums">{(Number(s.pending_salary_days) + Number(s.leave_encashment_days) - Number(s.notice_recovery_days)).toFixed(1)}</span> },
              { label: 'Per-day salary', value: <span className="tabular-nums">{fmtMoney(s.per_day_salary, tenant.data?.currency)}</span> },
              { label: 'Approved', value: s.approved_at ? `${s.approved_by_name ?? '—'} · ${fmtDate(s.approved_at)}` : '—' },
              { label: 'Paid', value: s.paid_at ? fmtDate(s.paid_at) : '—' },
            ]} />
            <SettlementActions s={s} />
          </div>
        )}
      </CardBody>
      {eligible && !r.settlement && <SettlementModal open={createOpen} onClose={() => setCreateOpen(false)} resignation={r} />}
    </Card>
  )
}
