import { BadgeCheck, Banknote, Eye, Pencil, RefreshCw } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type Settlement, type SettlementFields, type SettlementPrefill, useSaveSettlement, useSettlementAction, useSettlementPrefill } from '@/api/lifecycle'
import { useTenant } from '@/api/settings'
import type { EmployeeLite } from '@/api/types'
import { Alert, Button, ConfirmDialog, DL, FormField, Input, Modal, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { computeSettlement, fmtMoney } from '../lib'
import { SettlementStatusBadge } from './shared'

type Form = SettlementFields
const AMOUNT_KEYS = ['per_day_salary', 'pending_salary_days', 'leave_encashment_days', 'notice_recovery_days', 'other_earnings', 'other_deductions'] as const
const EMPTY: Form = { per_day_salary: '', pending_salary_days: '0', leave_encashment_days: '0', notice_recovery_days: '0', other_earnings: '0', other_deductions: '0', notes: '' }

const trim = (v: string) => (v === '' || v == null ? '' : String(Number(v)))

const fromSettlement = (s: Settlement): Form => ({
  per_day_salary: trim(s.per_day_salary), pending_salary_days: trim(s.pending_salary_days),
  leave_encashment_days: trim(s.leave_encashment_days), notice_recovery_days: trim(s.notice_recovery_days),
  other_earnings: trim(s.other_earnings), other_deductions: trim(s.other_deductions), notes: s.notes ?? '',
})
const suggestedDays = (p: SettlementPrefill) => ({
  pending_salary_days: trim(p.pending_salary_days), leave_encashment_days: trim(p.leave_encashment_days), notice_recovery_days: trim(p.notice_recovery_days),
})

type ResignationRef = { id: string; employee_detail: EmployeeLite; last_working_day: string | null }
type Props = { onClose: () => void; settlement?: Settlement | null; resignation?: ResignationRef | null }

/**
 * Create (from an accepted / completed resignation), edit (draft) or view a full and final settlement.
 * The final amount is always computed by the server; the figure here is a live preview of the same formula.
 */
export function SettlementModal({ open, ...props }: Props & { open: boolean }) {
  return open ? <SettlementDialog key={props.settlement?.id ?? props.resignation?.id ?? 'new'} {...props} /> : null
}

/** Waits for the suggested day counts of a new settlement, then mounts the form with them. */
function SettlementDialog({ onClose, settlement, resignation }: Props) {
  const resignationId = settlement?.resignation ?? resignation?.id
  const prefill = useSettlementPrefill(resignationId, !settlement)
  if (!settlement && prefill.isPending) {
    return <Modal open onClose={onClose} size="lg" title="Prepare full and final settlement"><Skeleton className="h-72 w-full" /></Modal>
  }
  const initial = settlement ? fromSettlement(settlement) : { ...EMPTY, ...(prefill.data ? suggestedDays(prefill.data) : {}) }
  return <SettlementForm onClose={onClose} settlement={settlement} resignation={resignation} resignationId={resignationId} initial={initial} prefillError={!settlement && prefill.isError ? prefill.error : null} />
}

function SettlementForm({ onClose, settlement, resignation, resignationId, initial, prefillError }: Props & { resignationId?: string; initial: Form; prefillError: unknown }) {
  const tenant = useTenant()
  const currency = tenant.data?.currency
  const save = useSaveSettlement()
  const editable = !settlement || settlement.status === 'draft'
  // Disabled query: only used to re-fetch the suggestions on demand (refetch runs even while disabled).
  const prefill = useSettlementPrefill(resignationId, false)
  const [form, setForm] = React.useState<Form>(initial)

  const suggest = async () => {
    const res = await prefill.refetch()
    if (res.data) {
      const days = suggestedDays(res.data)
      setForm((f) => ({ ...f, ...days }))
      toast.info('Suggested days applied', 'From the last working day, the paid leave balance and the notice period.')
    } else toast.error('Could not load suggestions', errorMessage(res.error))
  }

  const errs = fieldErrors(save.error)
  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const preview = computeSettlement(form)
  const emp = settlement?.employee_detail ?? resignation?.employee_detail
  const lwd = settlement?.last_working_day ?? resignation?.last_working_day

  const submit = async () => {
    const body: Partial<SettlementFields> = { notes: form.notes.trim() }
    for (const k of AMOUNT_KEYS) body[k] = form[k] === '' ? '0' : form[k]
    try {
      await save.mutateAsync(settlement ? { id: settlement.id, ...body } : { resignation: resignationId, ...body })
      toast.success(settlement ? 'Settlement updated' : 'Draft settlement created', `Final amount ${fmtMoney(preview.amount, currency)}`)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not save the settlement', errorMessage(err))
    }
  }

  const field = (k: (typeof AMOUNT_KEYS)[number], label: string, hint: string, step: string) => (
    <FormField label={label} error={errs[k]} hint={hint}>
      <Input type="number" inputMode="decimal" min={0} step={step} value={form[k]} onChange={(e) => set(k, e.target.value)} disabled={!editable} />
    </FormField>
  )

  return (
    <Modal open onClose={onClose} size="lg"
      title={settlement ? (editable ? 'Edit settlement' : 'Full and final settlement') : 'Prepare full and final settlement'}
      description={currency ? `Amounts in ${currency}` : undefined}
      footer={editable ? (
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending}>{settlement ? 'Save changes' : 'Create draft'}</Button>
        </>
      ) : <Button variant="secondary" onClick={onClose}>Close</Button>}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-slate-50 p-3">
          {emp && <EmployeeCell e={emp} />}
          <div className="text-right text-sm">
            <p className="text-xs text-slate-500">Last working day</p>
            <p className="font-medium">{fmtDate(lwd)}</p>
          </div>
        </div>
        {errs.resignation && <Alert kind="error">{errs.resignation}</Alert>}
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        {settlement && !editable && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <SettlementStatusBadge status={settlement.status} />
            {settlement.approved_at && <span className="text-slate-500">Approved by {settlement.approved_by_name ?? '—'} · {fmtDateTime(settlement.approved_at)}</span>}
            {settlement.paid_at && <span className="text-slate-500">· Paid {fmtDateTime(settlement.paid_at)}</span>}
          </div>
        )}

        {editable && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-slate-500">Day counts are suggested from the last working day, the paid leave balance and the notice period. Adjust as needed.</p>
            {settlement && <Button variant="ghost" size="sm" onClick={suggest} loading={prefill.isFetching}><RefreshCw className="h-4 w-4" /> Use suggested days</Button>}
          </div>
        )}
        {!!prefillError && <Alert kind="warning">Could not load suggested values ({errorMessage(prefillError)}). Fill them in by hand.</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          {field('per_day_salary', 'Per-day salary', 'Amount paid per day for the final period.', '0.01')}
          {field('pending_salary_days', 'Pending salary days', 'Days worked in the final month not yet paid.', '0.5')}
          {field('leave_encashment_days', 'Leave encashment days', 'Unused paid leave to be paid out.', '0.5')}
          {field('notice_recovery_days', 'Notice recovery days', 'Short notice to be recovered (deducted).', '0.5')}
          {field('other_earnings', 'Other earnings', 'Bonus, reimbursements, gratuity…', '0.01')}
          {field('other_deductions', 'Other deductions', 'Advances, asset loss, loans…', '0.01')}
        </div>
        <FormField label="Notes" error={errs.notes}>
          <Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} disabled={!editable} placeholder="Anything payroll should know" />
        </FormField>
        <div className="rounded-md border border-slate-200 p-3 text-sm">
          <DL cols={3} items={[
            { label: 'Payable days', value: <span className="tabular-nums">{preview.days.toFixed(1)}</span> },
            { label: 'Days × per-day salary', value: <span className="tabular-nums">{fmtMoney(preview.days * (Number(form.per_day_salary) || 0), currency)}</span> },
            { label: 'Other earnings − deductions', value: <span className="tabular-nums">{fmtMoney((Number(form.other_earnings) || 0) - (Number(form.other_deductions) || 0), currency)}</span> },
          ]} />
          <div className="mt-3 flex items-baseline justify-between border-t border-slate-100 pt-3">
            <span className="font-medium text-slate-700">{editable ? 'Final amount (preview)' : 'Final amount'}</span>
            <span className={`text-xl font-semibold tabular-nums ${preview.amount < 0 ? 'text-rose-600' : 'text-slate-900'}`}>{fmtMoney(settlement && !editable ? settlement.final_amount : preview.amount, currency)}</span>
          </div>
          {preview.amount < 0 && editable && <p className="mt-1 text-xs text-rose-600">A negative amount means the employee owes the company.</p>}
        </div>
      </div>
    </Modal>
  )
}

/** Approve (draft) / mark paid (approved) with confirmation, plus open the settlement. */
export function SettlementActions({ s, size = 'sm' }: { s: Settlement; size?: 'sm' | 'md' }) {
  const act = useSettlementAction()
  const tenant = useTenant()
  const [confirm, setConfirm] = React.useState<'approve' | 'mark-paid' | null>(null)
  const [open, setOpen] = React.useState(false)
  const amount = fmtMoney(s.final_amount, tenant.data?.currency)

  const run = async () => {
    if (!confirm) return
    try {
      await act.mutateAsync({ id: s.id, action: confirm })
      toast.success(confirm === 'approve' ? 'Settlement approved' : 'Settlement marked as paid', confirm === 'mark-paid' ? `${s.employee_detail.full_name} has been notified.` : undefined)
      setConfirm(null)
    } catch (err) {
      toast.error('Could not update the settlement', errorMessage(err))
    }
  }

  return (
    <>
      <div className="flex flex-wrap justify-end gap-1">
        <Button size={size} variant="ghost" onClick={() => setOpen(true)}>{s.status === 'draft' ? <><Pencil className="h-4 w-4" /> Edit</> : <><Eye className="h-4 w-4" /> View</>}</Button>
        {s.status === 'draft' && <Button size={size} variant="secondary" onClick={() => setConfirm('approve')}><BadgeCheck className="h-4 w-4" /> Approve</Button>}
        {s.status === 'approved' && <Button size={size} variant="success" onClick={() => setConfirm('mark-paid')}><Banknote className="h-4 w-4" /> Mark paid</Button>}
      </div>
      <SettlementModal open={open} onClose={() => setOpen(false)} settlement={s} />
      <ConfirmDialog open={confirm === 'approve'} onClose={() => setConfirm(null)} onConfirm={run} loading={act.isPending} confirmLabel="Approve settlement"
        title="Approve this settlement?" description={`${s.employee_detail.full_name}: ${amount}. Once approved the figures are locked and can no longer be edited.`} />
      <ConfirmDialog open={confirm === 'mark-paid'} onClose={() => setConfirm(null)} onConfirm={run} loading={act.isPending} confirmLabel="Mark as paid"
        title="Mark this settlement as paid?" description={`Confirm that ${amount} has been paid to ${s.employee_detail.full_name}. They will be notified by email. This cannot be undone.`} />
    </>
  )
}
