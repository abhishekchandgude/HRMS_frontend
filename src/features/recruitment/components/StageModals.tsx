import { CheckCircle2, UserCheck } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import {
  type ApplicationDetail,
  type ApplicationListItem,
  type HireResult,
  type Stage,
  useCandidates,
  useCreateApplication,
  useHire,
  useJobs,
  useMoveStage,
} from '@/api/recruitment'
import { Alert, Avatar, Button, Checkbox, ConfirmDialog, FormField, Input, Modal, SearchInput, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate, todayISO } from '@/lib/utils'

import { MOVABLE_STAGES, STAGE_LABEL, formErrors, reportError, useDebounced } from '../lib'
import { StageBadge } from './shared'

type AppSummary = Pick<ApplicationListItem, 'id' | 'stage' | 'candidate_name' | 'job_title' | 'offer_status'>

const FORWARD: Exclude<Stage, 'hired'>[] = ['applied', 'screening', 'interview', 'offer']
/** Default target: the next active stage, or the previous one from Offer; Screening when reopening. */
function suggestNext(current: Stage): Exclude<Stage, 'hired'> {
  const i = FORWARD.indexOf(current as Exclude<Stage, 'hired'>)
  if (i < 0) return 'screening'
  return FORWARD[i + 1] ?? FORWARD[i - 1]
}

/* =========================================================================
 * Move to another stage (HR, admin, or the job's hiring manager)
 * ======================================================================= */
export function MoveStageModal({ app, isStaff, initialStage, onClose }: { app: AppSummary | null; isStaff: boolean; initialStage?: Exclude<Stage, 'hired'>; onClose: () => void }) {
  if (!app) return null
  return <MoveStageForm key={app.id} app={app} isStaff={isStaff} initialStage={initialStage} onClose={onClose} />
}

function MoveStageForm({ app, isStaff, initialStage, onClose }: { app: AppSummary; isStaff: boolean; initialStage?: Exclude<Stage, 'hired'>; onClose: () => void }) {
  const move = useMoveStage()
  const options = MOVABLE_STAGES.filter((s) => s !== app.stage)
  const [stage, setStage] = React.useState<Exclude<Stage, 'hired'>>(() => initialStage ?? suggestNext(app.stage))
  const [note, setNote] = React.useState('')
  const [reason, setReason] = React.useState('')
  const errs = formErrors(move.error)
  const offerBlocked = stage === 'offer' && !isStaff && !app.offer_status
  const reopening = app.stage === 'rejected' || app.stage === 'withdrawn'

  const submit = async () => {
    try {
      await move.mutateAsync({ id: app.id, stage, note: note.trim(), rejection_reason: stage === 'rejected' ? reason.trim() : '' })
      toast.success(`Moved to ${STAGE_LABEL[stage]}`, app.candidate_name)
      onClose()
    } catch (err) {
      reportError(err, 'Could not move candidate', ['stage', 'note', 'rejection_reason'])
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={reopening ? 'Reopen application' : 'Move candidate'}
      description={`${app.candidate_name} · ${app.job_title}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant={stage === 'rejected' ? 'danger' : 'primary'} onClick={submit} loading={move.isPending} disabled={offerBlocked}>
            Move to {STAGE_LABEL[stage]}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {move.isError && errs.stage && <Alert kind="error">{errs.stage}</Alert>}
        <div className="flex items-center gap-2 text-sm text-slate-600">
          Current stage: <StageBadge stage={app.stage} />
        </div>
        <FormField label="New stage" required>
          <Select value={stage} onChange={(e) => setStage(e.target.value as Exclude<Stage, 'hired'>)}>
            {options.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
          </Select>
        </FormField>
        {offerBlocked && <Alert kind="warning">HR prepares the offer. Ask them to create one before moving this candidate to Offer.</Alert>}
        {stage === 'rejected' && (
          <FormField label="Rejection reason" error={errs.rejection_reason} hint="Kept internally on the application.">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={2000} />
          </FormField>
        )}
        <FormField label="Note" error={errs.note} hint="Optional. Shown in the stage history.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        </FormField>
      </div>
    </Modal>
  )
}

/* =========================================================================
 * Reject (irreversible-feeling step: confirm with a reason)
 * ======================================================================= */
export function RejectModal({ app, onClose }: { app: AppSummary | null; onClose: () => void }) {
  if (!app) return null
  return <RejectForm key={app.id} app={app} onClose={onClose} />
}

function RejectForm({ app, onClose }: { app: AppSummary; onClose: () => void }) {
  const move = useMoveStage()
  const [reason, setReason] = React.useState('')
  const [note, setNote] = React.useState('')
  const errs = formErrors(move.error)
  const submit = async () => {
    try {
      await move.mutateAsync({ id: app.id, stage: 'rejected', rejection_reason: reason.trim(), note: note.trim() })
      toast.success('Candidate rejected', `${app.candidate_name} · ${app.job_title}`)
      onClose()
    } catch (err) {
      reportError(err, 'Could not reject candidate', ['rejection_reason', 'note'])
    }
  }
  return (
    <Modal
      open
      onClose={onClose}
      size="sm"
      title={`Reject ${app.candidate_name}?`}
      description={app.job_title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="danger" onClick={submit} loading={move.isPending}>Reject candidate</Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          The application leaves the active pipeline. You can reopen it later from the application page if needed.
          {app.offer_status && app.offer_status !== 'withdrawn' && app.offer_status !== 'declined' && (
            <span className="mt-1 block text-amber-700">This candidate has an offer ({app.offer_status}). Consider withdrawing it on the application page.</span>
          )}
        </p>
        <FormField label="Reason" error={errs.rejection_reason} hint="Internal. Helps when reviewing the pipeline later.">
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Not enough experience with distributed systems" maxLength={2000} />
        </FormField>
        <FormField label="Note for the history" error={errs.note}>
          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
        </FormField>
      </div>
    </Modal>
  )
}

/* =========================================================================
 * Withdrawn (the candidate pulled out)
 * ======================================================================= */
export function WithdrawDialog({ app, onClose }: { app: AppSummary | null; onClose: () => void }) {
  const move = useMoveStage()
  const confirm = async () => {
    if (!app) return
    try {
      await move.mutateAsync({ id: app.id, stage: 'withdrawn', note: 'Candidate withdrew' })
      toast.success('Marked as withdrawn', app.candidate_name)
      onClose()
    } catch (err) {
      toast.error('Could not update the application', errorMessage(err))
    }
  }
  return (
    <ConfirmDialog
      open={!!app}
      onClose={onClose}
      onConfirm={confirm}
      title="Mark as withdrawn?"
      description={app ? `${app.candidate_name} withdrew from ${app.job_title}. The application leaves the active pipeline.` : ''}
      confirmLabel="Mark withdrawn"
      danger
      loading={move.isPending}
    />
  )
}

/* =========================================================================
 * Hire: turn the application into an employee (HR / admin)
 * ======================================================================= */
interface HireTarget extends AppSummary {
  offer_joining_date?: string | null
}

export function HireModal({ app, onClose }: { app: HireTarget | null; onClose: () => void }) {
  if (!app) return null
  return <HireForm key={app.id} app={app} onClose={onClose} />
}

function HireForm({ app, onClose }: { app: HireTarget; onClose: () => void }) {
  const navigate = useNavigate()
  const hire = useHire()
  const accepted = app.offer_status === 'accepted'
  const closed = app.stage === 'rejected' || app.stage === 'withdrawn'
  const needsOverride = !accepted || closed
  const [override, setOverride] = React.useState(false)
  const [sendInvite, setSendInvite] = React.useState(true)
  const [dateJoined, setDateJoined] = React.useState(() => todayISO())
  const [result, setResult] = React.useState<HireResult | null>(null)
  const errs = formErrors(hire.error)

  const submit = async () => {
    try {
      const res = await hire.mutateAsync({
        id: app.id,
        body: { send_invite: sendInvite, override: needsOverride && override, ...(!accepted ? { date_joined: dateJoined || null } : {}) },
      })
      setResult(res)
      toast.success(`Hired as ${res.employee_code}`, app.candidate_name)
      if (res.job_closed) toast.info('All openings filled', `${app.job_title} was closed automatically.`)
    } catch (err) {
      reportError(err, 'Could not hire', ['send_invite', 'date_joined'])
    }
  }

  if (result) {
    return (
      <Modal
        open
        onClose={onClose}
        size="sm"
        title="Hired"
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Done</Button>
            <Button onClick={() => navigate(`/employees/${result.employee_id}`)}>View employee profile</Button>
          </>
        }
      >
        <div className="flex flex-col items-center py-2 text-center">
          <CheckCircle2 className="mb-2 h-10 w-10 text-emerald-600" />
          <p className="font-medium text-slate-900">{app.candidate_name} is now employee {result.employee_code}</p>
          <p className="mt-1 text-sm text-slate-500">
            Added on probation with the job's department, designation, location and hiring manager.
            {result.invitation_sent ? ' A login invitation was emailed.' : ''}
            {result.job_closed ? ' All openings are filled, so the job was closed.' : ''}
          </p>
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title={`Hire ${app.candidate_name}`}
      description={app.job_title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="success" onClick={submit} loading={hire.isPending} disabled={needsOverride && !override}>
            <UserCheck className="h-4 w-4" /> Create employee
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Creates an employee record on probation, copying the job's department, designation, location, employment type and hiring manager (as reporting manager).
        </p>
        {accepted ? (
          <Alert kind="success">
            Offer accepted. {app.offer_joining_date ? <>Joining date: <b>{fmtDate(app.offer_joining_date)}</b></> : 'The joining date from the offer is used.'}
          </Alert>
        ) : (
          <Alert kind="warning">
            {app.offer_status ? `The offer is ${app.offer_status}, not accepted.` : 'There is no offer for this application.'}
            {' '}Hiring without an accepted offer needs the HR override.
          </Alert>
        )}
        {closed && <Alert kind="warning">This application is {app.stage}. Hiring it anyway needs the HR override.</Alert>}
        {needsOverride && (
          <Checkbox label="HR override: hire without an accepted offer" checked={override} onChange={(e) => setOverride(e.target.checked)} />
        )}
        {!accepted && (
          <FormField label="Date joined" error={errs.date_joined} hint="Defaults to today when left empty.">
            <Input type="date" value={dateJoined} onChange={(e) => setDateJoined(e.target.value)} />
          </FormField>
        )}
        <div>
          <Checkbox label="Email them an invitation to log in" checked={sendInvite} onChange={(e) => setSendInvite(e.target.checked)} />
          {errs.send_invite && <p className="mt-1 text-xs text-rose-600">{errs.send_invite}</p>}
        </div>
      </div>
    </Modal>
  )
}

/* =========================================================================
 * Add an existing candidate to a job (or a job to a candidate)  — HR / admin
 * ======================================================================= */
export function AddApplicationModal({
  open,
  onClose,
  candidate,
  job,
  excludeIds = [],
  onCreated,
}: {
  open: boolean
  onClose: () => void
  candidate?: { id: string; full_name: string }
  job?: { id: string; title: string }
  /** Job ids (when the candidate is fixed) or candidate ids (when the job is fixed) already linked. */
  excludeIds?: string[]
  onCreated?: (app: ApplicationDetail) => void
}) {
  if (!open) return null
  return <AddApplicationForm onClose={onClose} candidate={candidate} job={job} excludeIds={excludeIds} onCreated={onCreated} />
}

function AddApplicationForm({ onClose, candidate, job, excludeIds, onCreated }: { onClose: () => void; candidate?: { id: string; full_name: string }; job?: { id: string; title: string }; excludeIds: string[]; onCreated?: (app: ApplicationDetail) => void }) {
  const create = useCreateApplication()
  const [jobId, setJobId] = React.useState(job?.id ?? '')
  const [candidateId, setCandidateId] = React.useState(candidate?.id ?? '')
  const [cover, setCover] = React.useState('')
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search)
  const jobs = useJobs({ status__in: 'draft,open,on_hold', page_size: 100, ordering: 'title' }, !job)
  const candidates = useCandidates({ search: debounced, page_size: 8, ordering: '-created_at' }, !candidate)
  const errs = formErrors(create.error)

  const submit = async () => {
    try {
      const app = await create.mutateAsync({ candidate: candidateId, job: jobId, cover_letter: cover })
      toast.success('Added to the pipeline', `${app.candidate_name} · ${app.job_title}`)
      onCreated?.(app)
      onClose()
    } catch (err) {
      reportError(err, 'Could not add to the pipeline', ['job', 'candidate', 'cover_letter'])
    }
  }

  const jobOptions = (jobs.data?.results ?? []).filter((j) => !excludeIds.includes(j.id))
  const candidateOptions = (candidates.data?.results ?? []).filter((c) => !excludeIds.includes(c.id))

  return (
    <Modal
      open
      onClose={onClose}
      title={candidate ? `Add ${candidate.full_name} to a job` : `Add an existing candidate to ${job?.title ?? 'this job'}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={create.isPending} disabled={!jobId || !candidateId}>Add to pipeline</Button>
        </>
      }
    >
      <div className="space-y-4">
        {!job && (
          <FormField label="Job" required error={errs.job}>
            <Select value={jobId} onChange={(e) => setJobId(e.target.value)} disabled={jobs.isPending}>
              <option value="">{jobs.isPending ? 'Loading…' : jobOptions.length ? 'Select a job' : 'No other open jobs'}</option>
              {jobOptions.map((j) => <option key={j.id} value={j.id}>{j.title} ({j.code}){j.status !== 'open' ? ` · ${j.status.replace('_', ' ')}` : ''}</option>)}
            </Select>
          </FormField>
        )}
        {job && errs.job && <Alert kind="error">{errs.job}</Alert>}
        {!candidate && (
          <FormField label="Candidate" required error={errs.candidate}>
            <SearchInput value={search} onChange={setSearch} placeholder="Search name, email, company…" />
            <div className="mt-2 max-h-64 overflow-y-auto rounded-md border border-slate-200">
              {candidates.isPending ? (
                <div className="space-y-2 p-2">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
              ) : !candidateOptions.length ? (
                <p className="p-4 text-center text-sm text-slate-500">{debounced ? 'No matching candidates.' : 'No candidates yet. Use “Add candidate” to create one.'}</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {candidateOptions.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        onClick={() => setCandidateId(c.id)}
                        className={cn('flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50', candidateId === c.id && 'bg-primary-50 hover:bg-primary-50')}
                      >
                        <Avatar name={c.full_name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-slate-800">{c.full_name}</span>
                          <span className="block truncate text-xs text-slate-500">{c.email}{c.current_title ? ` · ${c.current_title}` : ''}</span>
                        </span>
                        {candidateId === c.id && <CheckCircle2 className="h-4 w-4 text-primary-600" />}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </FormField>
        )}
        <FormField label="Cover letter / notes" error={errs.cover_letter}>
          <Textarea value={cover} onChange={(e) => setCover(e.target.value)} placeholder="Optional" />
        </FormField>
      </div>
    </Modal>
  )
}
