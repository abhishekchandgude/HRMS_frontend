import { format } from 'date-fns'
import { CalendarDays, ChevronRight, ClipboardList, Clock, Hourglass, KeyRound, LogIn, LogOut, MapPin, UserCheck, UserPlus, Users } from 'lucide-react'
import type * as React from 'react'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { announceCheck } from '@/api/attendance'
import { useCheckIn, useCheckOut, useDashboard } from '@/api/dashboard'
import { errorMessage } from '@/api/client'
import type { DashboardSummary, LeaveBalance, LeaveRequest } from '@/api/types'
import { Avatar, Badge, Button, Card, CardBody, CardHeader, EmptyState, Skeleton, StatusBadge } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate, fmtTime, titleCase } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

/* Validated categorical slots (dataviz reference palette, light mode). */
const SERIES = { present: '#257de0', absent: '#f47230', on_leave: '#00b894' }
const TEXT_SECONDARY = '#666666'

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const { data, isPending, isError, error } = useDashboard()
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  if (isPending) return <DashboardSkeleton />
  if (isError) {
    return <EmptyState title="Could not load dashboard" description={errorMessage(error)} />
  }
  const d = data
  const isApprover = !!d.pending_approvals
  const isStaff = !!d.org

  return (
    <div className="space-y-6">
      <div>
        <h1>
          {greeting}, {user?.first_name || user?.full_name}
        </h1>
        <p className="text-sm text-slate-500 mt-1">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
      </div>

      {isStaff && d.org && <OrgTiles org={d.org} />}

      {isApprover && d.pending_approvals && d.team_today && (
        <KpiGroup title="Your team today" cols="grid-cols-2 xl:grid-cols-4">
          <Kpi to="/approvals" tone="amber" icon={CalendarDays} label="Pending leave" value={d.pending_approvals.leave}
            hint={d.pending_approvals.leave ? 'Awaiting your decision' : 'All caught up'} attention={d.pending_approvals.leave > 0} />
          <Kpi to="/attendance/regularizations" tone="violet" icon={ClipboardList} label="Regularizations" value={d.pending_approvals.regularization}
            hint={d.pending_approvals.regularization ? 'Attendance corrections to review' : 'All caught up'} attention={d.pending_approvals.regularization > 0} />
          <Kpi tone="emerald" icon={UserCheck} label="Present" value={d.team_today.present} suffix={`of ${d.team_today.total}`}
            hint={`${d.team_today.not_marked} not marked yet`} />
          <Kpi tone="sky" icon={Clock} label="On leave" value={d.team_today.on_leave} suffix={`· ${d.team_today.absent} absent`} hint="Today" />
        </KpiGroup>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {isStaff && d.attendance_trend && <TrendChart trend={d.attendance_trend} />}
          {isApprover && d.pending_leave_preview && <PendingLeaveCard items={d.pending_leave_preview} total={d.pending_approvals?.leave ?? 0} />}
          {d.leave_balances && <LeaveBalances balances={d.leave_balances} />}
          {d.my_recent_leave && <RecentLeave items={d.my_recent_leave} />}
        </div>
        <div className="space-y-6">
          {d.attendance_today && <CheckInCard att={d.attendance_today} />}
          {isStaff && d.org && <DepartmentChart rows={d.org.by_department} />}
          {isApprover && d.on_leave_today && d.on_leave_today.length > 0 && (
            <Card>
              <CardHeader title="On leave today" />
              <CardBody className="flex flex-wrap gap-3">
                {d.on_leave_today.map((e) => (
                  <Link key={e.id} to={`/employees/${e.id}`} className="flex items-center gap-2 text-sm hover:underline">
                    <Avatar name={e.full_name} src={e.avatar} size="sm" />
                    {e.full_name}
                  </Link>
                ))}
              </CardBody>
            </Card>
          )}
          <Holidays items={d.upcoming_holidays} />
          {isStaff && d.new_joiners && d.new_joiners.length > 0 && (
            <Card>
              <CardHeader title="New joiners" description="Last 30 days" />
              <ul className="divide-y divide-slate-100">
                {d.new_joiners.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-5 py-2.5">
                    <Avatar name={e.full_name} src={e.avatar} size="sm" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/employees/${e.id}`} className="block truncate text-sm font-medium hover:underline">{e.full_name}</Link>
                      <p className="truncate text-xs text-slate-500">{e.designation_title ?? e.department_name ?? e.employee_code}</p>
                    </div>
                    <UserPlus className="h-4 w-4 text-slate-300" />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ pieces */

function OrgTiles({ org }: { org: NonNullable<DashboardSummary['org']> }) {
  return (
    <KpiGroup title="Organisation" cols="grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
      <Kpi to="/employees" tone="indigo" icon={Users} label="Headcount" value={org.headcount} hint="Active employees" />
      <Kpi to="/employees?status=probation" tone="amber" icon={Hourglass} label="On probation" value={org.on_probation} hint="Not yet confirmed" />
      <Kpi to="/employees?status=notice" tone="rose" icon={LogOut} label="On notice" value={org.on_notice} hint="Serving notice period" />
      <Kpi tone="emerald" icon={UserPlus} label="Joined this month" value={org.joined_this_month} hint={`${org.exited_this_month} exited this month`} />
      <Kpi to="/employees" tone="slate" icon={KeyRound} label="Without login" value={org.without_login}
        hint={org.without_login ? 'Invite them to HRMS' : 'Everyone can sign in'} attention={org.without_login > 0} />
    </KpiGroup>
  )
}

const TONES = {
  indigo: 'bg-primary-50 text-primary-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  sky: 'bg-sky-50 text-sky-600',
  violet: 'bg-violet-50 text-violet-600',
  slate: 'bg-slate-100 text-slate-600',
} as const

/** One card holding several KPIs, split by hairlines that stay correct however the grid wraps. */
function KpiGroup({ title, cols, children }: { title: string; cols: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2.5 text-[13px] font-medium text-slate-500">{title}</h2>
      <Card className={cn('grid overflow-hidden', cols)}>{children}</Card>
    </section>
  )
}

function Kpi({ label, value, suffix, hint, icon: Icon, tone, to, attention }: {
  label: string
  value: number
  suffix?: string
  hint?: string
  icon: React.ComponentType<{ className?: string }>
  tone: keyof typeof TONES
  to?: string
  attention?: boolean
}) {
  const body = (
    <>
      <div className="flex items-center gap-2.5">
        <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md', TONES[tone])}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="truncate text-[13px] font-medium text-slate-600">{label}</span>
        {to && <ChevronRight className="ml-auto h-4 w-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-slate-400" />}
      </div>
      <p className="mt-3 flex items-baseline gap-1.5 tabular-nums">
        <span className="text-[1.75rem] font-semibold leading-none tracking-tight text-slate-900">{value}</span>
        {suffix && <span className="text-sm font-medium text-slate-400">{suffix}</span>}
      </p>
      {hint && (
        <p className={cn('mt-2 flex items-center gap-1.5 truncate text-xs', attention ? 'font-medium text-amber-700' : 'text-slate-500')}>
          {attention && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />}
          {hint}
        </p>
      )}
    </>
  )
  // -ml-px/-mt-px tuck the outer borders under the card edge, so only the inner hairlines show
  const cell = '-ml-px -mt-px border-l border-t border-slate-100 bg-white px-5 py-4'
  return to ? (
    <Link to={to} className={cn(cell, 'group transition-colors hover:bg-slate-50/80 focus-visible:bg-slate-50 focus-visible:outline-none')}>{body}</Link>
  ) : (
    <div className={cell}>{body}</div>
  )
}

function CheckInCard({ att }: { att: NonNullable<DashboardSummary['attendance_today']> }) {
  const checkIn = useCheckIn()
  const checkOut = useCheckOut()
  const run = async (m: typeof checkIn, label: string, out = false) => {
    try {
      announceCheck(await m.mutateAsync({ geofence: att.geofence }), label, out)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }
  return (
    <Card>
      <CardHeader title="Today's attendance" action={<StatusBadge status={att.status ?? (att.check_in ? 'present' : 'not_marked')} />} />
      <CardBody className="space-y-4">
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-xs text-slate-500">Check-in</p>
            <p className="font-medium">{fmtTime(att.check_in)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Check-out</p>
            <p className="font-medium">{fmtTime(att.check_out)}</p>
          </div>
        </div>
        {att.can_check_in && (
          <Button className="w-full" onClick={() => run(checkIn, 'Checked in. Have a productive day!')} loading={checkIn.isPending}>
            <LogIn className="h-4 w-4" /> Check in
          </Button>
        )}
        {att.can_check_out && (
          <Button className="w-full" variant="secondary" onClick={() => run(checkOut, 'Checked out. See you tomorrow!', true)} loading={checkOut.isPending}>
            <LogOut className="h-4 w-4" /> Check out
          </Button>
        )}
        {!att.can_check_in && !att.can_check_out && (
          <p className="text-center text-xs text-slate-500">You are done for today.</p>
        )}
        {att.geofence && att.geofence !== 'off' && (att.can_check_in || att.can_check_out) && <GeofenceHint mode={att.geofence} />}
        <Link to="/attendance" className="block text-center text-xs text-primary-600 hover:underline">View my attendance</Link>
      </CardBody>
    </Card>
  )
}

function GeofenceHint({ mode }: { mode: 'warn' | 'enforce' }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-slate-500">
      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      {mode === 'enforce' ? 'Your location is checked: you can only check in or out at the office.' : 'Your location is recorded when you check in or out.'}
    </p>
  )
}

function LeaveBalances({ balances }: { balances: LeaveBalance[] }) {
  return (
    <Card>
      <CardHeader title="Leave balances" action={<Link to="/leave" className="text-xs text-primary-600 hover:underline">Apply for leave</Link>} />
      <CardBody>
        {balances.length === 0 ? (
          <p className="text-sm text-slate-500">No leave types configured yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {balances.map((b) => (
              <div key={b.id} className="rounded-md border border-slate-200 p-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.leave_type_detail.color }} aria-hidden />
                  <p className="truncate text-sm font-medium">{b.leave_type_detail.name}</p>
                </div>
                <p className="mt-2 text-2xl font-semibold">{Number(b.available).toFixed(1)}</p>
                <p className="text-xs text-slate-500">
                  available · {Number(b.used).toFixed(1)} used{Number(b.pending) > 0 ? ` · ${Number(b.pending).toFixed(1)} pending` : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  )
}

function LeaveRow({ r, showEmployee }: { r: LeaveRequest; showEmployee?: boolean }) {
  return (
    <li className="flex items-center gap-3 px-5 py-2.5">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.leave_type_color }} aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          {showEmployee ? `${r.employee_detail.full_name} · ` : ''}
          {r.leave_type_name}
        </p>
        <p className="text-xs text-slate-500">
          {fmtDate(r.start_date)}{r.start_date !== r.end_date ? ` → ${fmtDate(r.end_date)}` : ''} · {Number(r.days)} day{Number(r.days) === 1 ? '' : 's'}
        </p>
      </div>
      <StatusBadge status={r.status} />
    </li>
  )
}

function RecentLeave({ items }: { items: LeaveRequest[] }) {
  return (
    <Card>
      <CardHeader title="My recent leave" action={<Link to="/leave" className="text-xs text-primary-600 hover:underline">View all</Link>} />
      {items.length === 0 ? (
        <CardBody><p className="text-sm text-slate-500">You have not applied for leave yet.</p></CardBody>
      ) : (
        <ul className="divide-y divide-slate-100">{items.map((r) => <LeaveRow key={r.id} r={r} />)}</ul>
      )}
    </Card>
  )
}

function PendingLeaveCard({ items, total }: { items: LeaveRequest[]; total: number }) {
  return (
    <Card>
      <CardHeader title="Leave awaiting approval" description={total ? `${total} pending` : undefined} action={<Link to="/approvals" className="text-xs text-primary-600 hover:underline">Open approvals</Link>} />
      {items.length === 0 ? (
        <CardBody><p className="text-sm text-slate-500">Nothing waiting on you.</p></CardBody>
      ) : (
        <ul className="divide-y divide-slate-100">{items.map((r) => <LeaveRow key={r.id} r={r} showEmployee />)}</ul>
      )}
    </Card>
  )
}

function Holidays({ items }: { items: DashboardSummary['upcoming_holidays'] }) {
  return (
    <Card>
      <CardHeader title="Upcoming holidays" />
      {items.length === 0 ? (
        <CardBody><p className="text-sm text-slate-500">No holidays in the next 60 days.</p></CardBody>
      ) : (
        <ul className="divide-y divide-slate-100">
          {items.map((h) => (
            <li key={`${h.name}-${h.date}`} className="flex items-center justify-between px-5 py-2.5 text-sm">
              <div>
                <p className="font-medium">{h.name}</p>
                <p className="text-xs text-slate-500">{fmtDate(h.date, 'EEE, dd MMM')}</p>
              </div>
              {h.is_optional && <Badge>Optional</Badge>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function TrendChart({ trend }: { trend: NonNullable<DashboardSummary['attendance_trend']> }) {
  const rows = trend.map((t) => ({ ...t, label: fmtDate(t.date, 'EEE dd') }))
  const empty = rows.every((r) => r.present + r.absent + r.on_leave === 0)
  return (
    <Card>
      <CardHeader title="Attendance, last 7 days" description="Present, absent and on-leave counts per day" />
      <CardBody>
        {empty ? (
          <p className="text-sm text-slate-500">No attendance recorded in the last 7 days.</p>
        ) : (
          <div className="h-64" role="img" aria-label="Bar chart of daily present, absent and on leave counts for the last seven days">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} barGap={2} barCategoryGap="25%">
                <CartesianGrid vertical={false} stroke="#eef2f7" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: TEXT_SECONDARY }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} tick={{ fontSize: 11, fill: TEXT_SECONDARY }} />
                <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ fontSize: 12, borderRadius: 6 }} formatter={(v, name) => [v, titleCase(String(name))]} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} formatter={(v) => titleCase(String(v))} />
                <Bar dataKey="present" fill={SERIES.present} radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="absent" fill={SERIES.absent} radius={[4, 4, 0, 0]} maxBarSize={28} />
                <Bar dataKey="on_leave" fill={SERIES.on_leave} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
        <details className="mt-3">
          <summary className="cursor-pointer text-xs text-slate-500">Show as table</summary>
          <table className="mt-2 w-full text-xs">
            <thead className="text-left text-slate-500"><tr><th className="py-1">Day</th><th>Present</th><th>Absent</th><th>On leave</th></tr></thead>
            <tbody>{rows.map((r) => <tr key={r.date} className="border-t border-slate-100"><td className="py-1">{r.label}</td><td>{r.present}</td><td>{r.absent}</td><td>{r.on_leave}</td></tr>)}</tbody>
          </table>
        </details>
      </CardBody>
    </Card>
  )
}

function DepartmentChart({ rows }: { rows: NonNullable<DashboardSummary['org']>['by_department'] }) {
  const data = rows.map((r) => ({ name: r.department__name ?? 'Unassigned', n: r.n }))
  return (
    <Card>
      <CardHeader title="Headcount by department" />
      <CardBody>
        {data.length === 0 ? (
          <p className="text-sm text-slate-500">No departments yet.</p>
        ) : (
          <div style={{ height: Math.max(120, data.length * 34) }} role="img" aria-label="Horizontal bar chart of employees per department">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} layout="vertical" margin={{ left: 4, right: 32 }}>
                <XAxis type="number" hide allowDecimals={false} />
                <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: TEXT_SECONDARY }} />
                <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ fontSize: 12, borderRadius: 6 }} formatter={(v) => [v, 'Employees']} />
                <Bar dataKey="n" fill="#257de0" radius={[0, 4, 4, 0]} maxBarSize={18} label={{ position: 'right', fontSize: 11, fill: '#191919' }} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardBody>
    </Card>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="space-y-2"><Skeleton className="h-7 w-64" /><Skeleton className="h-4 w-40" /></div>
      <Skeleton className="h-[7.5rem] rounded-xl" />
      <Skeleton className="h-[7.5rem] rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2"><Skeleton className="h-72" /><Skeleton className="h-40" /></div>
        <div className="space-y-6"><Skeleton className="h-48" /><Skeleton className="h-40" /></div>
      </div>
    </div>
  )
}
