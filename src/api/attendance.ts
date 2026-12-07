import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { download, get, type Paginated, post } from '@/api/client'
import type { AttendanceRecord, AttendanceSummary, EmployeeLite, Regularization } from '@/api/types'
import { attendanceBody, type GeofenceMode } from '@/lib/position'
import { toast } from '@/lib/toast'

export interface ShiftTimes {
  name: string
  start_time: string
  end_time: string
}

/** One day of an employee's week (from /attendance/today/ `week` and /attendance/roster/my-week/). */
export interface WeekDay {
  date: string
  is_today: boolean
  day_type: 'holiday' | 'weekend' | null
  holiday: string | null
  shift: ShiftTimes | null
  status: string | null
  check_in: string | null
  check_out: string | null
  worked_minutes: number | null
  is_late: boolean
}

export interface TodayStatus {
  today: string
  server_time?: string
  day_type: string | null
  shift: ShiftTimes | null
  record: AttendanceRecord | null
  can_check_in: boolean
  can_check_out: boolean
  week?: WeekDay[]
  geofence?: GeofenceMode
  ip_restricted?: boolean
  ip_allowed?: boolean
}

export interface TeamRow {
  employee: EmployeeLite
  record: AttendanceRecord | null
  status: string
}

export interface SummaryRow extends AttendanceSummary {
  employee: EmployeeLite
}

export const attendanceKeys = {
  all: ['attendance'] as const,
  today: ['attendance', 'today'] as const,
  me: (y: number, m: number) => ['attendance', 'me', y, m] as const,
  records: (params: Record<string, unknown>) => ['attendance', 'records', params] as const,
  team: (date: string, all: boolean) => ['attendance', 'team', date, all] as const,
  summary: (params: Record<string, unknown>) => ['attendance', 'summary', params] as const,
  regs: (params: Record<string, unknown>) => ['attendance', 'regularizations', params] as const,
  regsPending: ['attendance', 'regularizations', 'pending'] as const,
  roster: (params: Record<string, unknown>) => ['attendance', 'roster', params] as const,
  myWeek: (start: string) => ['attendance', 'roster', 'my-week', start] as const,
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: attendanceKeys.all })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
  qc.invalidateQueries({ queryKey: ['notifications'] })
}

export function useToday() {
  return useQuery({ queryKey: attendanceKeys.today, queryFn: () => get<TodayStatus>('/attendance/today/'), refetchInterval: 60_000 })
}

export interface CheckArgs {
  note?: string
  /** The company's check-in location rule, from /attendance/today/ or the dashboard. */
  geofence?: GeofenceMode
}

function useCheck(path: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (args: CheckArgs = {}) => post<AttendanceRecord>(path, await attendanceBody(args.note, args.geofence)),
    onSuccess: () => invalidateAll(qc),
  })
}

export const useCheckIn = () => useCheck('/attendance/check-in/')
export const useCheckOut = () => useCheck('/attendance/check-out/')

export function useMyAttendance(year: number, month: number) {
  return useQuery({
    queryKey: attendanceKeys.me(year, month),
    queryFn: () => get<{ results: AttendanceRecord[]; summary: AttendanceSummary }>('/attendance/records/me/', { params: { year, month } }),
  })
}

export function useAttendanceRecords(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.records(params),
    queryFn: () => get<Paginated<AttendanceRecord>>('/attendance/records/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useTeamAttendance(date: string, all: boolean) {
  return useQuery({
    queryKey: attendanceKeys.team(date, all),
    queryFn: () => get<{ date: string; results: TeamRow[] }>('/attendance/records/team/', { params: { date, ...(all ? { all: 1 } : {}) } }),
  })
}

export function useAttendanceSummary(params: { year: number; month: number; department?: string }) {
  return useQuery({
    queryKey: attendanceKeys.summary(params),
    queryFn: () => get<{ year: number; month: number; results: SummaryRow[] }>('/attendance/records/summary/', { params }),
  })
}

export interface ManualEntry {
  employee: string
  date: string
  check_in?: string | null
  check_out?: string | null
  status?: string | null
  note?: string
}

export function useManualAttendance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: ManualEntry) => post<AttendanceRecord>('/attendance/records/manual/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useRegularizations(params: Record<string, unknown>) {
  return useQuery({
    queryKey: attendanceKeys.regs(params),
    queryFn: () => get<Paginated<Regularization>>('/attendance/regularizations/', { params }),
    placeholderData: (prev) => prev,
  })
}

export function usePendingRegularizations(enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.regsPending,
    queryFn: () => get<Regularization[]>('/attendance/regularizations/pending/'),
    enabled,
  })
}

export function useCreateRegularization() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { date: string; requested_check_in?: string | null; requested_check_out?: string | null; reason: string }) =>
      post<Regularization>('/attendance/regularizations/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDecideRegularization() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: 'approve' | 'reject' | 'cancel'; note?: string }) =>
      post<Regularization>(`/attendance/regularizations/${id}/${action}/`, { note: note ?? '' }),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ---------------------------------------------------------------- shift roster */
export interface ShiftBrief extends ShiftTimes {
  id: string
  is_night_shift: boolean
}

export interface RosterShift extends ShiftBrief {
  is_default: boolean
  working_days: number[]
}

/** rostered = per-day override, regular = the employee's usual shift, weekly_off / holiday = no shift. */
export type RosterKind = 'rostered' | 'regular' | 'weekly_off' | 'holiday'

export interface RosterDay {
  date: string
  kind: RosterKind
  shift: ShiftBrief | null
  holiday: string | null
  assignment: { id: string; shift: string; shift_name: string; note: string } | null
}

export interface RosterRow {
  employee: EmployeeLite
  location: string | null
  regular_shift: ShiftBrief | null
  working_days: number[]
  days: RosterDay[]
}

export interface Roster {
  start: string
  end: string
  today: string
  week_start: number
  dates: string[]
  can_edit: boolean
  shifts: RosterShift[]
  results: RosterRow[]
}

export interface RosterParams {
  start: string
  end?: string
  department?: string
  location?: string
  search?: string
}

export function useRoster(params: RosterParams, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.roster({ ...params }),
    queryFn: () => get<Roster>('/attendance/roster/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

/** My schedule + attendance for the week containing `start` (aligned to the tenant week start by the API). */
export function useMyWeek(start: string, enabled = true) {
  return useQuery({
    queryKey: attendanceKeys.myWeek(start),
    queryFn: () => get<{ start: string; end: string; days: WeekDay[] }>('/attendance/roster/my-week/', { params: { start } }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export interface RosterAssignInput {
  employees: string[]
  start_date: string
  end_date: string
  /** null clears the range back to each employee's regular shift */
  shift: string | null
  skip_weekly_off?: boolean
}

export function useAssignShift() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: RosterAssignInput) => post<{ assigned: number; cleared: number }>('/attendance/roster/assign/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useClearRoster() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { employees: string[]; start_date: string; end_date: string }) =>
      post<{ assigned: number; cleared: number }>('/attendance/roster/clear/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

/** Replace the 7 days from `start_date` with the 7 days before it. */
export function useCopyWeek() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { employees: string[]; start_date: string }) => post<{ copied: number }>('/attendance/roster/copy-week/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ---------------------------------------------------------------- CSV / biometric import */
export type ImportKind = 'daily' | 'punches'

export interface ImportRow {
  row: number
  employee_code: string
  date: string | null
  check_in?: string
  check_out?: string | null
  result: 'created' | 'updated' | 'error'
  message: string
}

export interface ImportResult {
  kind: ImportKind
  dry_run: boolean
  summary: { created: number; updated: number; error: number }
  results: ImportRow[]
}

/** Upload a CSV; dryRun=true validates and previews without saving. */
export function useImportAttendance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ file, dryRun }: { file: File; dryRun: boolean }) => {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('dry_run', dryRun ? 'true' : 'false')
      return post<ImportResult>('/attendance/records/import/', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    },
    onSuccess: (data) => {
      if (!data.dry_run) invalidateAll(qc)
    },
  })
}

export function downloadImportTemplate(kind: ImportKind) {
  return download('/attendance/records/import-template/', `attendance_import_${kind}.csv`, { kind })
}

/** Toast after a check-in / check-out; under the "warn" rule an outside-office check is called out. */
export function announceCheck(rec: AttendanceRecord, okTitle: string, out = false) {
  const distance = out ? rec.check_out_distance_m : rec.check_in_distance_m
  if (rec.outside_geofence && distance != null) {
    toast.info(`${out ? 'Checked out' : 'Checked in'} away from the office`, `You were about ${fmtDistance(distance)} from the office, so this is flagged for your manager.`)
  } else {
    toast.success(okTitle)
  }
}

export function fmtDistance(m: number): string {
  return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${m} m`
}
