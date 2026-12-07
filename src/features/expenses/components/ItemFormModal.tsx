import * as React from 'react'

import { fieldErrors } from '@/api/client'
import { type ExpenseCategory, type ExpenseClaimDetail, type ExpenseItem, useSaveItem } from '@/api/expenses'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select } from '@/components/ui'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import { fmtMoney, friendlyError, RECEIPT_ACCEPT, receiptProblem, toNumber } from '../utils'
import { ReceiptLink } from './shared'

const FIELDS = ['category', 'date', 'amount', 'description', 'receipt']
const UPLOAD_FAILED = 'The server could not store the receipt file. Please try again, or contact HR if it keeps failing.'

interface Props {
  open: boolean
  onClose: () => void
  claim: ExpenseClaimDetail
  item?: ExpenseItem | null
  categories: ExpenseCategory[]
}

/** Owner: add an item to an editable claim, or edit one (including replacing / removing its receipt). */
export function ItemFormModal({ open, item, ...rest }: Props) {
  // mounted fresh on every open so the fields start from the current item
  return open ? <ItemForm key={item?.id ?? 'new'} item={item} {...rest} /> : null
}

function ItemForm({ onClose, claim, item, categories }: Omit<Props, 'open'>) {
  const save = useSaveItem()
  const [picked, setPicked] = React.useState(item?.category ?? '')
  const [date, setDate] = React.useState(item?.date ?? todayISO())
  const [amount, setAmount] = React.useState(item?.amount ?? '')
  const [description, setDescription] = React.useState(item?.description ?? '')
  const [file, setFile] = React.useState<File | null>(null)
  const [removeReceipt, setRemoveReceipt] = React.useState(false)
  const [local, setLocal] = React.useState<Record<string, string>>({})

  // inactive categories stay selectable only for the item that already uses one
  const options = React.useMemo(() => categories.filter((c) => c.is_active || c.id === item?.category), [categories, item?.category])
  const category = picked || options.find((c) => c.is_active)?.id || ''
  const cat = categories.find((c) => c.id === category)
  const limit = cat?.max_per_claim != null ? toNumber(cat.max_per_claim) : null
  const usedElsewhere = claim.items.filter((i) => i.category === category && i.id !== item?.id).reduce((s, i) => s + toNumber(i.amount), 0)
  const hasExistingReceipt = !!item?.receipt && !removeReceipt
  const serverErrs = fieldErrors(save.error)
  const errs = { ...serverErrs, ...local }
  const formError = save.isError && !FIELDS.some((f) => serverErrs[f])

  const onFile = (f: File | null) => {
    setFile(f)
    setLocal((prev) => {
      const next = { ...prev }
      delete next.receipt
      const problem = f ? receiptProblem(f) : null
      if (problem) next.receipt = problem
      return next
    })
  }

  /** Same checks as services.validate_item / validate_upload, for instant feedback. */
  const validate = () => {
    const e: Record<string, string> = {}
    const amt = Number(amount)
    if (!cat) e.category = 'Choose a category.'
    else if (!cat.is_active) e.category = `${cat.name} is no longer available. Pick another category.`
    if (!date) e.date = 'Pick the date of the expense.'
    else if (date > todayISO()) e.date = 'Expense date cannot be in the future.'
    if (!amount || !Number.isFinite(amt) || amt <= 0) e.amount = 'Amount must be greater than zero.'
    else if (limit !== null && cat && usedElsewhere + amt > limit) e.amount = `${cat.name} is limited to ${fmtMoney(limit, claim.currency)} per claim (${fmtMoney(usedElsewhere, claim.currency)} already claimed).`
    const problem = file ? receiptProblem(file) : null
    if (problem) e.receipt = problem
    else if (cat?.receipt_required && !file && !hasExistingReceipt) e.receipt = `A receipt is required for ${cat.name}.`
    return e
  }

  const submit = async (ev?: React.FormEvent) => {
    ev?.preventDefault()
    const e = validate()
    setLocal(e)
    if (Object.keys(e).length) return
    const fields: Record<string, string> = { date, amount: amount.trim(), description: description.trim() }
    if (!item) fields.claim = claim.id
    // only send the category when it changes, so an item on a since-deactivated category can still be edited
    if (!item || category !== item.category) fields.category = category
    let body: FormData | Record<string, unknown>
    if (file) {
      const fd = new FormData()
      Object.entries(fields).forEach(([k, v]) => fd.append(k, v))
      fd.append('receipt', file)
      body = fd
    } else {
      body = item && removeReceipt ? { ...fields, receipt: null } : fields
    }
    try {
      await save.mutateAsync({ id: item?.id, body })
      toast.success(item ? 'Item updated' : 'Item added')
      onClose()
    } catch (err) {
      if (!FIELDS.some((f) => fieldErrors(err)[f])) toast.error('Could not save the item', friendlyError(err, file ? UPLOAD_FAILED : 'Please try again.'))
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? 'Edit expense item' : 'Add expense item'} description={claim.title} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => submit()} loading={save.isPending} disabled={!options.length}>{item ? 'Save item' : 'Add item'}</Button>
      </>
    }>
      <form onSubmit={submit} className="space-y-4">
        {formError && <Alert kind="error">{friendlyError(save.error, file ? UPLOAD_FAILED : 'Could not save the item.')}</Alert>}
        {!options.length && <Alert kind="warning">No active expense categories are set up yet. Ask HR to add some.</Alert>}
        <FormField label="Category" required error={errs.category}>
          <Select value={category} onChange={(e) => setPicked(e.target.value)} aria-invalid={!!errs.category}>
            {!category && <option value="">Select a category</option>}
            {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (inactive)'}</option>)}
          </Select>
        </FormField>
        {cat && (
          <div className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            {cat.description && <span>{cat.description}</span>}
            <span>{cat.receipt_required ? 'Receipt required' : 'Receipt optional'}</span>
            {limit !== null && (
              <span>
                Limit <b className="text-slate-700">{fmtMoney(limit, claim.currency)}</b> per claim
                {usedElsewhere > 0 && <> · <b className="text-slate-700">{fmtMoney(Math.max(0, limit - usedElsewhere), claim.currency)}</b> left</>}
              </span>
            )}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Date" required error={errs.date}>
            <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} aria-invalid={!!errs.date} />
          </FormField>
          <FormField label={`Amount (${claim.currency})`} required error={errs.amount}>
            <Input type="number" inputMode="decimal" min="0.01" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" className="tabular-nums" aria-invalid={!!errs.amount} />
          </FormField>
        </div>
        <FormField label="Description" error={errs.description}>
          <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} placeholder="e.g. Cab from airport to client office" />
        </FormField>
        <FormField label="Receipt" required={!!cat?.receipt_required && !hasExistingReceipt} error={errs.receipt}
          hint={item?.receipt && file ? 'The new file replaces the current receipt.' : 'PDF, JPG or PNG, up to 5 MB.'}>
          {item?.receipt && (
            <div className="mb-2 flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <span className={removeReceipt ? 'line-through opacity-60' : ''}><ReceiptLink url={item.receipt} name={item.receipt_name} /></span>
              <Checkbox label="Remove this receipt" checked={removeReceipt} onChange={(e) => setRemoveReceipt(e.target.checked)} disabled={!!file} className="ml-auto text-xs" />
            </div>
          )}
          <Input type="file" accept={RECEIPT_ACCEPT} onChange={(e) => onFile(e.target.files?.[0] ?? null)} className="py-1" aria-invalid={!!errs.receipt} />
        </FormField>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
