import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type ExpenseCategory, useSaveCategory } from '@/api/expenses'
import { Alert, Button, Checkbox, FormField, Input, Modal } from '@/components/ui'
import { toast } from '@/lib/toast'

const FIELDS = ['name', 'description', 'max_per_claim', 'receipt_required', 'is_active']

/** Admin/HR: create or edit an expense category. */
export function CategoryFormModal({ open, onClose, category }: { open: boolean; onClose: () => void; category?: ExpenseCategory | null }) {
  // mounted fresh on every open so the fields start from the current category
  return open ? <CategoryForm key={category?.id ?? 'new'} onClose={onClose} category={category} /> : null
}

function CategoryForm({ onClose, category }: { onClose: () => void; category?: ExpenseCategory | null }) {
  const save = useSaveCategory()
  const [name, setName] = React.useState(category?.name ?? '')
  const [description, setDescription] = React.useState(category?.description ?? '')
  const [limit, setLimit] = React.useState(category?.max_per_claim ?? '')
  const [receiptRequired, setReceiptRequired] = React.useState(category?.receipt_required ?? true)
  const [active, setActive] = React.useState(category?.is_active ?? true)
  const [limitError, setLimitError] = React.useState('')
  const errs = fieldErrors(save.error)
  const formError = save.isError && !FIELDS.some((f) => errs[f])

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const trimmed = limit.trim()
    if (trimmed && !(Number(trimmed) > 0)) {
      setLimitError('The limit must be greater than zero.')
      return
    }
    setLimitError('')
    try {
      await save.mutateAsync({
        id: category?.id,
        body: { name: name.trim(), description: description.trim(), max_per_claim: trimmed || null, receipt_required: receiptRequired, is_active: active },
      })
      toast.success(category ? 'Category updated' : 'Category added')
      onClose()
    } catch (err) {
      if (!FIELDS.some((f) => fieldErrors(err)[f])) toast.error('Could not save category', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={category ? 'Edit category' : 'Add expense category'} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => submit()} loading={save.isPending} disabled={!name.trim()}>{category ? 'Save changes' : 'Add category'}</Button>
      </>
    }>
      <form onSubmit={submit} className="space-y-4">
        {formError && <Alert kind="error">{errorMessage(save.error)}</Alert>}
        <FormField label="Name" required error={errs.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Travel" autoFocus aria-invalid={!!errs.name} />
        </FormField>
        <FormField label="Description" error={errs.description} hint="Shown to employees when they pick this category.">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} placeholder="What can be claimed under this category" />
        </FormField>
        <FormField label="Limit per claim" error={limitError || errs.max_per_claim} hint="Maximum total for this category within one claim. Leave empty for no limit.">
          <Input type="number" inputMode="decimal" min="0.01" step="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="No limit" className="tabular-nums" aria-invalid={!!(limitError || errs.max_per_claim)} />
        </FormField>
        <div className="flex flex-col gap-2">
          <Checkbox label="Receipt required for every item" checked={receiptRequired} onChange={(e) => setReceiptRequired(e.target.checked)} />
          <Checkbox label="Active (employees can use it on new items)" checked={active} onChange={(e) => setActive(e.target.checked)} />
        </div>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
