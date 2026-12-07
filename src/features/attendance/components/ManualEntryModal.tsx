import * as React from 'react'

import { useManualAttendance } from '@/api/attendance'
import { errorMessage } from '@/api/client'
import type { AttendanceRecord } from '@/api/types'
import { Alert, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import { EmployeePicker, isoToLocal, localToISO } from './shared'

const STATUSES = [
  ['', 'Compute from times'],
  ['present', 'Present'],
  ['half_day', 'Half day'],
  ['absent', 'Absent'],
  ['on_leave', 'On leave'],
  ['holiday', 'Holiday'],
  ['weekend', 'Weekly off'],
] as const

export function ManualEntryModal({ open, onClose, employeeId, date, record }: { open: boolean; onClose: () => void; employeeId?: string; date?: string; record?: AttendanceRecord | null }) {
  const m = useManualAttendance()
  const [emp, setEmp] = React.useState(employeeId ?? '')
  const [day, setDay] = React.useState(date ?? todayISO())
  const [ci, setCi] = React.useState('')
  const [co, setCo] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [note, setNote] = React.useState('')

  React.useEffect(() => {
    if (!open) return
    setEmp(employeeId ?? '')
    setDay(date ?? record?.date ?? todayISO())
    setCi(isoToLocal(record?.check_in))
    setCo(isoToLocal(record?.check_out))
    setStatus('')
    setNote(record?.note ?? '')
    m.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, employeeId, date, record])

  const submit = async () => {
    if (!emp) return
    try {
      await m.mutateAsync({ employee: emp, date: day, check_in: localToISO(ci), check_out: localToISO(co), status: status || null, note })
      toast.success('Attendance saved')
      onClose()
    } catch (err) {
      toast.error('Could not save', errorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Manual attendance entry" description="Create or override a day's record. Status is computed from the times unless you set it explicitly." footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={m.isPending} disabled={!emp || !day || (!ci && !co && !status)}>Save</Button>
      </>
    }>
      <div className="space-y-3">
        {m.isError && <Alert kind="error">{errorMessage(m.error)}</Alert>}
        <FormField label="Employee" required><EmployeePicker value={emp} onChange={setEmp} allowEmpty={false} /></FormField>
        <FormField label="Date" required><Input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Check-in"><Input type="datetime-local" value={ci} onChange={(e) => setCi(e.target.value)} /></FormField>
          <FormField label="Check-out"><Input type="datetime-local" value={co} onChange={(e) => setCo(e.target.value)} /></FormField>
        </div>
        <FormField label="Status override">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </FormField>
        <FormField label="Note"><Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason for the manual entry" /></FormField>
      </div>
    </Modal>
  )
}
