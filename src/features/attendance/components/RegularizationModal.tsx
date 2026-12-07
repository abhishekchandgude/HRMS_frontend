import * as React from 'react'

import { useCreateRegularization } from '@/api/attendance'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, FormField, Input, Modal, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import { localToISO } from './shared'

export function RegularizationModal({ open, onClose, date }: { open: boolean; onClose: () => void; date?: string }) {
  const m = useCreateRegularization()
  const [day, setDay] = React.useState(date ?? todayISO())
  const [ci, setCi] = React.useState('')
  const [co, setCo] = React.useState('')
  const [reason, setReason] = React.useState('')
  const errs = fieldErrors(m.error)

  React.useEffect(() => {
    if (!open) return
    const d = date ?? todayISO()
    setDay(d)
    setCi(`${d}T09:00`)
    setCo(`${d}T18:00`)
    setReason('')
    m.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, date])

  React.useEffect(() => {
    // keep the time inputs on the chosen day
    setCi((v) => (v ? `${day}T${v.slice(11)}` : v))
    setCo((v) => (v ? `${day}T${v.slice(11)}` : v))
  }, [day])

  const submit = async () => {
    try {
      await m.mutateAsync({ date: day, requested_check_in: localToISO(ci), requested_check_out: localToISO(co), reason })
      toast.success('Regularization requested', 'Your manager has been notified.')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not submit', errorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Request attendance regularization" description="Ask your manager to correct a missed or wrong check-in / check-out." footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={m.isPending} disabled={!day || !reason.trim() || (!ci && !co)}>Submit request</Button>
      </>
    }>
      <div className="space-y-3">
        {m.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(m.error)}</Alert>}
        <FormField label="Date" required error={errs.date}><Input type="date" value={day} max={todayISO()} onChange={(e) => setDay(e.target.value)} /></FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Actual check-in" error={errs.requested_check_in}><Input type="datetime-local" value={ci} onChange={(e) => setCi(e.target.value)} /></FormField>
          <FormField label="Actual check-out" error={errs.requested_check_out}><Input type="datetime-local" value={co} onChange={(e) => setCo(e.target.value)} /></FormField>
        </div>
        <FormField label="Reason" required error={errs.reason}><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Forgot to check out, worked from client site…" /></FormField>
      </div>
    </Modal>
  )
}
