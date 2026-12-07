import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { EmployeeLite } from '@/api/types'

/* ==========================================================================
 * Types (mirror apps/announcements/serializers.py)
 * ======================================================================== */
export type AnnouncementCategory = 'general' | 'policy' | 'event' | 'celebration' | 'urgent'

export const ANNOUNCEMENT_CATEGORIES: { value: AnnouncementCategory; label: string; color: string }[] = [
  { value: 'general', label: 'General', color: 'bg-slate-100 text-slate-700' },
  { value: 'policy', label: 'Policy', color: 'bg-indigo-100 text-indigo-800' },
  { value: 'event', label: 'Event', color: 'bg-sky-100 text-sky-800' },
  { value: 'celebration', label: 'Celebration', color: 'bg-pink-100 text-pink-800' },
  { value: 'urgent', label: 'Urgent', color: 'bg-rose-100 text-rose-800' },
]

export interface Announcement {
  id: string
  title: string
  body: string
  category: AnnouncementCategory
  audience_all: boolean
  departments: string[]
  department_names: string[]
  locations: string[]
  location_names: string[]
  pinned: boolean
  important: boolean
  publish_at: string
  expires_at: string | null
  author: string | null
  author_name: string | null
  is_read: boolean
  is_published: boolean
  is_expired: boolean
  notified_at: string | null
  created_at: string
  updated_at: string
}

export interface AnnouncementPayload {
  title: string
  body: string
  category: AnnouncementCategory
  audience_all: boolean
  departments: string[]
  locations: string[]
  pinned: boolean
  important: boolean
  /** Omit on create to publish immediately (backend default: now). */
  publish_at?: string
  expires_at: string | null
}

export interface ReadReceipt {
  employee: EmployeeLite
  read_at: string | null
}

export interface AnnouncementStats {
  audience: number
  read: number
  unread: number
  read_pct: number
  read_by: ReadReceipt[]
  not_read_by: ReadReceipt[]
}

export interface Celebration {
  type: 'birthday' | 'anniversary'
  employee: EmployeeLite
  month: number
  day: number
  days_until: number
  years: number | null
}

export type PolicyCategory = 'general' | 'conduct' | 'hr' | 'leave' | 'it' | 'benefits' | 'health_safety' | 'other'

export const POLICY_CATEGORIES: { value: PolicyCategory; label: string }[] = [
  { value: 'general', label: 'General' },
  { value: 'conduct', label: 'Code of conduct' },
  { value: 'hr', label: 'HR' },
  { value: 'leave', label: 'Leave and attendance' },
  { value: 'it', label: 'IT and security' },
  { value: 'benefits', label: 'Benefits' },
  { value: 'health_safety', label: 'Health and safety' },
  { value: 'other', label: 'Other' },
]

export const POLICY_FILE_ACCEPT = '.pdf,.doc,.docx'
export const POLICY_FILE_MAX_BYTES = 10 * 1024 * 1024

export interface Policy {
  id: string
  title: string
  category: PolicyCategory
  summary: string
  body: string
  /** Absolute media URL of the attached document, if any. */
  file: string | null
  file_name: string | null
  version: string
  effective_date: string | null
  requires_acknowledgement: boolean
  is_published: boolean
  published_at: string | null
  /** Whether the current user acknowledged the current version. */
  acknowledged: boolean
  acknowledged_at: string | null
  /** Staff only: acknowledgements of the current version (null for other roles). */
  ack_count: number | null
  created_at: string
  updated_at: string
}

export interface PolicyAckRow {
  employee: EmployeeLite
  acknowledged_at: string | null
}

export interface PolicyStatus {
  version: string
  total: number
  acknowledged: number
  pending: number
  acknowledged_pct: number
  acknowledged_by: PolicyAckRow[]
  pending_by: PolicyAckRow[]
}

/* ==========================================================================
 * Query keys
 * ======================================================================== */
export const announcementKeys = {
  all: ['announcements'] as const,
  lists: ['announcements', 'list'] as const,
  list: (params: Record<string, unknown>) => ['announcements', 'list', params] as const,
  detail: (id: string) => ['announcements', 'detail', id] as const,
  unreadCount: ['announcements', 'unread-count'] as const,
  stats: (id: string) => ['announcements', 'stats', id] as const,
  celebrations: (days: number) => ['announcements', 'celebrations', days] as const,
}

export const policyKeys = {
  all: ['policies'] as const,
  list: (params: Record<string, unknown>) => ['policies', 'list', params] as const,
  detail: (id: string) => ['policies', 'detail', id] as const,
  pendingCount: ['policies', 'pending-count'] as const,
  status: (id: string) => ['policies', 'status', id] as const,
}

const BASE = '/announcements/'
const POL = '/announcements/policies/'
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

const clean = (p: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '' && v !== null))

function invalidateAnnouncements(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: announcementKeys.all })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

function invalidatePolicies(qc: QueryClient) {
  qc.invalidateQueries({ queryKey: policyKeys.all })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

/** Optimistically flag an announcement as read in every cached list page. */
function markReadInCache(qc: QueryClient, ids: string[] | 'all') {
  qc.setQueriesData<Paginated<Announcement>>({ queryKey: announcementKeys.lists }, (old) =>
    old ? { ...old, results: old.results.map((a) => (ids === 'all' || ids.includes(a.id) ? { ...a, is_read: true } : a)) } : old,
  )
}

/* ==========================================================================
 * Announcements
 * ======================================================================== */
/** Feed (published, unexpired, targeted at me). Staff pass `scope: 'all'` to also get scheduled/expired posts. */
export function useAnnouncements(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: announcementKeys.list(params),
    queryFn: () => get<Paginated<Announcement>>(BASE, { params: clean(params) }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

/** Opening an announcement marks it read on the server. */
export function useAnnouncement(id: string | undefined) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: announcementKeys.detail(id ?? ''),
    queryFn: async () => {
      const a = await get<Announcement>(`${BASE}${id}/`)
      markReadInCache(qc, [a.id])
      qc.invalidateQueries({ queryKey: announcementKeys.unreadCount })
      return a
    },
    enabled: !!id,
    retry: false,
  })
}

export function useUnreadAnnouncements() {
  return useQuery({
    queryKey: announcementKeys.unreadCount,
    queryFn: () => get<{ count: number }>(`${BASE}unread-count/`),
    staleTime: 30_000,
  })
}

export function useMarkAnnouncementRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => post<{ id: string; is_read: boolean }>(`${BASE}${id}/read/`),
    onSuccess: (_d, id) => {
      markReadInCache(qc, [id])
      qc.invalidateQueries({ queryKey: announcementKeys.unreadCount })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

export function useMarkAllAnnouncementsRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post<{ marked: number }>(`${BASE}mark-all-read/`),
    onSuccess: () => {
      markReadInCache(qc, 'all')
      invalidateAnnouncements(qc)
    },
  })
}

export function useSaveAnnouncement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: AnnouncementPayload }) =>
      id ? patch<Announcement>(`${BASE}${id}/`, body) : post<Announcement>(BASE, body),
    onSuccess: () => {
      invalidateAnnouncements(qc)
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useDeleteAnnouncement() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`${BASE}${id}/`),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: announcementKeys.detail(id) })
      invalidateAnnouncements(qc)
    },
  })
}

/** Staff only: who in the audience has / has not read it. */
export function useAnnouncementStats(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: announcementKeys.stats(id ?? ''),
    queryFn: () => get<AnnouncementStats>(`${BASE}${id}/stats/`),
    enabled: !!id && enabled,
  })
}

export function useCelebrations(days = 30) {
  return useQuery({
    queryKey: announcementKeys.celebrations(days),
    queryFn: () => get<Celebration[]>(`${BASE}celebrations/`, { params: { days } }),
    staleTime: 10 * 60_000,
  })
}

/* ==========================================================================
 * Policies
 * ======================================================================== */
/** Staff see drafts too (and `ack_count`); everyone else only published policies. */
export function usePolicies(params: Record<string, unknown>) {
  return useQuery({
    queryKey: policyKeys.list(params),
    queryFn: () => get<Paginated<Policy>>(POL, { params: clean(params) }),
    placeholderData: (prev) => prev,
  })
}

export function usePolicy(id: string | undefined) {
  return useQuery({
    queryKey: policyKeys.detail(id ?? ''),
    queryFn: () => get<Policy>(`${POL}${id}/`),
    enabled: !!id,
    retry: false,
  })
}

export function usePendingPolicies() {
  return useQuery({
    queryKey: policyKeys.pendingCount,
    queryFn: () => get<{ count: number }>(`${POL}pending-count/`),
    staleTime: 30_000,
  })
}

/** Body is JSON, or FormData when a document is attached. */
export function useSavePolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: FormData | Record<string, unknown> }) => {
      const cfg = body instanceof FormData ? MULTIPART : undefined
      return id ? patch<Policy>(`${POL}${id}/`, body, cfg) : post<Policy>(POL, body, cfg)
    },
    onSuccess: (p) => {
      qc.setQueryData(policyKeys.detail(p.id), p)
      invalidatePolicies(qc)
    },
  })
}

export function useDeletePolicy() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`${POL}${id}/`),
    onSuccess: (_d, id) => {
      qc.removeQueries({ queryKey: policyKeys.detail(id) })
      invalidatePolicies(qc)
    },
  })
}

export type PolicyAction = 'publish' | 'unpublish' | 'acknowledge'

export function usePolicyAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: PolicyAction }) => post<Policy>(`${POL}${id}/${action}/`),
    onSuccess: (p, { action }) => {
      qc.setQueryData(policyKeys.detail(p.id), p)
      invalidatePolicies(qc)
      if (action !== 'acknowledge') qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

/** Body: version (required, new label) + optional summary, body, file, effective_date. */
export function usePolicyNewVersion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: FormData | Record<string, unknown> }) =>
      post<Policy>(`${POL}${id}/new-version/`, body, body instanceof FormData ? MULTIPART : undefined),
    onSuccess: (p) => {
      qc.setQueryData(policyKeys.detail(p.id), p)
      invalidatePolicies(qc)
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

/** Staff only: acknowledgement status of the current version across working employees. */
export function usePolicyStatus(id: string | undefined, enabled = true) {
  return useQuery({
    queryKey: policyKeys.status(id ?? ''),
    queryFn: () => get<PolicyStatus>(`${POL}${id}/status/`),
    enabled: !!id && enabled,
  })
}

/** Staff only: notify (and email) everyone who has not acknowledged the current version. */
export function useRemindPolicy() {
  return useMutation({
    mutationFn: (id: string) => post<{ reminded: number }>(`${POL}${id}/remind/`),
  })
}
