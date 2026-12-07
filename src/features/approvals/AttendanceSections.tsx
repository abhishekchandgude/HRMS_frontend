/* Leave, attendance-regularization and overtime sections of the approvals inbox. */
import * as React from 'react'

import { usePendingOvertime, useDecideOvertime, type OvertimeRecord } from '@/api/approvals'
import { useDecideRegularization, usePendingRegularizations } from '@/api/attendance'
import { errorMessage } from '@/api/client'
import { usePendingLeave } from '@/api/leave'
import type { LeaveRequest, Regularization } from '@/api/types'
import { Button } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtRelative, fmtTime, minutesToHours } from '@/lib/utils'

import { DecisionModal, EmployeeCell } from '@/features/attendance/components/shared'
import { dateRange, LeaveRequestDetail, LeaveTypeDot } from '@/features/leave/components/LeaveRequestDetail'
import { useLeaveDecision } from '@/features/leave/LeaveApprovalsPage'
import { InboxRow, QuickDecision, SectionCard } from './components'

const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n)}…` : s)

/* ---------------------------------------------------------------- Leave (admin / HR / manager) */
export function LeaveSection() {
  const q = usePendingLeave()
  const decision = useLeaveDecision()
  const [detail, setDetail] = React.useState<LeaveRequest | null>(null)
  const rows = q.data ?? []
  return (
    <>
      <SectionCard kind="leave" count={q.data?.length} isPending={q.isPending} error={q.error}>
        {rows.map((r) => (
          <InboxRow key={r.id} who={<EmployeeCell e={r.employee_detail} />}
            actions={<QuickDecision onApprove={() => decision.setTarget({ req: r, action: 'approve' })} onReject={() => decision.setTarget({ req: r, action: 'reject' })} />}>
            <button className="text-left hover:underline" onClick={() => setDetail(r)}><LeaveTypeDot color={r.leave_type_color} name={r.leave_type_name} /> · {dateRange(r)}</button>
            <p className="text-xs text-slate-500">{r.approval_stage === 2 ? <span className="text-sky-700">Manager approved ({r.manager_approver_name}) · HR to approve · </span> : r.approval_levels === 2 ? <span>Manager, then HR · </span> : null}{r.days} day(s) · applied {fmtRelative(r.created_at)}{r.reason ? ` · ${clip(r.reason)}` : ''}</p>
          </InboxRow>
        ))}
      </SectionCard>
      {decision.modal}
      <LeaveRequestDetail req={detail} onClose={() => setDetail(null)} footer={detail ? <>
        <Button variant="danger" onClick={() => { const r = detail; setDetail(null); decision.setTarget({ req: r, action: 'reject' }) }}>Reject</Button>
        <Button variant="success" onClick={() => { const r = detail; setDetail(null); decision.setTarget({ req: r, action: 'approve' }) }}>Approve</Button>
      </> : undefined} />
    </>
  )
}

/* ---------------------------------------------------------------- Regularizations (admin / HR / manager) */
export function RegularizationSection() {
  const q = usePendingRegularizations()
  const decide = useDecideRegularization()
  const [target, setTarget] = React.useState<{ req: Regularization; action: 'approve' | 'reject' } | null>(null)
  const rows = q.data ?? []

  const confirm = async (note: string) => {
    if (!target) return
    try {
      await decide.mutateAsync({ id: target.req.id, action: target.action, note })
      toast.success(target.action === 'approve' ? 'Regularization approved' : 'Regularization rejected')
      setTarget(null)
    } catch (err) {
      toast.error('Could not save decision', errorMessage(err))
    }
  }

  return (
    <>
      <SectionCard kind="regularization" count={q.data?.length} isPending={q.isPending} error={q.error}>
        {rows.map((r) => (
          <InboxRow key={r.id} who={<EmployeeCell e={r.employee_detail} />}
            actions={<QuickDecision onApprove={() => setTarget({ req: r, action: 'approve' })} onReject={() => setTarget({ req: r, action: 'reject' })} />}>
            <p>{fmtDate(r.date, 'EEE, dd MMM')} · {fmtTime(r.requested_check_in)} – {fmtTime(r.requested_check_out)}</p>
            <p className="truncate text-xs text-slate-500" title={r.reason}>{r.reason}</p>
          </InboxRow>
        ))}
      </SectionCard>
      {target && (
        <DecisionModal open onClose={() => setTarget(null)} action={target.action} loading={decide.isPending} onConfirm={confirm}
          title={`${target.action === 'approve' ? 'Approve' : 'Reject'} regularization`}
          summary={<><b>{target.req.employee_detail.full_name}</b> · {fmtDate(target.req.date)} · {fmtTime(target.req.requested_check_in)} – {fmtTime(target.req.requested_check_out)}<div className="mt-1 text-slate-500">{target.req.reason}</div></>} />
      )}
    </>
  )
}

/* ---------------------------------------------------------------- Overtime (admin / HR / manager; never own) */
export function OvertimeSection() {
  const q = usePendingOvertime()
  const decide = useDecideOvertime()
  const [target, setTarget] = React.useState<{ rec: OvertimeRecord; action: 'approve' | 'reject' } | null>(null)
  const rows = q.data ?? []

  const confirm = async (note: string) => {
    if (!target) return
    try {
      await decide.mutateAsync({ id: target.rec.id, action: target.action, note: note.trim() })
      toast.success(target.action === 'approve' ? 'Overtime approved' : 'Overtime rejected', `${target.rec.employee_detail.full_name} has been notified.`)
      setTarget(null)
    } catch (err) {
      toast.error('Could not save decision', errorMessage(err))
    }
  }

  return (
    <>
      <SectionCard kind="overtime" count={q.data?.length} isPending={q.isPending} error={q.error}>
        {rows.map((r) => (
          <InboxRow key={r.id} who={<EmployeeCell e={r.employee_detail} />}
            actions={<QuickDecision onApprove={() => setTarget({ rec: r, action: 'approve' })} onReject={() => setTarget({ rec: r, action: 'reject' })} />}>
            <p>{fmtDate(r.date, 'EEE, dd MMM')} · <b>{minutesToHours(r.overtime_minutes)}</b> overtime</p>
            <p className="text-xs text-slate-500">
              {fmtTime(r.check_in)} – {fmtTime(r.check_out)} · worked {minutesToHours(r.worked_minutes)}{r.shift_name ? ` · ${r.shift_name}` : ''}
            </p>
          </InboxRow>
        ))}
      </SectionCard>
      {target && (
        <DecisionModal open onClose={() => setTarget(null)} action={target.action} loading={decide.isPending} onConfirm={confirm}
          title={`${target.action === 'approve' ? 'Approve' : 'Reject'} overtime`}
          summary={<><b>{target.rec.employee_detail.full_name}</b> · {fmtDate(target.rec.date)} · <b>{minutesToHours(target.rec.overtime_minutes)}</b> overtime<div className="mt-1 text-slate-500">{fmtTime(target.rec.check_in)} – {fmtTime(target.rec.check_out)} · worked {minutesToHours(target.rec.worked_minutes)}</div></>} />
      )}
    </>
  )
}
