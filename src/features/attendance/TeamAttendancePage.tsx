import { CalendarRange, Download, PencilLine, Timer } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { useAttendanceSummary, useTeamAttendance } from '@/api/attendance'
import { download, errorMessage } from '@/api/client'
import { useDepartmentsLite } from '@/api/leave'
import type { AttendanceRecord } from '@/api/types'
import { useCan } from '@/app/guards'
import { Badge, Button, Card, Checkbox, EmptyState, Input, PageHeader, Select, Skeleton, Stat, StatusBadge, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtTime, minutesToHours, todayISO } from '@/lib/utils'

import { ManualEntryModal } from './components/ManualEntryModal'
import { EmployeeCell, OutsideOfficeBadge, useMonth, YearMonthSelect } from './components/shared'

export default function TeamAttendancePage() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const [tab, setTab] = React.useState<'today' | 'monthly'>('today')
  return (
    <div>
      <PageHeader title="Team attendance" description={isStaff ? 'Daily status and monthly totals for your reports or the whole organisation.' : 'Daily status and monthly totals for everyone who reports to you.'}
        actions={<>
          <Button variant="secondary" onClick={() => navigate('/attendance/overtime')}><Timer className="h-4 w-4" /> Overtime</Button>
          <Button variant="secondary" onClick={() => navigate('/attendance/roster')}><CalendarRange className="h-4 w-4" /> Shift roster</Button>
        </>} />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'today', label: 'Daily status' }, { value: 'monthly', label: 'Monthly summary' }]} />
      {tab === 'today' ? <DailyTab isStaff={isStaff} /> : <MonthlyTab isStaff={isStaff} />}
    </div>
  )
}

function DailyTab({ isStaff }: { isStaff: boolean }) {
  const [date, setDate] = React.useState(todayISO())
  const [all, setAll] = React.useState(false)
  const [filter, setFilter] = React.useState('')
  const [manual, setManual] = React.useState<{ employeeId: string; record: AttendanceRecord | null } | null>(null)
  const q = useTeamAttendance(date, all && isStaff)
  const rows = (q.data?.results ?? []).filter((r) => !filter || r.status === filter)
  const counts = React.useMemo(() => {
    const c = { present: 0, absent: 0, on_leave: 0, not_marked: 0, other: 0 }
    for (const r of q.data?.results ?? []) {
      if (r.status === 'present' || r.status === 'half_day') c.present++
      else if (r.status === 'absent' || r.status === 'missing_checkout') c.absent++
      else if (r.status === 'on_leave') c.on_leave++
      else if (r.status === 'not_marked') c.not_marked++
      else c.other++
    }
    return c
  }, [q.data])

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} className="w-44" />
        {isStaff && <Checkbox label="Whole organisation" checked={all} onChange={(e) => setAll(e.target.checked)} />}
        <Select value={filter} onChange={(e) => setFilter(e.target.value)} className="w-44">
          <option value="">All statuses</option>
          {['present', 'half_day', 'absent', 'missing_checkout', 'on_leave', 'holiday', 'weekend', 'not_marked'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </Select>
        <span className="text-sm text-slate-500">{q.data?.results.length ?? 0} people</span>
      </div>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Present" value={counts.present} />
        <Stat label="Absent / incomplete" value={counts.absent} />
        <Stat label="On leave" value={counts.on_leave} />
        <Stat label="Not marked" value={counts.not_marked} hint={counts.other ? `${counts.other} on holiday / weekly off` : undefined} />
      </div>
      {q.isPending ? <Skeleton className="h-64 w-full" /> : q.isError ? <EmptyState title="Could not load" description={errorMessage(q.error)} /> : rows.length === 0 ? (
        <Card><EmptyState title="Nobody to show" description={filter ? 'No one matches this status.' : 'You have no direct reports yet.'} /></Card>
      ) : (
        <Table>
          <THead><tr><th>Employee</th><th>Status</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Late</th>{isStaff && <th />}</tr></THead>
          <TBody>
            {rows.map((r) => (
              <tr key={r.employee.id}>
                <td><EmployeeCell e={r.employee} /></td>
                <td><StatusBadge status={r.status} /></td>
                <td className="whitespace-nowrap">{fmtTime(r.record?.check_in)}<OutsideOfficeBadge rec={r.record} /></td>
                <td>{fmtTime(r.record?.check_out)}</td>
                <td>{r.record?.check_out ? minutesToHours(r.record.worked_minutes) : '—'}</td>
                <td>{r.record?.is_late ? <Badge color="bg-amber-100 text-amber-800">{r.record.late_minutes} min</Badge> : '—'}</td>
                {isStaff && <td className="text-right"><Button variant="ghost" size="sm" onClick={() => setManual({ employeeId: r.employee.id, record: r.record })}><PencilLine className="h-4 w-4" /> Edit</Button></td>}
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <ManualEntryModal open={!!manual} onClose={() => setManual(null)} employeeId={manual?.employeeId} date={date} record={manual?.record} />
    </>
  )
}

function MonthlyTab({ isStaff }: { isStaff: boolean }) {
  const { year, month, setYear, setMonth } = useMonth()
  const [dept, setDept] = React.useState('')
  const depts = useDepartmentsLite()
  const q = useAttendanceSummary({ year, month, ...(dept ? { department: dept } : {}) })
  const [exporting, setExporting] = React.useState(false)
  const exportXlsx = async () => {
    setExporting(true)
    try { await download('/reports/attendance/monthly/', `attendance_${year}_${String(month).padStart(2, '0')}.xlsx`, { export: 'xlsx', year, month, ...(dept ? { department: dept } : {}) }) } catch (err) { toast.error('Export failed', errorMessage(err)) } finally { setExporting(false) }
  }
  const rows = q.data?.results ?? []
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <YearMonthSelect year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m) }} />
        {isStaff && (
          <Select value={dept} onChange={(e) => setDept(e.target.value)} className="w-48">
            <option value="">All departments</option>
            {(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        )}
        <div className="flex-1" />
        <Button variant="secondary" onClick={exportXlsx} loading={exporting}><Download className="h-4 w-4" /> Export XLSX</Button>
      </div>
      {q.isPending ? <Skeleton className="h-64 w-full" /> : rows.length === 0 ? <Card><EmptyState title="No data" description="No employees in this scope." /></Card> : (
        <Table>
          <THead><tr><th>Employee</th><th className="text-right">Present</th><th className="text-right">Half</th><th className="text-right">Absent</th><th className="text-right">Leave</th><th className="text-right">Holiday</th><th className="text-right">Off</th><th className="text-right">Missing out</th><th className="text-right">Late</th><th className="text-right">Hours</th></tr></THead>
          <TBody>
            {rows.map((r) => (
              <tr key={r.employee.id} className="[&_td]:text-right [&_td:first-child]:text-left tabular-nums">
                <td><EmployeeCell e={r.employee} /></td>
                <td className="text-emerald-700 font-medium">{r.present}</td>
                <td>{r.half_day}</td>
                <td className={r.absent ? 'text-rose-700 font-medium' : ''}>{r.absent}</td>
                <td>{r.on_leave}</td>
                <td>{r.holiday}</td>
                <td>{r.weekend}</td>
                <td className={r.missing_checkout ? 'text-orange-700' : ''}>{r.missing_checkout}</td>
                <td className={r.late ? 'text-amber-700' : ''}>{r.late}</td>
                <td>{minutesToHours(r.worked_minutes)}</td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
    </>
  )
}
