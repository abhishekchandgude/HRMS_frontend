import { Copy, Pencil, Send, ThumbsDown, ThumbsUp, Trash2, Undo2, UserCheck } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { type Offer, type OfferInput, type OfferStatus, type Stage, useDeleteOffer, useSaveOffer } from '@/api/recruitment'
import { Alert, Button, ConfirmDialog, DL, FormField, Input, Modal, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { fmtAmount, formErrors, reportError } from '../lib'
import { OfferStatusBadge } from './shared'

/* =========================================================================
 * Create / edit an offer (HR & admin)
 * ======================================================================= */
interface FormProps {
  open: boolean
  onClose: () => void
  application: { id: string; candidate_name: string; job_title: string }
  offer?: Offer | null
}

const FIELDS = ['application', 'offered_ctc', 'joining_date', 'expiry_date', 'offer_letter', 'notes', 'status']

export function OfferFormModal(props: FormProps) {
  if (!props.open) return null
  return <OfferForm {...props} />
}

function OfferForm({ onClose, application, offer }: FormProps) {
  const save = useSaveOffer()
  const [ctc, setCtc] = React.useState(offer?.offered_ctc ?? '')
  const [joining, setJoining] = React.useState(offer?.joining_date ?? '')
  const [expiry, setExpiry] = React.useState(offer?.expiry_date ?? '')
  const [letter, setLetter] = React.useState(offer?.offer_letter ?? '')
  const [notes, setNotes] = React.useState(offer?.notes ?? '')
  const errs = formErrors(save.error)
  const general = save.isError && !FIELDS.some((k) => errs[k]) ? errorMessage(save.error) : null
  const expiryAfterJoining = !!expiry && !!joining && expiry > joining

  const submit = async () => {
    const body: OfferInput = { offered_ctc: ctc, joining_date: joining, expiry_date: expiry || null, offer_letter: letter, notes }
    if (!offer) {
      body.application = application.id
      body.status = 'draft'
    }
    try {
      await save.mutateAsync({ id: offer?.id, body })
      toast.success(offer ? 'Offer updated' : 'Offer drafted', offer ? undefined : 'Review it, then mark it as sent.')
      onClose()
    } catch (err) {
      reportError(err, offer ? 'Could not update offer' : 'Could not create offer', FIELDS)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={offer ? 'Edit offer' : 'Create offer'}
      description={`${application.candidate_name} · ${application.job_title}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending} disabled={!ctc || !joining || expiryAfterJoining}>{offer ? 'Save changes' : 'Save draft'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        {general && <Alert kind="error">{general}</Alert>}
        {errs.application && <Alert kind="error">{errs.application}</Alert>}
        {!offer && <p className="text-sm text-slate-600">The application moves to the Offer stage when the offer is created.</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Offered CTC (annual)" required error={errs.offered_ctc}>
            <Input type="number" min={0} step="0.01" value={ctc} onChange={(e) => setCtc(e.target.value)} placeholder="e.g. 2800000" autoFocus />
          </FormField>
          <FormField label="Joining date" required error={errs.joining_date}>
            <Input type="date" value={joining} onChange={(e) => setJoining(e.target.value)} />
          </FormField>
          <FormField label="Offer expires on" error={errs.expiry_date ?? (expiryAfterJoining ? 'The offer should expire before the joining date.' : undefined)}>
            <Input type="date" value={expiry} max={joining || undefined} onChange={(e) => setExpiry(e.target.value)} />
          </FormField>
        </div>
        <FormField label="Offer letter" error={errs.offer_letter} hint="Plain text. You can copy it into an email to the candidate.">
          <Textarea rows={8} value={letter} onChange={(e) => setLetter(e.target.value)} placeholder={`Dear ${application.candidate_name},\n\nWe are delighted to offer you the position of ${application.job_title}…`} />
        </FormField>
        <FormField label="Internal notes" error={errs.notes}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </FormField>
      </div>
    </Modal>
  )
}

/* =========================================================================
 * Offer card with status actions
 * ======================================================================= */
type Transition = { to: OfferStatus; title: string; description: string; label: string; done: string; danger?: boolean }

export function OfferCard({
  offer,
  stage,
  isStaff,
  application,
  onHire,
}: {
  offer: Offer
  stage: Stage
  isStaff: boolean
  application: { id: string; candidate_name: string; job_title: string }
  onHire: () => void
}) {
  const save = useSaveOffer()
  const remove = useDeleteOffer()
  const [editOpen, setEditOpen] = React.useState(false)
  const [transition, setTransition] = React.useState<Transition | null>(null)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [showLetter, setShowLetter] = React.useState(false)
  const name = application.candidate_name
  const locked = stage === 'hired'
  const canAct = isStaff && !locked

  const T: Record<'send' | 'accept' | 'decline' | 'withdraw' | 'resend', Transition> = {
    send: { to: 'sent', title: 'Mark offer as sent?', description: `This records the offer as sent to ${name} today. HRMS does not email the letter; share it with the candidate yourself.`, label: 'Mark as sent', done: 'Offer marked as sent' },
    resend: { to: 'sent', title: 'Re-open and mark as sent?', description: `The offer goes back to “sent” while you wait for ${name} to respond.`, label: 'Mark as sent', done: 'Offer marked as sent' },
    accept: { to: 'accepted', title: `Record that ${name} accepted?`, description: 'HR and the hiring manager are notified. You can then hire the candidate.', label: 'Record acceptance', done: 'Offer accepted' },
    decline: { to: 'declined', title: `Record that ${name} declined?`, description: 'The application stays in the Offer stage; reject or reopen it afterwards as needed.', label: 'Record decline', done: 'Offer declined', danger: true },
    withdraw: { to: 'withdrawn', title: 'Withdraw this offer?', description: `The offer to ${name} is withdrawn. You can edit and re-send it later.`, label: 'Withdraw offer', done: 'Offer withdrawn', danger: true },
  }

  const apply = async () => {
    if (!transition) return
    try {
      await save.mutateAsync({ id: offer.id, body: { status: transition.to } })
      toast.success(transition.done, name)
      setTransition(null)
    } catch (err) {
      toast.error('Could not update offer', errorMessage(err))
    }
  }

  const doDelete = async () => {
    try {
      await remove.mutateAsync(offer.id)
      toast.success('Offer deleted', name)
      setDeleteOpen(false)
    } catch (err) {
      toast.error('Could not delete offer', errorMessage(err))
    }
  }

  const copyLetter = async () => {
    try {
      await navigator.clipboard.writeText(offer.offer_letter)
      toast.success('Offer letter copied')
    } catch {
      toast.error('Could not copy', 'Select the text and copy it manually.')
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <OfferStatusBadge status={offer.status} />
        {locked && <span className="text-xs text-slate-500">Locked: the candidate has been hired.</span>}
      </div>
      <DL
        items={[
          { label: 'Offered CTC', value: <span className="font-semibold tabular-nums">{fmtAmount(offer.offered_ctc)}</span> },
          { label: 'Joining date', value: fmtDate(offer.joining_date) },
          { label: 'Expires on', value: fmtDate(offer.expiry_date) },
          { label: 'Sent', value: offer.sent_at ? fmtDateTime(offer.sent_at) : 'Not yet' },
          ...(offer.responded_at ? [{ label: 'Responded', value: fmtDateTime(offer.responded_at) }] : []),
          { label: 'Created', value: fmtDate(offer.created_at) },
        ]}
      />
      {offer.notes && isStaff && <p className="whitespace-pre-wrap rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">{offer.notes}</p>}
      {offer.offer_letter && (
        <div>
          <div className="flex items-center gap-2">
            <Button variant="link" size="sm" onClick={() => setShowLetter((v) => !v)}>{showLetter ? 'Hide offer letter' : 'Show offer letter'}</Button>
            {showLetter && <Button variant="ghost" size="sm" onClick={copyLetter}><Copy className="h-3.5 w-3.5" /> Copy</Button>}
          </div>
          {showLetter && <pre className="mt-2 max-h-80 overflow-y-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-slate-50 p-3 font-sans text-sm text-slate-700">{offer.offer_letter}</pre>}
        </div>
      )}

      {canAct && (
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
          {offer.status === 'draft' && <Button size="sm" onClick={() => setTransition(T.send)}><Send className="h-4 w-4" /> Send offer</Button>}
          {offer.status === 'sent' && (
            <>
              <Button size="sm" variant="success" onClick={() => setTransition(T.accept)}><ThumbsUp className="h-4 w-4" /> Accepted</Button>
              <Button size="sm" variant="secondary" onClick={() => setTransition(T.decline)}><ThumbsDown className="h-4 w-4" /> Declined</Button>
            </>
          )}
          {offer.status === 'accepted' && <Button size="sm" variant="success" onClick={onHire}><UserCheck className="h-4 w-4" /> Hire</Button>}
          {(offer.status === 'declined' || offer.status === 'withdrawn') && <Button size="sm" variant="secondary" onClick={() => setTransition(T.resend)}><Send className="h-4 w-4" /> Re-send</Button>}
          <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
          {(offer.status === 'sent' || offer.status === 'accepted') && (
            <Button size="sm" variant="ghost" className="text-rose-700" onClick={() => setTransition(T.withdraw)}><Undo2 className="h-4 w-4" /> Withdraw</Button>
          )}
          {offer.status !== 'accepted' && offer.status !== 'sent' && (
            <Button size="sm" variant="ghost" className="text-rose-700" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
          )}
        </div>
      )}

      <OfferFormModal open={editOpen} onClose={() => setEditOpen(false)} application={application} offer={offer} />
      <ConfirmDialog
        open={!!transition}
        onClose={() => setTransition(null)}
        onConfirm={apply}
        title={transition?.title ?? ''}
        description={transition?.description}
        confirmLabel={transition?.label}
        danger={transition?.danger}
        loading={save.isPending}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={doDelete}
        title="Delete this offer?"
        description="The offer is removed permanently. The application stays in its current stage."
        confirmLabel="Delete offer"
        danger
        loading={remove.isPending}
      />
    </div>
  )
}
