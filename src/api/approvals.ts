/* Unified approvals inbox: the few hooks the module APIs don't already provide, plus the
 * per-section counts that drive the inbox tiles and tabs. Everything else is imported from
 * the module API files (leave, attendance, expenses, lifecycle, assets, helpdesk, performance, recruitment). */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { usePendingRegularizations } from '@/api/attendance'
import { useAssetRequests } from '@/api/assets'
import { get, post } from '@/api/client'
import { usePendingClaims } from '@/api/expenses'
import { useLetterRequests } from '@/api/helpdesk'
import { usePendingCompOff, usePendingEncashments, usePendingLeave } from '@/api/leave'
import { usePendingResignations } from '@/api/lifecycle'
import { useReviews } from '@/api/performance'
import { type Interview, recruitmentKeys } from '@/api/recruitment'
import type { AttendanceRecord } from '@/api/types'
import { useCan } from '@/app/guards'

/* ---------------------------------------------------------------- Overtime (apps/attendance/views.py) */
export type OvertimeStatus = 'none' | 'pending' | 'approved' | 'rejected'

/** AttendanceRecordSerializer incl. the overtime fields (not all of them are on the shared AttendanceRecord type). */
export interface OvertimeRecord extends Omit<AttendanceRecord, 'overtime_minutes' | 'overtime_hours' | 'overtime_status' | 'overtime_approver_name' | 'overtime_decided_at' | 'overtime_note'> {
  overtime_minutes: number
  overtime_hours: number
  overtime_status: OvertimeStatus
  overtime_approver_name: string | null
  overtime_decided_at: string | null
  overtime_note: string
}

export const approvalKeys = {
  /** Lives under ['attendance'] so the attendance module's own invalidations refresh it too. */
  overtimePending: ['attendance', 'overtime', 'pending'] as const,
}

/**
 * GET /attendance/records/overtime/?status=: overtime in my approval scope
 * (managers: everyone below them; HR/admin: everyone but themselves). Max 500, newest first.
 */
export function useOvertime(status: Exclude<OvertimeStatus, 'none'> | 'all', enabled = true) {
  return useQuery({
    queryKey: ['attendance', 'overtime', status] as const,
    queryFn: () => get<OvertimeRecord[]>('/attendance/records/overtime/', { params: { status } }),
    enabled,
  })
}

export function usePendingOvertime(enabled = true) {
  return useOvertime('pending', enabled)
}

/** POST /attendance/records/:id/overtime-approve/ | overtime-reject/ {note}. Manager up the chain or HR/admin, never self. */
export function useDecideOvertime() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, note }: { id: string; action: 'approve' | 'reject'; note?: string }) =>
      post<OvertimeRecord>(`/attendance/records/${id}/overtime-${action}/`, { note: note ?? '' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['attendance'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

/* ---------------------------------------------------------------- Interview feedback I owe (apps/recruitment) */
/**
 * GET /recruitment/interviews/mine/ (admin/HR/manager only), narrowed to the interviews still
 * waiting for my feedback. Shares the cache entry of useMyInterviews().
 */
export function useInterviewFeedbackTodo(enabled = true) {
  return useQuery({
    queryKey: recruitmentKeys.myInterviews,
    queryFn: () => get<Interview[]>('/recruitment/interviews/mine/'),
    select: (rows) => rows.filter((i) => i.my_feedback_pending),
    enabled,
  })
}

/* ---------------------------------------------------------------- Inbox sections */
export type InboxKind = 'leave' | 'compoff' | 'encashment' | 'regularization' | 'overtime' | 'expense' | 'resignation' | 'asset' | 'letter' | 'review' | 'interview'

/** Query params shared by the inbox sections and their counts, so both hit the same cache entry. */
export const PENDING_ASSET_PARAMS = { status: 'pending', ordering: 'created_at', page_size: 50 }
export const PENDING_LETTER_PARAMS = { status: 'pending', page_size: 50 }
export const REVIEW_TODO_PARAMS = { scope: 'to_review', ordering: 'created_at', page_size: 50 }

export interface InboxSectionState {
  kind: InboxKind
  /** The caller can act on this type (role gate mirrors the backend). */
  visible: boolean
  count: number
  isPending: boolean
  isError: boolean
}

function state(kind: InboxKind, visible: boolean, q: { isPending: boolean; isError: boolean }, count: number): InboxSectionState {
  // A disabled query stays `isPending` forever; only report loading for the ones that run.
  return { kind, visible, count: visible ? count : 0, isPending: visible && q.isPending, isError: visible && q.isError }
}

/**
 * One entry per inbox section with its pending count. Role gates follow the backend:
 *  - leave / comp-off / regularization / overtime / resignation: admin, HR, manager (APPROVERS)
 *  - leave encashment: admin, HR
 *  - expense: anyone; managers of any role may be the claim's reporting manager (shown when non-empty for non-approvers)
 *  - asset / letter requests: admin, HR (STAFF_ONLY decisions)
 *  - review to-do: anyone who is a reviewer (shown when non-empty for non-approvers)
 *  - interview feedback: admin, HR, manager (recruitment is RECRUITERS-only)
 */
export function useInboxSections(): InboxSectionState[] {
  const { isStaff, isApprover } = useCan()
  const leave = usePendingLeave(isApprover)
  const compOff = usePendingCompOff(isApprover)
  const encash = usePendingEncashments(isStaff)
  const regs = usePendingRegularizations(isApprover)
  const overtime = usePendingOvertime(isApprover)
  const expenses = usePendingClaims()
  const resignations = usePendingResignations(isApprover)
  const assets = useAssetRequests(PENDING_ASSET_PARAMS, isStaff)
  const letters = useLetterRequests(PENDING_LETTER_PARAMS, isStaff)
  const reviews = useReviews(REVIEW_TODO_PARAMS)
  const interviews = useInterviewFeedbackTodo(isApprover)

  const expenseCount = expenses.data?.length ?? 0
  const reviewCount = reviews.data?.count ?? 0
  return [
    state('leave', isApprover, leave, leave.data?.length ?? 0),
    state('compoff', isApprover, compOff, compOff.data?.length ?? 0),
    state('encashment', isStaff, encash, encash.data?.length ?? 0),
    state('regularization', isApprover, regs, regs.data?.length ?? 0),
    state('overtime', isApprover, overtime, overtime.data?.length ?? 0),
    state('expense', isApprover || expenseCount > 0, expenses, expenseCount),
    state('resignation', isApprover, resignations, resignations.data?.length ?? 0),
    state('asset', isStaff, assets, assets.data?.count ?? 0),
    state('letter', isStaff, letters, letters.data?.count ?? 0),
    state('review', isApprover || reviewCount > 0, reviews, reviewCount),
    state('interview', isApprover, interviews, interviews.data?.length ?? 0),
  ]
}
