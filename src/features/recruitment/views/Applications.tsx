import { Inbox, Plus } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type Stage, useApplications, useJobs } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { Alert, Avatar, Button, EmptyState, Pagination, SearchInput, Select, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { ModuleHeader, Muted, OfferStatusBadge, RatingStars, StageBadge, TableSkeleton } from '../components/shared'
import { AddApplicationModal } from '../components/StageModals'
import { ACTIVE_STAGES, ALL_STAGES, STAGE_LABEL, daysAgoLabel, useDebounced, useUrlFilters } from '../lib'

const PAGE_SIZE = 25
type StageTab = 'active' | 'all' | Stage

const ORDERINGS: [string, string][] = [
  ['-applied_at', 'Newest applications'],
  ['applied_at', 'Oldest applications'],
  ['-stage_changed_at', 'Recently moved'],
  ['stage_changed_at', 'Longest in stage'],
  ['-rating', 'Highest rated'],
]

export default function Applications() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const f = useUrlFilters()
  const [addOpen, setAddOpen] = React.useState(false)
  const stageParam = f.value('stage')
  const tab: StageTab = stageParam === 'all' || (ALL_STAGES as string[]).includes(stageParam) ? (stageParam as StageTab) : 'active'
  const search = f.value('search')
  const debounced = useDebounced(search)
  const job = f.value('job')
  const ordering = f.value('ordering') || '-applied_at'
  const jobs = useJobs({ page_size: 100, ordering: 'title' })

  const q = useApplications({
    page: f.page,
    page_size: PAGE_SIZE,
    search: debounced,
    job,
    ordering,
    ...(tab === 'active' ? { stage__in: ACTIVE_STAGES.join(',') } : tab === 'all' ? {} : { stage: tab }),
  })
  const filtered = !!(debounced || job)
  const jobName = jobs.data?.results.find((j) => j.id === job)?.title

  return (
    <div>
      <ModuleHeader
        description={isStaff ? 'Every application across all jobs, filterable by stage.' : 'Applications for your jobs and the candidates you interview.'}
        actions={isStaff ? <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add to pipeline</Button> : undefined}
      />

      <Tabs
        value={tab}
        onChange={(v) => f.set({ stage: v === 'active' ? null : v })}
        className="mb-4 overflow-x-auto"
        tabs={[
          { value: 'active' as StageTab, label: 'Active' },
          ...ALL_STAGES.map((s) => ({ value: s as StageTab, label: STAGE_LABEL[s] })),
          { value: 'all' as StageTab, label: 'All' },
        ]}
      />

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <SearchInput value={search} onChange={(v) => f.set({ search: v || null })} placeholder="Search candidate or job…" className="md:col-span-2" />
        <Select value={job} onChange={(e) => f.set({ job: e.target.value || null })} aria-label="Job" disabled={jobs.isPending}>
          <option value="">All jobs</option>
          {(jobs.data?.results ?? []).map((j) => <option key={j.id} value={j.id}>{j.title} ({j.code})</option>)}
        </Select>
        <Select value={ordering} onChange={(e) => f.set({ ordering: e.target.value === '-applied_at' ? null : e.target.value })} aria-label="Sort by">
          {ORDERINGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>

      {q.isPending ? (
        <TableSkeleton />
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : !q.data.count ? (
        <EmptyState
          icon={<Inbox className="h-10 w-10" />}
          title={filtered ? 'No applications match these filters' : tab === 'active' ? 'No active applications' : tab === 'all' ? 'No applications yet' : `Nobody in ${STAGE_LABEL[tab]}`}
          description={filtered ? `Try another stage${jobName ? ' or job' : ''}, or clear the search.` : 'Applications from the careers page, and candidates HR adds to a job, show up here.'}
          action={filtered ? <Button variant="secondary" onClick={() => f.set({ search: null, job: null })}>Clear filters</Button> : undefined}
        />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th>Candidate</th>
                <th>Job</th>
                <th>Stage</th>
                <th>Rating</th>
                <th>Offer</th>
                <th>Applied</th>
                <th>In stage</th>
              </tr>
            </THead>
            <TBody>
              {q.data.results.map((a) => (
                <tr key={a.id} className="cursor-pointer" onClick={() => navigate(`/recruitment/applications/${a.id}`)}>
                  <td>
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={a.candidate_name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{a.candidate_name}</p>
                        <p className="truncate text-xs text-slate-500">{[a.candidate_title, a.candidate_company].filter(Boolean).join(' @ ') || a.candidate_email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-slate-700">{a.job_title}</td>
                  <td><StageBadge stage={a.stage} /></td>
                  <td><RatingStars value={a.rating} size="sm" /></td>
                  <td>{a.offer_status ? <OfferStatusBadge status={a.offer_status} /> : <Muted />}</td>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(a.applied_at)}</td>
                  <td className="whitespace-nowrap text-slate-600">{daysAgoLabel(a.stage_changed_at)}</td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={f.page} pageSize={PAGE_SIZE} count={q.data.count} onPage={(p) => f.set({ page: String(p) })} />
        </>
      )}

      <AddApplicationModal open={addOpen} onClose={() => setAddOpen(false)} onCreated={(app) => navigate(`/recruitment/applications/${app.id}`)} />
    </div>
  )
}
