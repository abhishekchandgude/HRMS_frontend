import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { useAdjustBalance } from '@/api/leave'
import type { LeaveBalance } from '@/api/types'
import { Alert, Button, FormField, Input, Modal, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

/** HR/Admin dialog to add or deduct days on one leave balance. `employeeName` overrides the name shown. */
export function AdjustBalanceModal({ bal, onClose, employeeName }: { bal: LeaveBalance | null; onClose: () => void; employeeName?: string }) {
  const m = useAdjustBalance()
  const [delta, setDelta] = React.useState('1')
  const [note, setNote] = React.useState('')
  React.useEffect(() => { if (bal) { setDelta('1'); setNote(''); m.reset() } }, [bal]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!bal) return null
  const errs = fieldErrors(m.error)
  const after = Number(bal.available) + (Number(delta) || 0)
  const submit = async () => {
    try {
      await m.mutateAsync({ employee: bal.employee, leave_type: bal.leave_type, year: bal.year, delta: String(Number(delta)), note })
      toast.success('Balance adjusted')
      onClose()
    } catch (err) { if (!Object.keys(fieldErrors(err)).length) toast.error('Could not adjust', errorMessage(err)) }
  }
  return (
    <Modal open onClose={onClose} title="Adjust leave balance" description={`${employeeName ?? bal.employee_detail?.full_name ?? ''} · ${bal.leave_type_detail.name} · ${bal.year}`} size="sm" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={m.isPending} disabled={!Number(delta) || !note.trim()}>Apply adjustment</Button></>}>
      <div className="space-y-3">
        {m.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(m.error)}</Alert>}
        <FormField label="Days to add (negative to deduct)" required error={errs.delta} hint="Half days allowed, e.g. 1.5 or -0.5"><Input type="number" step="0.5" value={delta} onChange={(e) => setDelta(e.target.value)} /></FormField>
        <FormField label="Reason" required error={errs.note}><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why is this balance changing? Recorded in the audit log." /></FormField>
        <p className="text-sm text-slate-600">Available: <b>{bal.available}</b> → <b className={after < 0 ? 'text-rose-700' : 'text-emerald-700'}>{after.toFixed(1)}</b></p>
      </div>
    </Modal>
  )
}
