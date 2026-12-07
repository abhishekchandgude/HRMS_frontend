import axios from 'axios'
import { CalendarClock, Copy, Globe, List, Lock, Pause, Pencil, Play, Plus, Trash2, UserPlus, Users, XCircle } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type ApplicationListItem, type JobOpening, type JobStatus, useDeleteJob, useInterviews, useJobPipeline, useSaveJob } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { Alert, Badge, Button, Card, CardBody, CardHeader, Checkbox, ConfirmDialog, DL, EmptyState, PageLoader, SearchInput, Skeleton, Tabs } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { CandidateFormModal } from '../components/CandidateFormModal'
import { InterviewCard } from '../components/InterviewCard'
import { JobFormModal } from '../components/JobFormModal'
import { PipelineBoard } from '../components/PipelineBoard'
import { BackLink, FormattedText, JobStatusBadge, Muted } from '../components/shared'
import { AddApplicationModal } from '../components/StageModals'
import { EMPLOYMENT_LABEL, PIPELINE_STAGES, STAGE_DOT, STAGE_LABEL, careersUrl, experienceRange, useDebounced } from '../lib'

type Tab = 'pipeline' | 'details' | 'interviews'

export default function JobDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isStaff } = useCan()
  const q = useJobPipeline(id)
  const [tab, setTab] = React.useState<Tab>('pipeline')

  if (q.isPending) return <PageLoader />
  if (q.isError) {
    const status = axios.isAxiosError(q.error) ? q.error.response?.status : undefined
    return (
      <div className="max-w-xl">
        <BackLink to="/recruitment/jobs">Jobs</BackLink>
        <Alert kind={status === 404 ? 'warning' : 'error'}>
          {status === 404 ? 'This job does not exist, or you are not its hiring manager.' : errorMessage(q.error)}
        </Alert>
      </div>
    )
  }

  const { job, counts, applications, can_manage: canManage } = q.data
  return (
    <div>
      <BackLink to="/recruitment/jobs">Jobs</BackLink>
      <JobHeader job={job} isStaff={isStaff} onDeleted={() => navigate('/recruitment/jobs')} />

      <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {PIPELINE_STAGES.map((s) => (
          <div key={s} className="rounded-md border border-slate-200 bg-white px-3 py-2">
            <span className="flex items-center gap-1.5 text-xs text-slate-500"><span className={`h-2 w-2 rounded-full ${STAGE_DOT[s]}`} />{STAGE_LABEL[s]}</span>
            <span className="text-lg font-semibold tabular-nums">{counts[s] ?? 0}</span>
          </div>
        ))}
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        className="mb-5"
        tabs={[
          { value: 'pipeline', label: 'Pipeline', count: applications.length },
          { value: 'details', label: 'Job details' },
          { value: 'interviews', label: 'Interviews' },
        ]}
      />

      {tab === 'pipeline' && <PipelineTab job={job} applications={applications} counts={counts} canManage={canManage} isStaff={isStaff} />}
      {tab === 'details' && <DetailsTab job={job} />}
      {tab === 'interviews' && <InterviewsTab jobId={job.id} isStaff={isStaff} />}
    </div>
  )
}

/* ------------------------------------------------------------------ header */
function JobHeader({ job, isStaff, onDeleted }: { job: JobOpening; isStaff: boolean; onDeleted: () => void }) {
  const slug = useAuthStore((s) => s.tenant?.slug)
  const save = useSaveJob()
  const remove = useDeleteJob()
  const [editOpen, setEditOpen] = React.useState(false)
  const [closeOpen, setCloseOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const listed = job.status === 'open' && job.is_public

  const setStatus = async (status: JobStatus, msg: string) => {
    try {
      await save.mutateAsync({ id: job.id, body: { status } })
      toast.success(msg, job.title)
      setCloseOpen(false)
    } catch (err) {
      toast.error('Could not update job', errorMessage(err))
    }
  }

  const doDelete = async () => {
    try {
      await remove.mutateAsync(job.id)
      toast.success('Job deleted', job.title)
      setDeleteOpen(false)
      onDeleted()
    } catch (err) {
      toast.error('Could not delete job', errorMessage(err))
      setDeleteOpen(false)
    }
  }

  const copyLink = async () => {
    if (!slug) return
    try {
      await navigator.clipboard.writeText(careersUrl(slug, job.id))
      toast.success('Careers link copied')
    } catch {
      toast.error('Could not copy', careersUrl(slug, job.id))
    }
  }

  const meta = [
    job.department_name,
    job.location_name,
    EMPLOYMENT_LABEL[job.employment_type],
    experienceRange(job.experience_min, job.experience_max),
  ].filter(Boolean)

  return (
    <Card className="mb-5">
      <CardBody className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1>{job.title}</h1>
            <JobStatusBadge status={job.status} />
            {job.is_public
              ? <Badge color={listed ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}><Globe className="mr-1 h-3 w-3" />{listed ? 'On careers page' : 'Public when open'}</Badge>
              : <Badge><Lock className="mr-1 h-3 w-3" />Internal</Badge>}
          </div>
          <p className="mt-0.5 text-slate-600">{job.code}{meta.length ? ` · ${meta.join(' · ')}` : ''}</p>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
            <span><Users className="mr-1 inline h-3.5 w-3.5" />{job.hired_count} of {job.openings} opening{job.openings === 1 ? '' : 's'} filled</span>
            <span>Hiring manager: <b className="font-medium text-slate-700">{job.hiring_manager_name ?? 'None'}</b></span>
            {job.posted_on && <span>Posted {fmtDate(job.posted_on)}</span>}
            {job.closed_on && <span>Closed {fmtDate(job.closed_on)}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {listed && slug && <Button variant="secondary" onClick={copyLink}><Copy className="h-4 w-4" /> Copy careers link</Button>}
          {isStaff && (
            <>
              <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
              {job.status === 'draft' && <Button onClick={() => setStatus('open', 'Job published')} loading={save.isPending}><Play className="h-4 w-4" /> Publish</Button>}
              {job.status === 'open' && <Button variant="secondary" onClick={() => setStatus('on_hold', 'Job put on hold')} loading={save.isPending}><Pause className="h-4 w-4" /> Put on hold</Button>}
              {job.status === 'on_hold' && <Button onClick={() => setStatus('open', 'Job reopened')} loading={save.isPending}><Play className="h-4 w-4" /> Resume</Button>}
              {job.status === 'closed' && <Button variant="secondary" onClick={() => setStatus('open', 'Job reopened')} loading={save.isPending}><Play className="h-4 w-4" /> Reopen</Button>}
              {job.status !== 'closed' && job.status !== 'draft' && <Button variant="danger" onClick={() => setCloseOpen(true)}><XCircle className="h-4 w-4" /> Close job</Button>}
              {job.applications_count === 0 && <Button variant="ghost" className="text-rose-700" onClick={() => setDeleteOpen(true)} aria-label="Delete job"><Trash2 className="h-4 w-4" /></Button>}
            </>
          )}
        </div>
      </CardBody>

      <JobFormModal open={editOpen} job={job} onClose={() => setEditOpen(false)} />
      <ConfirmDialog
        open={closeOpen}
        onClose={() => setCloseOpen(false)}
        onConfirm={() => setStatus('closed', 'Job closed')}
        title={`Close ${job.title}?`}
        description="It is removed from the careers page and no new candidates can be added. Candidates already in the pipeline stay where they are. You can reopen the job later."
        confirmLabel="Close job"
        danger
        loading={save.isPending}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={doDelete}
        title={`Delete ${job.title}?`}
        description="The job has no applications, so it can be deleted permanently."
        confirmLabel="Delete job"
        danger
        loading={remove.isPending}
      />
    </Card>
  )
}

/* ------------------------------------------------------------------ pipeline tab */
function PipelineTab({ job, applications, counts, canManage, isStaff }: { job: JobOpening; applications: ApplicationListItem[]; counts: Record<string, number>; canManage: boolean; isStaff: boolean }) {
  const navigate = useNavigate()
  const [showClosed, setShowClosed] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search, 150)
  const [newOpen, setNewOpen] = React.useState(false)
  const [existingOpen, setExistingOpen] = React.useState(false)
  const closedCount = (counts.rejected ?? 0) + (counts.withdrawn ?? 0)
  const needle = debounced.trim().toLowerCase()
  const visible = needle
    ? applications.filter((a) => [a.candidate_name, a.candidate_email, a.candidate_title, a.candidate_company].some((v) => v?.toLowerCase().includes(needle)))
    : applications
  const canAdd = isStaff && job.status !== 'closed'

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Filter candidates…" className="w-64" />
        <Checkbox label={`Show rejected & withdrawn (${closedCount})`} checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
        <div className="ml-auto flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate(`/recruitment/applications?job=${job.id}`)}><List className="h-4 w-4" /> List view</Button>
          {canAdd && (
            <>
              <Button variant="secondary" size="sm" onClick={() => setExistingOpen(true)}><UserPlus className="h-4 w-4" /> Add existing</Button>
              <Button size="sm" onClick={() => setNewOpen(true)}><Plus className="h-4 w-4" /> New candidate</Button>
            </>
          )}
        </div>
      </div>
      {canManage && applications.length > 0 && (
        <p className="mb-3 text-xs text-slate-500">Drag a card to another column to move the candidate, or open it for interviews, offers and history.</p>
      )}
      {!applications.length ? (
        <Card>
          <EmptyState
            icon={<Users className="h-10 w-10" />}
            title="No candidates yet"
            description={job.status === 'open' && job.is_public ? 'Applications from the careers page land in the Applied column.' : canAdd ? 'Add candidates you sourced, or publish the job to the careers page.' : 'Candidates appear here once HR adds them or they apply.'}
            action={canAdd ? <Button onClick={() => setNewOpen(true)}><Plus className="h-4 w-4" /> New candidate</Button> : undefined}
          />
        </Card>
      ) : (
        <PipelineBoard applications={visible} canManage={canManage} isStaff={isStaff} showClosed={showClosed} />
      )}

      <CandidateFormModal open={newOpen} onClose={() => setNewOpen(false)} jobId={job.id} jobTitle={job.title} lockJob />
      <AddApplicationModal
        open={existingOpen}
        onClose={() => setExistingOpen(false)}
        job={{ id: job.id, title: job.title }}
        excludeIds={applications.map((a) => a.candidate)}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ details tab */
function DetailsTab({ job }: { job: JobOpening }) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <Card>
          <CardHeader title="Description" />
          <CardBody>{job.description ? <FormattedText text={job.description} /> : <p className="text-sm text-slate-400">No description yet.</p>}</CardBody>
        </Card>
        <Card>
          <CardHeader title="Requirements" />
          <CardBody>{job.requirements ? <FormattedText text={job.requirements} /> : <p className="text-sm text-slate-400">No requirements listed.</p>}</CardBody>
        </Card>
      </div>
      <Card className="self-start">
        <CardHeader title="Summary" />
        <CardBody>
          <DL
            cols={1}
            items={[
              { label: 'Code', value: job.code },
              { label: 'Status', value: <JobStatusBadge status={job.status} /> },
              { label: 'Department', value: job.department_name ?? <Muted /> },
              { label: 'Designation', value: job.designation_title ?? <Muted /> },
              { label: 'Location', value: job.location_name ?? <Muted /> },
              { label: 'Employment type', value: EMPLOYMENT_LABEL[job.employment_type] },
              { label: 'Openings', value: job.openings },
              { label: 'Experience', value: experienceRange(job.experience_min, job.experience_max) ?? <Muted /> },
              { label: 'Salary range', value: job.salary_range ? <>{job.salary_range} <span className="text-xs text-slate-500">({job.show_salary ? 'shown publicly' : 'internal'})</span></> : <Muted /> },
              { label: 'Hiring manager', value: job.hiring_manager_name ?? <Muted /> },
              { label: 'Careers page', value: job.is_public ? 'Listed while open' : 'Not listed (internal)' },
              { label: 'Posted on', value: fmtDate(job.posted_on) },
              { label: 'Closed on', value: fmtDate(job.closed_on) },
              { label: 'Created', value: fmtDate(job.created_at) },
            ]}
          />
        </CardBody>
      </Card>
    </div>
  )
}

/* ------------------------------------------------------------------ interviews tab */
function InterviewsTab({ jobId, isStaff }: { jobId: string; isStaff: boolean }) {
  const q = useInterviews({ job: jobId, ordering: '-scheduled_at', page_size: 100 })
  if (q.isPending) return <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28" />)}</div>
  if (q.isError) return <Alert kind="error">{errorMessage(q.error)}</Alert>
  return (
    <div className="space-y-3">
      {!isStaff && <Alert kind="info">Showing the interviews of this job that you sit on. Open a candidate to see all of their rounds.</Alert>}
      {!q.data.results.length ? (
        <Card>
          <EmptyState icon={<CalendarClock className="h-10 w-10" />} title="No interviews yet" description={isStaff ? 'Schedule interviews from a candidate’s application page.' : undefined} />
        </Card>
      ) : (
        <>
          {q.data.results.map((iv) => <InterviewCard key={iv.id} interview={iv} isStaff={isStaff} showCandidate />)}
          {q.data.count > q.data.results.length && (
            <p className="text-center text-xs text-slate-500">
              Showing the latest {q.data.results.length} of {q.data.count}. <Link to={`/recruitment/interviews?view=all&job=${jobId}`} className="text-primary-700 hover:underline">See all</Link>
            </p>
          )}
        </>
      )}
    </div>
  )
}
