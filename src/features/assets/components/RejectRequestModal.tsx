import * as React from 'react'

import { type AssetRequest, useRejectRequest } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, FormField, Modal, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { formLevelError } from '../utils'

/** Admin/HR: reject a pending request with a reason shared with the employee (POST /assets/requests/:id/reject/). */
export function RejectRequestModal({ req, onClose }: { req: AssetRequest; onClose: () => void }) {
  const reject = useRejectRequest()
  const [note, setNote] = React.useState('')
  const errs = fieldErrors(reject.error)
  const formErr = formLevelError(reject.error, ['note'])

  const submit = async () => {
    try {
      await reject.mutateAsync({ id: req.id, note: note.trim() })
      toast.success('Request rejected', `${req.employee_detail.full_name} has been notified.`)
      onClose()
    } catch (err) {
      if (formLevelError(err, ['note'])) toast.error('Could not reject request', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="sm" title="Reject asset request"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Back</Button>
        <Button variant="danger" onClick={submit} loading={reject.isPending} disabled={!note.trim()}>Reject</Button>
      </>}>
      <div className="space-y-3">
        <div className="space-y-2 rounded-md bg-slate-50 p-3 text-sm">
          <EmployeeCell e={req.employee_detail} />
          <p className="text-slate-600"><b>{req.category_name}</b>: {req.reason}</p>
        </div>
        {formErr && <Alert kind="error">{formErr}</Alert>}
        <FormField label="Reason (shared with the employee)" required error={errs.note} hint={`${note.length}/255`}>
          <Textarea value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="Explain why this can't be provided…" autoFocus />
        </FormField>
      </div>
    </Modal>
  )
}
