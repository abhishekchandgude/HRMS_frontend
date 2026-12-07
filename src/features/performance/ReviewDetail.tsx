import { ArrowLeft, ClipboardCheck, Eye, Lock, Scale, Send, Target } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import { type Review, useCalibrateReview, useManagerReview, useReview, useSelfReview, useShareReview } from '@/api/performance'
import { useCan } from '@/app/guards'
import { Alert, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, FormField, Modal, PageHeader, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { GoalStatusBadge, ProgressBar, QA, RatingPicker, RatingValue, ReviewStatusBadge, Steps } from './components/shared'
import { BASE, weightedProgress } from './utils'

export function ReviewDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const q = useReview(id)
  const [calibrateOpen, setCalibrateOpen] = React.useState(false)
  const [shareOpen, setShareOpen] = React.useState(false)
  const share = useShareReview()

  const back = <Link to={`${BASE}/reviews`} className="inline-flex items-center gap-1 hover:text-slate-700"><ArrowLeft className="h-3 w-3" /> Reviews</Link>

  if (q.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-24" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]"><Skeleton className="h-96" /><Skeleton className="h-64" /></div>
      </div>
    )
  }
  if (q.isError || !q.data) {
    return (
      <>
        <PageHeader breadcrumb={back} title="Review" />
        <Card><EmptyState icon={<ClipboardCheck className="h-8 w-8" />} title="Review not found" description={q.isError ? errorMessage(q.error, 'You may not have access to this review.') : undefined} action={<Button variant="secondary" onClick={() => navigate(`${BASE}/reviews`)}>Back to reviews</Button>} /></Card>
      </>
    )
  }

  const r = q.data
  const c = r.cycle_detail
  const isSubject = !!employeeId && r.employee === employeeId
  const perms = r.permissions
  const scale = c.rating_scale

  const confirmShare = async () => {
    try {
      await share.mutateAsync({ id: r.id })
      toast.success('Review shared', `${r.employee_detail.full_name} can now see their results.`)
      setShareOpen(false)
    } catch (err) {
      toast.error('Could not share review', errorMessage(err))
    }
  }

  const visibleHint = r.shared_with_employee ? `Shared ${fmtDate(r.shared_at)}` : c.status === 'closed' ? 'Visible (cycle closed)' : 'Not shared yet'

  return (
    <div>
      <PageHeader breadcrumb={back}
        title={isSubject ? `My review · ${c.name}` : `${r.employee_detail.full_name} · ${c.name}`}
        description={<>Review period {fmtDate(c.period_start)} – {fmtDate(c.period_end)}{c.status === 'closed' ? ' · cycle closed' : ''}</>}
        actions={<>
          {perms.calibrate && <Button variant="secondary" onClick={() => setCalibrateOpen(true)}><Scale className="h-4 w-4" /> {r.final_rating ? 'Re-calibrate' : 'Calibrate'}</Button>}
          {perms.share && <Button onClick={() => setShareOpen(true)}><Eye className="h-4 w-4" /> Share with employee</Button>}
        </>} />

      <Card className="mb-6">
        <CardBody className="flex flex-wrap items-center justify-between gap-4">
          <Steps steps={[
            { label: 'Self-review', done: !!r.self_submitted_at, current: r.status === 'pending_self', hint: r.self_submitted_at ? fmtDate(r.self_submitted_at) : c.self_review_due ? `Due ${fmtDate(c.self_review_due)}` : undefined },
            { label: 'Manager review', done: !!r.manager_submitted_at || r.status === 'completed', current: r.status === 'pending_manager', hint: r.manager_submitted_at ? fmtDate(r.manager_submitted_at) : c.manager_review_due ? `Due ${fmtDate(c.manager_review_due)}` : undefined },
            { label: 'Results visible', done: r.results_visible && r.status === 'completed', hint: r.status === 'completed' ? visibleHint : undefined },
          ]} />
          <ReviewStatusBadge status={r.status} />
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <SelfReviewSection r={r} isSubject={isSubject} />
          <ManagerReviewSection r={r} isSubject={isSubject} />
          {(r.final_rating !== null || r.hr_comments) && (
            <Card>
              <CardHeader title="HR calibration" description={r.calibrated_at ? `Calibrated ${fmtDateTime(r.calibrated_at)}` : undefined} />
              <CardBody className="space-y-3">
                <div className="flex items-baseline gap-2"><span className="text-xs text-slate-500">Final rating</span><RatingValue value={r.final_rating} scale={scale} className="text-lg" /></div>
                {r.hr_comments && <p className="whitespace-pre-wrap text-sm text-slate-700">{r.hr_comments}</p>}
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-6 self-start">
          <Card>
            <CardHeader title="Summary" />
            <CardBody className="space-y-4">
              <EmployeeCell e={r.employee_detail} />
              <DL cols={1} items={[
                { label: 'Reviewer', value: r.reviewer_detail ? r.reviewer_detail.full_name : 'HR / admin (no reporting manager)' },
                { label: 'Self rating', value: <RatingValue value={r.self_rating} scale={scale} /> },
                { label: 'Manager rating', value: isSubject && !r.results_visible ? <span className="inline-flex items-center gap-1 text-slate-500"><Lock className="h-3 w-3" /> Hidden until shared</span> : <RatingValue value={r.manager_rating} scale={scale} /> },
                { label: 'Final rating', value: isSubject && !r.results_visible ? <span className="inline-flex items-center gap-1 text-slate-500"><Lock className="h-3 w-3" /> Hidden until shared</span> : <RatingValue value={r.final_rating} scale={scale} /> },
                ...(isStaff && !isSubject ? [{ label: 'Shared with employee', value: r.shared_with_employee ? `Yes · ${fmtDateTime(r.shared_at)}` : 'No' }] : []),
              ]} />
            </CardBody>
          </Card>
          <GoalsCard r={r} />
        </div>
      </div>

      {perms.calibrate && calibrateOpen && <CalibrateModal onClose={() => setCalibrateOpen(false)} r={r} />}
      <ConfirmDialog open={shareOpen} onClose={() => setShareOpen(false)} onConfirm={confirmShare} loading={share.isPending} confirmLabel="Share results"
        title="Share results with the employee?"
        description={`${r.employee_detail.full_name} will be able to see the manager's answers, rating and comments${r.final_rating !== null ? ', and the final rating with HR comments' : ''}. This cannot be undone.`} />
    </div>
  )
}

/* ---------------------------------------------------------------- self-review */
function SelfReviewSection({ r, isSubject }: { r: Review; isSubject: boolean }) {
  const c = r.cycle_detail
  if (r.permissions.self_review) {
    return <ReviewForm key={`self-${r.id}-${r.updated_at}`} r={r} stage="self" />
  }
  const submitted = !!r.self_submitted_at
  return (
    <Card>
      <CardHeader title={isSubject ? 'My self-review' : 'Self-review'} description={submitted ? `Submitted ${fmtDateTime(r.self_submitted_at)}` : undefined}
        action={submitted ? <span className="text-sm">Rating <RatingValue value={r.self_rating} scale={c.rating_scale} /></span> : undefined} />
      <CardBody>
        {submitted || r.self_answers.length ? (
          <div className="space-y-4">{c.questions.map((question, i) => <QA key={i} index={i} question={question} answer={r.self_answers[i]} />)}</div>
        ) : (
          <p className="text-sm text-slate-500">
            {isSubject
              ? c.status === 'closed' ? 'This cycle closed before the self-review was submitted.' : 'Your self-review is not open.'
              : c.status === 'closed' ? 'The self-review was not submitted before the cycle closed.' : `Waiting for ${r.employee_detail.first_name} to submit their self-review${c.self_review_due ? ` (due ${fmtDate(c.self_review_due)})` : ''}. Drafts stay private until then.`}
          </p>
        )}
      </CardBody>
    </Card>
  )
}

/* ---------------------------------------------------------------- manager review */
function ManagerReviewSection({ r, isSubject }: { r: Review; isSubject: boolean }) {
  const c = r.cycle_detail
  if (r.permissions.manager_review) {
    return <ReviewForm key={`mgr-${r.id}-${r.updated_at}`} r={r} stage="manager" />
  }
  const submitted = !!r.manager_submitted_at || r.status === 'completed'
  const hasContent = r.manager_answers.length > 0 || r.manager_rating !== null || !!r.manager_comments
  let message: string | null = null
  if (isSubject && !r.results_visible) {
    message = r.status === 'completed'
      ? 'Your manager review is complete. You will see the rating and comments once HR shares them or the cycle closes.'
      : r.status === 'pending_manager' ? 'Your self-review is in. Your manager review is in progress.' : 'Your manager writes this review after you submit your self-review.'
  } else if (!hasContent) {
    message = r.status === 'pending_self'
      ? 'The manager review opens once the self-review is submitted.'
      : r.status === 'pending_manager'
        ? c.status === 'closed' ? 'The manager review was not submitted before the cycle closed.' : `Waiting for ${r.reviewer_detail?.full_name ?? 'HR'} to complete the manager review${c.manager_review_due ? ` (due ${fmtDate(c.manager_review_due)})` : ''}.`
        : 'No manager answers were recorded.'
  }
  return (
    <Card>
      <CardHeader title="Manager review" description={r.manager_submitted_at && (!isSubject || r.results_visible) ? `Submitted ${fmtDateTime(r.manager_submitted_at)}` : undefined}
        action={hasContent && submitted ? <span className="text-sm">Rating <RatingValue value={r.manager_rating} scale={c.rating_scale} /></span> : undefined} />
      <CardBody>
        {message ? (
          <p className="flex items-start gap-2 text-sm text-slate-500">{isSubject && !r.results_visible && <Lock className="mt-0.5 h-4 w-4 shrink-0" />}{message}</p>
        ) : (
          <div className="space-y-4">
            {r.manager_answers.length > 0 && c.questions.map((question, i) => <QA key={i} index={i} question={question} answer={r.manager_answers[i]} />)}
            {r.manager_comments && (
              <div className="rounded-md bg-slate-50 p-3">
                <p className="text-xs font-medium text-slate-500">Overall comments</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{r.manager_comments}</p>
              </div>
            )}
          </div>
        )}
      </CardBody>
    </Card>
  )
}

/* ---------------------------------------------------------------- editable form (self or manager) */
function ReviewForm({ r, stage }: { r: Review; stage: 'self' | 'manager' }) {
  const c = r.cycle_detail
  const questions = c.questions
  const selfMut = useSelfReview()
  const mgrMut = useManagerReview()
  const m = stage === 'self' ? selfMut : mgrMut
  const initial = stage === 'self' ? r.self_answers : r.manager_answers
  const [answers, setAnswers] = React.useState<string[]>(() => questions.map((_, i) => initial[i] ?? ''))
  const [rating, setRating] = React.useState<number | null>(stage === 'self' ? r.self_rating : r.manager_rating)
  const [comments, setComments] = React.useState(stage === 'manager' ? r.manager_comments : '')
  const [errs, setErrs] = React.useState<Record<string, string>>({})
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [dirty, setDirty] = React.useState(false)

  const due = stage === 'self' ? c.self_review_due : c.manager_review_due
  const unanswered = answers.filter((a) => !a.trim()).length

  const body = (submit: boolean) => ({ answers, rating, ...(stage === 'manager' ? { comments } : {}), submit })

  const saveDraft = async () => {
    setErrs({})
    try {
      await m.mutateAsync({ id: r.id, body: body(false) })
      toast.success('Draft saved', stage === 'self' ? 'Only you can see it until you submit.' : undefined)
      setDirty(false)
    } catch (err) {
      setErrs(fieldErrors(err))
      toast.error('Could not save draft', errorMessage(err))
    }
  }

  const askSubmit = () => {
    const local: Record<string, string> = {}
    if (unanswered) local.answers = 'Answer every question before submitting.'
    if (rating === null) local.rating = 'Choose a rating before submitting.'
    setErrs(local)
    if (!Object.keys(local).length) setConfirmOpen(true)
  }

  const submit = async () => {
    try {
      await m.mutateAsync({ id: r.id, body: body(true) })
      toast.success(stage === 'self' ? 'Self-review submitted' : 'Manager review submitted', stage === 'self' ? 'Your reviewer has been notified.' : `${r.employee_detail.full_name} has been told the review is complete.`)
      setConfirmOpen(false)
    } catch (err) {
      setConfirmOpen(false)
      setErrs(fieldErrors(err))
      toast.error('Could not submit', errorMessage(err))
    }
  }

  const edit = (fn: () => void) => { fn(); setDirty(true) }

  return (
    <Card className="border-primary-200 ring-1 ring-primary-100">
      <CardHeader
        title={stage === 'self' ? 'Write your self-review' : `Your review of ${r.employee_detail.full_name}`}
        description={<>{stage === 'self' ? 'Reflect on the review period. Drafts are private until you submit.' : 'Read the self-review, then give your assessment.'}{due ? ` Due ${fmtDate(due)}.` : ''}</>}
        action={dirty ? <Badge color="bg-amber-50 text-amber-800">Unsaved changes</Badge> : undefined} />
      <CardBody className="space-y-5">
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        {errs.non_field_errors && <Alert kind="error">{errs.non_field_errors}</Alert>}
        {!questions.length && <Alert kind="warning">This cycle has no questions; only a rating is needed.</Alert>}
        {questions.map((question, i) => (
          <FormField key={i} label={`${i + 1}. ${question}`} required error={errs.answers && !answers[i]?.trim() ? 'Required' : undefined}>
            {stage === 'manager' && (
              <div className="mb-2 rounded-md border border-slate-200 bg-slate-50 p-2.5 text-sm">
                <p className="text-xs font-medium text-slate-500">{r.employee_detail.first_name}&rsquo;s answer</p>
                <p className={r.self_answers[i]?.trim() ? 'mt-0.5 whitespace-pre-wrap text-slate-700' : 'mt-0.5 italic text-slate-400'}>{r.self_answers[i]?.trim() || 'No answer'}</p>
              </div>
            )}
            <Textarea value={answers[i]} maxLength={5000} aria-invalid={!!errs.answers && !answers[i]?.trim()}
              onChange={(e) => edit(() => setAnswers((prev) => prev.map((a, j) => (j === i ? e.target.value : a))))}
              placeholder={stage === 'self' ? 'Your answer…' : 'Your assessment…'} />
          </FormField>
        ))}
        {errs.answers && <p className="text-xs text-rose-600">{errs.answers}</p>}
        {stage === 'manager' && (
          <FormField label="Overall comments" error={errs.comments} hint="Shared with the employee when HR shares the results.">
            <Textarea value={comments} maxLength={5000} onChange={(e) => edit(() => setComments(e.target.value))} placeholder="Strengths, areas to grow, and what to focus on next…" />
          </FormField>
        )}
        <FormField label={stage === 'self' ? 'Overall self-rating' : 'Overall rating'} required error={errs.rating}>
          {stage === 'manager' && r.self_rating !== null && <p className="mb-2 text-xs text-slate-500">Self-rating: <RatingValue value={r.self_rating} scale={c.rating_scale} /></p>}
          <RatingPicker value={rating} scale={c.rating_scale} onChange={(v) => edit(() => setRating(v))} invalid={!!errs.rating} />
        </FormField>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">{unanswered ? `${unanswered} of ${questions.length} question(s) unanswered` : 'All questions answered'}{rating === null ? ' · no rating yet' : ''}</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={saveDraft} loading={m.isPending && !confirmOpen}>Save draft</Button>
            <Button onClick={askSubmit} disabled={m.isPending}><Send className="h-4 w-4" /> Submit</Button>
          </div>
        </div>
      </CardBody>
      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={submit} loading={m.isPending} confirmLabel="Submit review"
        title={stage === 'self' ? 'Submit your self-review?' : 'Submit the manager review?'}
        description={stage === 'self'
          ? `You won't be able to change it afterwards. ${r.reviewer_detail ? r.reviewer_detail.full_name : 'HR'} will be asked for the manager review.`
          : `You won't be able to change it afterwards. The review is marked complete; ${r.employee_detail.first_name} sees the results once HR shares them or the cycle closes.`} />
    </Card>
  )
}

/* ---------------------------------------------------------------- HR calibration */
function CalibrateModal({ onClose, r }: { onClose: () => void; r: Review }) {
  const calibrate = useCalibrateReview()
  const [rating, setRating] = React.useState<number | null>(r.final_rating ?? r.manager_rating)
  const [comments, setComments] = React.useState(r.hr_comments)
  const errs = fieldErrors(calibrate.error)

  const submit = async () => {
    if (rating === null) return
    try {
      await calibrate.mutateAsync({ id: r.id, body: { final_rating: rating, hr_comments: comments } })
      toast.success('Final rating saved')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not calibrate', errorMessage(err))
    }
  }

  const scale = r.cycle_detail.rating_scale
  return (
    <Modal open onClose={onClose} title="Calibrate final rating" description={`${r.employee_detail.full_name} · ${r.cycle_detail.name}`} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={calibrate.isPending} disabled={rating === null}>Save final rating</Button>
      </>
    }>
      <div className="space-y-4">
        {calibrate.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(calibrate.error)}</Alert>}
        <div className="flex gap-6 rounded-md bg-slate-50 p-3 text-sm">
          <span className="text-slate-500">Self <RatingValue value={r.self_rating} scale={scale} /></span>
          <span className="text-slate-500">Manager <RatingValue value={r.manager_rating} scale={scale} /></span>
        </div>
        <FormField label="Final rating" required error={errs.final_rating}>
          <RatingPicker value={rating} scale={scale} onChange={setRating} invalid={!!errs.final_rating} />
        </FormField>
        <FormField label="HR comments" error={errs.hr_comments} hint="Visible to the employee once results are shared.">
          <Textarea value={comments} maxLength={5000} onChange={(e) => setComments(e.target.value)} placeholder="Reason for any adjustment, calibration notes…" />
        </FormField>
      </div>
    </Modal>
  )
}

/* ---------------------------------------------------------------- goals in this cycle */
function GoalsCard({ r }: { r: Review }) {
  const goals = r.goals ?? []
  const overall = weightedProgress(goals)
  return (
    <Card>
      <CardHeader title="Goals in this cycle" description={overall !== null ? `Weighted progress ${overall}%` : undefined} />
      {!goals.length ? (
        <EmptyState icon={<Target className="h-7 w-7" />} title="No goals linked" description="Goals assigned to this review cycle show up here." className="py-8" />
      ) : (
        <ul className="divide-y divide-slate-100">
          {goals.map((g) => (
            <li key={g.id} className="px-5 py-3">
              <div className="mb-1 flex items-start justify-between gap-2">
                <Link to={`${BASE}/goals/${g.id}`} className="min-w-0 text-sm font-medium text-slate-800 hover:text-primary-700 hover:underline">{g.title}</Link>
                <GoalStatusBadge status={g.status} />
              </div>
              <ProgressBar value={g.progress} status={g.status} />
              <p className="mt-1 text-xs text-slate-500">{g.weight ? <span className="tabular-nums">Weight {g.weight}%</span> : 'Unweighted'}{g.due_date ? ` · due ${fmtDate(g.due_date)}` : ''}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
