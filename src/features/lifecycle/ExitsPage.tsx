import { CheckCircle2, ChevronRight, DoorOpen } from 'lucide-react'
import * as React from 'react'
import { Link, useSearchParams } from 'react-router'

import { type Resignation, type ResignationStatus, usePendingResignations, useResignations } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Card, EmptyState, Pagination, SearchInput, Select, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate, fmtRelative } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { ChecklistsView } from './ChecklistsView'
import { ResignationActions } from './components/ResignationActions'
import { Progress, ResignationStatusBadge, SettlementStatusBadge } from './components/shared'
import { RESIGNATION_STATUS, RESIGNATION_STATUSES } from './lib'

type View = 'pending' | 'all' | 'offboarding'
const PAGE = 20

/** Resignations and offboarding for HR / admin (everyone) and managers (themselves + their team). */
export default function ExitsPage() {
  const [params, setParams] = useSearchParams()
  const view: View = (['pending', 'all', 'offboarding'] as const).find((v) => v === params.get('view')) ?? 'pending'
  const pending = usePendingResignations()
  const setView = (v: View) => setParams(v === 'pending' ? {} : { view: v }, { replace: true })

  return (
    <div>
      <Tabs className="mb-5" value={view} onChange={setView} tabs={[
        { value: 'pending', label: 'Awaiting your decision', count: pending.data?.length },
        { value: 'all', label: 'All resignations' },
        { value: 'offboarding', label: 'Offboarding checklists' },
      ]} />
      {view === 'pending' && <PendingResignations />}
      {view === 'all' && <AllResignations />}
      {view === 'offboarding' && <ChecklistsView kind="offboarding" />}
    </div>
  )
}

function PendingResignations() {
  const { isStaff } = useCan()
  const q = usePendingResignations()
  if (q.isPending) return <Skeleton className="h-48 w-full" />
  const rows = q.data ?? []
  if (!rows.length) {
    return (
      <Card>
        <EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="All caught up"
          description={isStaff ? 'No resignation is waiting for manager approval or HR acceptance.' : 'No resignation from your team is waiting for your approval.'} />
      </Card>
    )
  }
  return (
    <Table>
      <THead><tr><th>Employee</th><th>Submitted</th><th>Requested last day</th><th>Status</th><th>Reason</th><th /></tr></THead>
      <TBody>
        {rows.map((r) => (
          <tr key={r.id}>
            <td><EmployeeCell e={r.employee_detail} /></td>
            <td className="whitespace-nowrap text-xs text-slate-500">{fmtDate(r.created_at)}<div>{fmtRelative(r.created_at)}</div></td>
            <td className="whitespace-nowrap">{fmtDate(r.requested_last_day)}</td>
            <td><ResignationStatusBadge status={r.status} />{r.status === 'approved' && r.approved_by_name && <p className="mt-0.5 text-xs text-slate-500">by {r.approved_by_name}</p>}</td>
            <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={r.reason}>{r.reason}</p></td>
            <td className="whitespace-nowrap">
              <div className="flex items-center justify-end gap-1">
                <ResignationActions r={r} showComplete={false} />
                <ViewLink r={r} />
              </div>
            </td>
          </tr>
        ))}
      </TBody>
    </Table>
  )
}

function AllResignations() {
  const { isStaff } = useCan()
  const [status, setStatus] = React.useState<ResignationStatus | ''>('')
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [page, setPage] = React.useState(1)
  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])
  const q = useResignations({ page, page_size: PAGE, ...(status ? { status } : {}), ...(debounced ? { search: debounced } : {}) })

  return (
    <>
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search name or employee code…" className="w-full sm:w-72" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value as ResignationStatus | ''); setPage(1) }} className="w-48" aria-label="Status">
            <option value="">All statuses</option>
            {RESIGNATION_STATUSES.map((s) => <option key={s} value={s}>{RESIGNATION_STATUS[s][0]}</option>)}
          </Select>
          <span className="text-sm text-slate-500">{q.data ? `${q.data.count} resignation${q.data.count === 1 ? '' : 's'}` : ''}</span>
        </div>
      </Card>
      {q.isPending ? <Skeleton className="h-64 w-full" /> : !q.data?.results.length ? (
        <Card><EmptyState icon={<DoorOpen className="h-8 w-8" />} title="No resignations" description={status || debounced ? 'Nothing matches these filters.' : 'Resignations submitted by employees appear here.'} /></Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Submitted</th><th>Requested</th><th>Last working day</th><th>Status</th><th className="w-44">Offboarding</th>{isStaff && <th>Settlement</th>}<th /></tr></THead>
            <TBody>
              {q.data.results.map((r) => (
                <tr key={r.id}>
                  <td><EmployeeCell e={r.employee_detail} /></td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{fmtDate(r.created_at)}</td>
                  <td className="whitespace-nowrap">{fmtDate(r.requested_last_day)}</td>
                  <td className="whitespace-nowrap font-medium">{fmtDate(r.last_working_day)}</td>
                  <td><ResignationStatusBadge status={r.status} /></td>
                  <td>{r.offboarding ? <Progress done={r.offboarding.done} total={r.offboarding.total} /> : <span className="text-xs text-slate-400">Not started</span>}</td>
                  {isStaff && <td>{r.settlement ? <SettlementStatusBadge status={r.settlement.status} /> : <span className="text-xs text-slate-400">—</span>}</td>}
                  <td className="text-right"><ViewLink r={r} /></td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}
    </>
  )
}

function ViewLink({ r }: { r: Resignation }) {
  return (
    <Link to={`/lifecycle/exits/${r.id}`} className="inline-flex h-8 items-center gap-0.5 rounded-md px-2 text-sm text-slate-600 hover:bg-slate-100" aria-label={`Open resignation of ${r.employee_detail.full_name}`}>
      View <ChevronRight className="h-4 w-4" />
    </Link>
  )
}
