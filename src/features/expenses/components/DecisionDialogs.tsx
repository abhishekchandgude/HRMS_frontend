import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type ExpenseClaim, useClaimAction } from '@/api/expenses'
import { Button, FormField, Input, Modal } from '@/components/ui'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import { DecisionModal } from '@/features/attendance/components/shared'
import { fmtMoney } from '../utils'

export interface DecisionTarget {
  claim: ExpenseClaim
  action: 'approve' | 'reject'
}

function ClaimSummary({ claim }: { claim: ExpenseClaim }) {
  return (
    <>
      <b>{claim.employee_detail.full_name}</b> · {claim.title}
      <div className="mt-1 text-slate-500">
        <span className="tabular-nums font-medium text-slate-800">{fmtMoney(claim.total, claim.currency)}</span> · {claim.item_count} item{claim.item_count === 1 ? '' : 's'}
      </div>
    </>
  )
}

/** Approve (optional note) or reject (reason required) a claim at the manager or HR stage. */
export function ClaimDecisionDialog({ target, onClose, onDone }: { target: DecisionTarget | null; onClose: () => void; onDone?: () => void }) {
  const action = useClaimAction()
  if (!target) return null
  const { claim } = target
  const stageHint = claim.status === 'submitted' && claim.manager_user
    ? 'As the reporting manager, approving sends this claim on to HR for final approval.'
    : 'This is the final approval. Approved claims are then reimbursed by HR.'
  const confirm = async (note: string) => {
    try {
      const res = await action.mutateAsync({
        id: claim.id,
        action: target.action,
        body: target.action === 'approve' ? { note: note.trim() } : { reason: note.trim() },
      })
      toast.success(target.action === 'reject' ? 'Claim rejected' : res.status === 'manager_approved' ? 'Approved and sent to HR' : 'Claim approved')
      onClose()
      onDone?.()
    } catch (err) {
      toast.error('Could not save decision', errorMessage(err))
    }
  }
  return (
    <DecisionModal open onClose={onClose} action={target.action} loading={action.isPending} onConfirm={confirm}
      title={`${target.action === 'approve' ? 'Approve' : 'Reject'} expense claim`}
      summary={<><ClaimSummary claim={claim} />{target.action === 'approve' && <div className="mt-2 text-xs text-slate-500">{stageHint}</div>}</>} />
  )
}

/** Admin/HR: record the payout of an approved claim. */
export function ReimburseDialog({ claim, onClose }: { claim: ExpenseClaim | null; onClose: () => void }) {
  return claim ? <ReimburseForm key={claim.id} claim={claim} onClose={onClose} /> : null
}

function ReimburseForm({ claim, onClose }: { claim: ExpenseClaim; onClose: () => void }) {
  const action = useClaimAction()
  const [reference, setReference] = React.useState('')
  const [paidOn, setPaidOn] = React.useState(todayISO())
  const errs = fieldErrors(action.error)

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    try {
      await action.mutateAsync({ id: claim.id, action: 'reimburse', body: { payment_reference: reference.trim(), reimbursed_on: paidOn || null } })
      toast.success('Marked as reimbursed', `${claim.employee_detail.full_name} has been notified.`)
      onClose()
    } catch (err) {
      const fe = fieldErrors(err)
      if (!fe.payment_reference && !fe.reimbursed_on) toast.error('Could not mark as reimbursed', errorMessage(err))
    }
  }
  return (
    <Modal open onClose={onClose} title="Mark claim as reimbursed" size="sm" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="success" onClick={() => submit()} loading={action.isPending} disabled={!reference.trim()}>Mark reimbursed</Button>
      </>
    }>
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3 text-sm text-slate-700"><ClaimSummary claim={claim} /></div>
        <FormField label="Payment reference" required error={errs.payment_reference} hint="Bank transfer / UTR / cheque number">
          <Input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={120} placeholder="e.g. NEFT-123456" autoFocus aria-invalid={!!errs.payment_reference} />
        </FormField>
        <FormField label="Paid on" error={errs.reimbursed_on} hint="Defaults to today if left empty.">
          <Input type="date" value={paidOn} max={todayISO()} onChange={(e) => setPaidOn(e.target.value)} aria-invalid={!!errs.reimbursed_on} />
        </FormField>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
