import { CalendarRange, Download, FileUp, PencilLine, Plus, Timer } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { useAttendanceRecords } from '@/api/attendance'
import { download, errorMessage } from '@/api/client'
import { useDepartmentsLite } from '@/api/leave'
import type { AttendanceRecord } from '@/api/types'
import { useCan } from '@/app/guards'
import { Badge, Button, Card, Checkbox, EmptyState, Input, PageHeader, Pagination, SearchInput, Select, Skeleton, StatusBadge, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtTime, minutesToHours, titleCase } from '@/lib/utils'

import { ImportAttendanceModal } from './components/ImportAttendanceModal'
import { ManualEntryModal } from './components/ManualEntryModal'
import { EmployeeCell, EmployeePicker, monthRange, OutsideOfficeBadge } from './components/shared'

const PAGE = 25
const STATUSES = ['present', 'half_day', 'absent', 'missing_checkout', 'on_leave', 'holiday', 'weekend']

export default function AttendanceRecordsPage() {
  const { isStaff, isApprover } = useCan()
  const navigate = useNavigate()
  const [importOpen, setImportOpen] = React.useState(false)
  const [init] = React.useState(() => {
    const now = new Date()
    return monthRange(now.getFullYear(), now.getMonth() + 1)
  })
  const [from, setFrom] = React.useState(init.from)
  const [to, setTo] = React.useState(init.to)
  const [employee, setEmployee] = React.useState('')
  const [dept, setDept] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [late, setLate] = React.useState(false)
  const [outside, setOutside] = React.useState(false)
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [manual, setManual] = React.useState<{ open: boolean; rec?: AttendanceRecord }>({ open: false })
  const depts = useDepartmentsLite()

  const debounced = useDebounced(search)
  // back to the first page whenever a filter changes (adjusting state during render, no effect needed)
  const filterKey = JSON.stringify([from, to, employee, dept, status, late, outside, debounced])
  const [lastFilterKey, setLastFilterKey] = React.useState(filterKey)
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey)
    setPage(1)
  }

  const params = {
    page, page_size: PAGE, ordering: '-date',
    ...(from ? { date__gte: from } : {}), ...(to ? { date__lte: to } : {}),
    ...(employee ? { employee } : {}), ...(dept ? { employee__department: dept } : {}),
    ...(status ? { status } : {}), ...(late ? { is_late: true } : {}), ...(outside ? { outside_geofence: true } : {}), ...(debounced ? { search: debounced } : {}),
  }
  const q = useAttendanceRecords(params)
  const [exporting, setExporting] = React.useState(false)
  const exportXlsx = async () => {
    const d = new Date(from)
    setExporting(true)
    try { await download('/reports/attendance/monthly/', `attendance_${from.slice(0, 7)}.xlsx`, { export: 'xlsx', year: d.getFullYear(), month: d.getMonth() + 1, ...(dept ? { department: dept } : {}) }) } catch (err) { toast.error('Export failed', errorMessage(err)) } finally { setExporting(false) }
  }

  return (
    <div>
      <PageHeader title="Attendance records" description="Every attendance entry in your scope, with filters and export."
        actions={<>
          {isApprover && <Button variant="secondary" onClick={() => navigate('/attendance/overtime')}><Timer className="h-4 w-4" /> Overtime</Button>}
          {isApprover && <Button variant="secondary" onClick={() => navigate('/attendance/roster')}><CalendarRange className="h-4 w-4" /> Shift roster</Button>}
          <Button variant="secondary" onClick={exportXlsx} loading={exporting}><Download className="h-4 w-4" /> Monthly XLSX</Button>
          {isStaff && <Button variant="secondary" onClick={() => setImportOpen(true)}><FileUp className="h-4 w-4" /> Import CSV</Button>}
          {isStaff && <Button onClick={() => setManual({ open: true })}><Plus className="h-4 w-4" /> Manual entry</Button>}
        </>} />

      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <div className="flex items-center gap-2 xl:col-span-2">
            <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
            <span className="text-slate-400">–</span>
            <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <EmployeePicker value={employee} onChange={setEmployee} />
          {isStaff && (
            <Select value={dept} onChange={(e) => setDept(e.target.value)}>
              <option value="">All departments</option>
              {(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          )}
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </Select>
          <SearchInput value={search} onChange={setSearch} placeholder="Name or code" />
        </div>
        <div className="mt-3 flex items-center gap-4">
          <Checkbox label="Late arrivals only" checked={late} onChange={(e) => setLate(e.target.checked)} />
          <Checkbox label="Outside office only" checked={outside} onChange={(e) => setOutside(e.target.checked)} />
          <Button variant="link" size="sm" onClick={() => { setFrom(init.from); setTo(init.to); setEmployee(''); setDept(''); setStatus(''); setLate(false); setOutside(false); setSearch('') }}>Reset filters</Button>
          <span className="ml-auto text-sm text-slate-500">{q.data ? `${q.data.count} records` : ''}</span>
        </div>
      </Card>

      {q.isPending ? <Skeleton className="h-80 w-full" /> : q.isError ? <Card><EmptyState title="Could not load records" description={errorMessage(q.error)} /></Card> : !q.data.results.length ? (
        <Card><EmptyState title="No records match" description="Try widening the date range or clearing filters." /></Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Date</th><th>Employee</th><th>Status</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Late</th><th>Source</th><th>Note</th>{isStaff && <th />}</tr></THead>
            <TBody>
              {q.data.results.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{fmtDate(r.date, 'EEE, dd MMM yyyy')}</td>
                  <td><EmployeeCell e={r.employee_detail} /></td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="whitespace-nowrap">{fmtTime(r.check_in)}<OutsideOfficeBadge rec={r} /></td>
                  <td>{fmtTime(r.check_out)}</td>
                  <td>{r.check_out ? minutesToHours(r.worked_minutes) : '—'}</td>
                  <td>{r.is_late ? <Badge color="bg-amber-100 text-amber-800">{r.late_minutes} min</Badge> : '—'}</td>
                  <td className="text-xs text-slate-500">{titleCase(r.source)}</td>
                  <td className="max-w-[200px] truncate text-xs text-slate-500" title={r.note}>{r.note}</td>
                  {isStaff && <td className="text-right"><Button variant="ghost" size="sm" onClick={() => setManual({ open: true, rec: r })} aria-label="Edit"><PencilLine className="h-4 w-4" /></Button></td>}
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}
      {isStaff && importOpen && <ImportAttendanceModal onClose={() => setImportOpen(false)} />}
      <ManualEntryModal open={manual.open} onClose={() => setManual({ open: false })} employeeId={manual.rec?.employee} date={manual.rec?.date} record={manual.rec} />
    </div>
  )
}

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}
