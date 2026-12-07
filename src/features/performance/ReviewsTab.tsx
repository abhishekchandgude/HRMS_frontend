import { ClipboardCheck, PenLine } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { REVIEW_STATUSES, type Review, useAllCycles, useReviews } from '@/api/performance'
import { useCan } from '@/app/guards'
import { Badge, Button, Card, EmptyState, Pagination, SearchInput, Select, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { RatingValue, ReviewStatusBadge, TableSkeleton } from './components/shared'
import { BASE, cleanParams, pickView, useDebounced, usePage } from './utils'

const PAGE = 20
type View = 'mine' | 'to_review' | 'team' | 'all'

export function ReviewsTab() {
  const { isStaff, isApprover } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const [sp, setSp] = useSearchParams()
  const toReview = useReviews({ scope: 'to_review', page_size: 1 })
  const toReviewCount = toReview.data?.count ?? 0

  const views: { value: View; label: string; count?: number }[] = [
    ...(employeeId ? [{ value: 'mine' as const, label: 'My reviews' }] : []),
    ...(isApprover || toReviewCount > 0 ? [{ value: 'to_review' as const, label: 'To review', count: toReviewCount || undefined }] : []),
    ...(employeeId && isApprover ? [{ value: 'team' as const, label: 'My team' }] : []),
    ...(isStaff ? [{ value: 'all' as const, label: 'All reviews' }] : []),
  ]
  const view = pickView(sp.get('view'), views.map((v) => v.value))
  const setView = (v: View) => setSp((p) => { const n = new URLSearchParams(p); n.set('view', v); return n }, { replace: true })

  const [search, setSearch] = React.useState('')
  const [cycle, setCycle] = React.useState(sp.get('cycle') ?? '')
  const [status, setStatus] = React.useState('')
  const [shared, setShared] = React.useState('')
  const q = useDebounced(search)
  const [page, setPage] = usePage(view, q, cycle, status, shared)

  const cycles = useAllCycles()
  const reviews = useReviews(
    cleanParams({
      page, page_size: PAGE, scope: view === 'all' ? undefined : view, cycle,
      status: view === 'to_review' ? undefined : status,
      search: view === 'mine' ? undefined : q,
      shared_with_employee: view === 'all' ? shared : undefined,
      ordering: view === 'mine' ? '-created_at' : undefined,
    }),
    !!view,
  )

  if (!view) {
    return <Card><EmptyState icon={<ClipboardCheck className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so you have no reviews. Ask HR to link your profile." /></Card>
  }

  const rows = reviews.data?.results ?? []
  const filtered = !!(q || cycle || status || shared)
  const showEmployee = view !== 'mine'

  return (
    <div>
      {views.length > 1 && <Tabs className="mb-4" value={view} onChange={setView} tabs={views} />}

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {view !== 'mine' && <SearchInput value={search} onChange={setSearch} placeholder="Search employee name or code…" />}
          <Select value={cycle} onChange={(e) => setCycle(e.target.value)} aria-label="Review cycle">
            <option value="">All cycles</option>
            {(cycles.data ?? []).filter((c) => c.status !== 'draft').map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
          {view !== 'to_review' && (
            <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
              <option value="">All statuses</option>
              {REVIEW_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
          )}
          {view === 'all' && (
            <Select value={shared} onChange={(e) => setShared(e.target.value)} aria-label="Shared with employee">
              <option value="">Shared or not</option>
              <option value="true">Shared with employee</option>
              <option value="false">Not shared yet</option>
            </Select>
          )}
        </div>
      </Card>

      {reviews.isPending ? <TableSkeleton /> : !rows.length ? (
        <Card>
          <EmptyState icon={<ClipboardCheck className="h-8 w-8" />}
            title={filtered ? 'No reviews match these filters' : view === 'to_review' ? 'All caught up' : view === 'mine' ? 'No reviews yet' : 'No reviews yet'}
            description={filtered ? 'Try clearing a filter.' : view === 'to_review' ? 'No submitted self-reviews are waiting for your assessment.' : view === 'mine' ? 'When HR launches a review cycle that includes you, your self-review will appear here.' : 'Reviews appear once HR launches a review cycle.'} />
        </Card>
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                {showEmployee && <th>Employee</th>}
                <th>Cycle</th>
                <th>Reviewer</th>
                <th>Status</th>
                <th className="text-right">Self</th>
                <th className="text-right">Manager</th>
                <th className="text-right">Final</th>
                <th />
              </tr>
            </THead>
            <TBody>{rows.map((r) => <ReviewRow key={r.id} r={r} showEmployee={showEmployee} mine={r.employee === employeeId} />)}</TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={reviews.data?.count ?? 0} onPage={setPage} />
        </>
      )}
    </div>
  )
}

export function ReviewRow({ r, showEmployee, mine, showCycle = true }: { r: Review; showEmployee: boolean; mine: boolean; showCycle?: boolean }) {
  const navigate = useNavigate()
  const c = r.cycle_detail
  const open = () => navigate(`${BASE}/reviews/${r.id}`)
  return (
    <tr className="cursor-pointer" onClick={open}>
      {showEmployee && <td><EmployeeCell e={r.employee_detail} /></td>}
      {showCycle && (
        <td>
          <p className="font-medium text-slate-800">{c.name}</p>
          <p className="text-xs text-slate-500">{fmtDate(c.period_start)} – {fmtDate(c.period_end)}</p>
        </td>
      )}
      <td className="text-sm text-slate-700">{r.reviewer_detail?.full_name ?? <span className="text-slate-500">HR</span>}</td>
      <td>
        <div className="flex flex-wrap items-center gap-1">
          <ReviewStatusBadge status={r.status} />
          {r.shared_with_employee && <Badge color="bg-violet-50 text-violet-700">Shared</Badge>}
          {c.status === 'closed' && <Badge color="bg-slate-100 text-slate-500">Cycle closed</Badge>}
        </div>
      </td>
      <td className="text-right"><RatingValue value={r.self_rating} scale={c.rating_scale} /></td>
      <td className="text-right"><RatingValue value={r.manager_rating} scale={c.rating_scale} /></td>
      <td className="text-right"><RatingValue value={r.final_rating} scale={c.rating_scale} /></td>
      <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
        {r.permissions.self_review ? (
          <Button size="sm" onClick={open}><PenLine className="h-4 w-4" /> {r.self_answers.length ? 'Continue self-review' : 'Start self-review'}</Button>
        ) : r.permissions.manager_review ? (
          <Button size="sm" onClick={open}><PenLine className="h-4 w-4" /> Write review</Button>
        ) : (
          <Button size="sm" variant="ghost" onClick={open}>{mine && r.results_visible && r.status === 'completed' ? 'See results' : 'Open'}</Button>
        )}
      </td>
    </tr>
  )
}
