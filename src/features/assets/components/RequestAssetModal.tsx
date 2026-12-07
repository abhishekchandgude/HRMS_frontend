import * as React from 'react'

import { useAssetCategories, useCreateAssetRequest } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, FormField, Modal, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { formLevelError } from '../utils'

const FIELDS = ['category', 'reason']

/** Employee self-service: ask HR for an asset of a category (POST /assets/requests/). */
export function RequestAssetModal({ onClose }: { onClose: () => void }) {
  const categories = useAssetCategories(true)
  const create = useCreateAssetRequest()
  const [category, setCategory] = React.useState('')
  const [reason, setReason] = React.useState('')
  const errs = fieldErrors(create.error)
  const formErr = formLevelError(create.error, FIELDS)
  const options = categories.data ?? []
  const selected = options.find((c) => c.id === category)

  const submit = async () => {
    try {
      await create.mutateAsync({ category, reason: reason.trim() })
      toast.success('Request submitted', 'HR has been notified and will get back to you.')
      onClose()
    } catch (err) {
      if (formLevelError(err, FIELDS)) toast.error('Could not submit request', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Request an asset" description="Tell HR what you need and why. You can track the request under My requests."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={create.isPending} disabled={!category || !reason.trim()}>Submit request</Button>
      </>}>
      <div className="space-y-4">
        {formErr && <Alert kind="error">{formErr}</Alert>}
        {categories.isPending ? <Skeleton className="h-9 w-full" /> : !options.length ? (
          <Alert kind="info">No asset categories are available to request yet. Ask HR to set them up.</Alert>
        ) : (
          <FormField label="What do you need?" required error={errs.category}
            hint={selected ? (selected.in_stock_count > 0 ? `${selected.in_stock_count} currently in stock.` : 'None in stock right now; HR may need to procure one.') : undefined}>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} autoFocus>
              <option value="">Select a category</option>
              {options.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </FormField>
        )}
        {selected?.description && <p className="-mt-2 text-xs text-slate-500">{selected.description}</p>}
        <FormField label="Reason" required error={errs.reason}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. My current laptop can't run the design tools I need for the new project." />
        </FormField>
      </div>
    </Modal>
  )
}
