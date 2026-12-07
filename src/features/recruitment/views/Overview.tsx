import { Briefcase, CalendarClock, ExternalLink, FileSignature, MessageSquare, Plus, UserCheck, Users } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type Interview, useJobs, useMyInterviews, useRecruitmentDashboard } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, CardBody, CardHeader, EmptyState, Skeleton, Stat } from '@/components/ui'
import { fmtDate, fmtDateTime, fmtRelative, fmtTime } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { FeedbackModal } from '../components/InterviewModals'
import { JobFormModal } from '../components/JobFormModal'
import { InterviewStatusBadge, ModuleHeader } from '../components/shared'
import { ALL_STAGES, MODE_LABEL, PIPELINE_STAGES, STAGE_DOT, STAGE_LABEL } from '../lib'

export default function Overview() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const slug = useAuthStore((s) => s.tenant?.slug)
  const dash = useRecruitmentDashboard()
  const mine = useMyInterviews()
  const openJobs = useJobs({ status: 'open', page_size: 6, ordering: '-posted_on' })
  const [jobOpen, setJobOpen] = React.useState(false)
  const [feedbackFor, setFeedbackFor] = React.useState<Interview | null>(null)

  const pendingFeedback = (mine.data ?? []).filter((i) => i.my_feedback_pending)

  return (
    <div>
      <ModuleHeader
        description={isStaff ? 'Job openings, candidates and every step from application to hire.' : 'Jobs you are hiring for and interviews you sit on.'}
        actions={
          <>
            {slug && (
              <Button variant="secondary" onClick={() => window.open(`/careers/${slug}`, '_blank', 'noopener')}>
                <ExternalLink className="h-4 w-4" /> Careers page
              </Button>
            )}
            {isStaff && <Button onClick={() => setJobOpen(true)}><Plus className="h-4 w-4" /> New job</Button>}
          </>
        }
      />

      {dash.isError ? (
        <Alert kind="error" className="mb-6">{errorMessage(dash.error)}</Alert>
      ) : (
        <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {dash.isPending ? (
            Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24" />)
          ) : (
            <>
              <Link to="/recruitment/jobs?status=open"><Stat label="Open jobs" value={dash.data.open_jobs} icon={<Briefcase className="h-5 w-5" />} className="h-full hover:border-primary-300" /></Link>
              <Link to="/recruitment/applications"><Stat label="Active candidates" value={dash.data.active_candidates} hint="In an active stage" icon={<Users className="h-5 w-5" />} className="h-full hover:border-primary-300" /></Link>
              <Link to="/recruitment/interviews"><Stat label="Interviews this week" value={dash.data.interviews_this_week} icon={<CalendarClock className="h-5 w-5" />} className="h-full hover:border-primary-300" /></Link>
              {isStaff ? (
                <Link to="/recruitment/offers?status=pending"><Stat label="Offers pending" value={dash.data.offers_pending} hint="Draft or sent" icon={<FileSignature className="h-5 w-5" />} className="h-full hover:border-primary-300" /></Link>
              ) : (
                <Stat label="Offers pending" value={dash.data.offers_pending} hint="Draft or sent" icon={<FileSignature className="h-5 w-5" />} />
              )}
              <Link to="/recruitment/applications?stage=hired"><Stat label="Hires this month" value={dash.data.hires_this_month} icon={<UserCheck className="h-5 w-5" />} className="h-full hover:border-primary-300" /></Link>
            </>
          )}
        </div>
      )}

      {/* pipeline by stage */}
      <Card className="mb-6">
        <CardHeader title="Pipeline" description={isStaff ? 'All applications by stage' : 'Applications for the jobs you manage'} />
        <CardBody>
          {dash.isPending ? (
            <Skeleton className="h-16" />
          ) : dash.data ? (
            <>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {PIPELINE_STAGES.map((s) => (
                  <Link key={s} to={`/recruitment/applications?stage=${s}`} className="rounded-md border border-slate-200 px-3 py-2.5 transition-colors hover:border-primary-300 hover:bg-primary-50/40">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500"><span className={`h-2 w-2 rounded-full ${STAGE_DOT[s]}`} />{STAGE_LABEL[s]}</span>
                    <span className="mt-0.5 block text-xl font-semibold tabular-nums text-slate-900">{dash.data.stage_counts[s] ?? 0}</span>
                  </Link>
                ))}
              </div>
              <PipelineBar counts={dash.data.stage_counts} />
            </>
          ) : null}
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {pendingFeedback.length > 0 && (
            <Card className="border-amber-200">
              <CardHeader title="Waiting for your feedback" description="Interviews you sat on that still need your scorecard." />
              <ul className="divide-y divide-slate-100">
                {pendingFeedback.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                    <div className="min-w-0 flex-1">
                      <Link to={`/recruitment/applications/${i.application}`} className="font-medium text-slate-900 hover:text-primary-700">{i.candidate_name}</Link>
                      <p className="truncate text-xs text-slate-500">{i.round_name} · {i.job_title} · {fmtDateTime(i.scheduled_at)}</p>
                    </div>
                    <Button size="sm" onClick={() => setFeedbackFor(i)}><MessageSquare className="h-4 w-4" /> Give feedback</Button>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card>
            <CardHeader title="Upcoming interviews" description={isStaff ? 'Next scheduled interviews across all jobs' : 'For your jobs and the ones you sit on'} action={<Link to="/recruitment/interviews" className="text-xs text-primary-700 hover:underline">All interviews</Link>} />
            {dash.isPending ? (
              <CardBody><Skeleton className="h-32" /></CardBody>
            ) : !dash.data?.upcoming_interviews.length ? (
              <EmptyState icon={<CalendarClock className="h-8 w-8" />} title="No upcoming interviews" description={isStaff ? 'Schedule interviews from a candidate’s application page.' : 'Interviews you are added to will show up here.'} className="py-10" />
            ) : (
              <ul className="divide-y divide-slate-100">
                {dash.data.upcoming_interviews.map((i) => <InterviewRow key={i.id} i={i} />)}
              </ul>
            )}
          </Card>

        </div>

        <Card className="self-start">
          <CardHeader title="Open jobs" action={<Link to="/recruitment/jobs" className="text-xs text-primary-700 hover:underline">All jobs</Link>} />
          {openJobs.isPending ? (
            <CardBody><Skeleton className="h-40" /></CardBody>
          ) : !openJobs.data?.results.length ? (
            <EmptyState
              icon={<Briefcase className="h-8 w-8" />}
              title="No open jobs"
              description={isStaff ? 'Publish a job to start receiving applications.' : 'You are not the hiring manager of any open job.'}
              action={isStaff ? <Button size="sm" onClick={() => setJobOpen(true)}><Plus className="h-4 w-4" /> New job</Button> : undefined}
              className="py-10"
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {openJobs.data.results.map((j) => (
                <li key={j.id}>
                  <Link to={`/recruitment/jobs/${j.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-slate-900">{j.title}</p>
                      <p className="truncate text-xs text-slate-500">{[j.department_name, j.location_name].filter(Boolean).join(' · ') || j.code}{j.posted_on ? ` · posted ${fmtRelative(j.posted_on)}` : ''}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold tabular-nums text-slate-900">{j.active_count}</p>
                      <p className="text-[11px] text-slate-500">active</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <JobFormModal open={jobOpen} onClose={() => setJobOpen(false)} onSaved={(j) => navigate(`/recruitment/jobs/${j.id}`)} />
      <FeedbackModal interview={feedbackFor} onClose={() => setFeedbackFor(null)} />
    </div>
  )
}

function InterviewRow({ i }: { i: Interview }) {
  return (
    <li>
      <Link to={`/recruitment/applications/${i.application}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
        <div className="w-12 shrink-0 rounded-md bg-primary-50 py-1 text-center text-primary-800">
          <div className="text-[10px] uppercase leading-none">{fmtDate(i.scheduled_at, 'MMM')}</div>
          <div className="text-lg font-semibold leading-tight">{fmtDate(i.scheduled_at, 'd')}</div>
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-slate-900">{i.candidate_name}</p>
          <p className="truncate text-xs text-slate-500">{i.round_name} · {i.job_title}</p>
          <p className="truncate text-xs text-slate-500">{fmtDate(i.scheduled_at, 'EEE')} {fmtTime(i.scheduled_at)} · {i.duration_minutes} min · {MODE_LABEL[i.mode]} · {i.interviewers_detail.map((u) => u.full_name).join(', ')}</p>
        </div>
        <InterviewStatusBadge status={i.status} />
      </Link>
    </li>
  )
}

/** Single stacked bar of every stage's share, closed stages included. */
function PipelineBar({ counts }: { counts: Record<string, number> }) {
  const total = ALL_STAGES.reduce((n, s) => n + (counts[s] ?? 0), 0)
  if (!total) return <p className="mt-3 text-xs text-slate-500">No applications yet.</p>
  return (
    <div className="mt-4">
      <div className="flex h-2 w-full gap-px overflow-hidden rounded-full bg-slate-100">
        {ALL_STAGES.filter((s) => counts[s]).map((s) => (
          <div key={s} className={STAGE_DOT[s]} style={{ width: `${((counts[s] ?? 0) / total) * 100}%` }} title={`${STAGE_LABEL[s]}: ${counts[s]}`} />
        ))}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        {total} application{total === 1 ? '' : 's'} in total · {counts.rejected ?? 0} rejected · {counts.withdrawn ?? 0} withdrawn
      </p>
    </div>
  )
}
