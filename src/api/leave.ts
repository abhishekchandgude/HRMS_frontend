import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, type Paginated, post } from '@/api/client'
import type { CompOffClaim, Department, EmployeeLite, HalfDay, Holiday, LeaveBalance, LeaveEncashment, LeaveRequest, LeaveType } from '@/api/types'

export const leaveKeys = {
  all: ['leave'] as const,
  types: ['leave', 'types'] as const,
  myBalances: (year?: number) => ['leave', 'balances', 'me', year ?? 'current'] as const,
  balances: (params: Record<string, unknown>) => ['leave', 'balances', params] as const,
  employeeBalances: (id: string, year?: number) => ['leave', 'balances', 'employee', id, year ?? 'current'] as const,
  requests: (params: Record<string, unknown>) => ['leave', 'requests', params] as const,
  pending: ['leave', 'requests', 'pending'] as const,
  calendar: (params: Record<string, unknown>) => ['leave', 'calendar', params] as const,
  compOff: (params: Record<string, unknown>) => ['leave', 'comp-off', params] as const,
  compOffPending: ['leave', 'comp-off', 'pending'] as const,
  encashments: (params: Record<string, unknown>) => ['leave', 'encashments', params] as const,
  encashmentsPending: ['leave', 'encashments', 'pending'] as const,
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: leaveKeys.all })
  qc.invalidateQueries({ queryKey: ['attendance'] })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
  qc.invalidateQueries({ queryKey: ['notifications'] })
  qc.invalidateQueries({ queryKey: ['employees', 'detail'] }) // employee profile balance/attendance tabs
}

export function useLeaveTypes(activeOnly = true) {
  return useQuery({
    queryKey: [...leaveKeys.types, activeOnly],
    queryFn: async () => (await get<Paginated<LeaveType>>('/leave/types/', { params: { page_size: 100, ...(activeOnly ? { is_active: true } : {}) } })).results,
    staleTime: 5 * 60_000,
  })
}

export function useMyBalances(year?: number) {
  return useQuery({
    queryKey: leaveKeys.myBalances(year),
    queryFn: () => get<LeaveBalance[]>('/leave/balances/me/', { params: year ? { year } : undefined }),
  })
}

export function useEmployeeBalances(employeeId: string | null | undefined, year?: number) {
  return useQuery({
    queryKey: leaveKeys.employeeBalances(employeeId ?? '', year),
    queryFn: () => get<LeaveBalance[]>(`/leave/balances/employee/${employeeId}/`, { params: year ? { year } : undefined }),
    enabled: !!employeeId,
  })
}

export function useBalances(params: Record<string, unknown>) {
  return useQuery({
    queryKey: leaveKeys.balances(params),
    queryFn: () => get<Paginated<LeaveBalance>>('/leave/balances/', { params }),
    placeholderData: (prev) => prev,
  })
}

export function useAdjustBalance() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { employee: string; leave_type: string; year?: number; delta: string; note: string }) =>
      post<LeaveBalance>('/leave/balances/adjust/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useLeaveRequests(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.requests(params),
    queryFn: () => get<Paginated<LeaveRequest>>('/leave/requests/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function usePendingLeave(enabled = true) {
  return useQuery({ queryKey: leaveKeys.pending, queryFn: () => get<LeaveRequest[]>('/leave/requests/pending/'), enabled })
}

export function useLeaveCalendar(params: { year: number; month: number; department?: string; scope?: string }) {
  return useQuery({
    queryKey: leaveKeys.calendar(params),
    queryFn: () => get<LeaveRequest[]>('/leave/requests/calendar/', { params }),
  })
}

export interface PreviewInput {
  leave_type: string
  start_date: string
  end_date: string
  start_half: HalfDay
  end_half: HalfDay
  employee?: string
}

export function useLeavePreview(input: PreviewInput | null) {
  return useQuery({
    queryKey: ['leave', 'preview', input],
    queryFn: () => post<{ days: string; available: string; year: number }>('/leave/requests/preview/', input),
    enabled: !!input && !!input.leave_type && !!input.start_date && !!input.end_date && input.end_date >= input.start_date,
    retry: false,
  })
}

export function useApplyLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: FormData | Record<string, unknown>) =>
      post<LeaveRequest>('/leave/requests/', body, body instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDecideLeave() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: 'approve' | 'reject' | 'cancel'; note?: string }) =>
      post<LeaveRequest>(`/leave/requests/${id}/${action}/`, { note: note ?? '' }),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ---- comp-off ---- */
export function useCompOffClaims(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.compOff(params),
    queryFn: () => get<Paginated<CompOffClaim>>('/leave/comp-off/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function usePendingCompOff(enabled = true) {
  return useQuery({ queryKey: leaveKeys.compOffPending, queryFn: () => get<CompOffClaim[]>('/leave/comp-off/pending/'), enabled })
}

export function useClaimCompOff() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { work_date: string; days: string; reason: string }) => post<CompOffClaim>('/leave/comp-off/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDecideCompOff() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: 'approve' | 'reject' | 'cancel'; note?: string }) =>
      post<CompOffClaim>(`/leave/comp-off/${id}/${action}/`, { note: note ?? '' }),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ---- encashment ---- */
export function useEncashments(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: leaveKeys.encashments(params),
    queryFn: () => get<Paginated<LeaveEncashment>>('/leave/encashments/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function usePendingEncashments(enabled = true) {
  return useQuery({
    queryKey: leaveKeys.encashmentsPending,
    queryFn: () => get<LeaveEncashment[]>('/leave/encashments/pending/'),
    enabled,
  })
}

export function useEncashmentQuote(id: string | null) {
  return useQuery({
    queryKey: ['leave', 'encashments', 'quote', id],
    queryFn: () => get<{ per_day_rate: string | null; amount: string | null }>(`/leave/encashments/${id}/quote/`),
    enabled: !!id,
  })
}

export function useRequestEncashment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { leave_type: string; days: string; reason: string }) => post<LeaveEncashment>('/leave/encashments/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDecideEncashment() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note, amount }: { id: string; action: 'approve' | 'reject' | 'cancel'; note?: string; amount?: string | null }) =>
      post<LeaveEncashment>(`/leave/encashments/${id}/${action}/`, { note: note ?? '', ...(amount ? { amount } : {}) }),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ---- shared lookups used by attendance & leave pages ---- */
export function useHolidays(year: number) {
  return useQuery({
    queryKey: ['org', 'holidays', year],
    queryFn: async () => (await get<Paginated<Holiday>>('/org/holidays/', { params: { year, page_size: 100 } })).results,
    staleTime: 10 * 60_000,
  })
}

export function useDepartmentsLite() {
  return useQuery({
    queryKey: ['org', 'departments', 'lite'],
    queryFn: async () => (await get<Paginated<Department>>('/org/departments/', { params: { page_size: 100, is_active: true } })).results,
    staleTime: 10 * 60_000,
  })
}

export function useEmployeesLite(search = '') {
  return useQuery({
    queryKey: ['employees', 'lite', search],
    queryFn: () => get<EmployeeLite[]>('/employees/lite/', { params: search ? { search } : undefined }),
    staleTime: 60_000,
  })
}
