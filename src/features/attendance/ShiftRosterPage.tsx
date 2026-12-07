import { addDays, format, parseISO } from 'date-fns'
import { CalendarRange, ChevronLeft, ChevronRight, Copy, Eraser, Users } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { type RosterDay, type RosterRow, type RosterShift, useAssignShift, useClearRoster, useCopyWeek, useRoster } from '@/api/attendance'
import { errorMessage, fieldErrors } from '@/api/client'
import { useDepartmentsLite } from '@/api/leave'
import { useLocations } from '@/api/organization'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, Checkbox, ConfirmDialog, EmptyState, FormField, Input, Modal, PageHeader, SearchInput, Select, Skeleton } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell } from './components/shared'

const ISO = 'yyyy-MM-dd'
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** First day of the week containing `d`; weekStart uses the API convention 0=Mon..6=Sun. */
function startOfWeek(d: Date, weekStart: number) {
  const weekday = (d.getDay() + 6) % 7
  return addDays(d, -((weekday - weekStart + 7) % 7))
}

const hhmm = (t?: string | null) => (t ? t.slice(0, 5) : '')

const KIND_STYLES: Record<RosterDay['kind'], string> = {
  rostered: 'border-primary-200 bg-primary-50 text-primary-800',
  regular: 'border-slate-200 bg-white text-slate-700',
  weekly_off: 'border-dashed border-slate-200 bg-slate-50 text-slate-400',
  holiday: 'border-violet-200 bg-violet-50 text-violet-700',
}

type ActionState = { mode: 'assign' | 'clear'; employees: string[]; from: string; to: string; shift?: string } | null

export default function ShiftRosterPage() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const weekStart = Number(useAuthStore((s) => s.tenant?.settings?.week_start) ?? 0) % 7
  const [start, setStart] = React.useState(() => format(startOfWeek(new Date(), weekStart), ISO))
  const [dept, setDept] = React.useState('')
  const [location, setLocation] = React.useState('')
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [action, setAction] = React.useState<ActionState>(null)
  const [copyOpen, setCopyOpen] = React.useState(false)

  const depts = useDepartmentsLite()
  const locations = useLocations()
  const q = useRoster({ start, ...(dept ? { department: dept } : {}), ...(location ? { location } : {}), ...(debounced ? { search: debounced } : {}) })
  const copyWeek = useCopyWeek()

  const end = format(addDays(parseISO(start), 6), ISO)
  const rows = React.useMemo(() => q.data?.results ?? [], [q.data])
  const shifts = React.useMemo(() => q.data?.shifts ?? [], [q.data])
  const dates = q.data?.dates ?? Array.from({ length: 7 }, (_, i) => format(addDays(parseISO(start), i), ISO))
  const canEdit = !!q.data?.can_edit
  const chosen = rows.filter((r) => selected.has(r.employee.id)).map((r) => r.employee.id)
  const allChosen = rows.length > 0 && chosen.length === rows.length

  const shiftWeek = (days: number) => setStart(format(addDays(parseISO(start), days), ISO))
  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s)
    if (n.has(id)) n.delete(id)
    else n.add(id)
    return n
  })
  const toggleAll = () => setSelected(allChosen ? new Set() : new Set(rows.map((r) => r.employee.id)))

  const doCopy = async () => {
    try {
      const res = await copyWeek.mutateAsync({ employees: chosen, start_date: start })
      toast.success('Previous week copied', `${res.copied} rostered day${res.copied === 1 ? '' : 's'} copied.`)
      setCopyOpen(false)
    } catch (err) {
      toast.error('Copy failed', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        title="Shift roster"
        description={isStaff ? 'Plan who works which shift. Rostered days override the regular shift and count as working days.' : 'Plan the shifts of your direct reports.'}
        actions={<>
          <Button variant="secondary" onClick={() => navigate('/attendance/team')}><Users className="h-4 w-4" /> Team attendance</Button>
          <Button variant="secondary" onClick={() => navigate('/attendance')}>My attendance</Button>
        </>}
      />

      <Card className="mb-4 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <Button variant="secondary" size="icon" onClick={() => shiftWeek(-7)} aria-label="Previous week"><ChevronLeft className="h-4 w-4" /></Button>
            <span className="min-w-[190px] text-center text-sm font-medium">{format(parseISO(start), 'dd MMM')} – {format(parseISO(end), 'dd MMM yyyy')}</span>
            <Button variant="secondary" size="icon" onClick={() => shiftWeek(7)} aria-label="Next week"><ChevronRight className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" onClick={() => setStart(format(startOfWeek(new Date(), weekStart), ISO))}>This week</Button>
          </div>
          <Input type="date" className="w-40" value={start} aria-label="Jump to week"
            onChange={(e) => e.target.value && setStart(format(startOfWeek(parseISO(e.target.value), weekStart), ISO))} />
          {isStaff && (
            <>
              <Select value={dept} onChange={(e) => setDept(e.target.value)} className="w-44">
                <option value="">All departments</option>
                {(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
              <Select value={location} onChange={(e) => setLocation(e.target.value)} className="w-44">
                <option value="">All locations</option>
                {(locations.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </Select>
            </>
          )}
          <SearchInput value={search} onChange={setSearch} placeholder="Name or code" className="w-52" />
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
          <Legend kind="rostered" label="Rostered shift" />
          <Legend kind="regular" label="Regular shift" />
          <Legend kind="weekly_off" label="Weekly off" />
          <Legend kind="holiday" label="Holiday" />
        </div>
      </Card>

      {canEdit && (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-slate-600">{chosen.length ? `${chosen.length} selected` : 'Select employees to change their roster'}</span>
          <div className="flex-1" />
          <Button disabled={!chosen.length} onClick={() => setAction({ mode: 'assign', employees: chosen, from: start, to: end })}><CalendarRange className="h-4 w-4" /> Assign shift</Button>
          <Button variant="secondary" disabled={!chosen.length} onClick={() => setAction({ mode: 'clear', employees: chosen, from: start, to: end })}><Eraser className="h-4 w-4" /> Clear</Button>
          <Button variant="secondary" disabled={!chosen.length} onClick={() => setCopyOpen(true)}><Copy className="h-4 w-4" /> Copy previous week</Button>
        </div>
      )}

      {q.isPending ? <Skeleton className="h-80 w-full" /> : q.isError ? (
        <Card><EmptyState title="Could not load the roster" description={errorMessage(q.error)} /></Card>
      ) : rows.length === 0 ? (
        <Card><EmptyState icon={<CalendarRange className="h-8 w-8" />} title="Nobody to show" description={debounced || dept || location ? 'No one matches these filters.' : 'There are no employees in your scope yet.'} /></Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full min-w-[960px] border-collapse text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr className="border-b border-slate-200">
                <th className="sticky left-0 z-10 w-64 bg-slate-50 px-3 py-2.5 font-medium">
                  {canEdit ? <Checkbox label="Employee" checked={allChosen} onChange={toggleAll} aria-label="Select all" /> : 'Employee'}
                </th>
                {dates.map((d) => {
                  const day = parseISO(d)
                  const isToday = d === q.data?.today
                  return (
                    <th key={d} className={cn('px-2 py-2.5 text-center font-medium', isToday && 'bg-primary-50 text-primary-700')}>
                      <div>{DAY_NAMES[(day.getDay() + 6) % 7]}</div>
                      <div className="text-[11px] font-normal normal-case">{format(day, 'dd MMM')}</div>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <RosterRowView key={r.employee.id} row={r} today={q.data?.today} canEdit={canEdit} checked={selected.has(r.employee.id)}
                  onToggle={() => toggle(r.employee.id)}
                  onCell={(day) => setAction({ mode: 'assign', employees: [r.employee.id], from: day.date, to: day.date, shift: day.assignment?.shift })} />
              ))}
            </tbody>
          </table>
        </div>
      )}
      {q.data && rows.length > 0 && <p className="mt-2 text-xs text-slate-500">{rows.length} employee{rows.length === 1 ? '' : 's'}{canEdit ? ' · click a day to change that single day' : ''}</p>}

      {action && <RosterActionModal state={action} shifts={shifts} onClose={() => setAction(null)} />}
      <ConfirmDialog open={copyOpen} onClose={() => setCopyOpen(false)} onConfirm={doCopy} loading={copyWeek.isPending} danger confirmLabel="Copy week"
        title="Copy previous week?"
        description={`The roster of ${format(parseISO(start), 'dd MMM')} – ${format(parseISO(end), 'dd MMM')} for ${chosen.length} employee${chosen.length === 1 ? '' : 's'} will be replaced with their roster from the week before. Days without a rostered shift there fall back to the regular shift.`} />
    </div>
  )
}

function Legend({ kind, label }: { kind: RosterDay['kind']; label: string }) {
  return <span className="inline-flex items-center gap-1.5"><span className={cn('h-3 w-5 rounded border', KIND_STYLES[kind])} />{label}</span>
}

function RosterRowView({ row, today, canEdit, checked, onToggle, onCell }: { row: RosterRow; today?: string; canEdit: boolean; checked: boolean; onToggle: () => void; onCell: (d: RosterDay) => void }) {
  return (
    <tr className={cn(checked && 'bg-primary-50/40')}>
      <td className="sticky left-0 z-10 bg-white px-3 py-2">
        <div className="flex items-center gap-2">
          {canEdit && <input type="checkbox" className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500" checked={checked} onChange={onToggle} aria-label={`Select ${row.employee.full_name}`} />}
          <div className="min-w-0">
            <EmployeeCell e={row.employee} />
            {row.regular_shift && <p className="mt-0.5 truncate pl-9 text-[11px] text-slate-400">Regular: {row.regular_shift.name}</p>}
          </div>
        </div>
      </td>
      {row.days.map((d) => (
        <td key={d.date} className={cn('px-1.5 py-1.5', d.date === today && 'bg-primary-50/30')}>
          <DayCell day={d} onClick={canEdit && d.kind !== 'holiday' ? () => onCell(d) : undefined} />
        </td>
      ))}
    </tr>
  )
}

function DayCell({ day, onClick }: { day: RosterDay; onClick?: () => void }) {
  let title: string
  let sub = ''
  if (day.kind === 'holiday') {
    title = day.holiday ?? 'Holiday'
    sub = day.assignment ? `Rostered: ${day.assignment.shift_name}` : 'Holiday'
  } else if (day.kind === 'weekly_off') {
    title = 'Off'
    sub = 'Weekly off'
  } else {
    title = day.shift?.name ?? '—'
    sub = day.shift ? `${hhmm(day.shift.start_time)}–${hhmm(day.shift.end_time)}` : ''
  }
  const body = (
    <>
      <span className="block truncate text-xs font-medium">{title}</span>
      <span className="block truncate text-[11px] opacity-75">{sub}</span>
    </>
  )
  const cls = cn('block w-full min-w-[96px] rounded-md border px-2 py-1.5 text-left', KIND_STYLES[day.kind])
  if (!onClick) return <div className={cls} title={`${title} · ${sub}`}>{body}</div>
  return (
    <button type="button" onClick={onClick} title={`${title} · ${sub} — click to change`} className={cn(cls, 'transition hover:ring-2 hover:ring-primary-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500')}>
      {body}
    </button>
  )
}

/** Mounted only while an action is open, so its form state starts from `state` each time. */
function RosterActionModal({ state, shifts, onClose }: { state: NonNullable<ActionState>; shifts: RosterShift[]; onClose: () => void }) {
  const assign = useAssignShift()
  const clear = useClearRoster()
  const [shift, setShift] = React.useState(() =>
    state.mode === 'assign' ? (state.shift ?? shifts.find((s) => s.is_default)?.id ?? shifts[0]?.id ?? '') : '')
  const [from, setFrom] = React.useState(state.from)
  const [to, setTo] = React.useState(state.to)
  const [skip, setSkip] = React.useState(state.from !== state.to)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  const n = state.employees.length
  const who = `${n} employee${n === 1 ? '' : 's'}`
  const clearing = state.mode === 'clear' || !shift
  const busy = assign.isPending || clear.isPending

  const submit = async () => {
    setErrors({})
    try {
      if (state.mode === 'clear') {
        const res = await clear.mutateAsync({ employees: state.employees, start_date: from, end_date: to || from })
        toast.success('Roster cleared', `${res.cleared} rostered day${res.cleared === 1 ? '' : 's'} removed.`)
      } else {
        const res = await assign.mutateAsync({ employees: state.employees, start_date: from, end_date: to || from, shift: shift || null, skip_weekly_off: !!shift && skip })
        toast.success(shift ? 'Shift assigned' : 'Roster cleared', shift ? `${res.assigned} day${res.assigned === 1 ? '' : 's'} updated.` : `${res.cleared} rostered day${res.cleared === 1 ? '' : 's'} removed.`)
      }
      onClose()
    } catch (err) {
      setErrors(fieldErrors(err))
      toast.error('Roster not updated', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="sm"
      title={state.mode === 'clear' ? 'Clear rostered shifts' : 'Assign shift'}
      description={state.mode === 'clear' ? `Rostered shifts of ${who} in this range are removed; they go back to their regular shift.` : `Roster a shift for ${who}. Existing rostered days in the range are overwritten.`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant={clearing ? 'danger' : 'primary'} onClick={submit} loading={busy} disabled={!from}>{clearing ? 'Clear roster' : 'Assign'}</Button>
      </>}>
      <div className="space-y-3">
        {state.mode === 'assign' && (
          <FormField label="Shift" error={errors.shift}>
            <Select value={shift} onChange={(e) => setShift(e.target.value)}>
              {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} · {hhmm(s.start_time)}–{hhmm(s.end_time)}{s.is_default ? ' (default)' : ''}</option>)}
              <option value="">No rostered shift (back to regular)</option>
            </Select>
          </FormField>
        )}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="From" required error={errors.start_date}><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></FormField>
          <FormField label="To" required error={errors.end_date}><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></FormField>
        </div>
        {state.mode === 'assign' && shift && (
          <Checkbox label="Skip the shift's weekly off days" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
        )}
        {errors.employees && <Alert kind="error">{errors.employees}</Alert>}
        {clearing && <Alert kind="warning">This removes rostered shifts; it cannot be undone.</Alert>}
      </div>
    </Modal>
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
