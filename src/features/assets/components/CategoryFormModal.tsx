import * as React from 'react'

import { type AssetCategory, useSaveCategory } from '@/api/assets'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, Checkbox, FormField, Input, Modal, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { formLevelError } from '../utils'

const FIELDS = ['name', 'description', 'is_active']

/** Admin/HR: create or edit an asset category. Mount only while open so the form starts fresh. */
export function CategoryFormModal({ category, onClose }: { category?: AssetCategory; onClose: () => void }) {
  const save = useSaveCategory()
  const [name, setName] = React.useState(category?.name ?? '')
  const [description, setDescription] = React.useState(category?.description ?? '')
  const [active, setActive] = React.useState(category?.is_active ?? true)
  const errs = fieldErrors(save.error)
  const formErr = formLevelError(save.error, FIELDS)

  const submit = async () => {
    try {
      await save.mutateAsync({ id: category?.id, name: name.trim(), description: description.trim(), is_active: active })
      toast.success(category ? 'Category updated' : 'Category created', name.trim())
      onClose()
    } catch (err) {
      if (formLevelError(err, FIELDS)) toast.error('Could not save category', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={category ? 'Edit category' : 'New asset category'}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={!name.trim()}>{category ? 'Save changes' : 'Create category'}</Button>
      </>}>
      <div className="space-y-4">
        {formErr && <Alert kind="error">{formErr}</Alert>}
        <FormField label="Name" required error={errs.name}>
          <Input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Laptop, Monitor, Mobile phone" autoFocus />
        </FormField>
        <FormField label="Description" error={errs.description}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Shown to employees when they request an asset of this kind." />
        </FormField>
        <FormField error={errs.is_active} hint="Inactive categories stay on existing assets, but employees can no longer request them.">
          <Checkbox label="Active" checked={active} onChange={(e) => setActive(e.target.checked)} />
        </FormField>
      </div>
    </Modal>
  )
}
