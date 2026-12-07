import { addDays, format, parseISO } from 'date-fns'
import { AlertTriangle, CalendarClock, CalendarRange, ChevronLeft, ChevronRight, Clock, LogIn, LogOut, MapPin, Users } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { announceCheck, fmtDistance, useCheckIn, useCheckOut, useDecideRegularization, useMyAttendance, useMyWeek, useRegularizations, useToday, type WeekDay } from '@/api/attendance'
import { errorMessage } from '@/api/client'
import type { Regularization } from '@/api/types'
import { useCan } from '@/app/guards'
import { Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, PageHeader, Skeleton, Stat, StatusBadge, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate, fmtDateTime, fmtTime, minutesToHours, titleCase } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { AttendanceCalendar } from './components/AttendanceCalendar'
import { RegularizationModal } from './components/RegularizationModal'
import { MonthNav, useMonth } from './components/shared'

function useClock() {
  const [now, setNow] = React.useState(() => new Date())
  React.useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

export default function MyAttendancePage() {
  const { isApprover, isStaff } = useCan()
  const navigate = useNavigate()
  const employeeId = useAuthStore((s) => s.employeeId)
  const today = useToday()
  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const now = useClock()
  const { year, month, prev, next, today: goToday } = useMonth()
  const mine = useMyAttendance(year, month)
  const [regOpen, setRegOpen] = React.useState(false)
  const [regDate, setRegDate] = React.useState<string | undefined>()

  const t = today.data
  const rec = t?.record
  const act = async (fn: typeof checkIn, ok: string, out = false) => {
    try {
      announceCheck(await fn.mutateAsync({ geofence: t?.geofence }), ok, out)
    } catch (err) {
      toast.error('Attendance', errorMessage(err))
    }
  }
  const elapsed = rec?.check_in && !rec.check_out ? Math.max(0, Math.floor((now.getTime() - new Date(rec.check_in).getTime()) / 60000)) : null

  return (
    <div>
      <PageHeader
        title="Attendance"
        description="Mark your attendance and review your monthly record."
        actions={
          <>
            {isApprover && <Button variant="secondary"><Link to="/attendance/team" className="flex items-center gap-2"><Users className="h-4 w-4" /> Team</Link></Button>}
            {(isStaff || isApprover) && <Button variant="secondary"><Link to="/attendance/records">All records</Link></Button>}
            {isApprover && <Button variant="secondary" onClick={() => navigate('/attendance/roster')}><CalendarRange className="h-4 w-4" /> Shift roster</Button>}
            <Button variant="secondary" onClick={() => { setRegDate(undefined); setRegOpen(true) }}><CalendarClock className="h-4 w-4" /> Request regularization</Button>
          </>
        }
      />

      {/* Hero */}
      <Card className="mb-6 overflow-hidden">
        <div className="grid gap-6 p-6 md:grid-cols-[1fr_auto] md:items-center">
          <div>
            <p className="text-sm text-slate-500">{now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
            <p className="mt-1 text-4xl font-semibold tabular-nums tracking-tight">{now.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</p>
            {today.isPending ? (
              <Skeleton className="mt-3 h-4 w-48" />
            ) : (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-600">
                {t?.shift ? <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" /> {t.shift.name} · {t.shift.start_time.slice(0, 5)}–{t.shift.end_time.slice(0, 5)}</span> : <span>No shift assigned</span>}
                {t?.day_type && <Badge color={t.day_type === 'holiday' ? 'bg-violet-100 text-violet-800' : 'bg-slate-100 text-slate-600'}>{titleCase(t.day_type)}</Badge>}
                {rec && <StatusBadge status={rec.status} />}
                {rec?.is_late && <Badge color="bg-amber-100 text-amber-800">Late by {rec.late_minutes} min</Badge>}
                {rec?.outside_geofence && <Badge color="bg-orange-100 text-orange-800">Outside office{rec.check_in_distance_m != null ? ` · ${fmtDistance(rec.check_in_distance_m)}` : ''}</Badge>}
              </div>
            )}
            {rec && (
              <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
                <div><p className="text-xs text-slate-500">Checked in</p><p className="font-medium">{fmtTime(rec.check_in)}</p></div>
                <div><p className="text-xs text-slate-500">Checked out</p><p className="font-medium">{fmtTime(rec.check_out)}</p></div>
                <div><p className="text-xs text-slate-500">Worked</p><p className="font-medium">{rec.check_out ? minutesToHours(rec.worked_minutes) : elapsed !== null ? `${minutesToHours(elapsed)} so far` : '—'}</p></div>
              </div>
            )}
          </div>
          <div className="flex flex-col items-stretch gap-2 md:w-56">
            {t?.can_check_in && !rec?.check_in && (
              <Button size="lg" className="h-14 text-base" onClick={() => act(checkIn, 'Checked in. Have a productive day!')} loading={checkIn.isPending} disabled={today.isPending}><LogIn className="h-5 w-5" /> Check in</Button>
            )}
            {t?.can_check_out && (
              <Button size="lg" variant="danger" className="h-14 text-base" onClick={() => act(checkOut, 'Checked out. See you tomorrow!', true)} loading={checkOut.isPending}><LogOut className="h-5 w-5" /> Check out</Button>
            )}
            {t && !t.can_check_in && !t.can_check_out && <div className="rounded-md bg-emerald-50 p-3 text-center text-sm text-emerald-800">You're done for today.</div>}
            {!employeeId && !today.isPending && <div className="rounded-md bg-amber-50 p-3 text-xs text-amber-800">No employee profile is linked to your account.</div>}
            {t?.geofence && t.geofence !== 'off' && (t.can_check_in || t.can_check_out) && (
              <p className="flex items-start gap-1.5 text-xs text-slate-500">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                {t.geofence === 'enforce' ? 'Allow location access: you can only check in or out at the office.' : 'Your location is recorded when you check in or out.'}
              </p>
            )}
          </div>
        </div>
      </Card>

      <ThisWeek current={t?.week} />

      {/* Month */}
      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader title="Monthly view" action={<MonthNav year={year} month={month} onPrev={prev} onNext={next} onToday={goToday} />} />
          <CardBody>
            {mine.isPending ? <Skeleton className="h-72 w-full" /> : (
              <AttendanceCalendar year={year} month={month} records={mine.data?.results ?? []} onSelect={(d, r) => { if (!r || r.status === 'absent' || r.status === 'missing_checkout' || r.status === 'half_day') { if (d <= new Date().toISOString().slice(0, 10)) { setRegDate(d); setRegOpen(true) } } }} />
            )}
          </CardBody>
        </Card>
        <div className="grid grid-cols-2 gap-3 content-start sm:grid-cols-3 lg:grid-cols-2">
          <Stat label="Present" value={mine.data?.summary.present ?? '–'} />
          <Stat label="Half days" value={mine.data?.summary.half_day ?? '–'} />
          <Stat label="Absent" value={mine.data?.summary.absent ?? '–'} />
          <Stat label="On leave" value={mine.data?.summary.on_leave ?? '–'} />
          <Stat label="Late days" value={mine.data?.summary.late ?? '–'} />
          <Stat label="Hours worked" value={minutesToHours(mine.data?.summary.worked_minutes)} />
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader title="Records" description="Every day of the selected month." />
        {mine.isPending ? <CardBody><Skeleton className="h-40 w-full" /></CardBody> : !mine.data?.results.length ? (
          <EmptyState title="No records yet" description="Days are recorded when you check in or when the day closes." />
        ) : (
          <Table className="border-0 rounded-none">
            <THead><tr><th>Date</th><th>Status</th><th>Check-in</th><th>Check-out</th><th>Hours</th><th>Late</th><th>Source</th><th /></tr></THead>
            <TBody>
              {[...mine.data.results].sort((a, b) => b.date.localeCompare(a.date)).map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap">{fmtDate(r.date, 'EEE, dd MMM')}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{fmtTime(r.check_in)}</td>
                  <td>{fmtTime(r.check_out)}</td>
                  <td>{r.check_out ? minutesToHours(r.worked_minutes) : '—'}</td>
                  <td>{r.is_late ? <span className="text-amber-700">{r.late_minutes} min</span> : '—'}</td>
                  <td className="text-xs text-slate-500">{titleCase(r.source)}</td>
                  <td className="text-right">
                    {['absent', 'missing_checkout', 'half_day'].includes(r.status) && (
                      <Button variant="link" size="sm" onClick={() => { setRegDate(r.date); setRegOpen(true) }}>Regularize</Button>
                    )}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <MyRegularizations />
      <RegularizationModal open={regOpen} onClose={() => setRegOpen(false)} date={regDate} />
    </div>
  )
}

function MyRegularizations() {
  const q = useRegularizations({ page_size: 10, ordering: '-created_at' })
  const decide = useDecideRegularization()
  const [cancelId, setCancelId] = React.useState<string | null>(null)
  const rows: Regularization[] = q.data?.results ?? []
  return (
    <Card className="mt-6">
      <CardHeader title="My regularization requests" description="Corrections you have asked your manager to approve." />
      {q.isPending ? <CardBody><Skeleton className="h-24 w-full" /></CardBody> : rows.length === 0 ? (
        <EmptyState icon={<AlertTriangle className="h-8 w-8" />} title="No requests" description="Use “Request regularization” when a check-in or check-out was missed." />
      ) : (
        <Table className="border-0 rounded-none">
          <THead><tr><th>Date</th><th>Requested times</th><th>Reason</th><th>Status</th><th>Decision</th><th /></tr></THead>
          <TBody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDate(r.date)}</td>
                <td className="whitespace-nowrap">{fmtTime(r.requested_check_in)} – {fmtTime(r.requested_check_out)}</td>
                <td className="max-w-xs truncate" title={r.reason}>{r.reason}</td>
                <td><StatusBadge status={r.status} /></td>
                <td className="text-xs text-slate-500">{r.decided_at ? <>{r.approver_name} · {fmtDateTime(r.decided_at)}{r.decision_note && <div className="italic">“{r.decision_note}”</div>}</> : 'Awaiting manager'}</td>
                <td className="text-right">{r.status === 'pending' && <Button variant="link" size="sm" className="text-rose-600" onClick={() => setCancelId(r.id)}>Withdraw</Button>}</td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <ConfirmDialog open={!!cancelId} onClose={() => setCancelId(null)} title="Withdraw request?" description="The request will be cancelled and your manager will no longer see it." confirmLabel="Withdraw" danger loading={decide.isPending}
        onConfirm={async () => { try { await decide.mutateAsync({ id: cancelId!, action: 'cancel' }); toast.success('Request withdrawn'); setCancelId(null) } catch (err) { toast.error('Failed', errorMessage(err)) } }} />
    </Card>
  )
}

/* ---------------------------------------------------------------- my week (shift schedule) */
function ThisWeek({ current }: { current?: WeekDay[] }) {
  const [offset, setOffset] = React.useState(0)
  const base = current?.[0]?.date
  const start = base ? format(addDays(parseISO(base), offset * 7), 'yyyy-MM-dd') : ''
  const other = useMyWeek(start, offset !== 0 && !!base)
  if (!current?.length) return null
  const days = offset === 0 ? current : other.data?.days ?? []
  const label = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : offset === -1 ? 'Last week' : `Week of ${fmtDate(start, 'dd MMM')}`
  return (
    <Card className="mb-6">
      <CardHeader title={label} description="Your scheduled shift and attendance for each day."
        action={
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="icon" onClick={() => setOffset(offset - 1)} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Button>
            <Button variant="secondary" size="icon" onClick={() => setOffset(offset + 1)} aria-label="Next week"><ChevronRight className="h-4 w-4" /></Button>
            {offset !== 0 && <Button variant="ghost" size="sm" onClick={() => setOffset(0)}>This week</Button>}
          </div>
        } />
      <CardBody>
        {offset !== 0 && other.isPending ? <Skeleton className="h-28 w-full" /> : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
            {days.map((d) => <WeekDayTile key={d.date} day={d} />)}
          </div>
        )}
      </CardBody>
    </Card>
  )
}

function WeekDayTile({ day }: { day: WeekDay }) {
  const off = day.day_type === 'weekend'
  const holiday = day.day_type === 'holiday'
  return (
    <div className={cn(
      'rounded-md border p-2.5 text-xs',
      holiday ? 'border-violet-200 bg-violet-50' : off ? 'border-dashed border-slate-200 bg-slate-50 text-slate-500' : 'border-slate-200 bg-white',
      day.is_today && 'ring-2 ring-primary-400',
    )}>
      <div className="flex items-baseline justify-between gap-1">
        <span className={cn('font-semibold', day.is_today ? 'text-primary-700' : 'text-slate-700')}>{fmtDate(day.date, 'EEE')}</span>
        <span className="text-slate-500">{fmtDate(day.date, 'dd MMM')}</span>
      </div>
      <p className={cn('mt-1.5 truncate font-medium', holiday ? 'text-violet-700' : off ? 'text-slate-400' : 'text-slate-800')} title={day.holiday ?? day.shift?.name}>
        {holiday ? day.holiday ?? 'Holiday' : off ? 'Weekly off' : day.shift?.name ?? 'No shift'}
      </p>
      {!holiday && !off && day.shift && <p className="text-slate-500 tabular-nums">{day.shift.start_time.slice(0, 5)}–{day.shift.end_time.slice(0, 5)}</p>}
      {(day.status || day.check_in) && (
        <div className="mt-2 space-y-1 border-t border-slate-100 pt-1.5">
          {day.status && <StatusBadge status={day.status} />}
          {day.check_in && <p className="tabular-nums text-slate-600">{fmtTime(day.check_in)} – {fmtTime(day.check_out)}{day.worked_minutes ? ` · ${minutesToHours(day.worked_minutes)}` : ''}</p>}
          {day.is_late && <Badge color="bg-amber-100 text-amber-800">Late</Badge>}
        </div>
      )}
    </div>
  )
}
