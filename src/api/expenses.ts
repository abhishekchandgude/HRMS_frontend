import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, download, get, type Paginated, patch, post } from '@/api/client'
import type { EmployeeLite } from '@/api/types'

/* ---------------------------------------------------------------- Types (mirror apps/expenses/serializers.py) */
export type ClaimStatus = 'draft' | 'submitted' | 'manager_approved' | 'approved' | 'rejected' | 'reimbursed'

/** DRF DecimalFields arrive as strings; aggregates in /summary/ arrive as JSON numbers. */
export type Money = string | number

export interface ExpenseCategory {
  id: string
  name: string
  description: string
  max_per_claim: string | null
  receipt_required: boolean
  is_active: boolean
  created_at: string
}

export interface ExpenseItem {
  id: string
  claim: string
  category: string
  category_name: string
  date: string
  amount: string
  description: string
  receipt: string | null
  receipt_name: string | null
  created_at: string
}

export interface ExpenseEvent {
  id: string
  action: string
  actor_name: string | null
  note: string
  created_at: string
}

export interface ExpenseClaim {
  id: string
  employee: string
  employee_detail: EmployeeLite
  title: string
  description: string
  currency: string
  total: string
  status: ClaimStatus
  item_count: number
  submitted_at: string | null
  /** User id of the reporting manager who must decide first; null = goes straight to HR. */
  manager_user: string | null
  manager_name: string | null
  manager_approved_by_name: string | null
  manager_approved_at: string | null
  approved_by_name: string | null
  approved_at: string | null
  rejected_by_name: string | null
  rejected_at: string | null
  rejection_reason: string
  reimbursed_by_name: string | null
  reimbursed_at: string | null
  reimbursed_on: string | null
  payment_reference: string
  created_at: string
  updated_at: string
}

export interface ExpenseClaimDetail extends ExpenseClaim {
  items: ExpenseItem[]
  events: ExpenseEvent[]
}

export interface ExpenseSummaryRow {
  total: Money
  count: number
}

export interface ExpenseSummary {
  from: string
  to: string
  currency: string
  total: Money
  by_category: (ExpenseSummaryRow & { category: string })[]
  by_month: (ExpenseSummaryRow & { month: string })[]
  by_status: Partial<Record<ClaimStatus, ExpenseSummaryRow>>
  awaiting_reimbursement: Money
  awaiting_approval: number
}

export interface CategoryInput {
  name: string
  description: string
  max_per_claim: string | null
  receipt_required: boolean
  is_active: boolean
}

export type ClaimAction = 'submit' | 'approve' | 'reject' | 'reimburse'

/* ---------------------------------------------------------------- Query keys */
export const expenseKeys = {
  all: ['expenses'] as const,
  categories: (params: Record<string, unknown>) => ['expenses', 'categories', params] as const,
  claims: (params: Record<string, unknown>) => ['expenses', 'claims', 'list', params] as const,
  claim: (id: string) => ['expenses', 'claims', 'detail', id] as const,
  pending: ['expenses', 'claims', 'pending'] as const,
  summary: (params: Record<string, unknown>) => ['expenses', 'summary', params] as const,
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: expenseKeys.all })
  qc.invalidateQueries({ queryKey: ['notifications'] })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

const multipart = (body: unknown) =>
  body instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined

/* ---------------------------------------------------------------- Categories */
/** Paginated list for the category management table. */
export function useExpenseCategories(params: Record<string, unknown>) {
  return useQuery({
    queryKey: expenseKeys.categories(params),
    queryFn: () => get<Paginated<ExpenseCategory>>('/expenses/categories/', { params }),
    placeholderData: (prev) => prev,
  })
}

/** Every category (active and inactive) for pickers, labels and per-claim limit hints. */
export function useCategoryOptions() {
  const params = { page_size: 100 }
  return useQuery({
    queryKey: expenseKeys.categories(params),
    queryFn: async () => (await get<Paginated<ExpenseCategory>>('/expenses/categories/', { params })).results,
    staleTime: 5 * 60_000,
  })
}

export function useSaveCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: CategoryInput }) =>
      id ? patch<ExpenseCategory>(`/expenses/categories/${id}/`, body) : post<ExpenseCategory>('/expenses/categories/', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expenses', 'categories'] }),
  })
}

/** Deletes an unused category; the backend deactivates one that is already used on claims. */
export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/expenses/categories/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['expenses', 'categories'] }),
  })
}

/* ---------------------------------------------------------------- Claims */
export function useClaims(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: expenseKeys.claims(params),
    queryFn: () => get<Paginated<ExpenseClaim>>('/expenses/claims/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useClaim(id: string | undefined) {
  return useQuery({
    queryKey: expenseKeys.claim(id ?? ''),
    queryFn: () => get<ExpenseClaimDetail>(`/expenses/claims/${id}/`),
    enabled: !!id,
    retry: (count, err) => {
      const status = (err as { response?: { status?: number } }).response?.status
      return status !== 404 && status !== 403 && count < 2
    },
  })
}

/** Claims waiting for the caller's decision (manager stage, or HR stage for admin/HR). */
export function usePendingClaims(enabled = true) {
  return useQuery({
    queryKey: expenseKeys.pending,
    queryFn: () => get<ExpenseClaim[]>('/expenses/claims/pending/'),
    enabled,
  })
}

/** Admin/HR only. */
export function useExpenseSummary(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: expenseKeys.summary(params),
    queryFn: () => get<ExpenseSummary>('/expenses/claims/summary/', { params }),
    enabled,
    placeholderData: (prev) => prev,
    retry: false,
  })
}

export function useCreateClaim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { title: string; description: string }) => post<ExpenseClaim>('/expenses/claims/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useUpdateClaim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: { title: string; description: string } }) =>
      patch<ExpenseClaim>(`/expenses/claims/${id}/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteClaim() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/expenses/claims/${id}/`),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: expenseKeys.claim(id) })
      invalidateAll(qc)
    },
  })
}

/**
 * Workflow actions. Each returns the refreshed claim detail.
 * - submit: {}                       (owner, draft/rejected)
 * - approve: { note }                (reporting manager, then admin/HR)
 * - reject: { reason }               (same deciders; reason required)
 * - reimburse: { payment_reference, reimbursed_on? }  (admin/HR, approved claims)
 */
export function useClaimAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action, body }: { id: string; action: ClaimAction; body?: Record<string, unknown> }) =>
      post<ExpenseClaimDetail>(`/expenses/claims/${id}/${action}/`, body ?? {}),
    onSuccess: (data) => {
      qc.setQueryData(expenseKeys.claim(data.id), data)
      invalidateAll(qc)
    },
  })
}

/** Admin/HR only: downloads the filtered (non-draft) claims as xlsx. */
export function exportClaims(params: Record<string, unknown>, filename: string) {
  return download('/expenses/claims/export/', filename, params)
}

/* ---------------------------------------------------------------- Items */
/** Create (with `claim`) or update an item. Send FormData when a receipt file is attached. */
export function useSaveItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: FormData | Record<string, unknown> }) =>
      id ? patch<ExpenseItem>(`/expenses/items/${id}/`, body, multipart(body)) : post<ExpenseItem>('/expenses/items/', body, multipart(body)),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteItem() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/expenses/items/${id}/`),
    onSuccess: () => invalidateAll(qc),
  })
}
