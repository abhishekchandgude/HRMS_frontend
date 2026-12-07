import axios from 'axios'
import { ArrowRightLeft, CalendarPlus, Check, FileSignature, Mail, Phone, RotateCcw, UserCheck, XCircle } from 'lucide-react'
import * as React from 'react'
import { Link, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type ApplicationDetail as AppDetail, useApplication, useRateApplication } from '@/api/recruitment'
import { Alert, Avatar, Badge, Button, Card, CardBody, CardHeader, DL, EmptyState, PageLoader } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate, fmtDateTime, fmtRelative } from '@/lib/utils'

import { InterviewCard } from '../components/InterviewCard'
import { ScheduleInterviewModal } from '../components/InterviewModals'
import { OfferCard, OfferFormModal } from '../components/OfferModals'
import { BackLink, FormattedText, JobStatusBadge, Muted, RatingStars, ResumeLink, StageBadge } from '../components/shared'
import { HireModal, MoveStageModal, RejectModal, WithdrawDialog } from '../components/StageModals'
import { EMPLOYMENT_LABEL, PIPELINE_STAGES, SOURCE_LABEL, STAGE_LABEL, daysAgoLabel, fmtYears, isClosedStage } from '../lib'

export default function ApplicationDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const q = useApplication(id)

  if (q.isPending) return <PageLoader />
  if (q.isError) {
    const status = axios.isAxiosError(q.error) ? q.error.response?.status : undefined
    return (
      <div className="max-w-xl">
        <BackLink to="/recruitment/applications">Applications</BackLink>
        <Alert kind={status === 404 ? 'warning' : 'error'}>
          {status === 404
            ? 'This application does not exist, or you are neither its hiring manager nor one of its interviewers.'
            : status && status >= 500
              ? `The server could not load this application (error ${status}). Please try again later.`
              : errorMessage(q.error)}
        </Alert>
      </div>
    )
  }
  return <ApplicationView app={q.data} />
}

function ApplicationView({ app }: { app: AppDetail }) {
  const rate = useRateApplication()
  const [moveOpen, setMoveOpen] = React.useState(false)
  const [reopenOpen, setReopenOpen] = React.useState(false)
  const [rejectOpen, setRejectOpen] = React.useState(false)
  const [withdrawOpen, setWithdrawOpen] = React.useState(false)
  const [hireOpen, setHireOpen] = React.useState(false)
  const [scheduleOpen, setScheduleOpen] = React.useState(false)
  const [offerOpen, setOfferOpen] = React.useState(false)

  const c = app.candidate_detail
  const job = app.job_detail
  const isStaff = app.is_staff
  const canManage = app.can_manage
  const hired = app.stage === 'hired'
  const closed = isClosedStage(app.stage)
  const active = !closed
  const summary = { id: app.id, candidate_name: app.candidate_name, job_title: app.job_title }
  const hireTarget = { ...app, offer_joining_date: app.offer?.joining_date ?? null }

  const setRating = async (rating: number | null) => {
    try {
      await rate.mutateAsync({ id: app.id, rating })
      toast.success(rating ? `Rated ${rating} / 5` : 'Rating cleared', app.candidate_name)
    } catch (err) {
      toast.error('Could not save rating', errorMessage(err))
    }
  }

  return (
    <div>
      {canManage ? <BackLink to={`/recruitment/jobs/${app.job}`}>{app.job_title} pipeline</BackLink> : <BackLink to="/recruitment/applications">Applications</BackLink>}

      {/* ------------------------------------------------------------ header */}
      <Card className="mb-5">
        <CardBody className="flex flex-wrap items-start gap-5">
          <Avatar name={app.candidate_name} size="lg" />
          <div className="min-w-[220px] flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1><Link to={`/recruitment/candidates/${app.candidate}`} className="hover:text-primary-700">{app.candidate_name}</Link></h1>
              <StageBadge stage={app.stage} />
              {hired && app.hired_employee && (
                <Link to={`/employees/${app.hired_employee}`}><Badge color="bg-emerald-50 text-emerald-700 hover:bg-emerald-100"><UserCheck className="mr-1 h-3 w-3" />Employee {app.hired_employee_code}</Badge></Link>
              )}
            </div>
            <p className="mt-0.5 text-slate-600">
              Applied for{' '}
              {canManage ? <Link to={`/recruitment/jobs/${app.job}`} className="font-medium text-primary-700 hover:underline">{app.job_title}</Link> : <b className="font-medium">{app.job_title}</b>}
              <span className="text-slate-400"> · {fmtDate(app.applied_at)} · {SOURCE_LABEL[app.source]}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              <a href={`mailto:${app.candidate_email}`} className="inline-flex items-center gap-1 hover:text-primary-700"><Mail className="h-4 w-4" /> {app.candidate_email}</a>
              {c.phone && <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-primary-700"><Phone className="h-4 w-4" /> {c.phone}</a>}
              <ResumeLink url={c.resume} name={c.resume_name} />
            </div>
            <div className="mt-3 flex items-center gap-2 text-sm">
              <span className="text-xs text-slate-500">Rating</span>
              {canManage ? <RatingStars value={app.rating} onChange={setRating} disabled={rate.isPending} /> : <RatingStars value={app.rating} />}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManage && active && (
              <>
                <Button variant="secondary" onClick={() => setMoveOpen(true)}><ArrowRightLeft className="h-4 w-4" /> Move stage</Button>
                <Button variant="ghost" className="text-rose-700" onClick={() => setRejectOpen(true)}><XCircle className="h-4 w-4" /> Reject</Button>
              </>
            )}
            {canManage && (app.stage === 'rejected' || app.stage === 'withdrawn') && (
              <Button variant="secondary" onClick={() => setReopenOpen(true)}><RotateCcw className="h-4 w-4" /> Reopen</Button>
            )}
            {isStaff && active && <Button variant="secondary" onClick={() => setScheduleOpen(true)}><CalendarPlus className="h-4 w-4" /> Schedule interview</Button>}
            {isStaff && active && !app.offer && <Button variant="secondary" onClick={() => setOfferOpen(true)}><FileSignature className="h-4 w-4" /> Create offer</Button>}
            {isStaff && !hired && (
              <Button variant={app.offer?.status === 'accepted' ? 'success' : 'secondary'} onClick={() => setHireOpen(true)}><UserCheck className="h-4 w-4" /> Hire</Button>
            )}
          </div>
        </CardBody>
        <StageProgress app={app} />
      </Card>

      {app.stage === 'rejected' && (
        <Alert kind="error" className="mb-5">
          Rejected {fmtRelative(app.stage_changed_at)}.{app.rejection_reason ? <> Reason: <span className="whitespace-pre-wrap">{app.rejection_reason}</span></> : ' No reason recorded.'}
        </Alert>
      )}
      {app.stage === 'withdrawn' && <Alert kind="warning" className="mb-5">The candidate withdrew {fmtRelative(app.stage_changed_at)}.</Alert>}
      {!canManage && !isStaff && (
        <Alert kind="info" className="mb-5">You are an interviewer on this application. Only HR and the job's hiring manager can move or rate the candidate.</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {/* -------------------------------------------------- interviews */}
          <Card>
            <CardHeader
              title="Interviews"
              description={app.interviews.length ? `${app.interviews.length} round${app.interviews.length === 1 ? '' : 's'}` : undefined}
              action={isStaff && active ? <Button size="sm" variant="secondary" onClick={() => setScheduleOpen(true)}><CalendarPlus className="h-4 w-4" /> Schedule</Button> : undefined}
            />
            <CardBody className="space-y-3">
              {!app.interviews.length ? (
                <EmptyState
                  title="No interviews yet"
                  description={isStaff ? (active ? 'Schedule the first round. Scheduling moves an Applied or Screening candidate to Interview.' : 'This application is closed.') : 'HR schedules interviews; they will show up here.'}
                  action={isStaff && active ? <Button size="sm" onClick={() => setScheduleOpen(true)}><CalendarPlus className="h-4 w-4" /> Schedule interview</Button> : undefined}
                  className="py-8"
                />
              ) : (
                app.interviews.map((iv) => <InterviewCard key={iv.id} interview={iv} isStaff={isStaff} />)
              )}
            </CardBody>
          </Card>

          {/* -------------------------------------------------- offer */}
          <Card>
            <CardHeader title="Offer" />
            <CardBody>
              {app.offer ? (
                <OfferCard offer={app.offer} stage={app.stage} isStaff={isStaff} application={summary} onHire={() => setHireOpen(true)} />
              ) : (
                <EmptyState
                  title="No offer yet"
                  description={isStaff ? (active ? 'Create an offer when the candidate is ready. Creating it moves the application to the Offer stage.' : 'Offers can only be created for active applications.') : 'HR prepares offers. You will see it here once it exists.'}
                  action={isStaff && active ? <Button size="sm" onClick={() => setOfferOpen(true)}><FileSignature className="h-4 w-4" /> Create offer</Button> : undefined}
                  className="py-8"
                />
              )}
            </CardBody>
          </Card>

          {app.cover_letter && (
            <Card>
              <CardHeader title="Cover letter" />
              <CardBody><FormattedText text={app.cover_letter} /></CardBody>
            </Card>
          )}
        </div>

        {/* -------------------------------------------------- side column */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Candidate" action={<Link to={`/recruitment/candidates/${app.candidate}`} className="text-xs text-primary-700 hover:underline">Full profile</Link>} />
            <CardBody>
              <DL
                cols={1}
                items={[
                  { label: 'Current role', value: [c.current_title, c.current_company].filter(Boolean).join(' @ ') || <Muted /> },
                  { label: 'Experience', value: fmtYears(c.total_experience) ?? <Muted /> },
                  { label: 'Phone', value: c.phone || <Muted /> },
                  { label: 'LinkedIn', value: c.linkedin_url ? <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="break-all text-primary-700 hover:underline">{c.linkedin_url}</a> : <Muted /> },
                  { label: 'Resume', value: <ResumeLink url={c.resume} name={c.resume_name} /> },
                  ...(c.referred_by_name ? [{ label: 'Referred by', value: c.referred_by_name }] : []),
                  ...(c.tags.length ? [{ label: 'Tags', value: <div className="flex flex-wrap gap-1">{c.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div> }] : []),
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Job" />
            <CardBody>
              <DL
                cols={1}
                items={[
                  { label: 'Title', value: <>{job.title} <span className="text-xs text-slate-400">{job.code}</span></> },
                  { label: 'Status', value: <JobStatusBadge status={job.status} /> },
                  { label: 'Department · Location', value: [job.department_name, job.location_name].filter(Boolean).join(' · ') || <Muted /> },
                  { label: 'Designation', value: job.designation_title ?? <Muted /> },
                  { label: 'Employment type', value: EMPLOYMENT_LABEL[job.employment_type] },
                  { label: 'Hiring manager', value: job.hiring_manager_name ?? <Muted /> },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Stage history" />
            <CardBody>
              <History app={app} />
            </CardBody>
          </Card>
        </div>
      </div>

      <MoveStageModal app={moveOpen ? app : null} isStaff={isStaff} onClose={() => setMoveOpen(false)} />
      <MoveStageModal app={reopenOpen ? app : null} isStaff={isStaff} initialStage="screening" onClose={() => setReopenOpen(false)} />
      <RejectModal app={rejectOpen ? app : null} onClose={() => setRejectOpen(false)} />
      <WithdrawDialog app={withdrawOpen ? app : null} onClose={() => setWithdrawOpen(false)} />
      <HireModal app={hireOpen ? hireTarget : null} onClose={() => setHireOpen(false)} />
      <ScheduleInterviewModal open={scheduleOpen} onClose={() => setScheduleOpen(false)} application={summary} suggestedRound={`Round ${app.interviews.length + 1}`} />
      <OfferFormModal open={offerOpen} onClose={() => setOfferOpen(false)} application={summary} />
      {canManage && active && (
        <p className="mt-6 text-center text-xs text-slate-400">
          Candidate pulled out?{' '}
          <button className="text-slate-500 underline hover:text-slate-700" onClick={() => setWithdrawOpen(true)}>Mark as withdrawn</button>
        </p>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ progress stepper */
function StageProgress({ app }: { app: AppDetail }) {
  const reached = new Set(app.history.map((h) => h.to_stage))
  const currentIdx = PIPELINE_STAGES.indexOf(app.stage)
  const closedOut = app.stage === 'rejected' || app.stage === 'withdrawn'
  return (
    <div className="border-t border-slate-100 px-5 py-3">
      <ol className="flex flex-wrap items-center gap-y-2">
        {PIPELINE_STAGES.map((s, i) => {
          const passed = currentIdx > i || (closedOut && reached.has(s))
          // a stage that was jumped over (e.g. Applied -> Interview) is shown as skipped, not done
          const done = passed && (reached.has(s) || !app.history.length)
          const current = s === app.stage
          return (
            <li key={s} className="flex items-center">
              <span
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
                  current ? 'bg-primary-600 text-white' : done ? 'bg-primary-50 text-primary-700' : 'bg-slate-100 text-slate-400',
                  passed && !done && 'line-through decoration-slate-300',
                )}
                title={passed && !done ? 'Skipped' : undefined}
              >
                {done && !current && <Check className="h-3 w-3" />}
                {STAGE_LABEL[s]}
              </span>
              {i < PIPELINE_STAGES.length - 1 && <span className={cn('mx-1.5 h-px w-6 sm:w-10', passed ? 'bg-primary-300' : 'bg-slate-200')} />}
            </li>
          )
        })}
        {closedOut && (
          <li className="ml-3"><StageBadge stage={app.stage} /></li>
        )}
        {!closedOut && app.stage !== 'hired' && (
          <li className="ml-auto text-xs text-slate-500">In {STAGE_LABEL[app.stage]} for {daysAgoLabel(app.stage_changed_at)}</li>
        )}
      </ol>
    </div>
  )
}

/* ------------------------------------------------------------------ history timeline */
function History({ app }: { app: AppDetail }) {
  const events = [...app.history].reverse()
  if (!events.length) return <p className="text-sm text-slate-400">No stage changes recorded.</p>
  return (
    <ol className="relative space-y-4 border-l border-slate-200 pl-4">
      {events.map((e) => (
        <li key={e.id} className="relative">
          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-primary-500 ring-1 ring-primary-200" />
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {e.from_stage ? <><StageBadge stage={e.from_stage} /><span className="text-slate-400">→</span></> : null}
            <StageBadge stage={e.to_stage} />
          </div>
          {e.note && <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{e.note}</p>}
          <p className="mt-0.5 text-xs text-slate-500" title={fmtDateTime(e.created_at)}>
            {e.by_name ?? (e.from_stage ? 'System' : 'Candidate')} · {fmtRelative(e.created_at)}
          </p>
        </li>
      ))}
    </ol>
  )
}
