import { ClipboardList, Eye, Plus } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { type ChecklistStatus, type LifecycleKind, useChecklists } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Button, Card, EmptyState, Pagination, SearchInput, Select, Skeleton, Table, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { StartChecklistModal } from './components/StartChecklistModal'
import { ChecklistStatusBadge, Progress } from './components/shared'
import { anchorLabel, CHECKLIST_STATUS, KIND_LABEL } from './lib'

const PAGE = 20

/** Checklists of one kind. HR sees everyone, managers themselves + their team (API-scoped). */
export function ChecklistsView({ kind }: { kind: LifecycleKind }) {
  const { isStaff } = useCan()
  const [status, setStatus] = React.useState<ChecklistStatus | ''>('in_progress')
  const [search, setSearch] = React.useState('')
  const [debounced, setDebounced] = React.useState('')
  const [ordering, setOrdering] = React.useState('-created_at')
  const [page, setPage] = React.useState(1)
  const [startOpen, setStartOpen] = React.useState(false)

  React.useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(t)
  }, [search])

  const q = useChecklists({ kind, page, page_size: PAGE, ordering, ...(status ? { status } : {}), ...(debounced ? { search: debounced } : {}) })
  const label = KIND_LABEL[kind].toLowerCase()

  return (
    <>
      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search employee, code or checklist…" className="w-full sm:w-72" />
          <Select value={status} onChange={(e) => { setStatus(e.target.value as ChecklistStatus | ''); setPage(1) }} className="w-40" aria-label="Status">
            <option value="">All statuses</option>
            {(Object.keys(CHECKLIST_STATUS) as ChecklistStatus[]).map((s) => <option key={s} value={s}>{CHECKLIST_STATUS[s][0]}</option>)}
          </Select>
          <Select value={ordering} onChange={(e) => { setOrdering(e.target.value); setPage(1) }} className="w-48" aria-label="Sort">
            <option value="-created_at">Newest first</option>
            <option value="created_at">Oldest first</option>
            <option value="anchor_date">{anchorLabel(kind)} ↑</option>
            <option value="-anchor_date">{anchorLabel(kind)} ↓</option>
          </Select>
          <span className="text-sm text-slate-500">{q.data ? `${q.data.count} checklist${q.data.count === 1 ? '' : 's'}` : ''}</span>
          {isStaff && <Button className="ml-auto" onClick={() => setStartOpen(true)}><Plus className="h-4 w-4" /> Start {label}</Button>}
        </div>
      </Card>

      {q.isPending ? <Skeleton className="h-64 w-full" /> : !q.data?.results.length ? (
        <Card>
          <EmptyState icon={<ClipboardList className="h-8 w-8" />} title={`No ${label} checklists`}
            description={status || debounced ? 'Nothing matches these filters.' : kind === 'onboarding' ? 'New joiners get the default onboarding checklist automatically. HR can also start one by hand.' : 'Offboarding starts automatically when HR accepts a resignation. HR can also start one by hand.'}
            action={isStaff && !status && !debounced ? <Button onClick={() => setStartOpen(true)}>Start {label}</Button> : undefined} />
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Checklist</th><th>{anchorLabel(kind)}</th><th className="w-56">Progress</th><th>Status</th><th>Started</th><th /></tr></THead>
            <TBody>
              {q.data.results.map((c) => (
                <tr key={c.id}>
                  <td><EmployeeCell e={c.employee_detail} /></td>
                  <td>
                    <Link to={`/lifecycle/checklists/${c.id}`} className="font-medium text-slate-800 hover:text-primary-700 hover:underline">{c.name}</Link>
                    {c.template_name && c.template_name !== c.name && <p className="text-xs text-slate-500">from {c.template_name}</p>}
                  </td>
                  <td className="whitespace-nowrap">{fmtDate(c.anchor_date)}</td>
                  <td><Progress done={c.done} total={c.total} overdue={c.status === 'in_progress' ? c.overdue : 0} /></td>
                  <td><ChecklistStatusBadge status={c.status} /></td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{fmtDate(c.created_at)}{c.started_by_name ? <div>by {c.started_by_name}</div> : null}</td>
                  <td className="text-right">
                    <Link to={`/lifecycle/checklists/${c.id}`} aria-label="Open checklist" className="inline-flex h-8 items-center rounded-md px-2 text-slate-600 hover:bg-slate-100"><Eye className="h-4 w-4" /></Link>
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}

      {isStaff && <StartChecklistModal open={startOpen} onClose={() => setStartOpen(false)} kind={kind} />}
    </>
  )
}
