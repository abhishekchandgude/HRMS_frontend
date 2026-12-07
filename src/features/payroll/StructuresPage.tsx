import { ChevronRight, Users } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { usePayrollSettings, useSalaryEmployees } from '@/api/payroll'
import { Alert, Button, Card, EmptyState, Pagination, SearchInput, Skeleton, StatusBadge, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { Amount, PayrollHeader } from './components/shared'
import { toNum, useDebounced } from './utils'

const PAGE = 20

/** Admin / HR: every current employee with the CTC in force today. */
export default function StructuresPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const missing = params.get('missing') === '1'
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search.trim())
  const [page, setPage] = React.useState(1)

  const settings = usePayrollSettings()
  const currency = settings.data?.currency
  const q = useSalaryEmployees({ page, page_size: PAGE, ...(debounced ? { search: debounced } : {}), ...(missing ? { missing: '1' } : {}) })
  const missingCount = useSalaryEmployees({ missing: '1', page_size: 1 })

  const setTab = (v: 'all' | 'missing') => {
    setPage(1)
    setParams(v === 'missing' ? { missing: '1' } : {}, { replace: true })
  }
  const onSearch = (v: string) => {
    setPage(1)
    setSearch(v)
  }
  const open = (employeeId: string) => navigate(`/payroll/structures/${employeeId}`)

  return (
    <div>
      <PayrollHeader description="Each employee's CTC and how it splits into monthly components." />

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Tabs value={missing ? 'missing' : 'all'} onChange={setTab} tabs={[
          { value: 'all', label: 'All employees' },
          { value: 'missing', label: 'Without a salary', count: missingCount.data?.count },
        ]} />
        <SearchInput value={search} onChange={onSearch} placeholder="Search name or employee code" className="w-full sm:w-72" />
      </div>

      {q.isPending ? <Skeleton className="h-72 w-full" /> : q.isError ? (
        <Alert kind="error">{errorMessage(q.error, 'Could not load employees')}</Alert>
      ) : !q.data.results.length ? (
        <Card>
          <EmptyState icon={<Users className="h-10 w-10" />}
            title={debounced ? 'No matching employees' : missing ? 'Everyone has a salary structure' : 'No employees yet'}
            description={debounced ? 'Try a different name or code.' : missing ? 'All current employees will be included in the next pay run.' : 'Add employees first, then set up their salaries here.'} />
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Status</th><th className="text-right">Annual CTC</th><th className="text-right">Monthly CTC</th><th>Effective from</th><th /></tr></THead>
            <TBody>
              {q.data.results.map((row) => (
                <tr key={row.employee.id} className="cursor-pointer" onClick={() => open(row.employee.id)}>
                  <td><EmployeeCell e={row.employee} /></td>
                  <td><StatusBadge status={row.employee.status} /></td>
                  <td className="text-right font-medium">{row.annual_ctc !== null ? <Amount value={row.annual_ctc} currency={currency} decimals={0} /> : <span className="text-amber-700">Not set</span>}</td>
                  <td className="text-right text-slate-600">{row.annual_ctc !== null ? <Amount value={toNum(row.annual_ctc) / 12} currency={currency} /> : '—'}</td>
                  <td className="whitespace-nowrap text-slate-600">{row.effective_from ? fmtDate(row.effective_from) : '—'}</td>
                  <td className="text-right" onClick={(e) => e.stopPropagation()}>
                    {row.structure_id
                      ? <Button size="sm" variant="ghost" onClick={() => open(row.employee.id)}>View <ChevronRight className="h-4 w-4" /></Button>
                      : <Button size="sm" variant="secondary" onClick={() => open(row.employee.id)}>Set up salary</Button>}
                  </td>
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
