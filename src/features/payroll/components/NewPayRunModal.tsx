import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import { useCreatePayRun } from '@/api/payroll'
import { Alert, Button, FormField, Input, Modal, Select } from '@/components/ui'
import { toast } from '@/lib/toast'

import { MONTHS, periodLabel } from '../utils'

function initialPeriod() {
  const now = new Date()
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  return { thisYear: now.getFullYear(), thisMonth: now.getMonth() + 1, year: prev.getFullYear(), month: prev.getMonth() + 1 }
}

/** Admin / HR: start the pay run for a month (mount it to open). The backend computes every payslip straight away. */
export function NewPayRunModal({ onClose }: { onClose: () => void }) {
  const create = useCreatePayRun()
  const navigate = useNavigate()
  const [init] = React.useState(initialPeriod)
  const { thisYear, thisMonth } = init
  const [year, setYear] = React.useState(init.year)
  const [month, setMonth] = React.useState(init.month)
  const [notes, setNotes] = React.useState('')
  const errs = fieldErrors(create.error)

  const changeYear = (y: number) => {
    setYear(y)
    if (y === thisYear && month > thisMonth) setMonth(thisMonth) // payroll cannot run for a future month
  }

  const years = Array.from({ length: 4 }, (_, i) => thisYear - i)
  const submit = async () => {
    try {
      const run = await create.mutateAsync({ year, month, notes: notes.trim() })
      const { computed, skipped } = run.summary
      toast.success(`${run.period_label} pay run created`, `${computed} payslip${computed === 1 ? '' : 's'} computed${skipped.length ? `, ${skipped.length} employee${skipped.length === 1 ? '' : 's'} skipped` : ''}.`)
      onClose()
      navigate(`/payroll/runs/${run.id}`, { state: { summary: run.summary } })
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not create the pay run', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="New pay run" description="Payslips are computed for everyone with a salary structure in force that month."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={create.isPending}>Create and compute</Button>
      </>}>
      <div className="space-y-4">
        {create.isError && (errs.detail || errs.non_field_errors || !Object.keys(errs).length) && <Alert kind="error">{errs.detail ?? errs.non_field_errors ?? errorMessage(create.error)}</Alert>}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Month" required error={errs.month}>
            <Select value={month} onChange={(e) => setMonth(Number(e.target.value))}>
              {MONTHS.map((m, i) => <option key={m} value={i + 1} disabled={year === thisYear && i + 1 > thisMonth}>{m}</option>)}
            </Select>
          </FormField>
          <FormField label="Year" required error={errs.year}>
            <Select value={year} onChange={(e) => changeYear(Number(e.target.value))}>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Notes" error={errs.notes} hint="Optional, for HR only">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={255} placeholder={`e.g. ${periodLabel(year, month)} regular payroll`} />
        </FormField>
        <Alert kind="info">
          Loss of pay is taken from absences, half days and approved unpaid leave. The run starts as a <b>draft</b>: review payslips and add bonuses or recoveries before processing.
        </Alert>
      </div>
    </Modal>
  )
}
