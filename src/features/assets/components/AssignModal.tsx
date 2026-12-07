import * as React from 'react'

import { type AssetCondition, CONDITIONS, useAssignAsset } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import { EmployeePicker } from '@/features/attendance/components/shared'
import { blankToNull, formLevelError } from '../utils'
import { AssetCell } from './shared'

const FIELDS = ['employee', 'assigned_at', 'expected_return', 'condition_out', 'notes']

/** Hand an in-stock asset to an employee (POST /assets/items/:id/assign/). Admin/HR only. */
export function AssignModal({ asset, onClose }: { asset: { id: string; asset_tag: string; name: string; category_name?: string }; onClose: () => void }) {
  const assign = useAssignAsset()
  const [employee, setEmployee] = React.useState('')
  const [employeeName, setEmployeeName] = React.useState('')
  const [assignedAt, setAssignedAt] = React.useState(todayISO())
  const [expected, setExpected] = React.useState('')
  const [condition, setCondition] = React.useState<AssetCondition>('good')
  const [notes, setNotes] = React.useState('')
  const errs = fieldErrors(assign.error)
  const formErr = formLevelError(assign.error, FIELDS)

  const submit = async () => {
    try {
      await assign.mutateAsync({ id: asset.id, employee, assigned_at: assignedAt || undefined, expected_return: blankToNull(expected), condition_out: condition, notes })
      toast.success('Asset assigned', `${asset.asset_tag} is now with ${employeeName || 'the employee'}.`)
      onClose()
    } catch (err) {
      if (formLevelError(err, FIELDS)) toast.error('Could not assign asset', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Assign asset" description="The employee is notified and the asset is marked as assigned."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={assign.isPending} disabled={!employee}>Assign</Button>
      </>}>
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3"><AssetCell a={asset} /></div>
        {formErr && <Alert kind="error">{formErr}</Alert>}
        <FormField label="Employee" required error={errs.employee}>
          <EmployeePicker value={employee} allowEmpty={false} onChange={(id, emp) => { setEmployee(id); setEmployeeName(emp?.full_name ?? '') }} />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Assigned on" error={errs.assigned_at}><Input type="date" value={assignedAt} onChange={(e) => setAssignedAt(e.target.value)} /></FormField>
          <FormField label="Expected return" error={errs.expected_return} hint="Leave empty for open-ended use."><Input type="date" value={expected} min={assignedAt || undefined} onChange={(e) => setExpected(e.target.value)} /></FormField>
        </div>
        <FormField label="Condition at handover" error={errs.condition_out}>
          <Select value={condition} onChange={(e) => setCondition(e.target.value as AssetCondition)}>
            {CONDITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </FormField>
        <FormField label="Notes" error={errs.notes}><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Accessories handed over, purpose, etc." /></FormField>
      </div>
    </Modal>
  )
}
