import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { EmployeeLite } from '@/api/types'

/* ==========================================================================
 * Types: mirror apps/lifecycle/serializers.py
 * ======================================================================== */
export type LifecycleKind = 'onboarding' | 'offboarding'
export type AssigneeRole = 'hr' | 'manager' | 'employee' | 'admin'
export type ChecklistStatus = 'in_progress' | 'completed' | 'cancelled'
export type ResignationStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn' | 'accepted' | 'completed'
export type SettlementStatus = 'draft' | 'approved' | 'paid'
export type ExitReason =
  | 'career_growth'
  | 'compensation'
  | 'manager'
  | 'work_life'
  | 'role'
  | 'culture'
  | 'relocation'
  | 'higher_studies'
  | 'personal'
  | 'health'
  | 'other'

export interface TemplateTask {
  id?: string
  order: number
  title: string
  description: string
  assignee_role: AssigneeRole
  due_offset_days: number
}

export interface ChecklistTemplate {
  id: string
  kind: LifecycleKind
  name: string
  description: string
  is_default: boolean
  is_active: boolean
  tasks: TemplateTask[]
  task_count: number
  created_at: string
}

export interface TemplatePayload {
  kind?: LifecycleKind
  name?: string
  description?: string
  is_default?: boolean
  is_active?: boolean
  tasks?: Omit<TemplateTask, 'id'>[]
}

export interface ChecklistTask {
  id: string
  checklist: string
  checklist_name: string
  checklist_kind: LifecycleKind
  /** Present on /tasks/ and /tasks/mine/; omitted inside a checklist detail. */
  employee_detail?: EmployeeLite
  order: number
  title: string
  description: string
  assignee_role: AssigneeRole
  /** User id; null = HR / admin pool. */
  assignee: string | null
  assignee_name: string | null
  due_date: string | null
  is_done: boolean
  done_by_name: string | null
  done_at: string | null
  note: string
  can_act: boolean
}

export interface Checklist {
  id: string
  employee: string
  employee_detail: EmployeeLite
  template: string | null
  template_name: string | null
  resignation: string | null
  kind: LifecycleKind
  name: string
  anchor_date: string
  status: ChecklistStatus
  completed_at: string | null
  started_by_name: string | null
  total: number
  done: number
  overdue: number
  created_at: string
}

export interface ChecklistDetail extends Checklist {
  tasks: ChecklistTask[]
}

export interface StartChecklistPayload {
  employee: string
  template: string
  anchor_date?: string | null
}

export interface Resignation {
  id: string
  employee: string
  employee_detail: EmployeeLite
  manager_name: string | null
  reason: string
  requested_last_day: string
  status: ResignationStatus
  approved_by_name: string | null
  approved_at: string | null
  approval_note: string
  accepted_by_name: string | null
  accepted_at: string | null
  last_working_day: string | null
  hr_note: string
  completed_at: string | null
  exit_interview_submitted: boolean
  offboarding: { id: string; status: ChecklistStatus; total: number; done: number } | null
  /** Only filled for HR / admin. */
  settlement: { id: string; status: SettlementStatus; final_amount: string } | null
  can_decide: boolean
  created_at: string
}

export interface ExitInterviewPayload {
  primary_reason: ExitReason
  rating_manager: number
  rating_role: number
  rating_culture: number
  rating_pay: number
  would_recommend: boolean
  comments: string
}

export interface ExitInterview extends ExitInterviewPayload {
  id: string
  resignation: string
  employee: string
  employee_detail: EmployeeLite
  created_at: string
  updated_at: string
}

export interface SettlementFields {
  per_day_salary: string
  pending_salary_days: string
  leave_encashment_days: string
  notice_recovery_days: string
  other_earnings: string
  other_deductions: string
  notes: string
}

export interface Settlement extends SettlementFields {
  id: string
  resignation: string
  employee: string
  employee_detail: EmployeeLite
  last_working_day: string | null
  final_amount: string
  status: SettlementStatus
  approved_by_name: string | null
  approved_at: string | null
  paid_at: string | null
  created_at: string
}

export interface SettlementPrefill {
  pending_salary_days: string
  leave_encashment_days: string
  notice_recovery_days: string
}

export type TaskScope = 'open' | 'done' | 'all'

/* ==========================================================================
 * Query keys & invalidation
 * ======================================================================== */
const BASE = '/lifecycle'

export const lifecycleKeys = {
  all: ['lifecycle'] as const,
  templates: (params: Record<string, unknown>) => ['lifecycle', 'templates', params] as const,
  checklists: (params: Record<string, unknown>) => ['lifecycle', 'checklists', 'list', params] as const,
  checklist: (id: string) => ['lifecycle', 'checklists', 'detail', id] as const,
  myTasks: (scope: TaskScope) => ['lifecycle', 'tasks', 'mine', scope] as const,
  resignations: (params: Record<string, unknown>) => ['lifecycle', 'resignations', 'list', params] as const,
  myResignations: ['lifecycle', 'resignations', 'mine'] as const,
  pendingResignations: ['lifecycle', 'resignations', 'pending'] as const,
  resignation: (id: string) => ['lifecycle', 'resignations', 'detail', id] as const,
  exitCheck: (id: string) => ['lifecycle', 'resignations', 'exit-check', id] as const,
  exitInterview: (id: string) => ['lifecycle', 'resignations', 'exit-interview', id] as const,
  settlements: (params: Record<string, unknown>) => ['lifecycle', 'settlements', 'list', params] as const,
  prefill: (resignationId: string) => ['lifecycle', 'settlements', 'prefill', resignationId] as const,
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: lifecycleKeys.all })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
  qc.invalidateQueries({ queryKey: ['notifications'] })
}

/** Accepting a resignation / completing an exit changes the employee's status. */
function invalidateWithEmployees(qc: ReturnType<typeof useQueryClient>) {
  invalidateAll(qc)
  qc.invalidateQueries({ queryKey: ['employees'] })
}

/* ==========================================================================
 * Templates (list/retrieve: admin, HR, manager; write: admin, HR)
 * ======================================================================== */
export function useTemplates(params: { kind?: LifecycleKind; is_active?: boolean } = {}, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.templates(params),
    queryFn: () => get<ChecklistTemplate[]>(`${BASE}/templates/`, { params }),
    enabled,
    staleTime: 60_000,
  })
}

export function useSaveTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: TemplatePayload & { id?: string }) =>
      id ? patch<ChecklistTemplate>(`${BASE}/templates/${id}/`, body) : post<ChecklistTemplate>(`${BASE}/templates/`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lifecycle', 'templates'] }),
  })
}

export function useDeleteTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`${BASE}/templates/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['lifecycle', 'templates'] }),
  })
}

/* ==========================================================================
 * Checklists (HR: everyone; managers: self + team; employees: own)
 * ======================================================================== */
export function useChecklists(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.checklists(params),
    queryFn: () => get<Paginated<Checklist>>(`${BASE}/checklists/`, { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useChecklist(id: string | undefined) {
  return useQuery({
    queryKey: lifecycleKeys.checklist(id ?? ''),
    queryFn: () => get<ChecklistDetail>(`${BASE}/checklists/${id}/`),
    enabled: !!id,
  })
}

export function useStartChecklist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: StartChecklistPayload) => post<ChecklistDetail>(`${BASE}/checklists/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useCancelChecklist() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => post<Checklist>(`${BASE}/checklists/${id}/cancel/`),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ==========================================================================
 * Tasks
 * ======================================================================== */
export function useMyTasks(scope: TaskScope = 'open') {
  return useQuery({
    queryKey: lifecycleKeys.myTasks(scope),
    queryFn: () => get<ChecklistTask[]>(`${BASE}/tasks/mine/`, { params: { status: scope } }),
  })
}

export function useToggleTask() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, done, note }: { id: string; done: boolean; note?: string }) =>
      post<ChecklistTask>(`${BASE}/tasks/${id}/${done ? 'complete' : 'reopen'}/`, { note: note ?? '' }),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ==========================================================================
 * Resignations
 * ======================================================================== */
export function useResignations(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.resignations(params),
    queryFn: () => get<Paginated<Resignation>>(`${BASE}/resignations/`, { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useMyResignations(enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.myResignations,
    queryFn: () => get<Resignation[]>(`${BASE}/resignations/mine/`),
    enabled,
  })
}

export function usePendingResignations(enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.pendingResignations,
    queryFn: () => get<Resignation[]>(`${BASE}/resignations/pending/`),
    enabled,
  })
}

export function useResignation(id: string | undefined) {
  return useQuery({
    queryKey: lifecycleKeys.resignation(id ?? ''),
    queryFn: () => get<Resignation>(`${BASE}/resignations/${id}/`),
    enabled: !!id,
  })
}

export function useSubmitResignation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { reason: string; requested_last_day: string }) => post<Resignation>(`${BASE}/resignations/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

export type ResignationDecision = 'withdraw' | 'approve' | 'reject'

export function useResignationDecision() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: ResignationDecision; note?: string }) =>
      post<Resignation>(`${BASE}/resignations/${id}/${action}/`, action === 'withdraw' ? {} : { note: note ?? '' }),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useAcceptResignation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, last_working_day, note }: { id: string; last_working_day: string | null; note: string }) =>
      post<Resignation>(`${BASE}/resignations/${id}/accept/`, { last_working_day, note }),
    onSuccess: () => invalidateWithEmployees(qc),
  })
}

export function useExitCheck(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.exitCheck(id ?? ''),
    queryFn: () => get<{ blockers: string[] }>(`${BASE}/resignations/${id}/exit-check/`),
    enabled: !!id && enabled,
    staleTime: 0,
  })
}

export function useCompleteExit() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, force, exit_reason }: { id: string; force: boolean; exit_reason: string }) =>
      post<Resignation>(`${BASE}/resignations/${id}/complete/`, { force, exit_reason }),
    onSuccess: () => invalidateWithEmployees(qc),
  })
}

/** HR / admin only. Resolves to null while nothing has been submitted (the API answers 404). */
export function useExitInterview(resignationId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.exitInterview(resignationId ?? ''),
    queryFn: async () => {
      try {
        return await get<ExitInterview>(`${BASE}/resignations/${resignationId}/exit-interview/`)
      } catch (err) {
        if ((err as { response?: { status?: number } } | null)?.response?.status === 404) return null
        throw err
      }
    },
    enabled: !!resignationId && enabled,
    retry: false,
  })
}

export function useSubmitExitInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ resignationId, ...body }: ExitInterviewPayload & { resignationId: string }) =>
      post<{ submitted: boolean }>(`${BASE}/resignations/${resignationId}/exit-interview/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ==========================================================================
 * Full & final settlements (HR / admin only)
 * ======================================================================== */
export function useSettlements(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.settlements(params),
    queryFn: () => get<Paginated<Settlement>>(`${BASE}/settlements/`, { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useSettlementPrefill(resignationId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: lifecycleKeys.prefill(resignationId ?? ''),
    queryFn: () => get<SettlementPrefill>(`${BASE}/settlements/prefill/${resignationId}/`),
    enabled: !!resignationId && enabled,
    staleTime: 0,
  })
}

export function useSaveSettlement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, resignation, ...body }: Partial<SettlementFields> & { id?: string; resignation?: string }) =>
      id ? patch<Settlement>(`${BASE}/settlements/${id}/`, body) : post<Settlement>(`${BASE}/settlements/`, { resignation, ...body }),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useSettlementAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'approve' | 'mark-paid' }) => post<Settlement>(`${BASE}/settlements/${id}/${action}/`),
    onSuccess: () => invalidateAll(qc),
  })
}
