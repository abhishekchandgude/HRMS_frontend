import * as React from 'react'

import { type AssetCondition, type AssetStatus, CONDITIONS, SETTABLE_STATUSES, useReturnAsset } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, todayISO } from '@/lib/utils'

import { assetStatusLabel, formLevelError } from '../utils'
import { AssetCell } from './shared'

const FIELDS = ['returned_at', 'condition_in', 'status', 'notes']
type AfterStatus = Exclude<AssetStatus, 'assigned'>

/**
 * Close the open assignment of an asset (POST /assets/items/:id/return/). Admin/HR only.
 * The modal itself is the confirmation step: nothing changes until "Confirm return".
 */
export function ReturnModal({ asset, holder, assignedAt, onClose }: {
  asset: { id: string; asset_tag: string; name: string; category_name?: string }
  holder?: string
  assignedAt?: string
  onClose: () => void
}) {
  const ret = useReturnAsset()
  const [returnedAt, setReturnedAt] = React.useState(todayISO())
  const [condition, setCondition] = React.useState<AssetCondition>('good')
  const [status, setStatus] = React.useState<AfterStatus>('in_stock')
  const [notes, setNotes] = React.useState('')
  const errs = fieldErrors(ret.error)
  const formErr = formLevelError(ret.error, FIELDS)
  const terminal = status === 'retired' || status === 'lost'

  const submit = async () => {
    try {
      await ret.mutateAsync({ id: asset.id, returned_at: returnedAt || undefined, condition_in: condition, status, notes })
      toast.success('Asset returned', `${asset.asset_tag} is now ${assetStatusLabel(status).toLowerCase()}.`)
      onClose()
    } catch (err) {
      if (formLevelError(err, FIELDS)) toast.error('Could not return asset', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Return asset"
      description={holder ? `Record that ${holder} has handed this asset back${assignedAt ? ` (assigned ${fmtDate(assignedAt)})` : ''}.` : 'Record that this asset has been handed back.'}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={terminal ? 'danger' : 'primary'} onClick={submit} loading={ret.isPending}>Confirm return</Button>
      </>}>
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3"><AssetCell a={asset} /></div>
        {formErr && <Alert kind="error">{formErr}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Returned on" error={errs.returned_at}><Input type="date" value={returnedAt} min={assignedAt} onChange={(e) => setReturnedAt(e.target.value)} /></FormField>
          <FormField label="Condition on return" error={errs.condition_in}>
            <Select value={condition} onChange={(e) => setCondition(e.target.value as AssetCondition)}>
              {CONDITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Asset status after return" error={errs.status}>
          <Select value={status} onChange={(e) => setStatus(e.target.value as AfterStatus)}>
            {SETTABLE_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </FormField>
        {terminal && <Alert kind="warning">The asset will be marked as {assetStatusLabel(status).toLowerCase()} and can no longer be assigned until its status is changed back to in stock.</Alert>}
        <FormField label="Return notes" error={errs.notes}><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Missing accessories, damage, data wiped…" /></FormField>
      </div>
    </Modal>
  )
}
