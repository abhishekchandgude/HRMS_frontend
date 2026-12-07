import { PackagePlus } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { type AssetCondition, type AssetRequest, CONDITIONS, useAssets, useFulfilRequest } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, Checkbox, FormField, Input, Modal, SearchInput, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { blankToNull, formLevelError, useDebounced } from '../utils'

const FIELDS = ['asset', 'expected_return', 'condition_out', 'note']

/** Admin/HR: fulfil a pending request by assigning an in-stock asset (POST /assets/requests/:id/fulfil/). */
export function FulfilModal({ req, onClose }: { req: AssetRequest; onClose: () => void }) {
  const fulfil = useFulfilRequest()
  const [anyCategory, setAnyCategory] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search)
  const [asset, setAsset] = React.useState('')
  const [expected, setExpected] = React.useState('')
  const [condition, setCondition] = React.useState<AssetCondition>('good')
  const [note, setNote] = React.useState('')
  const errs = fieldErrors(fulfil.error)
  const formErr = formLevelError(fulfil.error, FIELDS)

  const stock = useAssets({ status: 'in_stock', page_size: 100, ordering: 'asset_tag', ...(anyCategory ? {} : { category: req.category }), ...(debounced ? { search: debounced } : {}) })
  const rows = stock.data?.results ?? []
  const chosen = rows.find((a) => a.id === asset)
  const assetId = chosen ? asset : '' // a selection hidden by a new search does not count

  const submit = async () => {
    try {
      await fulfil.mutateAsync({ id: req.id, asset: assetId, expected_return: blankToNull(expected), condition_out: condition, note: note.trim() })
      toast.success('Request fulfilled', `${chosen?.asset_tag ?? 'The asset'} has been assigned to ${req.employee_detail.full_name}.`)
      onClose()
    } catch (err) {
      if (formLevelError(err, FIELDS)) toast.error('Could not fulfil request', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="lg" title="Fulfil asset request" description="Pick an in-stock asset to assign. The employee is notified and the request is marked fulfilled."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="success" onClick={submit} loading={fulfil.isPending} disabled={!assetId}>Assign &amp; fulfil</Button>
      </>}>
      <div className="space-y-4">
        <div className="space-y-2 rounded-md bg-slate-50 p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <EmployeeCell e={req.employee_detail} />
            <span className="text-slate-600">wants a <b>{req.category_name}</b></span>
          </div>
          <p className="whitespace-pre-line text-slate-600">{req.reason}</p>
        </div>
        {formErr && <Alert kind="error">{formErr}</Alert>}

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Search tag, name, serial…" className="min-w-[220px] flex-1" />
            <Checkbox label="Show other categories too" checked={anyCategory} onChange={(e) => { setAnyCategory(e.target.checked); setAsset('') }} />
          </div>
          <FormField label="Asset" required error={errs.asset}>
            {stock.isPending ? <Skeleton className="h-9 w-full" /> : !rows.length ? (
              <Alert kind="warning">
                {debounced ? 'No in-stock assets match your search.' : anyCategory ? 'Nothing is in stock right now.' : `No ${req.category_name} in stock.`}{' '}
                <Link to="/assets/inventory" className="inline-flex items-center gap-1 font-medium underline" onClick={onClose}><PackagePlus className="h-3.5 w-3.5" /> Add one to the inventory</Link>
              </Alert>
            ) : (
              <Select value={assetId} onChange={(e) => setAsset(e.target.value)}>
                <option value="">Select an in-stock asset ({stock.data?.count ?? rows.length} available)</option>
                {rows.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.asset_tag} · {a.name}{[a.brand, a.model].filter(Boolean).length ? ` (${[a.brand, a.model].filter(Boolean).join(' ')})` : ''}{anyCategory ? ` · ${a.category_name}` : ''}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          {stock.data && stock.data.count > rows.length && <p className="text-xs text-slate-500">Showing the first {rows.length} of {stock.data.count}. Search to narrow the list.</p>}
          {chosen && anyCategory && chosen.category !== req.category && <Alert kind="info">This asset is a {chosen.category_name}, not a {req.category_name}.</Alert>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Expected return" error={errs.expected_return} hint="Leave empty for open-ended use."><Input type="date" value={expected} min={todayISO()} onChange={(e) => setExpected(e.target.value)} /></FormField>
          <FormField label="Condition at handover" error={errs.condition_out}>
            <Select value={condition} onChange={(e) => setCondition(e.target.value as AssetCondition)}>
              {CONDITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Note" error={errs.note} hint="Saved on the request and the assignment.">
          <Textarea value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
        </FormField>
      </div>
    </Modal>
  )
}
