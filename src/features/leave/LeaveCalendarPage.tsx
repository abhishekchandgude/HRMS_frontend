import * as React from 'react'

import { useDepartmentsLite, useHolidays, useLeaveCalendar, useLeaveTypes } from '@/api/leave'
import type { LeaveRequest } from '@/api/types'
import { useCan } from '@/app/guards'
import { Card, CardBody, Checkbox, EmptyState, PageHeader, Select, Skeleton } from '@/components/ui'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { MonthNav, useMonth } from '@/features/attendance/components/shared'
import { LeaveRequestDetail, LeaveTypeDot } from './components/LeaveRequestDetail'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const pad = (n: number) => String(n).padStart(2, '0')

export default function LeaveCalendarPage() {
  const { isStaff } = useCan()
  const workWeek = useAuthStore((s) => (s.tenant?.settings?.work_week as number[] | undefined) ?? [0, 1, 2, 3, 4])
  const { year, month, prev, next, today } = useMonth()
  const [dept, setDept] = React.useState('')
  const [teamOnly, setTeamOnly] = React.useState(false)
  const [showPending, setShowPending] = React.useState(true)
  const [detail, setDetail] = React.useState<LeaveRequest | null>(null)
  const depts = useDepartmentsLite()
  const types = useLeaveTypes(false)
  const holidays = useHolidays(year)
  const q = useLeaveCalendar({ year, month, ...(dept ? { department: dept } : {}), ...(teamOnly && isStaff ? { scope: 'team' } : {}) })

  const first = new Date(year, month - 1, 1)
  const daysInMonth = new Date(year, month, 0).getDate()
  const lead = (first.getDay() + 6) % 7
  const cells: (string | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)]
  while (cells.length % 7) cells.push(null)
  const hol = new Map((holidays.data ?? []).map((h) => [h.date, h]))
  const todayStr = new Date().toISOString().slice(0, 10)
  const byDay = React.useMemo(() => {
    const m = new Map<string, LeaveRequest[]>()
    for (const r of q.data ?? []) {
      if (!showPending && r.status === 'pending') continue
      for (const d of cells) {
        if (d && d >= r.start_date && d <= r.end_date) m.set(d, [...(m.get(d) ?? []), r])
      }
    }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q.data, showPending, year, month])

  return (
    <div>
      <PageHeader title="Leave calendar" description="Who is away when. Pending requests are shown faded." actions={<MonthNav year={year} month={month} onPrev={prev} onNext={next} onToday={today} />} />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {isStaff && (
          <Select value={dept} onChange={(e) => setDept(e.target.value)} className="w-48">
            <option value="">All departments</option>
            {(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        )}
        {isStaff && <Checkbox label="My team only" checked={teamOnly} onChange={(e) => setTeamOnly(e.target.checked)} />}
        <Checkbox label="Show pending" checked={showPending} onChange={(e) => setShowPending(e.target.checked)} />
        <div className="ml-auto flex flex-wrap gap-3 text-xs text-slate-600">
          {(types.data ?? []).map((t) => <LeaveTypeDot key={t.id} color={t.color} name={t.name} />)}
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-violet-200" /> Holiday</span>
        </div>
      </div>
      <Card>
        <CardBody className="p-3">
          {q.isPending ? <Skeleton className="h-[520px] w-full" /> : (
            <>
              <div className="mb-1 grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase tracking-wide text-slate-500">{DOW.map((d) => <div key={d}>{d}</div>)}</div>
              <div className="grid grid-cols-7 gap-1">
                {cells.map((d, i) => {
                  if (!d) return <div key={i} className="min-h-[96px] rounded-md bg-slate-50/50" />
                  const dow = (new Date(d).getDay() + 6) % 7
                  const off = !workWeek.includes(dow)
                  const h = hol.get(d)
                  const items = byDay.get(d) ?? []
                  return (
                    <div key={d} className={cn('min-h-[96px] rounded-md border p-1.5', h ? 'border-violet-200 bg-violet-50' : off ? 'border-slate-100 bg-slate-50' : 'border-slate-200 bg-white', d === todayStr && 'ring-2 ring-primary-500 ring-offset-1')}>
                      <div className="flex items-center justify-between text-xs">
                        <span className={cn('font-semibold', off && !h && 'text-slate-400')}>{Number(d.slice(-2))}</span>
                        {items.length > 0 && <span className="rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600">{items.length}</span>}
                      </div>
                      {h && <p className="mt-0.5 truncate text-[10px] text-violet-800" title={h.name}>{h.name}</p>}
                      <div className="mt-1 space-y-0.5">
                        {items.slice(0, 3).map((r) => (
                          <button key={r.id} onClick={() => setDetail(r)} title={`${r.employee_detail.full_name} · ${r.leave_type_name}${r.status === 'pending' ? ' (pending)' : ''}`}
                            className={cn('block w-full truncate rounded px-1.5 py-0.5 text-left text-[11px] leading-tight text-white hover:brightness-95', r.status === 'pending' && 'opacity-50 [background-image:repeating-linear-gradient(45deg,transparent_0_3px,rgba(255,255,255,.35)_3px_6px)]')}
                            style={{ backgroundColor: r.leave_type_color }}>
                            {r.employee_detail.first_name} {r.employee_detail.last_name?.[0] ?? ''}
                          </button>
                        ))}
                        {items.length > 3 && <button onClick={() => setDetail(items[3])} className="text-[10px] text-slate-500 hover:underline">+{items.length - 3} more</button>}
                      </div>
                    </div>
                  )
                })}
              </div>
              {q.data?.length === 0 && <EmptyState title="Nobody is on leave this month" className="py-8" />}
            </>
          )}
        </CardBody>
      </Card>
      <LeaveRequestDetail req={detail} onClose={() => setDetail(null)} />
    </div>
  )
}
