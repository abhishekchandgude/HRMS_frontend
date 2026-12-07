import { Download, Eye, FileSearch, X } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { exportClaims, useClaims } from '@/api/expenses'
import { useDepartmentsLite } from '@/api/leave'
import { Alert, Button, Card, EmptyState, Input, Pagination, SearchInput, Select, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, todayISO } from '@/lib/utils'

import { EmployeeCell, EmployeePicker } from '@/features/attendance/components/shared'
import { ClaimStatusBadge, MoneyText } from './components/shared'
import { BASE, claimPath, compact, type FromState, NON_DRAFT, STATUS_META, useDebounced, usePageFor, useViewer, waitingOn } from './utils'

const PAGE = 20
const ORDERINGS = [
  { value: '-submitted_at', label: 'Newest submitted' },
  { value: 'submitted_at', label: 'Oldest submitted' },
  { value: '-total', label: 'Highest amount' },
  { value: 'total', label: 'Lowest amount' },
]

/** Managers: their team's submitted claims. Admin/HR: every submitted claim, with export. */
export function AllClaimsTab() {
  const navigate = useNavigate()
  const viewer = useViewer()
  const depts = useDepartmentsLite()
  const [search, setSearch] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [dept, setDept] = React.useState('')
  const [employee, setEmployee] = React.useState('')
  const [from, setFrom] = React.useState('')
  const [to, setTo] = React.useState('')
  const [ordering, setOrdering] = React.useState('-submitted_at')
  const [exporting, setExporting] = React.useState(false)
  const debounced = useDebounced(search.trim())

  const filters = compact({
    search: debounced,
    ...(status ? { status } : { status__in: NON_DRAFT.join(',') }),
    employee__department: viewer.isStaff ? dept : '',
    employee: viewer.isStaff ? employee : '',
    from,
    to,
  })
  const [page, setPage] = usePageFor(JSON.stringify([filters, ordering]))
  const q = useClaims({ ...filters, ordering, page, page_size: PAGE })
  const hasFilters = !!(search || status || dept || employee || from || to)
  const fromState: FromState = { from: `${BASE}/all` }

  const reset = () => {
    setSearch(''); setStatus(''); setDept(''); setEmployee(''); setFrom(''); setTo('')
  }
  const doExport = async () => {
    setExporting(true)
    try {
      await exportClaims({ ...filters, ordering }, `expense-claims-${todayISO()}.xlsx`)
    } catch (err) {
      toast.error('Export failed', errorMessage(err))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <SearchInput value={search} onChange={setSearch} placeholder="Search title, employee or code…" className="xl:col-span-2" />
          <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">All statuses (excl. drafts)</option>
            {NON_DRAFT.map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </Select>
          <Select value={ordering} onChange={(e) => setOrdering(e.target.value)} aria-label="Sort by">
            {ORDERINGS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </Select>
          {viewer.isStaff && (
            <>
              <Select value={dept} onChange={(e) => setDept(e.target.value)} aria-label="Department">
                <option value="">All departments</option>
                {(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
              <EmployeePicker value={employee} onChange={(id) => setEmployee(id)} />
            </>
          )}
          <div className="flex items-center gap-2 xl:col-span-2">
            <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="Submitted from" title="Submitted from" />
            <span className="text-slate-400">–</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="Submitted to" title="Submitted to" />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-500">
          <span>
            {q.data ? `${q.data.count} claim${q.data.count === 1 ? '' : 's'}` : ''}{from || to ? ' · filtered by submission date' : ''}
          </span>
          <div className="flex items-center gap-2">
            {hasFilters && <Button variant="ghost" size="sm" onClick={reset}><X className="h-4 w-4" /> Clear filters</Button>}
            {viewer.isStaff && <Button variant="secondary" size="sm" onClick={doExport} loading={exporting} disabled={!q.data?.count}><Download className="h-4 w-4" /> Export xlsx</Button>}
          </div>
        </div>
      </Card>

      {q.isPending ? <Skeleton className="h-64 w-full" /> : q.isError ? <Alert kind="error">{errorMessage(q.error, 'Could not load claims.')}</Alert> : !q.data.results.length ? (
        <Card>
          <EmptyState icon={<FileSearch className="h-8 w-8" />} title={hasFilters ? 'No claims match these filters' : 'No submitted claims yet'}
            description={hasFilters ? 'Try a different status, date range or search term.' : viewer.isStaff ? 'Claims appear here once employees submit them. Drafts stay private to their owner.' : 'Claims from your team appear here once they are submitted.'}
            action={hasFilters ? <Button variant="secondary" onClick={reset}>Clear filters</Button> : undefined} />
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Claim</th><th>Submitted</th><th>Status</th><th className="text-right">Total</th><th /></tr></THead>
            <TBody>
              {q.data.results.map((c) => (
                <tr key={c.id} className="cursor-pointer" onClick={() => navigate(claimPath(c.id), { state: fromState })}>
                  <td><EmployeeCell e={c.employee_detail} /></td>
                  <td className="max-w-xs">
                    <p className="truncate font-medium text-slate-800">{c.title}</p>
                    <p className="text-xs text-slate-500">{c.item_count} item{c.item_count === 1 ? '' : 's'}</p>
                  </td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{fmtDate(c.submitted_at)}</td>
                  <td>
                    <ClaimStatusBadge status={c.status} />
                    <p className="mt-0.5 max-w-[220px] truncate text-xs text-slate-500" title={c.status === 'rejected' ? c.rejection_reason : undefined}>{waitingOn(c)}</p>
                  </td>
                  <td className="whitespace-nowrap text-right font-medium"><MoneyText value={c.total} currency={c.currency} /></td>
                  <td className="text-right"><Button size="sm" variant="ghost" aria-label="Open claim"><Eye className="h-4 w-4" /></Button></td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}
    </div>
  )
}
