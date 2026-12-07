import * as React from 'react'
import { Link } from 'react-router'

import { type Asset, type AssetInput, type AssetStatus, ASSET_STATUSES, SETTABLE_STATUSES, useAssetCategories, useSaveAsset } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, FormField, Input, Modal, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { blankToNull, formLevelError } from '../utils'

const FIELDS = ['asset_tag', 'name', 'category', 'brand', 'model', 'serial_number', 'purchase_date', 'cost', 'warranty_end', 'status', 'location', 'notes']

/** Create (no `asset`) or edit an inventory item. Mount it only while open so the form starts fresh. */
export function AssetFormModal({ asset, onClose, onSaved }: { asset?: Asset; onClose: () => void; onSaved?: (a: Asset) => void }) {
  const categories = useAssetCategories()
  const save = useSaveAsset()
  const [form, setForm] = React.useState({
    asset_tag: asset?.asset_tag ?? '',
    name: asset?.name ?? '',
    category: asset?.category ?? '',
    brand: asset?.brand ?? '',
    model: asset?.model ?? '',
    serial_number: asset?.serial_number ?? '',
    purchase_date: asset?.purchase_date ?? '',
    cost: asset?.cost ?? '',
    warranty_end: asset?.warranty_end ?? '',
    status: (asset?.status ?? 'in_stock') as AssetStatus,
    location: asset?.location ?? '',
    notes: asset?.notes ?? '',
  })
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))
  const errs = fieldErrors(save.error)
  const formErr = formLevelError(save.error, FIELDS)

  const options = (categories.data ?? []).filter((c) => c.is_active || c.id === asset?.category)
  const isAssigned = asset?.status === 'assigned'
  const noCategories = categories.isSuccess && !options.length

  const submit = async () => {
    const body: Partial<AssetInput> = {
      asset_tag: form.asset_tag.trim(),
      name: form.name.trim(),
      category: form.category,
      brand: form.brand.trim(),
      model: form.model.trim(),
      serial_number: form.serial_number.trim(),
      purchase_date: blankToNull(form.purchase_date),
      cost: blankToNull(form.cost),
      warranty_end: blankToNull(form.warranty_end),
      location: form.location.trim(),
      notes: form.notes,
    }
    if (!asset || form.status !== asset.status) body.status = form.status
    try {
      const saved = await save.mutateAsync({ id: asset?.id, ...body })
      toast.success(asset ? 'Asset updated' : 'Asset added', `${saved.asset_tag} · ${saved.name}`)
      onSaved?.(saved)
      onClose()
    } catch (err) {
      if (formLevelError(err, FIELDS)) toast.error(asset ? 'Could not update asset' : 'Could not add asset', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="lg" title={asset ? `Edit ${asset.asset_tag}` : 'Add asset'}
      description={asset ? undefined : 'Register a new item in the inventory. It starts in stock; assign it to someone afterwards.'}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={!form.asset_tag.trim() || !form.name.trim() || !form.category}>{asset ? 'Save changes' : 'Add asset'}</Button>
      </>}>
      <div className="space-y-4">
        {formErr && <Alert kind="error">{formErr}</Alert>}
        {noCategories && <Alert kind="warning">No active asset categories yet. <Link to="/assets/categories" className="font-medium underline" onClick={onClose}>Create a category</Link> first.</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Asset tag" required error={errs.asset_tag} hint="Unique ID on the label, e.g. LAP-0042. Saved in upper case.">
            <Input value={form.asset_tag} maxLength={40} onChange={(e) => set('asset_tag', e.target.value.toUpperCase())} className="font-mono" autoFocus={!asset} />
          </FormField>
          <FormField label="Name" required error={errs.name}>
            <Input value={form.name} maxLength={120} onChange={(e) => set('name', e.target.value)} placeholder="e.g. MacBook Pro 14″" />
          </FormField>
          <FormField label="Category" required error={errs.category}>
            {categories.isPending ? <Skeleton className="h-9 w-full" /> : (
              <Select value={form.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">Select a category</option>
                {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (inactive)'}</option>)}
              </Select>
            )}
          </FormField>
          <FormField label="Status" error={errs.status} hint={isAssigned ? 'Return the asset before changing its status.' : 'Use Assign to hand it to an employee.'}>
            <Select value={form.status} onChange={(e) => set('status', e.target.value as AssetStatus)} disabled={isAssigned}>
              {(isAssigned ? ASSET_STATUSES : SETTABLE_STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </FormField>
          <FormField label="Brand" error={errs.brand}><Input value={form.brand} maxLength={80} onChange={(e) => set('brand', e.target.value)} /></FormField>
          <FormField label="Model" error={errs.model}><Input value={form.model} maxLength={80} onChange={(e) => set('model', e.target.value)} /></FormField>
          <FormField label="Serial number" error={errs.serial_number}><Input value={form.serial_number} maxLength={80} onChange={(e) => set('serial_number', e.target.value)} className="font-mono" /></FormField>
          <FormField label="Location" error={errs.location}><Input value={form.location} maxLength={120} onChange={(e) => set('location', e.target.value)} placeholder="e.g. HQ store room" /></FormField>
          <FormField label="Purchase date" error={errs.purchase_date}><Input type="date" value={form.purchase_date} onChange={(e) => set('purchase_date', e.target.value)} /></FormField>
          <FormField label="Warranty until" error={errs.warranty_end}><Input type="date" value={form.warranty_end} min={form.purchase_date || undefined} onChange={(e) => set('warranty_end', e.target.value)} /></FormField>
          <FormField label="Cost" error={errs.cost}><Input type="number" inputMode="decimal" min="0" step="0.01" value={form.cost} onChange={(e) => set('cost', e.target.value)} placeholder="0.00" /></FormField>
        </div>
        <FormField label="Notes" error={errs.notes}><Textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Accessories, configuration, anything worth knowing…" /></FormField>
      </div>
    </Modal>
  )
}
