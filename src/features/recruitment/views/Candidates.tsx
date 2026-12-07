import { Plus, Tag, UserSearch, X } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { useCandidates, useJobs } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { Alert, Avatar, Badge, Button, EmptyState, Pagination, SearchInput, Select, Table, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { CandidateFormModal } from '../components/CandidateFormModal'
import { ModuleHeader, Muted, ResumeLink, TableSkeleton } from '../components/shared'
import { SOURCES, SOURCE_LABEL, fmtYears, useDebounced, useUrlFilters } from '../lib'

const PAGE_SIZE = 25

export default function Candidates() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const f = useUrlFilters()
  const [addOpen, setAddOpen] = React.useState(false)
  const search = f.value('search')
  const debounced = useDebounced(search)
  const source = f.value('source')
  const job = f.value('job')
  const tag = f.value('tag')
  const jobs = useJobs({ page_size: 100, ordering: 'title' })

  const q = useCandidates({ page: f.page, page_size: PAGE_SIZE, search: debounced, source, job, tag, ordering: '-created_at' })
  const filtered = !!(debounced || source || job || tag)

  return (
    <div>
      <ModuleHeader
        description={isStaff ? 'Everyone who applied or was sourced, across all jobs.' : 'Candidates for your jobs and the interviews you sit on.'}
        actions={isStaff ? <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add candidate</Button> : undefined}
      />

      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <SearchInput value={search} onChange={(v) => f.set({ search: v || null })} placeholder="Search name, email, phone, company…" className="md:col-span-2" />
        <Select value={source} onChange={(e) => f.set({ source: e.target.value || null })} aria-label="Source">
          <option value="">All sources</option>
          {SOURCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Select value={job} onChange={(e) => f.set({ job: e.target.value || null })} aria-label="Job" disabled={jobs.isPending}>
          <option value="">All jobs</option>
          {(jobs.data?.results ?? []).map((j) => <option key={j.id} value={j.id}>{j.title} ({j.code})</option>)}
        </Select>
        {(tag || filtered) && (
          <div className="flex flex-wrap items-center gap-3 text-xs md:col-span-4">
            {tag && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 font-medium text-primary-700">
                <Tag className="h-3 w-3" /> {tag}
                <button onClick={() => f.set({ tag: null })} aria-label="Remove tag filter" className="rounded-full hover:bg-primary-100"><X className="h-3 w-3" /></button>
              </span>
            )}
            {filtered && <button className="text-primary-600 hover:underline" onClick={f.clear}>Clear filters</button>}
          </div>
        )}
      </div>

      {q.isPending ? (
        <TableSkeleton />
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : !q.data.count ? (
        <EmptyState
          icon={<UserSearch className="h-10 w-10" />}
          title={filtered ? 'No candidates match these filters' : 'No candidates yet'}
          description={filtered ? 'Try a different search or clear the filters.' : isStaff ? 'Candidates who apply on the careers page appear here automatically. You can also add people you sourced.' : 'Candidates for your jobs, or ones you interview, show up here.'}
          action={filtered ? <Button variant="secondary" onClick={f.clear}>Clear filters</Button> : isStaff ? <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add candidate</Button> : undefined}
        />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th>Candidate</th>
                <th>Current role</th>
                <th>Experience</th>
                <th>Source</th>
                <th>Tags</th>
                <th className="text-right">Applications</th>
                <th>Resume</th>
                <th>Added</th>
              </tr>
            </THead>
            <TBody>
              {q.data.results.map((c) => (
                <tr key={c.id} className="cursor-pointer" onClick={() => navigate(`/recruitment/candidates/${c.id}`)}>
                  <td>
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={c.full_name} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">{c.full_name}</p>
                        <p className="truncate text-xs text-slate-500">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="text-slate-700">{[c.current_title, c.current_company].filter(Boolean).join(' @ ') || <Muted />}</td>
                  <td className="whitespace-nowrap text-slate-600">{fmtYears(c.total_experience) ?? <Muted />}</td>
                  <td className="text-slate-600">{SOURCE_LABEL[c.source]}{c.referred_by_name ? <span className="block text-xs text-slate-400">by {c.referred_by_name}</span> : null}</td>
                  <td>
                    <div className="flex max-w-56 flex-wrap gap-1">
                      {c.tags.length ? c.tags.slice(0, 4).map((t) => (
                        <button key={t} onClick={(e) => { e.stopPropagation(); f.set({ tag: t }) }} title={`Filter by ${t}`}>
                          <Badge className="hover:bg-slate-200">{t}</Badge>
                        </button>
                      )) : <Muted />}
                      {c.tags.length > 4 && <Badge>+{c.tags.length - 4}</Badge>}
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{c.applications_count}</td>
                  <td><ResumeLink url={c.resume} name={c.resume_name} compact /></td>
                  <td className="whitespace-nowrap text-slate-600">{fmtDate(c.created_at)}</td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={f.page} pageSize={PAGE_SIZE} count={q.data.count} onPage={(p) => f.set({ page: String(p) })} />
        </>
      )}

      <CandidateFormModal open={addOpen} onClose={() => setAddOpen(false)} onSaved={(c) => navigate(`/recruitment/candidates/${c.id}`)} />
    </div>
  )
}
