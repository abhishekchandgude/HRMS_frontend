import { CalendarPlus, Download, SlidersHorizontal } from 'lucide-react'
import * as React from 'react'

import { download, errorMessage } from '@/api/client'
import { useBalances, useLeaveTypes } from '@/api/leave'
import type { LeaveBalance } from '@/api/types'
import { useCan } from '@/app/guards'
import { Button, Card, EmptyState, PageHeader, Pagination, Select, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'

import { EmployeeCell, EmployeePicker } from '@/features/attendance/components/shared'
import { AdjustBalanceModal } from './components/AdjustBalanceModal'
import { ApplyLeaveModal } from './components/ApplyLeaveModal'
import { LeaveTypeDot } from './components/LeaveRequestDetail'

const PAGE = 25

export default function LeaveBalancesPage() {
  const { isStaff } = useCan()
  const thisYear = new Date().getFullYear()
  const [year, setYear] = React.useState(thisYear)
  const [type, setType] = React.useState('')
  const [employee, setEmployee] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [adjust, setAdjust] = React.useState<LeaveBalance | null>(null)
  const [applyFor, setApplyFor] = React.useState<string | null>(null)
  const types = useLeaveTypes(false)
  React.useEffect(() => setPage(1), [year, type, employee])
  const q = useBalances({ page, page_size: PAGE, year, ordering: 'employee__first_name', ...(type ? { leave_type: type } : {}), ...(employee ? { employee } : {}) })
  const [exporting, setExporting] = React.useState(false)
  const exportXlsx = async () => {
    setExporting(true)
    try { await download('/reports/leave/summary/', `leave_balances_${year}.xlsx`, { export: 'xlsx', year }) } catch (err) { toast.error('Export failed', errorMessage(err)) } finally { setExporting(false) }
  }

  return (
    <div>
      <PageHeader title="Leave balances" description="Entitlements, usage and remaining days per employee and leave type."
        actions={<>
          <Button variant="secondary" onClick={exportXlsx} loading={exporting}><Download className="h-4 w-4" /> Export XLSX</Button>
          {isStaff && <Button onClick={() => setApplyFor('')}><CalendarPlus className="h-4 w-4" /> Apply on behalf</Button>}
        </>} />
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))}>{[thisYear - 2, thisYear - 1, thisYear, thisYear + 1].map((y) => <option key={y} value={y}>Leave year {y}</option>)}</Select>
          <Select value={type} onChange={(e) => setType(e.target.value)}><option value="">All leave types</option>{(types.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
          <EmployeePicker value={employee} onChange={setEmployee} />
          <span className="self-center text-sm text-slate-500">{q.data ? `${q.data.count} balances` : ''}</span>
        </div>
        <p className="mt-2 text-xs text-slate-500">Balances are created the first time an employee or leave type is looked at for a year; employees who never opened their leave page may not appear yet.</p>
      </Card>
      {q.isPending ? <Skeleton className="h-72 w-full" /> : !q.data?.results.length ? <Card><EmptyState title="No balances" description="Change the year or filters." /></Card> : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Leave type</th><th className="text-right">Carried</th><th className="text-right">Accrued</th><th className="text-right">Adjusted</th><th className="text-right">Used</th><th className="text-right">Pending</th><th className="text-right">Available</th>{isStaff && <th />}</tr></THead>
            <TBody>
              {q.data.results.map((b) => (
                <tr key={b.id} className="tabular-nums [&_td]:text-right [&_td:nth-child(-n+2)]:text-left">
                  <td><EmployeeCell e={b.employee_detail} /></td>
                  <td><LeaveTypeDot color={b.leave_type_detail.color} name={b.leave_type_detail.name} /></td>
                  <td>{b.opening}</td>
                  <td>{b.accrued}</td>
                  <td className={Number(b.adjusted) !== 0 ? 'text-primary-700' : ''}>{Number(b.adjusted) > 0 ? `+${b.adjusted}` : b.adjusted}</td>
                  <td>{b.used}</td>
                  <td className={Number(b.pending) > 0 ? 'text-amber-700' : ''}>{b.pending}</td>
                  <td className={`font-semibold ${Number(b.available) < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>{b.available}</td>
                  {isStaff && <td><Button size="sm" variant="ghost" onClick={() => setAdjust(b)}><SlidersHorizontal className="h-4 w-4" /> Adjust</Button></td>}
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}
      <AdjustBalanceModal bal={adjust} onClose={() => setAdjust(null)} />
      {applyFor !== null && <ApplyLeaveModal open onBehalf onClose={() => setApplyFor(null)} employeeId={applyFor || undefined} />}
    </div>
  )
}
