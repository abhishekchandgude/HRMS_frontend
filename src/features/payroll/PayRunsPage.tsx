import { CalendarPlus, ChevronRight, Wallet } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type PayRunStatus, usePayRuns, useSalaryEmployees } from '@/api/payroll'
import { Alert, Button, Card, EmptyState, Pagination, Select, Skeleton, Table, TBody, THead } from '@/components/ui'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { NewPayRunModal } from './components/NewPayRunModal'
import { Amount, PayrollHeader, RunStatusBadge } from './components/shared'
import { RUN_STATUS } from './utils'

const PAGE = 12

/** Admin / HR: monthly pay runs. */
export default function PayRunsPage() {
  const navigate = useNavigate()
  const [status, setStatus] = React.useState<PayRunStatus | ''>('')
  const [year, setYear] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [creating, setCreating] = React.useState(false)
  const [thisYear] = React.useState(() => new Date().getFullYear())

  const runs = usePayRuns({ page, page_size: PAGE, ...(status ? { status } : {}), ...(year ? { year } : {}) })
  const missing = useSalaryEmployees({ missing: '1', page_size: 1 })
  const missingCount = missing.data?.count ?? 0
  const years = Array.from({ length: 6 }, (_, i) => thisYear - i)
  const filtered = !!status || !!year

  return (
    <div>
      <PayrollHeader description="Run payroll each month: compute, review, process and mark paid."
        actions={<Button onClick={() => setCreating(true)}><CalendarPlus className="h-4 w-4" /> New pay run</Button>} />

      {missingCount > 0 && (
        <Alert kind="warning" className="mb-4">
          {missingCount} employee{missingCount === 1 ? ' has' : 's have'} no salary structure and will be skipped in pay runs.{' '}
          <Link to="/payroll/structures?missing=1" className="font-medium underline">Set up salaries</Link>
        </Alert>
      )}

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Select value={status} onChange={(e) => { setStatus(e.target.value as PayRunStatus | ''); setPage(1) }} className="w-44" aria-label="Status">
            <option value="">All statuses</option>
            {(Object.keys(RUN_STATUS) as PayRunStatus[]).map((s) => <option key={s} value={s}>{RUN_STATUS[s].label}</option>)}
          </Select>
          <Select value={year} onChange={(e) => { setYear(e.target.value); setPage(1) }} className="w-32" aria-label="Year">
            <option value="">All years</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
          <span className="ml-auto text-sm text-slate-500">{runs.data ? `${runs.data.count} pay run${runs.data.count === 1 ? '' : 's'}` : ''}</span>
        </div>
      </Card>

      {runs.isPending ? <Skeleton className="h-64 w-full" /> : runs.isError ? (
        <Alert kind="error">{errorMessage(runs.error, 'Could not load pay runs')}</Alert>
      ) : !runs.data.results.length ? (
        <Card>
          <EmptyState icon={<Wallet className="h-10 w-10" />} title={filtered ? 'No pay runs match these filters' : 'No pay runs yet'}
            description={filtered ? 'Try another status or year.' : 'Set up salary structures for your employees, then create the first pay run for last month.'}
            action={filtered ? undefined : <Button onClick={() => setCreating(true)}>New pay run</Button>} />
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Period</th><th>Status</th><th className="text-right">Employees</th><th className="text-right">Gross</th><th className="text-right">Deductions</th><th className="text-right">Net pay</th><th className="text-right">Employer cost</th><th>Paid on</th><th /></tr></THead>
            <TBody>
              {runs.data.results.map((r) => (
                <tr key={r.id} className="cursor-pointer" onClick={() => navigate(`/payroll/runs/${r.id}`)}>
                  <td>
                    <p className="font-medium whitespace-nowrap">{r.period_label}</p>
                    <p className="text-xs text-slate-500">{r.computed_at ? `Computed ${fmtDateTime(r.computed_at)}` : `Created ${fmtDateTime(r.created_at)}`}</p>
                  </td>
                  <td><RunStatusBadge status={r.status} /></td>
                  <td className="text-right tabular-nums">{r.employee_count}</td>
                  <td className="text-right"><Amount value={r.total_gross} currency={r.currency} /></td>
                  <td className="text-right text-slate-600"><Amount value={r.total_deductions} currency={r.currency} /></td>
                  <td className="text-right font-semibold"><Amount value={r.total_net} currency={r.currency} /></td>
                  <td className="text-right text-slate-600"><Amount value={r.total_employer} currency={r.currency} /></td>
                  <td className="whitespace-nowrap text-slate-600">{r.payment_date ? fmtDate(r.payment_date) : '—'}</td>
                  <td className="text-right"><ChevronRight className="inline h-4 w-4 text-slate-400" /></td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={runs.data.count} onPage={setPage} />
        </>
      )}

      {creating && <NewPayRunModal onClose={() => setCreating(false)} />}
    </div>
  )
}
