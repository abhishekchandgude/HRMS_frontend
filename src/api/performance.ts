/* Performance module: goals & check-ins, review cycles, reviews, feedback.
 * Mirrors hrms_backend/apps/performance (mounted at /api/v1/performance/). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { EmployeeLite } from '@/api/types'

/* ------------------------------------------------------------------ types */
export type GoalStatus = 'not_started' | 'on_track' | 'at_risk' | 'behind' | 'completed'
export type CycleStatus = 'draft' | 'active' | 'closed'
export type ReviewStatus = 'pending_self' | 'pending_manager' | 'completed'
export type FeedbackKind = 'praise' | 'suggestion'
export type FeedbackVisibility = 'recipient_and_manager' | 'manager_only'

export const GOAL_STATUSES: { value: GoalStatus; label: string }[] = [
  { value: 'not_started', label: 'Not started' },
  { value: 'on_track', label: 'On track' },
  { value: 'at_risk', label: 'At risk' },
  { value: 'behind', label: 'Behind' },
  { value: 'completed', label: 'Completed' },
]
export const CYCLE_STATUSES: { value: CycleStatus; label: string }[] = [
  { value: 'draft', label: 'Draft' },
  { value: 'active', label: 'Active' },
  { value: 'closed', label: 'Closed' },
]
export const REVIEW_STATUSES: { value: ReviewStatus; label: string }[] = [
  { value: 'pending_self', label: 'Awaiting self-review' },
  { value: 'pending_manager', label: 'Awaiting manager review' },
  { value: 'completed', label: 'Completed' },
]
export const FEEDBACK_KINDS: { value: FeedbackKind; label: string }[] = [
  { value: 'praise', label: 'Praise' },
  { value: 'suggestion', label: 'Suggestion' },
]
export const FEEDBACK_VISIBILITIES: { value: FeedbackVisibility; label: string; hint: string }[] = [
  { value: 'recipient_and_manager', label: 'Recipient and their manager', hint: 'They and their manager can read it.' },
  { value: 'manager_only', label: 'Private to their manager', hint: 'Only their manager (and HR) can read it; they never see it.' },
]

export interface GoalCheckIn {
  id: string
  progress: number
  status: GoalStatus | ''
  note: string
  author: string | null
  author_name: string | null
  created_at: string
}

export interface Goal {
  id: string
  employee: string
  employee_detail: EmployeeLite
  cycle: string | null
  cycle_name: string | null
  title: string
  description: string
  key_result: string
  weight: number
  progress: number
  status: GoalStatus
  due_date: string | null
  check_ins: GoalCheckIn[]
  created_at: string
  updated_at: string
}

export interface GoalInput {
  employee?: string
  cycle?: string | null
  title?: string
  description?: string
  key_result?: string
  weight?: number
  progress?: number
  status?: GoalStatus
  due_date?: string | null
}

export interface CheckInInput {
  progress: number
  status?: GoalStatus
  note?: string
}

export interface ReviewCycle {
  id: string
  name: string
  description: string
  period_start: string
  period_end: string
  self_review_due: string | null
  manager_review_due: string | null
  status: CycleStatus
  questions: string[]
  rating_scale: number
  departments: string[]
  department_names: string[]
  launched_at: string | null
  closed_at: string | null
  review_count: number | null
  completed_count: number | null
  created_at: string
}

export interface CycleInput {
  name?: string
  description?: string
  period_start?: string
  period_end?: string
  self_review_due?: string | null
  manager_review_due?: string | null
  questions?: string[]
  rating_scale?: number
  departments?: string[]
}

/** `cycle_detail` embedded in each review. */
export interface ReviewCycleSummary {
  id: string
  name: string
  status: CycleStatus
  period_start: string
  period_end: string
  self_review_due: string | null
  manager_review_due: string | null
  questions: string[]
  rating_scale: number
}

export interface GoalLite {
  id: string
  title: string
  key_result: string
  weight: number
  progress: number
  status: GoalStatus
  due_date: string | null
}

/** Server-computed: what the caller may do with this review right now. */
export interface ReviewPermissions {
  self_review: boolean
  manager_review: boolean
  calibrate: boolean
  share: boolean
}

export interface Review {
  id: string
  cycle: string
  cycle_detail: ReviewCycleSummary
  employee: string
  employee_detail: EmployeeLite
  reviewer: string | null
  reviewer_detail: EmployeeLite | null
  status: ReviewStatus
  self_answers: string[]
  self_rating: number | null
  self_submitted_at: string | null
  manager_answers: string[]
  manager_rating: number | null
  manager_comments: string
  manager_submitted_at: string | null
  final_rating: number | null
  hr_comments: string
  calibrated_at: string | null
  shared_with_employee: boolean
  shared_at: string | null
  results_visible: boolean
  /** Only on the detail endpoint (null in lists). */
  goals: GoalLite[] | null
  permissions: ReviewPermissions
  created_at: string
  updated_at: string
}

export interface ReviewInput {
  answers?: string[]
  rating?: number | null
  comments?: string
  submit?: boolean
}

export interface CycleReport {
  cycle: ReviewCycle
  total: number
  pending_self: number
  pending_manager: number
  completed: number
  shared: number
  completion_pct: number
  avg_self_rating: number | null
  avg_manager_rating: number | null
  avg_final_rating: number | null
  rating_distribution: Record<string, number>
  by_department: { department: string; total: number; completed: number }[]
}

export interface Feedback {
  id: string
  giver: string
  giver_detail: EmployeeLite
  recipient: string
  recipient_detail: EmployeeLite
  kind: FeedbackKind
  visibility: FeedbackVisibility
  message: string
  created_at: string
}

export interface FeedbackInput {
  recipient: string
  kind: FeedbackKind
  visibility: FeedbackVisibility
  message: string
}

/* ------------------------------------------------------------------ keys */
type Params = Record<string, unknown>

export const perfKeys = {
  all: ['performance'] as const,
  goals: (params: Params) => ['performance', 'goals', params] as const,
  goal: (id: string) => ['performance', 'goal', id] as const,
  cycles: (params: Params) => ['performance', 'cycles', params] as const,
  cycle: (id: string) => ['performance', 'cycle', id] as const,
  report: (id: string) => ['performance', 'cycle', id, 'report'] as const,
  reviews: (params: Params) => ['performance', 'reviews', params] as const,
  review: (id: string) => ['performance', 'review', id] as const,
  feedback: (params: Params) => ['performance', 'feedback', params] as const,
  team: (managerId: string) => ['performance', 'team-members', managerId] as const,
}

function useInvalidate() {
  const qc = useQueryClient()
  return () => {
    qc.invalidateQueries({ queryKey: perfKeys.all })
    qc.invalidateQueries({ queryKey: ['notifications'] })
    qc.invalidateQueries({ queryKey: ['dashboard'] })
  }
}

/* ------------------------------------------------------------------ goals */
/** `scope`: `mine` | `team` | omitted (everything I may see). Filters: employee, cycle, status, search, ordering. */
export function useGoals(params: Params, enabled = true) {
  return useQuery({
    queryKey: perfKeys.goals(params),
    queryFn: () => get<Paginated<Goal>>('/performance/goals/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useGoal(id: string | undefined) {
  return useQuery({
    queryKey: perfKeys.goal(id ?? ''),
    queryFn: () => get<Goal>(`/performance/goals/${id}/`),
    enabled: !!id,
    retry: false,
  })
}

export function useSaveGoal() {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: GoalInput }) =>
      id ? patch<Goal>(`/performance/goals/${id}/`, body) : post<Goal>('/performance/goals/', body),
    onSuccess: (goal) => {
      qc.setQueryData(perfKeys.goal(goal.id), goal)
      invalidate()
    },
  })
}

export function useDeleteGoal() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (id: string) => del(`/performance/goals/${id}/`),
    onSuccess: invalidate,
  })
}

/** POST /goals/:id/check-ins/ — records a check-in and returns the updated goal. */
export function useCheckIn() {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: CheckInInput }) => post<Goal>(`/performance/goals/${id}/check-ins/`, body),
    onSuccess: (goal) => {
      qc.setQueryData(perfKeys.goal(goal.id), goal)
      invalidate()
    },
  })
}

/* ------------------------------------------------------------------ cycles */
/** Non-staff never receive draft cycles. Filters: status, search. */
export function useCycles(params: Params = {}, enabled = true) {
  return useQuery({
    queryKey: perfKeys.cycles(params),
    queryFn: () => get<Paginated<ReviewCycle>>('/performance/cycles/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

/** Every cycle the caller can see (for pickers). */
export function useAllCycles(enabled = true) {
  return useQuery({
    queryKey: perfKeys.cycles({ page_size: 100, lookup: true }),
    queryFn: async () => (await get<Paginated<ReviewCycle>>('/performance/cycles/', { params: { page_size: 100 } })).results,
    enabled,
    staleTime: 60_000,
  })
}

export function useCycle(id: string | undefined) {
  return useQuery({
    queryKey: perfKeys.cycle(id ?? ''),
    queryFn: () => get<ReviewCycle>(`/performance/cycles/${id}/`),
    enabled: !!id,
    retry: false,
  })
}

/** HR/admin only. */
export function useCycleReport(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: perfKeys.report(id ?? ''),
    queryFn: () => get<CycleReport>(`/performance/cycles/${id}/report/`),
    enabled: !!id && enabled,
    retry: false,
  })
}

export function useSaveCycle() {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: CycleInput }) =>
      id ? patch<ReviewCycle>(`/performance/cycles/${id}/`, body) : post<ReviewCycle>('/performance/cycles/', body),
    onSuccess: (cycle) => {
      qc.setQueryData(perfKeys.cycle(cycle.id), cycle)
      invalidate()
    },
  })
}

export function useDeleteCycle() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (id: string) => del(`/performance/cycles/${id}/`),
    onSuccess: invalidate,
  })
}

/** launch: draft -> active (creates one review per eligible employee); close: active -> closed. */
export function useCycleTransition() {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'launch' | 'close' }) => post<ReviewCycle>(`/performance/cycles/${id}/${action}/`),
    onSuccess: (cycle) => {
      qc.setQueryData(perfKeys.cycle(cycle.id), cycle)
      invalidate()
    },
  })
}

/* ------------------------------------------------------------------ reviews */
/** `scope`: `mine` | `team` | `to_review`. Filters: cycle, status, employee, shared_with_employee, search, ordering. */
export function useReviews(params: Params, enabled = true) {
  return useQuery({
    queryKey: perfKeys.reviews(params),
    queryFn: () => get<Paginated<Review>>('/performance/reviews/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useReview(id: string | undefined) {
  return useQuery({
    queryKey: perfKeys.review(id ?? ''),
    queryFn: () => get<Review>(`/performance/reviews/${id}/`),
    enabled: !!id,
    retry: false,
  })
}

function useReviewAction<B>(path: (id: string) => string) {
  const qc = useQueryClient()
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body?: B }) => post<Review>(path(id), body ?? {}),
    onSuccess: (review) => {
      qc.setQueryData(perfKeys.review(review.id), review)
      invalidate()
    },
  })
}

export const useSelfReview = () => useReviewAction<ReviewInput>((id) => `/performance/reviews/${id}/self-review/`)
export const useManagerReview = () => useReviewAction<ReviewInput>((id) => `/performance/reviews/${id}/manager-review/`)
export const useCalibrateReview = () =>
  useReviewAction<{ final_rating: number; hr_comments: string }>((id) => `/performance/reviews/${id}/calibrate/`)
export const useShareReview = () => useReviewAction<Record<string, never>>((id) => `/performance/reviews/${id}/share/`)

/* ------------------------------------------------------------------ feedback */
/** `direction`: `given` | `received` | `team` | omitted. Filters: kind, recipient, giver, visibility, search. */
export function useFeedback(params: Params, enabled = true) {
  return useQuery({
    queryKey: perfKeys.feedback(params),
    queryFn: () => get<Paginated<Feedback>>('/performance/feedback/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useGiveFeedback() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (body: FeedbackInput) => post<Feedback>('/performance/feedback/', body),
    onSuccess: invalidate,
  })
}

export function useDeleteFeedback() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (id: string) => del(`/performance/feedback/${id}/`),
    onSuccess: invalidate,
  })
}

/* ------------------------------------------------------------------ lookups */
/** Direct reports of `managerId` (compact list from /employees/lite/?manager=). */
export function useTeamMembers(managerId: string | null | undefined) {
  return useQuery({
    queryKey: perfKeys.team(managerId ?? ''),
    queryFn: () => get<EmployeeLite[]>('/employees/lite/', { params: { manager: managerId } }),
    enabled: !!managerId,
    staleTime: 5 * 60_000,
  })
}
