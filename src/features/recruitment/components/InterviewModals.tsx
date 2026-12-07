import * as React from 'react'

import { errorMessage } from '@/api/client'
import {
  type Interview,
  type InterviewInput,
  type InterviewMode,
  type InterviewStatus,
  type Recommendation,
  useInterviewers,
  useSaveInterview,
  useSubmitFeedback,
} from '@/api/recruitment'
import { Alert, Badge, Button, FormField, Input, Modal, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { STATUS_COLORS, cn, fmtDateTime, titleCase } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import {
  INTERVIEW_MODES,
  INTERVIEW_STATUSES,
  RECOMMENDATIONS,
  RECOMMENDATION_COLOR,
  defaultInterviewSlot,
  formErrors,
  fromLocalInput,
  reportError,
  toLocalInput,
} from '../lib'
import { RatingStars } from './shared'

/* =========================================================================
 * Schedule / edit an interview (HR & admin)
 * ======================================================================= */
interface ScheduleProps {
  open: boolean
  onClose: () => void
  application: { id: string; candidate_name: string; job_title: string }
  interview?: Interview | null
  /** Suggested round name for a new interview, e.g. "Round 2". */
  suggestedRound?: string
}

const FIELDS = ['application', 'round_name', 'scheduled_at', 'duration_minutes', 'mode', 'location', 'meeting_link', 'interviewers', 'status', 'notes']

export function ScheduleInterviewModal(props: ScheduleProps) {
  if (!props.open) return null
  return <ScheduleForm {...props} />
}

function ScheduleForm({ onClose, application, interview, suggestedRound }: ScheduleProps) {
  const save = useSaveInterview()
  const interviewers = useInterviewers()
  const [round, setRound] = React.useState(interview?.round_name ?? suggestedRound ?? '')
  const [when, setWhen] = React.useState(() => (interview ? toLocalInput(interview.scheduled_at) : defaultInterviewSlot()))
  const [duration, setDuration] = React.useState(String(interview?.duration_minutes ?? 60))
  const [mode, setMode] = React.useState<InterviewMode>(interview?.mode ?? 'video')
  const [location, setLocation] = React.useState(interview?.location ?? '')
  const [link, setLink] = React.useState(interview?.meeting_link ?? '')
  const [selected, setSelected] = React.useState<string[]>(interview?.interviewers ?? [])
  const [status, setStatus] = React.useState<InterviewStatus>(interview?.status ?? 'scheduled')
  const [notes, setNotes] = React.useState(interview?.notes ?? '')
  const errs = formErrors(save.error)
  const general = save.isError && !FIELDS.some((k) => errs[k]) ? errorMessage(save.error) : null

  // interviewers already on the interview who are no longer eligible (role changed / deactivated)
  const ineligible = (interview?.interviewers_detail ?? []).filter((u) => interviewers.data && !interviewers.data.some((x) => x.id === u.id))
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  const submit = async () => {
    const body: InterviewInput = {
      round_name: round.trim(),
      scheduled_at: fromLocalInput(when),
      duration_minutes: Number(duration) || 60,
      mode,
      location: mode === 'video' ? '' : location.trim(),
      meeting_link: link.trim(),
      interviewers: selected,
      notes,
    }
    if (interview) body.status = status
    else body.application = application.id
    try {
      await save.mutateAsync({ id: interview?.id, body })
      toast.success(interview ? 'Interview updated' : 'Interview scheduled', interview ? undefined : 'The interviewers have been notified.')
      onClose()
    } catch (err) {
      reportError(err, interview ? 'Could not update interview' : 'Could not schedule interview', FIELDS)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={interview ? 'Edit interview' : 'Schedule interview'}
      description={`${application.candidate_name} · ${application.job_title}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending} disabled={!round.trim() || !when || !selected.length}>
            {interview ? 'Save changes' : 'Schedule'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {general && <Alert kind="error">{general}</Alert>}
        {errs.application && <Alert kind="error">{errs.application}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Round" required error={errs.round_name}>
            <Input value={round} onChange={(e) => setRound(e.target.value)} placeholder="e.g. Technical round" maxLength={120} autoFocus />
          </FormField>
          <FormField label="Date & time" required error={errs.scheduled_at} hint="Your local time">
            <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </FormField>
          <FormField label="Duration (minutes)" error={errs.duration_minutes}>
            <Input type="number" min={5} step={5} value={duration} onChange={(e) => setDuration(e.target.value)} />
          </FormField>
          <FormField label="Mode" error={errs.mode}>
            <Select value={mode} onChange={(e) => setMode(e.target.value as InterviewMode)}>
              {INTERVIEW_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </FormField>
          {mode === 'video' ? (
            <FormField label="Meeting link" required error={errs.meeting_link} className="sm:col-span-2">
              <Input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://meet.example.com/abc-defg" />
            </FormField>
          ) : (
            <>
              <FormField label={mode === 'onsite' ? 'Room / address' : 'Location'} error={errs.location}>
                <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder={mode === 'onsite' ? 'e.g. 3rd floor, Room Everest' : 'Optional'} maxLength={255} />
              </FormField>
              <FormField label="Meeting link" error={errs.meeting_link}>
                <Input type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Optional" />
              </FormField>
            </>
          )}
          {interview && (
            <FormField label="Status" error={errs.status}>
              <Select value={status} onChange={(e) => setStatus(e.target.value as InterviewStatus)}>
                {INTERVIEW_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </FormField>
          )}
        </div>

        <FormField label="Interviewers" required error={errs.interviewers} hint="Admins, HR and managers can interview. Each one is notified and can submit feedback.">
          {interviewers.isPending ? (
            <Skeleton className="h-24" />
          ) : interviewers.isError ? (
            <Alert kind="error">{errorMessage(interviewers.error)}</Alert>
          ) : (
            <div className="max-h-56 overflow-y-auto rounded-md border border-slate-200">
              <ul className="divide-y divide-slate-100">
                {(interviewers.data ?? []).map((u) => (
                  <li key={u.id}>
                    <label className={cn('flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50', selected.includes(u.id) && 'bg-primary-50/60')}>
                      <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-800">{u.full_name}</span>
                        <span className="block truncate text-xs text-slate-500">{u.email}</span>
                      </span>
                      <Badge color={STATUS_COLORS[u.role]}>{titleCase(u.role)}</Badge>
                    </label>
                  </li>
                ))}
                {ineligible.map((u) => (
                  <li key={u.id}>
                    <label className="flex cursor-pointer items-center gap-3 bg-amber-50/60 px-3 py-2">
                      <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500" checked={selected.includes(u.id)} onChange={() => toggle(u.id)} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-800">{u.full_name}</span>
                        <span className="block truncate text-xs text-amber-700">No longer eligible to interview: untick to save changes</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </FormField>

        <FormField label="Notes for interviewers" error={errs.notes}>
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Focus areas, materials, logistics…" />
        </FormField>
      </div>
    </Modal>
  )
}

/* =========================================================================
 * Interviewer feedback (only the interview's interviewers)
 * ======================================================================= */
export function FeedbackModal({ interview, onClose }: { interview: Interview | null; onClose: () => void }) {
  if (!interview) return null
  return <FeedbackForm key={interview.id} interview={interview} onClose={onClose} />
}

function FeedbackForm({ interview, onClose }: { interview: Interview; onClose: () => void }) {
  const userId = useAuthStore((s) => s.user?.id)
  const existing = interview.feedback.find((f) => f.interviewer === userId)
  const submitM = useSubmitFeedback()
  const [rating, setRating] = React.useState<number | null>(existing?.rating ?? null)
  const [rec, setRec] = React.useState<Recommendation | ''>(existing?.recommendation ?? '')
  const [strengths, setStrengths] = React.useState(existing?.strengths ?? '')
  const [concerns, setConcerns] = React.useState(existing?.concerns ?? '')
  const errs = formErrors(submitM.error)

  const submit = async () => {
    if (!rating || !rec) return
    try {
      await submitM.mutateAsync({ id: interview.id, body: { rating, recommendation: rec, strengths, concerns } })
      toast.success(existing ? 'Feedback updated' : 'Feedback submitted', `${interview.candidate_name} · ${interview.round_name}`)
      onClose()
    } catch (err) {
      reportError(err, 'Could not submit feedback', ['rating', 'recommendation', 'strengths', 'concerns'])
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={existing ? 'Edit your feedback' : 'Interview feedback'}
      description={`${interview.candidate_name} · ${interview.job_title} · ${interview.round_name} · ${fmtDateTime(interview.scheduled_at)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={submitM.isPending} disabled={!rating || !rec}>{existing ? 'Update feedback' : 'Submit feedback'}</Button>
        </>
      }
    >
      <div className="space-y-5">
        <FormField label="Overall rating" required error={errs.rating}>
          <div className="flex items-center gap-3">
            <RatingStars value={rating} onChange={setRating} size="lg" label="Overall rating" />
            <span className="text-sm text-slate-500">{rating ? `${rating} / 5` : 'Pick 1 to 5'}</span>
          </div>
        </FormField>
        <FormField label="Recommendation" required error={errs.recommendation}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Recommendation">
            {RECOMMENDATIONS.map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={rec === v}
                onClick={() => setRec(v)}
                className={cn(
                  'rounded-md border px-3 py-2 text-sm font-medium transition-colors',
                  rec === v ? cn(RECOMMENDATION_COLOR[v], 'border-transparent') : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label="Strengths" error={errs.strengths}>
          <Textarea rows={4} value={strengths} onChange={(e) => setStrengths(e.target.value)} placeholder="What went well, with examples." />
        </FormField>
        <FormField label="Concerns" error={errs.concerns}>
          <Textarea rows={4} value={concerns} onChange={(e) => setConcerns(e.target.value)} placeholder="Gaps or risks to probe in later rounds." />
        </FormField>
        <p className="text-xs text-slate-500">Once every interviewer has submitted feedback, the interview is marked completed automatically.</p>
      </div>
    </Modal>
  )
}
