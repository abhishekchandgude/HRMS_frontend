import { CalendarCheck, CalendarDays, Download, FileBarChart2, Users } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { exportReport, type ReportKey, type ReportParams, useDepartmentOptions, useDesignationOptions, useLeaveTypeOptions, useLocationOptions, useReport } from '@/api/reports'
import { Button, Card, EmptyState, FormField, Input, PageHeader, PageLoader, Select, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, todayISO } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

interface ReportDef {
  key: ReportKey
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
  filters: ('month' | 'date' | 'year' | 'department' | 'location' | 'designation' | 'status' | 'leave_status' | 'leave_type' | 'range' | 'include_exited')[]
}

const REPORTS: ReportDef[] = [
  { key: 'headcount', title: 'Headcount', description: 'Employees by department, status, type and location.', icon: Users, filters: ['department', 'location', 'include_exited'] },
  { key: 'employees', title: 'Employee directory', description: 'Full roster with department, designation, manager and status.', icon: Users, filters: ['department', 'location', 'designation', 'status', 'include_exited'] },
  { key: 'attendance-monthly', title: 'Monthly attendance', description: 'Present, absent, leave, late days and hours per employee.', icon: CalendarCheck, filters: ['month', 'department', 'location'] },
  { key: 'attendance-daily', title: 'Daily attendance', description: 'Who was in on a given day, with check-in/out times.', icon: CalendarCheck, filters: ['date', 'department', 'location'] },
  { key: 'leave-summary', title: 'Leave balances', description: 'Opening, accrued, used, pending and available by leave type.', icon: CalendarDays, filters: ['year', 'department'] },
  { key: 'leave-requests', title: 'Leave requests', description: 'All requests in a period with status and approver.', icon: CalendarDays, filters: ['range', 'leave_status', 'leave_type', 'department'] },
]

const now = new Date()
const defaultFilters = {
  year: String(now.getFullYear()),
  month: String(now.getMonth() + 1),
  date: todayISO(),
  from: '',
  to: '',
  department: '',
  location: '',
  designation: '',
  status: '',
  leave_status: '',
  leave_type: '',
  include_exited: false,
}
type Filters = typeof defaultFilters

export default function ReportsPage() {
  const [active, setActive] = React.useState<ReportKey>('headcount')
  const [f, setF] = React.useState<Filters>(defaultFilters)
  const def = REPORTS.find((r) => r.key === active)!
  const params = buildParams(def, f)
  const { data, isPending, isError, error } = useReport(active, params)
  const [exporting, setExporting] = React.useState(false)
  const role = useAuthStore((s) => s.tenant?.role)

  const onExport = async () => {
    setExporting(true)
    try {
      await exportReport(active, params)
    } catch (err) {
      toast.error(errorMessage(err, 'Export failed'))
    } finally {
      setExporting(false)
    }
  }

  return (
    <div>
      <PageHeader title="Reports" description={role === 'manager' ? 'Reports are limited to your direct reports.' : 'Organisation-wide reports. Export any report to Excel.'} />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <button
            key={r.key}
            onClick={() => setActive(r.key)}
            className={cn('flex items-start gap-3 rounded-lg border bg-white p-4 text-left shadow-sm transition-colors hover:border-primary-300', active === r.key ? 'border-primary-500 ring-1 ring-primary-500' : 'border-slate-200')}
            aria-pressed={active === r.key}
          >
            <div className={cn('rounded-md p-2', active === r.key ? 'bg-primary-600 text-white' : 'bg-primary-50 text-primary-600')}><r.icon className="h-4 w-4" /></div>
            <div>
              <p className="text-sm font-medium">{r.title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{r.description}</p>
            </div>
          </button>
        ))}
      </div>

      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3 px-5 py-4">
          <FilterBar def={def} f={f} setF={setF} />
          <div className="ml-auto flex gap-2">
            <Button variant="secondary" onClick={() => setF(defaultFilters)}>Reset</Button>
            <Button onClick={onExport} loading={exporting} disabled={!data || data.rows.length === 0}>
              <Download className="h-4 w-4" /> Export XLSX
            </Button>
          </div>
        </div>
      </Card>

      {isPending ? (
        <PageLoader />
      ) : isError ? (
        <EmptyState title="Could not load report" description={errorMessage(error)} />
      ) : data.rows.length === 0 ? (
        <Card><EmptyState icon={<FileBarChart2 className="h-10 w-10" />} title="No data" description="Nothing matches the selected filters." /></Card>
      ) : (
        <>
          <p className="mb-2 text-xs text-slate-500">{data.rows.length} row{data.rows.length === 1 ? '' : 's'}{typeof data.total === 'number' && data.total !== data.rows.length ? ` · total ${data.total}` : ''}</p>
          <Table>
            <THead><tr>{data.headers.map((h) => <th key={h}>{h}</th>)}</tr></THead>
            <TBody>
              {data.rows.map((row, i) => (
                <tr key={i}>
                  {row.map((cell, j) => (
                    <td key={j} className={cn('whitespace-nowrap', typeof cell === 'number' && 'tabular-nums text-right')}>{cell === '' || cell === null ? '—' : String(cell)}</td>
                  ))}
                </tr>
              ))}
            </TBody>
          </Table>
        </>
      )}
    </div>
  )
}

function buildParams(def: ReportDef, f: Filters): ReportParams {
  const p: ReportParams = {}
  for (const k of def.filters) {
    switch (k) {
      case 'month': p.year = f.year; p.month = f.month; break
      case 'year': p.year = f.year; break
      case 'date': p.date = f.date; break
      case 'range': if (f.from) p.from = f.from; if (f.to) p.to = f.to; break
      case 'department': if (f.department) p.department = f.department; break
      case 'location': if (f.location) p.location = f.location; break
      case 'designation': if (f.designation) p.designation = f.designation; break
      case 'status': if (f.status) p.status = f.status; break
      case 'leave_status': if (f.leave_status) p.status = f.leave_status; break
      case 'leave_type': if (f.leave_type) p.leave_type = f.leave_type; break
      case 'include_exited': if (f.include_exited) p.include_exited = 1; break
    }
  }
  return p
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

function FilterBar({ def, f, setF }: { def: ReportDef; f: Filters; setF: React.Dispatch<React.SetStateAction<Filters>>; }) {
  const depts = useDepartmentOptions()
  const locs = useLocationOptions()
  const desigs = useDesignationOptions()
  const types = useLeaveTypeOptions()
  const set = (k: keyof Filters, v: string | boolean) => setF((s) => ({ ...s, [k]: v }))
  const years = Array.from({ length: 5 }, (_, i) => String(now.getFullYear() - i))
  const has = (k: ReportDef['filters'][number]) => def.filters.includes(k)
  return (
    <>
      {(has('month') || has('year')) && (
        <FormField label="Year" className="w-28">
          <Select value={f.year} onChange={(e) => set('year', e.target.value)}>{years.map((y) => <option key={y}>{y}</option>)}</Select>
        </FormField>
      )}
      {has('month') && (
        <FormField label="Month" className="w-36">
          <Select value={f.month} onChange={(e) => set('month', e.target.value)}>{MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}</Select>
        </FormField>
      )}
      {has('date') && (
        <FormField label="Date" className="w-40"><Input type="date" value={f.date} onChange={(e) => set('date', e.target.value)} /></FormField>
      )}
      {has('range') && (
        <>
          <FormField label="From" className="w-40"><Input type="date" value={f.from} onChange={(e) => set('from', e.target.value)} /></FormField>
          <FormField label="To" className="w-40"><Input type="date" value={f.to} onChange={(e) => set('to', e.target.value)} /></FormField>
        </>
      )}
      {has('department') && (
        <FormField label="Department" className="w-44">
          <Select value={f.department} onChange={(e) => set('department', e.target.value)}>
            <option value="">All</option>
            {depts.data?.results.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </FormField>
      )}
      {has('location') && (
        <FormField label="Location" className="w-40">
          <Select value={f.location} onChange={(e) => set('location', e.target.value)}>
            <option value="">All</option>
            {locs.data?.results.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        </FormField>
      )}
      {has('designation') && (
        <FormField label="Designation" className="w-44">
          <Select value={f.designation} onChange={(e) => set('designation', e.target.value)}>
            <option value="">All</option>
            {desigs.data?.results.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
          </Select>
        </FormField>
      )}
      {has('status') && (
        <FormField label="Status" className="w-36">
          <Select value={f.status} onChange={(e) => set('status', e.target.value)}>
            <option value="">All</option>
            {['active', 'probation', 'notice', 'exited'].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </FormField>
      )}
      {has('leave_status') && (
        <FormField label="Status" className="w-36">
          <Select value={f.leave_status} onChange={(e) => set('leave_status', e.target.value)}>
            <option value="">All</option>
            {['pending', 'approved', 'rejected', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
          </Select>
        </FormField>
      )}
      {has('leave_type') && (
        <FormField label="Leave type" className="w-44">
          <Select value={f.leave_type} onChange={(e) => set('leave_type', e.target.value)}>
            <option value="">All</option>
            {types.data?.results.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </FormField>
      )}
      {has('include_exited') && (
        <label className="flex h-9 items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-4 w-4 rounded border-slate-300" checked={f.include_exited} onChange={(e) => set('include_exited', e.target.checked)} />
          Include exited
        </label>
      )}
    </>
  )
}
