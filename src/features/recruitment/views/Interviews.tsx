import { CalendarClock, CalendarX } from 'lucide-react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { useInterviews, useJobs, useMyInterviews } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { Alert, Card, Checkbox, EmptyState, Pagination, Select, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate, fmtTime } from '@/lib/utils'

import { InterviewCard } from '../components/InterviewCard'
import { InterviewStatusBadge, ModuleHeader, TableSkeleton } from '../components/shared'
import { INTERVIEW_MODES, INTERVIEW_STATUSES, MODE_LABEL, useUrlFilters } from '../lib'

const PAGE_SIZE = 25
type View = 'mine' | 'all'

export default function Interviews() {
  const { isStaff } = useCan()
  const f = useUrlFilters()
  const view: View = f.value('view') === 'all' ? 'all' : 'mine'

  return (
    <div>
      <ModuleHeader description={isStaff ? 'Interviews you sit on, and every interview across all jobs.' : 'Interviews you sit on and the feedback you owe.'} />
      <Tabs
        value={view}
        onChange={(v) => f.set({ view: v === 'mine' ? null : v })}
        className="mb-4"
        tabs={[
          { value: 'mine' as View, label: 'My interviews' },
          { value: 'all' as View, label: isStaff ? 'All interviews' : 'My interview history' },
        ]}
      />
      {view === 'mine' ? <MyInterviews isStaff={isStaff} /> : <AllInterviews />}
    </div>
  )
}

function MyInterviews({ isStaff }: { isStaff: boolean }) {
  const q = useMyInterviews()
  if (q.isPending) return <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-32" />)}</div>
  if (q.isError) return <Alert kind="error">{errorMessage(q.error)}</Alert>
  const pending = q.data.filter((i) => i.my_feedback_pending)
  const upcoming = q.data.filter((i) => !i.my_feedback_pending)
  if (!q.data.length) {
    return (
      <Card>
        <EmptyState
          icon={<CalendarClock className="h-10 w-10" />}
          title="Nothing on your plate"
          description="You have no upcoming interviews and no feedback outstanding. When HR adds you as an interviewer, the interview shows up here."
        />
      </Card>
    )
  }
  return (
    <div className="space-y-6">
      {pending.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Waiting for your feedback ({pending.length})</h2>
          <div className="space-y-3">{pending.map((iv) => <InterviewCard key={iv.id} interview={iv} isStaff={isStaff} showCandidate />)}</div>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Upcoming ({upcoming.length})</h2>
        {upcoming.length ? (
          <div className="space-y-3">{upcoming.map((iv) => <InterviewCard key={iv.id} interview={iv} isStaff={isStaff} showCandidate />)}</div>
        ) : (
          <Card><EmptyState title="No upcoming interviews" className="py-8" /></Card>
        )}
      </section>
    </div>
  )
}

function AllInterviews() {
  const navigate = useNavigate()
  const f = useUrlFilters()
  const status = f.value('status')
  const mode = f.value('mode')
  const job = f.value('job')
  const upcoming = f.value('upcoming') === '1'
  const jobs = useJobs({ page_size: 100, ordering: 'title' })
  const q = useInterviews({
    page: f.page,
    page_size: PAGE_SIZE,
    status,
    mode,
    job,
    upcoming: upcoming ? 'true' : '',
    ordering: upcoming ? 'scheduled_at' : '-scheduled_at',
  })
  const filtered = !!(status || mode || job || upcoming)

  return (
    <>
      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <Select value={job} onChange={(e) => f.set({ job: e.target.value || null })} aria-label="Job" disabled={jobs.isPending}>
          <option value="">All jobs</option>
          {(jobs.data?.results ?? []).map((j) => <option key={j.id} value={j.id}>{j.title} ({j.code})</option>)}
        </Select>
        <Select value={status} onChange={(e) => f.set({ status: e.target.value || null })} aria-label="Status">
          <option value="">All statuses</option>
          {INTERVIEW_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Select value={mode} onChange={(e) => f.set({ mode: e.target.value || null })} aria-label="Mode">
          <option value="">All modes</option>
          {INTERVIEW_MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <div className="flex items-center gap-4 text-xs">
          <Checkbox label="Upcoming only" checked={upcoming} onChange={(e) => f.set({ upcoming: e.target.checked ? '1' : null })} />
          {filtered && <button className="text-primary-600 hover:underline" onClick={() => f.set({ status: null, mode: null, job: null, upcoming: null })}>Clear</button>}
        </div>
      </div>

      {q.isPending ? (
        <TableSkeleton />
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : !q.data.count ? (
        <EmptyState icon={<CalendarX className="h-10 w-10" />} title={filtered ? 'No interviews match these filters' : 'No interviews yet'} description={filtered ? 'Try a different status, mode or job.' : 'Interviews are scheduled from a candidate’s application page.'} />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th>When</th>
                <th>Candidate · Job</th>
                <th>Round</th>
                <th>Mode</th>
                <th>Interviewers</th>
                <th className="text-right">Feedback</th>
                <th>Status</th>
              </tr>
            </THead>
            <TBody>
              {q.data.results.map((iv) => (
                <tr key={iv.id} className="cursor-pointer" onClick={() => navigate(`/recruitment/applications/${iv.application}`)}>
                  <td className="whitespace-nowrap">
                    <p className="font-medium text-slate-900">{fmtDate(iv.scheduled_at, 'EEE, dd MMM yyyy')}</p>
                    <p className="text-xs text-slate-500">{fmtTime(iv.scheduled_at)} · {iv.duration_minutes} min</p>
                  </td>
                  <td>
                    <p className="font-medium text-slate-900">{iv.candidate_name}</p>
                    <p className="text-xs text-slate-500">{iv.job_title}</p>
                  </td>
                  <td className="text-slate-700">{iv.round_name}</td>
                  <td className="text-slate-600">{MODE_LABEL[iv.mode]}</td>
                  <td className="max-w-56 truncate text-slate-600" title={iv.interviewers_detail.map((u) => u.full_name).join(', ')}>{iv.interviewers_detail.map((u) => u.full_name).join(', ')}</td>
                  <td className="text-right tabular-nums text-slate-600">{iv.feedback.length} / {iv.interviewers.length}</td>
                  <td>
                    <InterviewStatusBadge status={iv.status} />
                    {iv.my_feedback_pending && <span className="ml-1 text-xs font-medium text-amber-700">· feedback due</span>}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={f.page} pageSize={PAGE_SIZE} count={q.data.count} onPage={(p) => f.set({ page: String(p) })} />
        </>
      )}
    </>
  )
}
