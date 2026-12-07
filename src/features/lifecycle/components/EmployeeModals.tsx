import { addDays, format, parseISO } from 'date-fns'
import { Send } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type ExitInterviewPayload, type ExitReason, useSubmitExitInterview, useSubmitResignation } from '@/api/lifecycle'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, todayISO } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EXIT_REASONS, RATING_FIELDS } from '../lib'

/** Mirrors services.DEFAULT_NOTICE_DAYS / the tenant's notice_period_days setting. */
function useNoticeDays() {
  const raw = useAuthStore((s) => s.tenant?.settings?.notice_period_days)
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : 30
}

/** Employee: POST /lifecycle/resignations/ {reason, requested_last_day}. */
export function SubmitResignationModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <SubmitResignationDialog onClose={onClose} /> : null
}

function SubmitResignationDialog({ onClose }: { onClose: () => void }) {
  const submitRes = useSubmitResignation()
  const notice = useNoticeDays()
  const [reason, setReason] = React.useState('')
  const [lastDay, setLastDay] = React.useState(() => format(addDays(parseISO(todayISO()), notice), 'yyyy-MM-dd'))
  const errs = fieldErrors(submitRes.error)

  const submit = async () => {
    try {
      await submitRes.mutateAsync({ reason: reason.trim(), requested_last_day: lastDay })
      toast.success('Resignation submitted', 'Your reporting manager (or HR) has been notified.')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not submit your resignation', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Submit resignation" size="lg" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="danger" onClick={submit} loading={submitRes.isPending} disabled={!reason.trim() || !lastDay}><Send className="h-4 w-4" /> Submit resignation</Button>
      </>
    }>
      <div className="space-y-4">
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        <Alert kind="info">
          Your reporting manager (or HR, if you have none) reviews it first, then HR confirms your last working day. You can withdraw it while it is still pending approval.
        </Alert>
        <FormField label="Reason" required error={errs.reason}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={5} placeholder="Share why you are leaving. This goes to your manager and HR." autoFocus />
        </FormField>
        <FormField label="Requested last working day" required error={errs.requested_last_day} hint={`The standard notice period is ${notice} days. HR confirms the final date.`}>
          <Input type="date" value={lastDay} min={todayISO()} onChange={(e) => setLastDay(e.target.value)} className="sm:w-56" />
        </FormField>
      </div>
    </Modal>
  )
}

const EMPTY: ExitInterviewPayload = { primary_reason: '' as ExitReason, rating_manager: 0, rating_role: 0, rating_culture: 0, rating_pay: 0, would_recommend: false, comments: '' }
const SCALE = ['Very poor', 'Poor', 'Okay', 'Good', 'Excellent']

type InterviewProps = { onClose: () => void; resignationId: string; initial?: ExitInterviewPayload | null; resubmit?: boolean }

/** Leaving employee: POST /resignations/:id/exit-interview/ (creates, or replaces an earlier submission). */
export function ExitInterviewModal({ open, ...props }: InterviewProps & { open: boolean }) {
  return open ? <ExitInterviewDialog {...props} /> : null
}

function ExitInterviewDialog({ onClose, resignationId, initial, resubmit }: InterviewProps) {
  const save = useSubmitExitInterview()
  const [form, setForm] = React.useState<ExitInterviewPayload>(() => initial ? {
    primary_reason: initial.primary_reason, rating_manager: initial.rating_manager, rating_role: initial.rating_role,
    rating_culture: initial.rating_culture, rating_pay: initial.rating_pay, would_recommend: initial.would_recommend, comments: initial.comments ?? '',
  } : EMPTY)
  const errs = fieldErrors(save.error)
  const set = <K extends keyof ExitInterviewPayload>(k: K, v: ExitInterviewPayload[K]) => setForm((f) => ({ ...f, [k]: v }))
  const complete = !!form.primary_reason && RATING_FIELDS.every(([k]) => form[k] >= 1)

  const submit = async () => {
    try {
      await save.mutateAsync({ resignationId, ...form, comments: form.comments.trim() })
      toast.success(resubmit ? 'Exit interview updated' : 'Exit interview submitted', 'Thank you for your feedback.')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not save the exit interview', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Exit interview" description="Your answers are shared with HR only and help us improve." size="lg" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={!complete}>{resubmit ? 'Update answers' : 'Submit'}</Button>
      </>
    }>
      <div className="space-y-5">
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        {resubmit && !initial && <Alert kind="info">Your earlier answers are not shown here. Submitting again replaces them.</Alert>}
        <FormField label="Main reason for leaving" required error={errs.primary_reason}>
          <Select value={form.primary_reason} onChange={(e) => set('primary_reason', e.target.value as ExitReason)}>
            <option value="">Select a reason…</option>
            {EXIT_REASONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </FormField>
        <div>
          <p className="mb-2 text-xs font-medium text-slate-600">How would you rate… <span className="text-rose-500">*</span></p>
          <div className="space-y-3">
            {RATING_FIELDS.map(([key, label]) => (
              <div key={key} className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm text-slate-700">{label}</span>
                <div className="flex gap-1" role="radiogroup" aria-label={label}>
                  {SCALE.map((title, i) => {
                    const v = i + 1
                    const active = form[key] === v
                    return (
                      <button key={v} type="button" role="radio" aria-checked={active} title={title} onClick={() => set(key, v)}
                        className={cn('h-8 w-9 rounded-md border text-sm font-medium transition-colors', active ? 'border-primary-600 bg-primary-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')}>
                        {v}
                      </button>
                    )
                  })}
                </div>
                {errs[key] && <p className="w-full text-xs text-rose-600">{errs[key]}</p>}
              </div>
            ))}
            <p className="text-xs text-slate-400">1 = very poor · 5 = excellent</p>
          </div>
        </div>
        <Checkbox checked={form.would_recommend} onChange={(e) => set('would_recommend', e.target.checked)} label="I would recommend this company as a place to work" />
        <FormField label="Anything else you would like to share?" error={errs.comments}>
          <Textarea value={form.comments} onChange={(e) => set('comments', e.target.value)} rows={4} placeholder="What went well, what could be better…" />
        </FormField>
      </div>
    </Modal>
  )
}
