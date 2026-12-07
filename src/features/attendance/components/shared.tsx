/* Small building blocks shared by the attendance & leave pages. */
import { ChevronLeft, ChevronRight } from 'lucide-react'
import * as React from 'react'

import { fmtDistance } from '@/api/attendance'
import { useEmployeesLite } from '@/api/leave'
import type { AttendanceRecord, EmployeeLite } from '@/api/types'
import { Avatar, Badge, Button, FormField, Modal, Select, Textarea } from '@/components/ui'
import { cn } from '@/lib/utils'

/* ---------------------------------------------------------------- Month navigation */
export function useMonth(initial = new Date()) {
  const [year, setYear] = React.useState(initial.getFullYear())
  const [month, setMonth] = React.useState(initial.getMonth() + 1)
  const prev = () => (month === 1 ? (setYear(year - 1), setMonth(12)) : setMonth(month - 1))
  const next = () => (month === 12 ? (setYear(year + 1), setMonth(1)) : setMonth(month + 1))
  const today = () => (setYear(initial.getFullYear()), setMonth(initial.getMonth() + 1))
  return { year, month, prev, next, today, setYear, setMonth }
}

export function MonthNav({ year, month, onPrev, onNext, onToday, className }: { year: number; month: number; onPrev: () => void; onNext: () => void; onToday?: () => void; className?: string }) {
  const label = new Date(year, month - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  return (
    <div className={cn('flex items-center gap-1', className)}>
      <Button variant="secondary" size="icon" onClick={onPrev} aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></Button>
      <span className="min-w-[160px] text-center text-sm font-medium">{label}</span>
      <Button variant="secondary" size="icon" onClick={onNext} aria-label="Next month"><ChevronRight className="h-4 w-4" /></Button>
      {onToday && <Button variant="ghost" size="sm" onClick={onToday}>Today</Button>}
    </div>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export function YearMonthSelect({ year, month, onChange }: { year: number; month: number; onChange: (y: number, m: number) => void }) {
  const years = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 3 + i)
  return (
    <div className="flex gap-2">
      <Select value={month} onChange={(e) => onChange(year, Number(e.target.value))} className="w-36">
        {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
      </Select>
      <Select value={year} onChange={(e) => onChange(Number(e.target.value), month)} className="w-24">
        {years.map((y) => <option key={y} value={y}>{y}</option>)}
      </Select>
    </div>
  )
}

/* ---------------------------------------------------------------- Employee picker */
export function EmployeePicker({ value, onChange, placeholder = 'All employees', allowEmpty = true, className }: { value: string; onChange: (id: string, emp?: EmployeeLite) => void; placeholder?: string; allowEmpty?: boolean; className?: string }) {
  const { data, isPending } = useEmployeesLite()
  const sorted = React.useMemo(() => [...(data ?? [])].sort((a, b) => a.full_name.localeCompare(b.full_name)), [data])
  return (
    <Select value={value} onChange={(e) => onChange(e.target.value, sorted.find((x) => x.id === e.target.value))} className={className} disabled={isPending}>
      {allowEmpty && <option value="">{isPending ? 'Loading…' : placeholder}</option>}
      {!allowEmpty && !value && <option value="">{isPending ? 'Loading…' : 'Select employee'}</option>}
      {sorted.map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>)}
    </Select>
  )
}

export function EmployeeCell({ e }: { e: EmployeeLite }) {
  return (
    <div className="flex items-center gap-2 min-w-0">
      <Avatar name={e.full_name} src={e.avatar} size="sm" />
      <div className="min-w-0">
        <p className="truncate font-medium text-slate-800">{e.full_name}</p>
        <p className="truncate text-xs text-slate-500">{e.designation_title ?? e.employee_code}{e.department_name ? ` · ${e.department_name}` : ''}</p>
      </div>
    </div>
  )
}

/* ---------------------------------------------------------------- Approve / reject modal */
export function DecisionModal({ open, onClose, action, title, summary, onConfirm, loading }: { open: boolean; onClose: () => void; action: 'approve' | 'reject' | 'cancel'; title: string; summary?: React.ReactNode; onConfirm: (note: string) => void; loading?: boolean }) {
  const [note, setNote] = React.useState('')
  React.useEffect(() => { if (open) setNote('') }, [open])
  const label = action === 'approve' ? 'Approve' : action === 'reject' ? 'Reject' : 'Cancel request'
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Back</Button>
        <Button variant={action === 'approve' ? 'success' : 'danger'} onClick={() => onConfirm(note)} loading={loading} disabled={action === 'reject' && !note.trim()}>{label}</Button>
      </>
    }>
      {summary && <div className="mb-3 rounded-md bg-slate-50 p-3 text-sm text-slate-700">{summary}</div>}
      <FormField label={action === 'reject' ? 'Reason (shared with the employee)' : 'Note (optional)'} required={action === 'reject'}>
        <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder={action === 'reject' ? 'Explain why this is rejected…' : 'Add a note…'} autoFocus />
      </FormField>
    </Modal>
  )
}

/* ---------------------------------------------------------------- datetime helpers */
/** Convert a `datetime-local` input value (local wall-clock) to ISO UTC for the API. */
export function localToISO(v: string): string | null {
  if (!v) return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/** Convert an ISO datetime to a `datetime-local` value in the browser's zone. */
export function isoToLocal(v?: string | null): string {
  if (!v) return ''
  const d = new Date(v)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function monthRange(year: number, month: number) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const last = new Date(year, month, 0).getDate()
  return { from: `${year}-${pad(month)}-01`, to: `${year}-${pad(month)}-${pad(last)}` }
}

/** Shown next to a check-in time when the check-in was made outside the office's allowed distance. */
export function OutsideOfficeBadge({ rec }: { rec: AttendanceRecord | null | undefined }) {
  if (!rec?.outside_geofence) return null
  const d = rec.check_in_distance_m ?? rec.check_out_distance_m
  return (
    <span className="ml-1.5" title={rec.check_in_latitude != null ? `Checked in at ${rec.check_in_latitude}, ${rec.check_in_longitude}` : undefined}>
      <Badge color="bg-orange-100 text-orange-800">Outside office{d != null ? ` · ${fmtDistance(d)}` : ''}</Badge>
    </span>
  )
}
