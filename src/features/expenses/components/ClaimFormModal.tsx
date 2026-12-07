import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import { type ExpenseClaim, useCreateClaim, useUpdateClaim } from '@/api/expenses'
import { Alert, Button, FormField, Input, Modal, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { claimPath } from '../utils'

const FIELDS = ['title', 'description']

/** Create a new draft claim (then open it to add items), or edit an editable claim's title/description. */
export function ClaimFormModal({ open, onClose, claim }: { open: boolean; onClose: () => void; claim?: ExpenseClaim | null }) {
  // mounted fresh on every open so the fields start from the current claim
  return open ? <ClaimForm key={claim?.id ?? 'new'} onClose={onClose} claim={claim} /> : null
}

function ClaimForm({ onClose, claim }: { onClose: () => void; claim?: ExpenseClaim | null }) {
  const navigate = useNavigate()
  const create = useCreateClaim()
  const update = useUpdateClaim()
  const m = claim ? update : create
  const [title, setTitle] = React.useState(claim?.title ?? '')
  const [description, setDescription] = React.useState(claim?.description ?? '')
  const errs = fieldErrors(m.error)
  const formError = m.isError && !FIELDS.some((f) => errs[f])

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const body = { title: title.trim(), description: description.trim() }
    try {
      if (claim) {
        await update.mutateAsync({ id: claim.id, body })
        toast.success('Claim updated')
        onClose()
      } else {
        const created = await create.mutateAsync(body)
        toast.success('Draft claim created', 'Add your expense items, then submit it for approval.')
        onClose()
        navigate(claimPath(created.id))
      }
    } catch (err) {
      if (!FIELDS.some((f) => fieldErrors(err)[f])) toast.error(claim ? 'Could not update claim' : 'Could not create claim', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={claim ? 'Edit claim details' : 'New expense claim'}
      description={claim ? undefined : 'Start a draft. You can add items and receipts before submitting it.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => save()} loading={m.isPending} disabled={!title.trim()}>{claim ? 'Save changes' : 'Create draft'}</Button>
        </>
      }>
      <form onSubmit={save} className="space-y-4">
        {formError && <Alert kind="error">{errorMessage(m.error)}</Alert>}
        <FormField label="Title" required error={errs.title} hint="e.g. Client visit to Pune, March internet bill">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} autoFocus aria-invalid={!!errs.title} />
        </FormField>
        <FormField label="Description" error={errs.description}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional context for your approver: purpose of the trip, client, project…" aria-invalid={!!errs.description} />
        </FormField>
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
