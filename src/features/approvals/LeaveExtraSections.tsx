/* Comp-off claim and leave-encashment sections of the approvals inbox. */
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { useDecideCompOff, useDecideEncashment, useEncashmentQuote, usePendingCompOff, usePendingEncashments } from '@/api/leave'
import type { CompOffClaim, LeaveEncashment } from '@/api/types'
import { Alert, Button, FormField, Input, Modal } from '@/components/ui'
import { DecisionModal, EmployeeCell } from '@/features/attendance/components/shared'
import { fmtAmount } from '@/features/expenses/utils'
import { toast } from '@/lib/toast'
import { fmtDate, fmtRelative } from '@/lib/utils'

import { InboxRow, QuickDecision, SectionCard } from './components'

const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n)}…` : s)

/* ---------------------------------------------------------------- Comp-off (admin / HR / manager) */
export function CompOffSection() {
  const q = usePendingCompOff()
  const decide = useDecideCompOff()
  const [target, setTarget] = React.useState<{ claim: CompOffClaim; action: 'approve' | 'reject' } | null>(null)
  const confirm = async (note: string) => {
    if (!target) return
    try {
      await decide.mutateAsync({ id: target.claim.id, action: target.action, note })
      toast.success(target.action === 'approve' ? 'Comp-off approved and credited' : 'Comp-off claim rejected')
      setTarget(null)
    } catch (err) {
      toast.error('Could not save decision', errorMessage(err))
    }
  }
  return (
    <>
      <SectionCard kind="compoff" count={q.data?.length} isPending={q.isPending} error={q.error}>
        {(q.data ?? []).map((c) => (
          <InboxRow key={c.id} who={<EmployeeCell e={c.employee_detail} />}
            actions={<QuickDecision onApprove={() => setTarget({ claim: c, action: 'approve' })} onReject={() => setTarget({ claim: c, action: 'reject' })} />}>
            <p className="font-medium text-slate-800">{c.days === '0.5' ? 'Half day' : 'Full day'} for {fmtDate(c.work_date, 'EEE, dd MMM yyyy')}</p>
            <p className="text-xs text-slate-500">claimed {fmtRelative(c.created_at)}{c.reason ? ` · ${clip(c.reason)}` : ''}</p>
          </InboxRow>
        ))}
      </SectionCard>
      {target && <DecisionModal open onClose={() => setTarget(null)} action={target.action} loading={decide.isPending} onConfirm={confirm}
        title={target.action === 'approve' ? 'Approve comp-off' : 'Reject comp-off'}
        summary={<>{target.claim.employee_detail.full_name} · {target.claim.days} day(s) for working on {fmtDate(target.claim.work_date, 'EEE, dd MMM yyyy')}</>} />}
    </>
  )
}

/* ---------------------------------------------------------------- Encashment (admin / HR) */
export function EncashmentSection() {
  const q = usePendingEncashments()
  const [approve, setApprove] = React.useState<LeaveEncashment | null>(null)
  const [reject, setReject] = React.useState<LeaveEncashment | null>(null)
  const decide = useDecideEncashment()
  const onReject = async (note: string) => {
    if (!reject) return
    try { await decide.mutateAsync({ id: reject.id, action: 'reject', note }); toast.success('Encashment rejected'); setReject(null) } catch (err) { toast.error('Could not save decision', errorMessage(err)) }
  }
  return (
    <>
      <SectionCard kind="encashment" count={q.data?.length} isPending={q.isPending} error={q.error}>
        {(q.data ?? []).map((e) => (
          <InboxRow key={e.id} who={<EmployeeCell e={e.employee_detail} />}
            actions={<QuickDecision onApprove={() => setApprove(e)} onReject={() => setReject(e)} />}>
            <p className="font-medium text-slate-800">{e.days} day(s) of {e.leave_type_name}</p>
            <p className="text-xs text-slate-500">requested {fmtRelative(e.created_at)}{e.reason ? ` · ${clip(e.reason)}` : ''}</p>
          </InboxRow>
        ))}
      </SectionCard>
      {approve && <ApproveEncashmentModal enc={approve} onClose={() => setApprove(null)} />}
      {reject && <DecisionModal open onClose={() => setReject(null)} action="reject" title="Reject encashment" loading={decide.isPending} onConfirm={onReject}
        summary={<>{reject.employee_detail.full_name} · {reject.days} day(s) of {reject.leave_type_name}</>} />}
    </>
  )
}

function ApproveEncashmentModal({ enc, onClose }: { enc: LeaveEncashment; onClose: () => void }) {
  const quote = useEncashmentQuote(enc.id)
  const decide = useDecideEncashment()
  const [amount, setAmount] = React.useState('')
  const [note, setNote] = React.useState('')
  React.useEffect(() => {
    if (quote.data?.amount != null) setAmount(Number(quote.data.amount).toFixed(2))
  }, [quote.data])
  const submit = async () => {
    try {
      await decide.mutateAsync({ id: enc.id, action: 'approve', note, amount: amount || null })
      toast.success('Encashment approved', 'It will be paid with the next payroll run.')
      onClose()
    } catch (err) {
      toast.error('Could not approve', errorMessage(err))
    }
  }
  return (
    <Modal open onClose={onClose} title="Approve encashment" size="sm" footer={<>
      <Button variant="secondary" onClick={onClose}>Back</Button>
      <Button variant="success" onClick={submit} loading={decide.isPending} disabled={quote.isPending || !amount}>Approve</Button>
    </>}>
      <div className="mb-3 rounded-md bg-slate-50 p-3 text-sm text-slate-700">{enc.employee_detail.full_name} · {enc.days} day(s) of {enc.leave_type_name}</div>
      {quote.data && quote.data.per_day_rate == null && <Alert kind="warning" className="mb-3">No salary structure with Basic pay was found. Enter the amount to pay.</Alert>}
      <FormField label="Amount to pay" required hint={quote.data?.per_day_rate ? `Suggested: ${enc.days} × ${fmtAmount(quote.data.per_day_rate)} (monthly Basic ÷ 30)` : undefined}>
        <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </FormField>
      <FormField label="Note (optional)" className="mt-3"><Input value={note} onChange={(e) => setNote(e.target.value)} /></FormField>
    </Modal>
  )
}
