import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { EmployeeLite } from '@/api/types'

/* ------------------------------------------------------------------ Types (mirror apps/assets/serializers.py) */
export type AssetStatus = 'in_stock' | 'assigned' | 'in_repair' | 'retired' | 'lost'
export type AssetCondition = 'new' | 'good' | 'fair' | 'poor' | 'damaged'
export type AssetRequestStatus = 'pending' | 'fulfilled' | 'rejected' | 'cancelled'

export const ASSET_STATUSES: [AssetStatus, string][] = [
  ['in_stock', 'In stock'],
  ['assigned', 'Assigned'],
  ['in_repair', 'In repair'],
  ['retired', 'Retired'],
  ['lost', 'Lost'],
]
/** Statuses an asset can be put in by edit / return (never `assigned`: that only happens through assign). */
export const SETTABLE_STATUSES = ASSET_STATUSES.filter(([s]) => s !== 'assigned')

export const CONDITIONS: [AssetCondition, string][] = [
  ['new', 'New'],
  ['good', 'Good'],
  ['fair', 'Fair'],
  ['poor', 'Poor'],
  ['damaged', 'Damaged'],
]

export const REQUEST_STATUSES: [AssetRequestStatus, string][] = [
  ['pending', 'Pending'],
  ['fulfilled', 'Fulfilled'],
  ['rejected', 'Rejected'],
  ['cancelled', 'Cancelled'],
]

export interface AssetCategory {
  id: string
  name: string
  description: string
  is_active: boolean
  asset_count: number
  in_stock_count: number
  created_at: string
}

export interface AssetLite {
  id: string
  asset_tag: string
  name: string
  category: string
  category_name: string
  brand: string
  model: string
  serial_number: string
  status: AssetStatus
}

export interface CurrentAssignment {
  id: string
  employee: string
  employee_detail: EmployeeLite
  assigned_at: string
  expected_return: string | null
  condition_out: AssetCondition
}

export interface Asset {
  id: string
  asset_tag: string
  name: string
  category: string
  category_name: string
  brand: string
  model: string
  serial_number: string
  purchase_date: string | null
  cost: string | null
  warranty_end: string | null
  status: AssetStatus
  location: string
  notes: string
  current_assignment: CurrentAssignment | null
  created_at: string
  updated_at: string
}

export interface AssetAssignment {
  id: string
  asset: string
  asset_detail: AssetLite
  employee: string
  employee_detail: EmployeeLite
  assigned_at: string
  expected_return: string | null
  returned_at: string | null
  condition_out: AssetCondition
  condition_in: AssetCondition | ''
  notes: string
  return_notes: string
  assigned_by_name: string | null
  returned_by_name: string | null
  is_open: boolean
  created_at: string
}

export interface AssetRequest {
  id: string
  employee: string
  employee_detail: EmployeeLite
  category: string
  category_name: string
  reason: string
  status: AssetRequestStatus
  decided_by_name: string | null
  decided_at: string | null
  decision_note: string
  assignment_detail: AssetAssignment | null
  created_at: string
}

export type AssetSummary = Record<AssetStatus, number> & { overdue_returns: number; pending_requests: number }

export interface CategoryInput {
  name: string
  description: string
  is_active: boolean
}

export interface AssetInput {
  asset_tag: string
  name: string
  category: string
  brand: string
  model: string
  serial_number: string
  purchase_date: string | null
  cost: string | null
  warranty_end: string | null
  status?: AssetStatus
  location: string
  notes: string
}

export interface AssignInput {
  employee: string
  assigned_at?: string
  expected_return?: string | null
  condition_out?: AssetCondition
  notes?: string
}

export interface ReturnInput {
  returned_at?: string
  condition_in?: AssetCondition
  notes?: string
  status?: Exclude<AssetStatus, 'assigned'>
}

export interface FulfilInput {
  asset: string
  expected_return?: string | null
  condition_out?: AssetCondition
  note?: string
}

/* ------------------------------------------------------------------ Query keys */
export const assetKeys = {
  all: ['assets'] as const,
  categories: (activeOnly: boolean) => ['assets', 'categories', activeOnly] as const,
  items: (params: Record<string, unknown>) => ['assets', 'items', params] as const,
  item: (id: string) => ['assets', 'item', id] as const,
  history: (id: string) => ['assets', 'item', id, 'history'] as const,
  summary: ['assets', 'summary'] as const,
  assignments: (params: Record<string, unknown>) => ['assets', 'assignments', params] as const,
  mine: ['assets', 'assignments', 'mine'] as const,
  requests: (params: Record<string, unknown>) => ['assets', 'requests', params] as const,
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: assetKeys.all })
  qc.invalidateQueries({ queryKey: ['notifications'] })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

/* ------------------------------------------------------------------ Categories (any member reads; admin/HR write) */
export function useAssetCategories(activeOnly = false) {
  return useQuery({
    queryKey: assetKeys.categories(activeOnly),
    queryFn: () => get<AssetCategory[]>('/assets/categories/', { params: activeOnly ? { is_active: true } : undefined }),
    staleTime: 60_000,
  })
}

export function useSaveCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<CategoryInput> & { id?: string }) =>
      id ? patch<AssetCategory>(`/assets/categories/${id}/`, body) : post<AssetCategory>('/assets/categories/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/assets/categories/${id}/`),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ------------------------------------------------------------------ Inventory */
export function useAssets(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: assetKeys.items(params),
    queryFn: () => get<Paginated<Asset>>('/assets/items/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useAsset(id: string | undefined) {
  return useQuery({
    queryKey: assetKeys.item(id ?? ''),
    queryFn: () => get<Asset>(`/assets/items/${id}/`),
    enabled: !!id,
    retry: false,
  })
}

export function useAssetHistory(id: string | undefined) {
  return useQuery({
    queryKey: assetKeys.history(id ?? ''),
    queryFn: () => get<AssetAssignment[]>(`/assets/items/${id}/history/`),
    enabled: !!id,
    retry: false,
  })
}

/** Admin/HR only. */
export function useAssetSummary(enabled = true) {
  return useQuery({ queryKey: assetKeys.summary, queryFn: () => get<AssetSummary>('/assets/items/summary/'), enabled })
}

export function useSaveAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<AssetInput> & { id?: string }) =>
      id ? patch<Asset>(`/assets/items/${id}/`, body) : post<Asset>('/assets/items/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/assets/items/${id}/`),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useAssignAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: AssignInput & { id: string }) => post<AssetAssignment>(`/assets/items/${id}/assign/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useReturnAsset() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: ReturnInput & { id: string }) => post<AssetAssignment>(`/assets/items/${id}/return/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ------------------------------------------------------------------ Assignments */
export function useAssignments(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: assetKeys.assignments(params),
    queryFn: () => get<Paginated<AssetAssignment>>('/assets/assignments/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

/** Everything ever assigned to the caller (open and returned), unpaginated. */
export function useMyAssignments() {
  return useQuery({ queryKey: assetKeys.mine, queryFn: () => get<AssetAssignment[]>('/assets/assignments/mine/') })
}

/* ------------------------------------------------------------------ Requests */
export function useAssetRequests(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: assetKeys.requests(params),
    queryFn: () => get<Paginated<AssetRequest>>('/assets/requests/', { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useCreateAssetRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { category: string; reason: string }) => post<AssetRequest>('/assets/requests/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useFulfilRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: FulfilInput & { id: string }) => post<AssetRequest>(`/assets/requests/${id}/fulfil/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useRejectRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, note }: { id: string; note: string }) => post<AssetRequest>(`/assets/requests/${id}/reject/`, { note }),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useCancelRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => post<AssetRequest>(`/assets/requests/${id}/cancel/`, {}),
    onSuccess: () => invalidateAll(qc),
  })
}
