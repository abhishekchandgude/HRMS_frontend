import * as React from 'react'

import { errorMessage } from '@/api/client'
import { useEmployeesLite } from '@/api/leave'
import { type Candidate, type CandidateSource, useJobs, useSaveCandidate } from '@/api/recruitment'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { RESUME_ACCEPT, SOURCES, formErrors, reportError, resumeProblem } from '../lib'
import { ResumeLink } from './shared'

interface Form {
  full_name: string
  email: string
  phone: string
  current_company: string
  current_title: string
  total_experience: string
  linkedin_url: string
  source: CandidateSource
  referred_by: string
  tags: string
  notes: string
  job: string
}

const FIELDS = ['full_name', 'email', 'phone', 'current_company', 'current_title', 'total_experience', 'linkedin_url', 'source', 'referred_by', 'tags', 'notes', 'resume', 'job']

function initial(c: Candidate | null | undefined, jobId: string): Form {
  return {
    full_name: c?.full_name ?? '',
    email: c?.email ?? '',
    phone: c?.phone ?? '',
    current_company: c?.current_company ?? '',
    current_title: c?.current_title ?? '',
    total_experience: c?.total_experience ?? '',
    linkedin_url: c?.linkedin_url ?? '',
    source: c?.source ?? 'other',
    referred_by: c?.referred_by ?? '',
    tags: (c?.tags ?? []).join(', '),
    notes: c?.notes ?? '',
    job: jobId,
  }
}

interface Props {
  open: boolean
  onClose: () => void
  candidate?: Candidate | null
  /** Pre-select a job so the new candidate lands in its pipeline. */
  jobId?: string
  /** With `lockJob`, the job is fixed and shown read-only. */
  lockJob?: boolean
  jobTitle?: string
  onSaved?: (c: Candidate) => void
}

/** Add / edit a candidate (HR & admin). Mounted only while open so state starts fresh. */
export function CandidateFormModal(props: Props) {
  if (!props.open) return null
  return <CandidateForm {...props} />
}

function CandidateForm({ onClose, candidate, jobId = '', lockJob, jobTitle, onSaved }: Props) {
  const save = useSaveCandidate()
  const [f, setF] = React.useState<Form>(() => initial(candidate, jobId))
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }))
  const [file, setFile] = React.useState<File | null>(null)
  const [removeResume, setRemoveResume] = React.useState(false)
  const employees = useEmployeesLite()
  const jobs = useJobs({ status__in: 'draft,open,on_hold', page_size: 100, ordering: 'title' }, !candidate && !lockJob)
  const fileError = resumeProblem(file)
  const errs = formErrors(save.error)
  const general = save.isError && !FIELDS.some((k) => errs[k]) ? errorMessage(save.error) : null

  const submit = async () => {
    const tags = f.tags.split(',').map((t) => t.trim()).filter(Boolean)
    const fields: Record<string, unknown> = {
      full_name: f.full_name.trim(),
      email: f.email.trim(),
      phone: f.phone.trim(),
      current_company: f.current_company.trim(),
      current_title: f.current_title.trim(),
      total_experience: f.total_experience.trim() === '' ? null : f.total_experience.trim(),
      linkedin_url: f.linkedin_url.trim(),
      source: f.source,
      referred_by: f.referred_by || null,
      tags,
      notes: f.notes,
    }
    if (!candidate) fields.job = f.job || null

    let body: FormData | Record<string, unknown> = fields
    if (file) {
      const fd = new FormData()
      Object.entries(fields).forEach(([k, v]) => {
        if (k === 'tags') {
          if (tags.length) tags.forEach((t) => fd.append('tags', t))
          else fd.append('tags', '')
        } else fd.append(k, v === null || v === undefined ? '' : String(v))
      })
      fd.append('resume', file)
      body = fd
    } else if (candidate && removeResume) {
      body = { ...fields, resume: null }
    }

    try {
      const saved = await save.mutateAsync({ id: candidate?.id, body })
      toast.success(candidate ? 'Candidate updated' : 'Candidate added', !candidate && f.job ? 'They are now in the job pipeline.' : saved.full_name)
      onSaved?.(saved)
      onClose()
    } catch (err) {
      reportError(err, candidate ? 'Could not update candidate' : 'Could not add candidate', FIELDS)
    }
  }

  const sortedEmployees = React.useMemo(() => [...(employees.data ?? [])].sort((a, b) => a.full_name.localeCompare(b.full_name)), [employees.data])

  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title={candidate ? `Edit ${candidate.full_name}` : 'Add candidate'}
      description={candidate ? candidate.email : 'Add someone sourced outside the careers page: referrals, agencies, job boards.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending} disabled={!f.full_name.trim() || !f.email.trim() || !!fileError}>
            {candidate ? 'Save changes' : 'Add candidate'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {general && <Alert kind="error">{general}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Full name" required error={errs.full_name}>
            <Input value={f.full_name} onChange={(e) => set('full_name', e.target.value)} autoFocus />
          </FormField>
          <FormField label="Email" required error={errs.email}>
            <Input type="email" value={f.email} onChange={(e) => set('email', e.target.value)} />
          </FormField>
          <FormField label="Phone" error={errs.phone}>
            <Input value={f.phone} onChange={(e) => set('phone', e.target.value)} maxLength={32} />
          </FormField>
          <FormField label="LinkedIn URL" error={errs.linkedin_url}>
            <Input type="url" value={f.linkedin_url} onChange={(e) => set('linkedin_url', e.target.value)} placeholder="https://linkedin.com/in/…" />
          </FormField>
          <FormField label="Current company" error={errs.current_company}>
            <Input value={f.current_company} onChange={(e) => set('current_company', e.target.value)} />
          </FormField>
          <FormField label="Current title" error={errs.current_title}>
            <Input value={f.current_title} onChange={(e) => set('current_title', e.target.value)} />
          </FormField>
          <FormField label="Total experience (years)" error={errs.total_experience}>
            <Input type="number" min={0} step={0.5} value={f.total_experience} onChange={(e) => set('total_experience', e.target.value)} />
          </FormField>
          <FormField label="Source" error={errs.source}>
            <Select value={f.source} onChange={(e) => set('source', e.target.value as CandidateSource)}>
              {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </FormField>
          {(f.source === 'referral' || f.referred_by) && (
            <FormField label="Referred by" error={errs.referred_by}>
              <Select value={f.referred_by} onChange={(e) => set('referred_by', e.target.value)} disabled={employees.isPending}>
                <option value="">{employees.isPending ? 'Loading…' : 'Select employee'}</option>
                {sortedEmployees.map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>)}
              </Select>
            </FormField>
          )}
          <FormField label="Tags" error={errs.tags} hint="Comma separated, e.g. python, remote" className={f.source === 'referral' || f.referred_by ? '' : 'sm:col-span-2'}>
            <Input value={f.tags} onChange={(e) => set('tags', e.target.value)} />
          </FormField>
        </div>

        {!candidate && lockJob && (
          <FormField label="Job pipeline" error={errs.job}>
            <p className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">{jobTitle ?? 'This job'} <span className="text-slate-400">· starts in Applied</span></p>
          </FormField>
        )}
        {!candidate && !lockJob && (
          <FormField label="Add to job pipeline" error={errs.job} hint="Optional. Puts the candidate in the job's Applied column.">
            <Select value={f.job} onChange={(e) => set('job', e.target.value)} disabled={jobs.isPending}>
              <option value="">{jobs.isPending ? 'Loading…' : 'Do not add to a job yet'}</option>
              {(jobs.data?.results ?? []).map((j) => <option key={j.id} value={j.id}>{j.title} ({j.code})</option>)}
            </Select>
          </FormField>
        )}

        <FormField label="Resume" error={fileError ?? errs.resume} hint="PDF, DOC or DOCX, up to 5 MB.">
          {candidate?.resume && !file && (
            <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
              <ResumeLink url={candidate.resume} name={candidate.resume_name} />
              <Checkbox label="Remove current resume" checked={removeResume} onChange={(e) => setRemoveResume(e.target.checked)} />
            </div>
          )}
          <input
            type="file"
            accept={RESUME_ACCEPT}
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setRemoveResume(false) }}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-700 hover:file:bg-primary-100"
          />
        </FormField>

        <FormField label="Notes" error={errs.notes} hint="Internal only.">
          <Textarea value={f.notes} onChange={(e) => set('notes', e.target.value)} />
        </FormField>
      </div>
    </Modal>
  )
}
