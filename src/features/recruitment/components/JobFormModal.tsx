import * as React from 'react'

import { errorMessage } from '@/api/client'
import { useEmployeesLite } from '@/api/leave'
import { useDepartments, useDesignations, useLocations } from '@/api/organization'
import { type EmploymentType, type JobInput, type JobOpening, type JobStatus, useSaveJob } from '@/api/recruitment'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { EMPLOYMENT_TYPES, JOB_STATUSES, formErrors, reportError } from '../lib'

interface Form {
  title: string
  code: string
  department: string
  designation: string
  location: string
  employment_type: EmploymentType
  openings: string
  hiring_manager: string
  experience_min: string
  experience_max: string
  salary_range: string
  show_salary: boolean
  is_public: boolean
  status: JobStatus
  description: string
  requirements: string
}

const FIELDS = ['title', 'code', 'department', 'designation', 'location', 'employment_type', 'openings', 'hiring_manager', 'experience_min', 'experience_max', 'salary_range', 'status', 'description', 'requirements']

function initial(job?: JobOpening | null): Form {
  return {
    title: job?.title ?? '',
    code: job?.code ?? '',
    department: job?.department ?? '',
    designation: job?.designation ?? '',
    location: job?.location ?? '',
    employment_type: job?.employment_type ?? 'full_time',
    openings: String(job?.openings ?? 1),
    hiring_manager: job?.hiring_manager ?? '',
    experience_min: job?.experience_min?.toString() ?? '',
    experience_max: job?.experience_max?.toString() ?? '',
    salary_range: job?.salary_range ?? '',
    show_salary: job?.show_salary ?? false,
    is_public: job?.is_public ?? true,
    status: job?.status ?? 'draft',
    description: job?.description ?? '',
    requirements: job?.requirements ?? '',
  }
}

const num = (v: string) => (v.trim() === '' ? null : Number(v))

/** Create / edit a job opening (HR & admin). Mounted only while open so state starts fresh. */
export function JobFormModal({ open, job, onClose, onSaved }: { open: boolean; job?: JobOpening | null; onClose: () => void; onSaved?: (job: JobOpening) => void }) {
  if (!open) return null
  return <JobForm job={job} onClose={onClose} onSaved={onSaved} />
}

function JobForm({ job, onClose, onSaved }: { job?: JobOpening | null; onClose: () => void; onSaved?: (job: JobOpening) => void }) {
  const save = useSaveJob()
  const [f, setF] = React.useState<Form>(() => initial(job))
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }))
  const departments = useDepartments()
  const designations = useDesignations()
  const locations = useLocations()
  const employees = useEmployeesLite()
  const errs = formErrors(save.error)
  const general = save.isError && !FIELDS.some((k) => errs[k]) ? errorMessage(save.error) : null

  const submit = async (status: JobStatus) => {
    const body: JobInput = {
      title: f.title.trim(),
      code: f.code.trim(),
      department: f.department || null,
      designation: f.designation || null,
      location: f.location || null,
      employment_type: f.employment_type,
      openings: Number(f.openings) || 1,
      hiring_manager: f.hiring_manager || null,
      experience_min: num(f.experience_min),
      experience_max: num(f.experience_max),
      salary_range: f.salary_range.trim(),
      show_salary: f.show_salary,
      is_public: f.is_public,
      status,
      description: f.description,
      requirements: f.requirements,
    }
    try {
      const saved = await save.mutateAsync({ id: job?.id, body })
      toast.success(job ? 'Job updated' : status === 'open' ? 'Job published' : 'Job saved as draft', saved.title)
      onSaved?.(saved)
      onClose()
    } catch (err) {
      reportError(err, job ? 'Could not update job' : 'Could not create job', FIELDS)
    }
  }

  const activeOnly = <T extends { id: string; is_active: boolean }>(rows: T[] | undefined, current: string) =>
    (rows ?? []).filter((r) => r.is_active || r.id === current)

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={job ? `Edit ${job.title}` : 'New job opening'}
      description={job ? job.code : 'Drafts stay internal. Publish to start receiving applications on the careers page.'}
      footer={
        job ? (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button onClick={() => submit(f.status)} loading={save.isPending} disabled={!f.title.trim()}>Save changes</Button>
          </>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button variant="secondary" onClick={() => submit('draft')} loading={save.isPending && save.variables?.body.status === 'draft'} disabled={!f.title.trim() || save.isPending}>Save as draft</Button>
            <Button onClick={() => submit('open')} loading={save.isPending && save.variables?.body.status === 'open'} disabled={!f.title.trim() || save.isPending}>Publish</Button>
          </>
        )
      }
    >
      <div className="space-y-4">
        {general && <Alert kind="error">{general}</Alert>}
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Job title" required error={errs.title} className="sm:col-span-2">
            <Input value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Senior Backend Engineer" autoFocus />
          </FormField>
          <FormField label="Code" error={errs.code} hint={job ? undefined : 'Leave blank to auto-generate'}>
            <Input value={f.code} onChange={(e) => set('code', e.target.value)} placeholder="JOB-001" maxLength={30} />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Department" error={errs.department}>
            <Select value={f.department} onChange={(e) => set('department', e.target.value)} disabled={departments.isPending}>
              <option value="">{departments.isPending ? 'Loading…' : 'None'}</option>
              {activeOnly(departments.data, f.department).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Designation" error={errs.designation}>
            <Select value={f.designation} onChange={(e) => set('designation', e.target.value)} disabled={designations.isPending}>
              <option value="">{designations.isPending ? 'Loading…' : 'None'}</option>
              {activeOnly(designations.data, f.designation).map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
            </Select>
          </FormField>
          <FormField label="Location" error={errs.location}>
            <Select value={f.location} onChange={(e) => set('location', e.target.value)} disabled={locations.isPending}>
              <option value="">{locations.isPending ? 'Loading…' : 'None'}</option>
              {activeOnly(locations.data, f.location).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-4">
          <FormField label="Employment type" error={errs.employment_type}>
            <Select value={f.employment_type} onChange={(e) => set('employment_type', e.target.value as EmploymentType)}>
              {EMPLOYMENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </FormField>
          <FormField label="Openings" required error={errs.openings}>
            <Input type="number" min={1} value={f.openings} onChange={(e) => set('openings', e.target.value)} />
          </FormField>
          <FormField label="Min experience (yrs)" error={errs.experience_min}>
            <Input type="number" min={0} value={f.experience_min} onChange={(e) => set('experience_min', e.target.value)} />
          </FormField>
          <FormField label="Max experience (yrs)" error={errs.experience_max}>
            <Input type="number" min={0} value={f.experience_max} onChange={(e) => set('experience_max', e.target.value)} />
          </FormField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Hiring manager" error={errs.hiring_manager} hint="Can see this job's pipeline, move candidates and rate them.">
            <Select value={f.hiring_manager} onChange={(e) => set('hiring_manager', e.target.value)} disabled={employees.isPending}>
              <option value="">{employees.isPending ? 'Loading…' : 'None'}</option>
              {(employees.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>)}
            </Select>
          </FormField>
          <FormField label="Salary range" error={errs.salary_range}>
            <Input value={f.salary_range} onChange={(e) => set('salary_range', e.target.value)} placeholder="e.g. INR 25-35 LPA" maxLength={120} />
          </FormField>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Checkbox label="List on the public careers page while open" checked={f.is_public} onChange={(e) => set('is_public', e.target.checked)} />
          <Checkbox label="Show the salary range on the careers page" checked={f.show_salary} onChange={(e) => set('show_salary', e.target.checked)} />
        </div>

        {job && (
          <FormField label="Status" error={errs.status} className="sm:w-1/3">
            <Select value={f.status} onChange={(e) => set('status', e.target.value as JobStatus)}>
              {JOB_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          </FormField>
        )}

        <FormField label="Description" error={errs.description} hint="Shown on the careers page.">
          <Textarea rows={5} value={f.description} onChange={(e) => set('description', e.target.value)} placeholder="What the role is about, the team, and the impact." />
        </FormField>
        <FormField label="Requirements" error={errs.requirements} hint="One per line; lines starting with “-” show as bullets.">
          <Textarea rows={5} value={f.requirements} onChange={(e) => set('requirements', e.target.value)} placeholder={'- 4+ years with Python\n- PostgreSQL and REST APIs'} />
        </FormField>
      </div>
    </Modal>
  )
}
