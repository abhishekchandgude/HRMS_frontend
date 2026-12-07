import * as React from 'react'

import { TICKET_PRIORITIES, type Ticket, type TicketPriority, useCreateTicket, useTicketCategories } from '@/api/helpdesk'
import { Alert, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { describeError, formErrors, formLevelError, validateAttachment } from '../utils'

const FIELDS = ['subject', 'description', 'priority', 'category', 'attachment'] as const

export function RaiseTicketModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated?: (t: Ticket) => void }) {
  // mounted only while open, so every ticket starts from an empty form
  return open ? <RaiseTicketDialog onClose={onClose} onCreated={onCreated} /> : null
}

function RaiseTicketDialog({ onClose, onCreated }: { onClose: () => void; onCreated?: (t: Ticket) => void }) {
  const categories = useTicketCategories(true)
  const create = useCreateTicket()
  const [category, setCategory] = React.useState('')
  const [subject, setSubject] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [priority, setPriority] = React.useState<TicketPriority>('normal')
  const [file, setFile] = React.useState<File | null>(null)
  const [fileError, setFileError] = React.useState<string | null>(null)
  const fileInput = React.useRef<HTMLInputElement>(null)
  const errs = formErrors(create.error)
  const topError = formLevelError(create.error, FIELDS)

  const selected = categories.data?.find((c) => c.id === category)

  const pickFile = (f: File | null) => {
    const problem = validateAttachment(f)
    setFileError(problem)
    setFile(problem ? null : f)
    if (problem && fileInput.current) fileInput.current.value = ''
  }

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!subject.trim() || !description.trim()) return
    const body: Record<string, string> = { subject: subject.trim(), description: description.trim(), priority }
    if (category) body.category = category
    try {
      let ticket: Ticket
      if (file) {
        const fd = new FormData()
        Object.entries(body).forEach(([k, v]) => fd.append(k, v))
        fd.append('attachment', file)
        ticket = await create.mutateAsync(fd)
      } else {
        ticket = await create.mutateAsync(body)
      }
      toast.success(`Ticket ${ticket.code} raised`, ticket.assignee_name ? `Assigned to ${ticket.assignee_name}.` : 'HR has been notified.')
      onClose()
      onCreated?.(ticket)
    } catch (err) {
      if (!Object.keys(formErrors(err)).some((k) => (FIELDS as readonly string[]).includes(k))) toast.error('Could not raise the ticket', describeError(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Raise a ticket" description="Ask HR a question or report a problem. You can follow the conversation on the ticket." size="lg" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => submit()} loading={create.isPending} disabled={!subject.trim() || !description.trim()}>Raise ticket</Button>
      </>
    }>
      <form onSubmit={submit} className="space-y-4">
        {topError && <Alert kind="error">{topError}</Alert>}
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <FormField label="Category" error={errs.category} hint={selected?.description || undefined}>
            <Select value={category} onChange={(e) => setCategory(e.target.value)} disabled={categories.isPending} aria-invalid={!!errs.category || undefined}>
              <option value="">{categories.isPending ? 'Loading…' : 'Choose a category (optional)'}</option>
              {(categories.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Priority" error={errs.priority}>
            <Select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)}>
              {TICKET_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Subject" required error={errs.subject}>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} placeholder="e.g. November payslip is missing" aria-invalid={!!errs.subject || undefined} autoFocus />
        </FormField>
        <FormField label="Description" required error={errs.description}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={6} placeholder="Describe the issue with as much detail as you can: what happened, when, and what you expected." aria-invalid={!!errs.description || undefined} />
        </FormField>
        <FormField label="Attachment" hint="Optional. PDF, JPG or PNG, up to 5 MB." error={fileError ?? errs.attachment}>
          <Input ref={fileInput} type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} className="py-1" aria-invalid={!!(fileError ?? errs.attachment) || undefined} />
        </FormField>
      </form>
    </Modal>
  )
}
