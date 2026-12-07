import { Briefcase, Globe, Lock, Plus } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { useDepartments } from '@/api/organization'
import { type JobStatus, useJobs } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { Alert, Button, EmptyState, Pagination, SearchInput, Select, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { JobFormModal } from '../components/JobFormModal'
import { JobStatusBadge, ModuleHeader, Muted, TableSkeleton } from '../components/shared'
import { EMPLOYMENT_LABEL, EMPLOYMENT_TYPES, JOB_STATUSES, experienceRange, useDebounced, useUrlFilters } from '../lib'

const PAGE_SIZE = 25
type StatusTab = 'all' | JobStatus

export default function Jobs() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const f = useUrlFilters()
  const [jobOpen, setJobOpen] = React.useState(false)
  const status = (f.value('status') || 'all') as StatusTab
  const search = f.value('search')
  const debounced = useDebounced(search)
  const department = f.value('department')
  const employmentType = f.value('employment_type')
  const departments = useDepartments()

  const q = useJobs({
    page: f.page,
    page_size: PAGE_SIZE,
    search: debounced,
    status: status === 'all' ? '' : status,
    department,
    employment_type: employmentType,
    ordering: '-created_at',
  })
  const filtered = !!(debounced || department || employmentType || status !== 'all')

  return (
    <div>
      <ModuleHeader
        description={isStaff ? 'Create openings, publish them to the careers page and track applicants.' : 'Jobs where you are the hiring manager.'}
        actions={isStaff ? <Button onClick={() => setJobOpen(true)}><Plus className="h-4 w-4" /> New job</Button> : undefined}
      />

      <Tabs
        value={status}
        onChange={(v) => f.set({ status: v === 'all' ? null : v })}
        tabs={[{ value: 'all' as StatusTab, label: 'All' }, ...JOB_STATUSES.map(([v, l]) => ({ value: v as StatusTab, label: l }))]}
        className="mb-4"
      />

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <SearchInput value={search} onChange={(v) => f.set({ search: v || null })} placeholder="Search title, code, description…" className="md:col-span-2" />
        <Select value={department} onChange={(e) => f.set({ department: e.target.value || null })} aria-label="Department" disabled={departments.isPending}>
          <option value="">All departments</option>
          {(departments.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </Select>
        <Select value={employmentType} onChange={(e) => f.set({ employment_type: e.target.value || null })} aria-label="Employment type">
          <option value="">All employment types</option>
          {EMPLOYMENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>

      {q.isPending ? (
        <TableSkeleton />
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : !q.data.count ? (
        <EmptyState
          icon={<Briefcase className="h-10 w-10" />}
          title={filtered ? 'No jobs match these filters' : 'No job openings yet'}
          description={filtered ? 'Try another status or clear the search.' : isStaff ? 'Create your first opening. Drafts stay internal until you publish them.' : 'When HR makes you the hiring manager of a job, it shows up here.'}
          action={
            filtered ? <Button variant="secondary" onClick={f.clear}>Clear filters</Button>
              : isStaff ? <Button onClick={() => setJobOpen(true)}><Plus className="h-4 w-4" /> New job</Button> : undefined
          }
        />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th>Job</th>
                <th>Department · Location</th>
                <th>Hiring manager</th>
                <th>Status</th>
                <th className="text-right">Active</th>
                <th className="text-right">Total</th>
                <th className="text-right">Hired</th>
                <th>Posted</th>
                <th className="text-center">Careers</th>
              </tr>
            </THead>
            <TBody>
              {q.data.results.map((j) => (
                <tr key={j.id} className="cursor-pointer" onClick={() => navigate(`/recruitment/jobs/${j.id}`)}>
                  <td>
                    <p className="font-medium text-slate-900">{j.title}</p>
                    <p className="text-xs text-slate-500">{j.code} · {EMPLOYMENT_LABEL[j.employment_type]}{experienceRange(j.experience_min, j.experience_max) ? ` · ${experienceRange(j.experience_min, j.experience_max)}` : ''}</p>
                  </td>
                  <td className="text-slate-700">{[j.department_name, j.location_name].filter(Boolean).join(' · ') || <Muted />}</td>
                  <td className="text-slate-700">{j.hiring_manager_name ?? <Muted />}</td>
                  <td><JobStatusBadge status={j.status} /></td>
                  <td className="text-right tabular-nums font-medium">{j.active_count}</td>
                  <td className="text-right tabular-nums text-slate-600">{j.applications_count}</td>
                  <td className="text-right tabular-nums text-slate-600">{j.hired_count} / {j.openings}</td>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(j.posted_on)}</td>
                  <td className="text-center">
                    {j.is_public
                      ? <Globe className={`inline h-4 w-4 ${j.status === 'open' ? 'text-emerald-600' : 'text-slate-300'}`} aria-label={j.status === 'open' ? 'Listed on careers page' : 'Public once open'} />
                      : <Lock className="inline h-4 w-4 text-slate-400" aria-label="Internal only" />}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={f.page} pageSize={PAGE_SIZE} count={q.data.count} onPage={(p) => f.set({ page: String(p) })} />
        </>
      )}

      <JobFormModal open={jobOpen} onClose={() => setJobOpen(false)} onSaved={(j) => navigate(`/recruitment/jobs/${j.id}`)} />
    </div>
  )
}
