import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { useApplyLeave, useLeavePreview, useLeaveTypes, useMyBalances, useEmployeeBalances } from '@/api/leave'
import type { HalfDay } from '@/api/types'
import { useCan } from '@/app/guards'
import { Alert, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import { EmployeePicker } from '@/features/attendance/components/shared'

const HALVES: [HalfDay, string][] = [['full', 'Full day'], ['first', 'First half'], ['second', 'Second half']]

export function ApplyLeaveModal({ open, onClose, onBehalf = false, employeeId }: { open: boolean; onClose: () => void; onBehalf?: boolean; employeeId?: string }) {
  const { isStaff } = useCan()
  const types = useLeaveTypes()
  const apply = useApplyLeave()
  const [employee, setEmployee] = React.useState(employeeId ?? '')
  const [leaveType, setLeaveType] = React.useState('')
  const [start, setStart] = React.useState(todayISO())
  const [end, setEnd] = React.useState(todayISO())
  const [startHalf, setStartHalf] = React.useState<HalfDay>('full')
  const [endHalf, setEndHalf] = React.useState<HalfDay>('full')
  const [reason, setReason] = React.useState('')
  const [contact, setContact] = React.useState('')
  const [file, setFile] = React.useState<File | null>(null)
  const errs = fieldErrors(apply.error)

  const forOther = onBehalf && isStaff
  const myBalances = useMyBalances()
  const otherBalances = useEmployeeBalances(forOther ? employee : null)
  const balances = forOther ? otherBalances.data : myBalances.data

  React.useEffect(() => {
    if (!open) return
    setEmployee(employeeId ?? '')
    setLeaveType((prev) => prev || types.data?.[0]?.id || '')
    setStart(todayISO()); setEnd(todayISO()); setStartHalf('full'); setEndHalf('full'); setReason(''); setContact(''); setFile(null)
    apply.reset()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, employeeId])
  React.useEffect(() => { if (!leaveType && types.data?.length) setLeaveType(types.data[0].id) }, [types.data, leaveType])
  React.useEffect(() => { if (end < start) setEnd(start) }, [start, end])

  const lt = types.data?.find((t) => t.id === leaveType)
  const sameDay = start === end
  const preview = useLeavePreview(leaveType && start && end && (!forOther || employee) ? { leave_type: leaveType, start_date: start, end_date: end, start_half: startHalf, end_half: sameDay ? 'full' : endHalf, ...(forOther ? { employee } : {}) } : null)
  const bal = balances?.find((b) => b.leave_type === leaveType)
  const after = preview.data ? Number(preview.data.available) - Number(preview.data.days) : null

  const submit = async () => {
    const body: Record<string, string> = { leave_type: leaveType, start_date: start, end_date: end, start_half: startHalf, end_half: sameDay ? 'full' : endHalf, reason, contact_during_leave: contact }
    if (forOther && employee) body.employee = employee
    try {
      if (file) {
        const fd = new FormData()
        Object.entries(body).forEach(([k, v]) => fd.append(k, v))
        fd.append('attachment', file)
        await apply.mutateAsync(fd)
      } else {
        await apply.mutateAsync(body)
      }
      toast.success('Leave request submitted', lt?.requires_approval ? 'Your manager has been notified.' : 'Auto-approved.')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not apply', errorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={forOther ? 'Apply leave on behalf of an employee' : 'Apply for leave'} size="lg" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={apply.isPending} disabled={!leaveType || !start || !end || (forOther && !employee) || preview.isError}>Submit request</Button>
      </>
    }>
      <div className="space-y-4">
        {apply.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(apply.error)}</Alert>}
        {forOther && <FormField label="Employee" required><EmployeePicker value={employee} onChange={setEmployee} allowEmpty={false} /></FormField>}
        <FormField label="Leave type" required error={errs.leave_type}>
          <Select value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
            {(types.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_paid ? '' : ' (unpaid)'}</option>)}
          </Select>
        </FormField>
        {lt && (
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            {bal && <span>Available: <b className="text-slate-800">{bal.available}</b> day(s)</span>}
            {lt.max_days_per_request && <span>Max {lt.max_days_per_request} days / request</span>}
            {lt.min_notice_days > 0 && <span>{lt.min_notice_days} day(s) notice</span>}
            {!lt.allow_past_dates && <span>No past dates</span>}
            {lt.allow_negative_balance && <span>Negative balance allowed</span>}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="From" required error={errs.start_date}><Input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></FormField>
          <FormField label="To" required error={errs.end_date}><Input type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} /></FormField>
        </div>
        {lt?.allow_half_day && (
          <div className="grid grid-cols-2 gap-3">
            <FormField label={sameDay ? 'Duration' : 'First day'} error={errs.start_half}>
              <Select value={startHalf} onChange={(e) => setStartHalf(e.target.value as HalfDay)}>{HALVES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
            </FormField>
            {!sameDay && (
              <FormField label="Last day" error={errs.end_half}>
                <Select value={endHalf} onChange={(e) => setEndHalf(e.target.value as HalfDay)}>{HALVES.filter(([v]) => v !== 'second').map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
              </FormField>
            )}
          </div>
        )}
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
          {preview.isPending && preview.fetchStatus === 'fetching' ? <span className="text-slate-500">Calculating…</span>
            : preview.isError ? <span className="text-rose-700">{errorMessage(preview.error)}</span>
            : preview.data ? (
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                <span>Working days: <b>{preview.data.days}</b></span>
                <span>Balance now: <b>{preview.data.available}</b></span>
                <span>After approval: <b className={after !== null && after < 0 ? 'text-rose-700' : 'text-emerald-700'}>{after?.toFixed(1)}</b></span>
                {Number(preview.data.days) === 0 && <span className="text-amber-700">Selected dates have no working days.</span>}
              </div>
            ) : <span className="text-slate-500">Pick dates to see the day count.</span>}
        </div>
        <FormField label="Reason" error={errs.reason}><Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Optional, but helps your manager decide." /></FormField>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Contact during leave"><Input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Phone or email" /></FormField>
          <FormField label="Attachment" hint="e.g. medical certificate" error={errs.attachment}><Input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="py-1" /></FormField>
        </div>
      </div>
    </Modal>
  )
}
