import { ArrowLeft, CalendarRange, ClipboardCheck, Lock, Pencil, Play, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type CycleReport, REVIEW_STATUSES, type ReviewCycle, useCycle, useCycleReport, useReviews } from '@/api/performance'
import { Alert, Button, Card, CardBody, CardHeader, DL, EmptyState, PageHeader, Pagination, SearchInput, Select, Skeleton, Stat, Table, TBody, THead } from '@/components/ui'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { CycleActionDialog, CycleFormModal } from './components/CycleModals'
import { CycleStatusBadge, ProgressBar, TableSkeleton } from './components/shared'
import { ReviewRow } from './ReviewsTab'
import { BASE, cleanParams, useCycleActionState, useDebounced, usePage } from './utils'

const PAGE = 20

export function CycleDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const q = useCycle(id)
  const isDraft = q.data?.status === 'draft'
  const report = useCycleReport(id, !!q.data && !isDraft)
  const [editOpen, setEditOpen] = React.useState(false)
  const actions = useCycleActionState()

  const back = <Link to={`${BASE}/cycles`} className="inline-flex items-center gap-1 hover:text-slate-700"><ArrowLeft className="h-3 w-3" /> Review cycles</Link>

  if (q.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-1/2" />
        <div className="grid gap-3 sm:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
        <Skeleton className="h-64" />
      </div>
    )
  }
  if (q.isError || !q.data) {
    return (
      <>
        <PageHeader breadcrumb={back} title="Review cycle" />
        <Card><EmptyState icon={<CalendarRange className="h-8 w-8" />} title="Cycle not found" description={q.isError ? errorMessage(q.error, 'It may have been deleted.') : undefined} action={<Button variant="secondary" onClick={() => navigate(`${BASE}/cycles`)}>Back to cycles</Button>} /></Card>
      </>
    )
  }

  const c = q.data

  return (
    <div>
      <PageHeader breadcrumb={back}
        title={<span className="inline-flex flex-wrap items-center gap-3">{c.name} <CycleStatusBadge status={c.status} /></span>}
        description={`Review period ${fmtDate(c.period_start)} – ${fmtDate(c.period_end)}`}
        actions={<>
          <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
          {c.status === 'draft' && <Button variant="ghost" className="text-rose-600" onClick={() => actions.request(c, 'delete')}><Trash2 className="h-4 w-4" /> Delete</Button>}
          {c.status === 'draft' && <Button variant="success" onClick={() => actions.request(c, 'launch')}><Play className="h-4 w-4" /> Launch</Button>}
          {c.status === 'active' && <Button variant="secondary" onClick={() => actions.request(c, 'close')}><Lock className="h-4 w-4" /> Close cycle</Button>}
        </>} />

      {isDraft && (
        <Alert kind="info" className="mb-6">
          This cycle is a draft and only HR can see it. Review the questions and dates, then launch it to create a review for every {c.departments.length ? 'employee in the selected departments' : 'current employee'}.
          {!c.questions.length && <b> Add at least one question before launching.</b>}
        </Alert>
      )}

      {!isDraft && <ReportSection report={report.data} loading={report.isPending} error={report.isError ? errorMessage(report.error) : null} scale={c.rating_scale} />}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0">
          {isDraft ? (
            <Card>
              <CardHeader title="Questions" description={`Answered in both the self-review and the manager review · rating 1–${c.rating_scale}`} />
              <CardBody>
                {c.questions.length ? (
                  <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">{c.questions.map((qq, i) => <li key={i}>{qq}</li>)}</ol>
                ) : <p className="text-sm text-slate-500">No questions yet. Edit the cycle to add some.</p>}
              </CardBody>
            </Card>
          ) : <CycleReviews cycle={c} />}
        </div>

        <div className="space-y-6 self-start">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <DL cols={1} items={[
                { label: 'Self-review due', value: c.self_review_due ? fmtDate(c.self_review_due) : 'No deadline' },
                { label: 'Manager review due', value: c.manager_review_due ? fmtDate(c.manager_review_due) : 'No deadline' },
                { label: 'Rating scale', value: `1 – ${c.rating_scale}` },
                { label: 'Departments', value: c.department_names.length ? c.department_names.join(', ') : 'All departments' },
                ...(c.launched_at ? [{ label: 'Launched', value: fmtDateTime(c.launched_at) }] : []),
                ...(c.closed_at ? [{ label: 'Closed', value: fmtDateTime(c.closed_at) }] : []),
                ...(c.description ? [{ label: 'Description', value: <span className="whitespace-pre-wrap">{c.description}</span> }] : []),
              ]} />
            </CardBody>
          </Card>
          {!isDraft && (
            <Card>
              <CardHeader title="Questions" description={`${c.questions.length} prompt(s) · locked after launch`} />
              <CardBody>
                <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">{c.questions.map((qq, i) => <li key={i}>{qq}</li>)}</ol>
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <CycleFormModal open={editOpen} onClose={() => setEditOpen(false)} cycle={c} />
      <CycleActionDialog cycle={actions.state?.cycle ?? null} action={actions.state?.action ?? null} onClose={actions.clear}
        onDone={(a) => { if (a === 'delete') navigate(`${BASE}/cycles`, { replace: true }) }} />
    </div>
  )
}

/* ---------------------------------------------------------------- report */
function fmtAvg(v: number | null, scale: number) {
  return v === null ? '—' : <span className="tabular-nums">{v.toFixed(2)}<span className="text-base font-normal text-slate-400"> / {scale}</span></span>
}

function ReportSection({ report, loading, error, scale }: { report?: CycleReport; loading: boolean; error: string | null; scale: number }) {
  if (loading) {
    return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
  }
  if (error || !report) return <Alert kind="error">Could not load the cycle report{error ? `: ${error}` : '.'}</Alert>

  const dist = Object.entries(report.rating_distribution).map(([k, n]) => ({ rating: Number(k), n })).sort((a, b) => b.rating - a.rating)
  const rated = dist.reduce((s, d) => s + d.n, 0)
  const maxN = Math.max(1, ...dist.map((d) => d.n))

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Completion" value={<span className="tabular-nums">{report.completion_pct}%</span>}
          hint={<><ProgressBar value={report.completion_pct} showLabel={false} barClassName="bg-emerald-500" className="mb-1 mt-1" /><span className="tabular-nums">{report.completed} of {report.total} reviews complete</span></>} />
        <Stat label="Awaiting self-review" value={<span className="tabular-nums">{report.pending_self}</span>} hint="Employees yet to submit" />
        <Stat label="Awaiting manager" value={<span className="tabular-nums">{report.pending_manager}</span>} hint="Self-review in, manager review due" />
        <Stat label="Shared with employees" value={<span className="tabular-nums">{report.shared}</span>} hint={<span className="tabular-nums">of {report.completed} completed</span>} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Average ratings" description={`Scale 1–${scale}`} />
          <CardBody>
            <dl className="space-y-3">
              {[
                { label: 'Self', v: report.avg_self_rating },
                { label: 'Manager', v: report.avg_manager_rating },
                { label: 'Final (calibrated)', v: report.avg_final_rating },
              ].map((x) => (
                <div key={x.label} className="flex items-baseline justify-between gap-3">
                  <dt className="text-sm text-slate-600">{x.label}</dt>
                  <dd className="text-xl font-semibold text-slate-900">{fmtAvg(x.v, scale)}</dd>
                </div>
              ))}
            </dl>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Rating distribution" description={rated ? `${rated} rated review(s) · final rating, else manager rating` : 'No ratings yet'} />
          <CardBody>
            {!rated ? <p className="text-sm text-slate-500">Ratings appear here as manager reviews are submitted.</p> : (
              <table className="w-full text-sm">
                <thead className="sr-only"><tr><th>Rating</th><th>Share</th><th>Reviews</th></tr></thead>
                <tbody>
                  {dist.map((d) => (
                    <tr key={d.rating} title={`Rating ${d.rating}: ${d.n} review(s), ${Math.round((d.n / rated) * 100)}%`}>
                      <td className="w-8 py-1 pr-2 text-right text-xs font-medium tabular-nums text-slate-600">{d.rating}</td>
                      <td className="py-1">
                        <div className="h-4 w-full rounded-sm bg-slate-50">
                          <div className="h-4 rounded-r" style={{ width: `${(d.n / maxN) * 100}%`, minWidth: d.n ? 4 : 0, backgroundColor: 'var(--color-primary-500)' }} />
                        </div>
                      </td>
                      <td className="w-20 py-1 pl-2 text-right text-xs tabular-nums text-slate-600">{d.n} <span className="text-slate-400">({Math.round((d.n / rated) * 100)}%)</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="By department" />
          {!report.by_department.length ? <CardBody><p className="text-sm text-slate-500">No reviews in this cycle.</p></CardBody> : (
            <ul className="max-h-64 divide-y divide-slate-100 overflow-y-auto">
              {report.by_department.map((d) => (
                <li key={d.department} className="px-5 py-2.5">
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="truncate text-slate-700">{d.department}</span>
                    <span className="shrink-0 text-xs tabular-nums text-slate-500">{d.completed}/{d.total}</span>
                  </div>
                  <ProgressBar value={d.total ? (d.completed / d.total) * 100 : 0} barClassName="bg-emerald-500" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- reviews in this cycle */
function CycleReviews({ cycle }: { cycle: ReviewCycle }) {
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [shared, setShared] = React.useState('')
  const q = useDebounced(search)
  const [page, setPage] = usePage(q, status, shared)
  const reviews = useReviews(cleanParams({ cycle: cycle.id, page, page_size: PAGE, search: q, status, shared_with_employee: shared }))
  const rows = reviews.data?.results ?? []

  return (
    <Card>
      <CardHeader title="Reviews" description={reviews.data ? `${reviews.data.count} review(s)` : undefined} />
      <div className="grid gap-3 border-b border-slate-100 px-5 py-3 sm:grid-cols-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search employee…" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
          <option value="">All statuses</option>
          {REVIEW_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
        <Select value={shared} onChange={(e) => setShared(e.target.value)} aria-label="Shared">
          <option value="">Shared or not</option>
          <option value="true">Shared with employee</option>
          <option value="false">Not shared yet</option>
        </Select>
      </div>
      {reviews.isPending ? <div className="p-1"><TableSkeleton rows={4} /></div> : !rows.length ? (
        <EmptyState icon={<ClipboardCheck className="h-8 w-8" />} title={q || status || shared ? 'No reviews match' : 'No reviews in this cycle'} description={q || status || shared ? 'Try clearing a filter.' : undefined} />
      ) : (
        <>
          <Table className="rounded-none border-0">
            <THead><tr><th>Employee</th><th>Reviewer</th><th>Status</th><th className="text-right">Self</th><th className="text-right">Manager</th><th className="text-right">Final</th><th /></tr></THead>
            <TBody>{rows.map((r) => <ReviewRow key={r.id} r={r} showEmployee showCycle={false} mine={false} />)}</TBody>
          </Table>
          <div className="px-4"><Pagination page={page} pageSize={PAGE} count={reviews.data?.count ?? 0} onPage={setPage} /></div>
        </>
      )}
    </Card>
  )
}
