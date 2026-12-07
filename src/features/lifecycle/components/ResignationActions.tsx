import { CheckCircle2, LogOut, UserCheck, XCircle } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type Resignation, useAcceptResignation, useCompleteExit, useExitCheck, useResignationDecision } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Alert, Button, Checkbox, FormField, Input, Modal, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { DecisionModal } from '@/features/attendance/components/shared'

type Open = 'approve' | 'reject' | 'accept' | 'complete' | null

/**
 * Decision buttons for one resignation, shown only when the API would allow them:
 *  - approve: `can_decide` and still pending (reporting manager up the chain, or HR / admin)
 *  - reject:  `can_decide` (managers: pending only; HR / admin: pending or manager-approved)
 *  - accept:  HR / admin with `can_decide` (pending or approved); sets the last working day
 *  - complete exit: HR / admin, accepted, not their own resignation
 */
export function ResignationActions({ r, size = 'sm', showComplete = true }: { r: Resignation; size?: 'sm' | 'md'; showComplete?: boolean }) {
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const [open, setOpen] = React.useState<Open>(null)
  const decide = useResignationDecision()
  const isOwn = !!employeeId && employeeId === r.employee

  const canApprove = r.can_decide && r.status === 'pending'
  const canReject = r.can_decide
  const canAccept = isStaff && r.can_decide
  const canComplete = showComplete && isStaff && !isOwn && r.status === 'accepted'
  if (!canApprove && !canReject && !canAccept && !canComplete) return null

  const decideNow = async (action: 'approve' | 'reject', note: string) => {
    try {
      await decide.mutateAsync({ id: r.id, action, note })
      toast.success(action === 'approve' ? 'Resignation approved' : 'Resignation rejected', action === 'approve' ? (isStaff ? 'You can now accept it and set the last working day.' : 'HR has been asked to confirm the last working day.') : `${r.employee_detail.full_name} has been notified.`)
      setOpen(null)
    } catch (err) {
      toast.error('Could not save the decision', errorMessage(err))
    }
  }

  const summary = (
    <>
      <b>{r.employee_detail.full_name}</b> · submitted {fmtDate(r.created_at)} · requested last day <b>{fmtDate(r.requested_last_day)}</b>
      {r.reason && <div className="mt-1 line-clamp-3 text-slate-500">{r.reason}</div>}
    </>
  )

  return (
    <>
      <div className="flex flex-wrap justify-end gap-1">
        {canApprove && <Button size={size} variant={canAccept ? 'secondary' : 'success'} onClick={() => setOpen('approve')}><CheckCircle2 className="h-4 w-4" /> Approve</Button>}
        {canAccept && <Button size={size} variant="success" onClick={() => setOpen('accept')}><UserCheck className="h-4 w-4" /> Accept</Button>}
        {canReject && <Button size={size} variant="ghost" className="text-rose-600" onClick={() => setOpen('reject')}><XCircle className="h-4 w-4" /> Reject</Button>}
        {canComplete && <Button size={size} variant="secondary" onClick={() => setOpen('complete')}><LogOut className="h-4 w-4" /> Complete exit</Button>}
      </div>
      {(open === 'approve' || open === 'reject') && (
        <DecisionModal open onClose={() => setOpen(null)} action={open} loading={decide.isPending} onConfirm={(note) => decideNow(open, note)}
          title={open === 'approve' ? 'Approve resignation' : 'Reject resignation'}
          summary={<>{summary}{open === 'approve' && <div className="mt-2 text-xs text-slate-500">Approval is the manager's step. HR still has to accept the resignation and confirm the last working day.</div>}</>} />
      )}
      {open === 'accept' && <AcceptModal r={r} onClose={() => setOpen(null)} />}
      {open === 'complete' && <CompleteExitModal r={r} onClose={() => setOpen(null)} />}
    </>
  )
}

/** HR / admin: POST /resignations/:id/accept/ {last_working_day?, note}. Mounted only while open. */
function AcceptModal({ r, onClose }: { r: Resignation; onClose: () => void }) {
  const accept = useAcceptResignation()
  const [lwd, setLwd] = React.useState(r.requested_last_day)
  const [note, setNote] = React.useState('')
  const errs = fieldErrors(accept.error)
  const submitted = r.created_at.slice(0, 10)

  const submit = async () => {
    try {
      const res = await accept.mutateAsync({ id: r.id, last_working_day: lwd || null, note: note.trim() })
      toast.success('Resignation accepted', `${r.employee_detail.full_name} is now serving notice until ${fmtDate(res.last_working_day)}.`)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not accept the resignation', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Accept resignation" description={r.employee_detail.full_name} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Back</Button>
        <Button variant="success" onClick={submit} loading={accept.isPending}><UserCheck className="h-4 w-4" /> Accept resignation</Button>
      </>
    }>
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">
          Submitted {fmtDate(r.created_at)} · requested last day <b>{fmtDate(r.requested_last_day)}</b>
          {r.status === 'approved' && <div className="mt-1 text-xs text-slate-500">Approved by {r.approved_by_name ?? 'the manager'}{r.approval_note ? `: “${r.approval_note}”` : ''}</div>}
        </div>
        {accept.isError && errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        <FormField label="Last working day" error={errs.last_working_day} hint="Defaults to the requested day. Clear it to apply the company notice period from the resignation date.">
          <Input type="date" value={lwd} min={submitted} onChange={(e) => setLwd(e.target.value)} />
        </FormField>
        <FormField label="Note to the employee" error={errs.note} hint="Optional. Included in the notification.">
          <Textarea value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please complete the handover with your manager." />
        </FormField>
        <Alert kind="warning">Accepting marks {r.employee_detail.first_name || r.employee_detail.full_name} as <b>on notice</b>, records it in their employment history and starts the default offboarding checklist with due dates counted from the last working day.</Alert>
      </div>
    </Modal>
  )
}

/** HR / admin: GET exit-check, then POST /resignations/:id/complete/ {force, exit_reason}. Mounted only while open. */
function CompleteExitModal({ r, onClose }: { r: Resignation; onClose: () => void }) {
  const check = useExitCheck(r.id)
  const complete = useCompleteExit()
  const [force, setForce] = React.useState(false)
  const [reason, setReason] = React.useState('')
  const blockers = check.data?.blockers ?? []

  const submit = async () => {
    try {
      await complete.mutateAsync({ id: r.id, force: blockers.length > 0 && force, exit_reason: reason.trim() })
      toast.success('Exit completed', `${r.employee_detail.full_name} is now marked as exited.`)
      onClose()
    } catch (err) {
      toast.error('Could not complete the exit', errorMessage(err))
      check.refetch()
    }
  }

  return (
    <Modal open onClose={onClose} title="Complete exit" description={r.employee_detail.full_name} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Back</Button>
        <Button variant="danger" onClick={submit} loading={complete.isPending} disabled={check.isPending || (blockers.length > 0 && !force)}><LogOut className="h-4 w-4" /> Complete exit</Button>
      </>
    }>
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Last working day: <b>{fmtDate(r.last_working_day)}</b>
        </p>
        {check.isPending ? <Skeleton className="h-16 w-full" /> : check.isError ? (
          <Alert kind="error">Could not run the exit check: {errorMessage(check.error)}</Alert>
        ) : blockers.length ? (
          <Alert kind="warning">
            <p className="font-medium">Some things are still open:</p>
            <ul className="mt-1 list-disc pl-4">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
            <Checkbox className="mt-2" checked={force} onChange={(e) => setForce(e.target.checked)} label="Complete the exit anyway" />
          </Alert>
        ) : (
          <Alert kind="success">Exit check passed: the offboarding checklist is done and no assets are outstanding.</Alert>
        )}
        <FormField label="Exit reason" hint="Saved on the employee record. Leave empty to use the reason from the resignation.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={r.reason} />
        </FormField>
        <Alert kind="error">This marks the employee as <b>exited</b> from their last working day, deactivates their login for this company and closes the resignation. It cannot be undone.</Alert>
      </div>
    </Modal>
  )
}
