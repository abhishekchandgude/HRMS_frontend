import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { EmployeeLite } from '@/api/types'

/* ============================================================== types
 * Mirrors hrms_backend/apps/helpdesk/serializers.py. */

export type TicketStatus = 'open' | 'in_progress' | 'waiting_on_employee' | 'resolved' | 'closed'
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent'
export type LetterKind = 'experience' | 'salary_certificate' | 'address_proof' | 'employment_verification' | 'relieving' | 'custom'
export type LetterRequestStatus = 'pending' | 'issued' | 'rejected'

export const TICKET_STATUSES: { value: TicketStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'waiting_on_employee', label: 'Waiting on employee' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
]
/** Statuses that still need work from HR (the backend's "not resolved / closed"). */
export const ACTIVE_TICKET_STATUSES: TicketStatus[] = ['open', 'in_progress', 'waiting_on_employee']

export const TICKET_PRIORITIES: { value: TicketPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
]

export const LETTER_KINDS: { value: LetterKind; label: string }[] = [
  { value: 'experience', label: 'Experience letter' },
  { value: 'salary_certificate', label: 'Salary certificate' },
  { value: 'address_proof', label: 'Address proof' },
  { value: 'employment_verification', label: 'Employment verification' },
  { value: 'relieving', label: 'Relieving letter' },
  { value: 'custom', label: 'Custom' },
]

export const LETTER_REQUEST_STATUSES: { value: LetterRequestStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'issued', label: 'Issued' },
  { value: 'rejected', label: 'Rejected' },
]

/** Ticket attachments: same limits as services.validate_upload. */
export const ATTACHMENT_EXTENSIONS = ['.pdf', '.jpg', '.jpeg', '.png']
export const ATTACHMENT_MAX_BYTES = 5 * 1024 * 1024

export interface TicketCategory {
  id: string
  name: string
  description: string
  default_assignee: string | null
  default_assignee_name: string | null
  is_active: boolean
}

export interface Ticket {
  id: string
  code: string
  number: number
  employee: string
  employee_detail: EmployeeLite
  category: string | null
  category_name: string | null
  subject: string
  description: string
  priority: TicketPriority
  status: TicketStatus
  assignee: string | null
  assignee_name: string | null
  attachment: string | null
  attachment_name: string | null
  resolved_at: string | null
  closed_at: string | null
  last_activity_at: string | null
  rating: number | null
  rating_comment: string
  comment_count: number | null
  created_at: string
  updated_at: string
}

export interface TicketComment {
  id: string
  body: string
  is_internal: boolean
  author: string | null
  author_name: string | null
  is_staff_reply: boolean
  created_at: string
}

export interface TicketStats {
  by_status: Partial<Record<TicketStatus, number>>
  unassigned: number
  mine: number
}

/** Active HR / admin user who can be assigned tickets. */
export interface StaffUser {
  id: string
  full_name: string
  email: string
}

export interface LetterTemplate {
  id: string
  name: string
  kind: LetterKind
  kind_display: string
  body: string
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Letterhead {
  name: string
  address: string
  email: string
  phone: string
  website: string
  logo: string | null
}

export interface Letter {
  id: string
  employee: string
  employee_detail: EmployeeLite
  template: string | null
  kind: LetterKind
  kind_display: string
  title: string
  body: string
  issued_by_name: string | null
  issued_at: string
  letterhead: Letterhead | null
}

export interface LetterRequest {
  id: string
  employee: string
  employee_detail: EmployeeLite
  kind: LetterKind
  kind_display: string
  purpose: string
  status: LetterRequestStatus
  decided_by_name: string | null
  decided_at: string | null
  rejection_reason: string
  letter: string | null
  created_at: string
}

/** GET letter-requests/{id}/preview/ */
export interface LetterRequestPreview {
  template: string | null
  title: string
  body: string
}

export interface TicketUpdate {
  status?: TicketStatus
  priority?: TicketPriority
  category?: string | null
  assignee?: string | null
}

export interface CategoryInput {
  name: string
  description: string
  default_assignee: string | null
  is_active: boolean
}

export interface TemplateInput {
  name: string
  kind: LetterKind
  body: string
  is_active: boolean
}

export interface IssueLetterInput {
  employee?: string
  template?: string | null
  kind?: LetterKind
  title?: string
  body?: string
}

/* ============================================================== query keys */
const BASE = '/helpdesk'

export const helpdeskKeys = {
  all: ['helpdesk'] as const,
  categoriesAll: ['helpdesk', 'categories'] as const,
  categories: (activeOnly: boolean) => ['helpdesk', 'categories', activeOnly] as const,
  ticketsAll: ['helpdesk', 'tickets'] as const,
  tickets: (params: Record<string, unknown>) => ['helpdesk', 'tickets', 'list', params] as const,
  ticket: (id: string) => ['helpdesk', 'tickets', 'detail', id] as const,
  comments: (id: string) => ['helpdesk', 'tickets', 'comments', id] as const,
  stats: ['helpdesk', 'tickets', 'stats'] as const,
  assignees: ['helpdesk', 'assignees'] as const,
  templatesAll: ['helpdesk', 'templates'] as const,
  templates: (params: Record<string, unknown>) => ['helpdesk', 'templates', 'list', params] as const,
  placeholders: ['helpdesk', 'templates', 'placeholders'] as const,
  lettersAll: ['helpdesk', 'letters'] as const,
  letters: (params: Record<string, unknown>) => ['helpdesk', 'letters', 'list', params] as const,
  letter: (id: string) => ['helpdesk', 'letters', 'detail', id] as const,
  requestsAll: ['helpdesk', 'letter-requests'] as const,
  requests: (params: Record<string, unknown>) => ['helpdesk', 'letter-requests', 'list', params] as const,
  requestPreview: (id: string, template: string) => ['helpdesk', 'letter-requests', 'preview', id, template] as const,
}

type QC = ReturnType<typeof useQueryClient>

function invalidate(qc: QC, ...keys: readonly (readonly unknown[])[]) {
  keys.forEach((queryKey) => qc.invalidateQueries({ queryKey }))
  qc.invalidateQueries({ queryKey: ['notifications'] })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

const multipart = (body: unknown) => (body instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined)

/* ============================================================== categories */
export function useTicketCategories(activeOnly = false) {
  return useQuery({
    queryKey: helpdeskKeys.categories(activeOnly),
    queryFn: () => get<TicketCategory[]>(`${BASE}/categories/`, { params: activeOnly ? { is_active: true } : undefined }),
    staleTime: 5 * 60_000,
  })
}

export function useSaveCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<CategoryInput> & { id?: string }) =>
      id ? patch<TicketCategory>(`${BASE}/categories/${id}/`, body) : post<TicketCategory>(`${BASE}/categories/`, body),
    onSuccess: () => invalidate(qc, helpdeskKeys.categoriesAll, helpdeskKeys.ticketsAll),
  })
}

export function useDeleteCategory() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`${BASE}/categories/${id}/`),
    onSuccess: () => invalidate(qc, helpdeskKeys.categoriesAll),
  })
}

/* ============================================================== tickets */
export function useTickets(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: helpdeskKeys.tickets(params),
    queryFn: () => get<Paginated<Ticket>>(`${BASE}/tickets/`, { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useTicket(id: string) {
  return useQuery({
    queryKey: helpdeskKeys.ticket(id),
    queryFn: () => get<Ticket>(`${BASE}/tickets/${id}/`),
    enabled: !!id,
    retry: false,
  })
}

/** HR / admin only. */
export function useTicketStats(enabled = true) {
  return useQuery({ queryKey: helpdeskKeys.stats, queryFn: () => get<TicketStats>(`${BASE}/tickets/stats/`), enabled })
}

/** HR / admin only: users that tickets (and category defaults) can be assigned to. */
export function useTicketAssignees(enabled = true) {
  return useQuery({
    queryKey: helpdeskKeys.assignees,
    queryFn: () => get<StaffUser[]>(`${BASE}/tickets/assignees/`),
    enabled,
    staleTime: 5 * 60_000,
  })
}

export function useCreateTicket() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: FormData | Record<string, unknown>) => post<Ticket>(`${BASE}/tickets/`, body, multipart(body)),
    onSuccess: () => invalidate(qc, helpdeskKeys.ticketsAll),
  })
}

/** HR / admin only: status, priority, category, assignee. */
export function useUpdateTicket(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: TicketUpdate) => patch<Ticket>(`${BASE}/tickets/${id}/`, body),
    onSuccess: (t) => {
      qc.setQueryData(helpdeskKeys.ticket(id), t)
      invalidate(qc, helpdeskKeys.ticketsAll)
    },
  })
}

export function useTicketComments(id: string, enabled = true) {
  return useQuery({
    queryKey: helpdeskKeys.comments(id),
    queryFn: () => get<TicketComment[]>(`${BASE}/tickets/${id}/comments/`),
    enabled: !!id && enabled,
    refetchInterval: 30_000,
  })
}

export function useAddComment(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { body: string; is_internal?: boolean }) => post<TicketComment>(`${BASE}/tickets/${id}/comments/`, body),
    // a reply can change the ticket status (reopen / back to in progress), so refresh it too
    onSuccess: () => invalidate(qc, helpdeskKeys.ticketsAll),
  })
}

export function useRateTicket(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { rating: number; comment: string }) => post<Ticket>(`${BASE}/tickets/${id}/rate/`, body),
    onSuccess: (t) => {
      qc.setQueryData(helpdeskKeys.ticket(id), t)
      invalidate(qc, helpdeskKeys.ticketsAll)
    },
  })
}

export function useCloseTicket(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post<Ticket>(`${BASE}/tickets/${id}/close/`),
    onSuccess: (t) => {
      qc.setQueryData(helpdeskKeys.ticket(id), t)
      invalidate(qc, helpdeskKeys.ticketsAll)
    },
  })
}

/* ============================================================== letter templates (HR / admin) */
export function useLetterTemplates(params: Record<string, unknown> = {}, enabled = true) {
  return useQuery({
    queryKey: helpdeskKeys.templates(params),
    queryFn: () => get<LetterTemplate[]>(`${BASE}/letter-templates/`, { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useTemplatePlaceholders(enabled = true) {
  return useQuery({
    queryKey: helpdeskKeys.placeholders,
    queryFn: () => get<string[]>(`${BASE}/letter-templates/placeholders/`),
    enabled,
    staleTime: Infinity,
  })
}

export function useSaveTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<TemplateInput> & { id?: string }) =>
      id ? patch<LetterTemplate>(`${BASE}/letter-templates/${id}/`, body) : post<LetterTemplate>(`${BASE}/letter-templates/`, body),
    onSuccess: () => invalidate(qc, helpdeskKeys.templatesAll),
  })
}

export function useDeleteTemplate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`${BASE}/letter-templates/${id}/`),
    onSuccess: () => invalidate(qc, helpdeskKeys.templatesAll),
  })
}

/** Render a template (or free text) for an employee without issuing anything. */
export function usePreviewLetter() {
  return useMutation({
    mutationFn: (body: { employee: string; template?: string | null; body?: string }) =>
      post<{ body: string }>(`${BASE}/letter-templates/preview/`, body),
  })
}

/* ============================================================== issued letters */
export function useLetters(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: helpdeskKeys.letters(params),
    queryFn: () => get<Paginated<Letter>>(`${BASE}/letters/`, { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useLetter(id: string) {
  return useQuery({
    queryKey: helpdeskKeys.letter(id),
    queryFn: () => get<Letter>(`${BASE}/letters/${id}/`),
    enabled: !!id,
    retry: false,
  })
}

/** HR / admin: issue a letter directly to an employee. */
export function useIssueLetter() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: IssueLetterInput) => post<Letter>(`${BASE}/letters/`, body),
    onSuccess: () => invalidate(qc, helpdeskKeys.lettersAll),
  })
}

/** HR / admin: revoke (delete) an issued letter; a linked request goes back to pending. */
export function useRevokeLetter() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`${BASE}/letters/${id}/`),
    onSuccess: () => invalidate(qc, helpdeskKeys.lettersAll, helpdeskKeys.requestsAll),
  })
}

/* ============================================================== letter requests */
export function useLetterRequests(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: helpdeskKeys.requests(params),
    queryFn: () => get<Paginated<LetterRequest>>(`${BASE}/letter-requests/`, { params }),
    enabled,
    placeholderData: (prev) => prev,
  })
}

export function useCreateLetterRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { kind: LetterKind; purpose: string }) => post<LetterRequest>(`${BASE}/letter-requests/`, body),
    onSuccess: () => invalidate(qc, helpdeskKeys.requestsAll),
  })
}

/** HR / admin: the rendered letter for a request, optionally from a specific template. */
export function useLetterRequestPreview(id: string | null, template = '') {
  return useQuery({
    queryKey: helpdeskKeys.requestPreview(id ?? '', template),
    queryFn: () => get<LetterRequestPreview>(`${BASE}/letter-requests/${id}/preview/`, { params: template ? { template } : undefined }),
    enabled: !!id,
    retry: false,
    staleTime: 0,
    // the result seeds an editable form: never refetch underneath the user
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useIssueLetterRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; template: string | null; title: string; body: string }) =>
      post<LetterRequest>(`${BASE}/letter-requests/${id}/issue/`, body),
    onSuccess: () => invalidate(qc, helpdeskKeys.requestsAll, helpdeskKeys.lettersAll),
  })
}

export function useRejectLetterRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => post<LetterRequest>(`${BASE}/letter-requests/${id}/reject/`, { reason }),
    onSuccess: () => invalidate(qc, helpdeskKeys.requestsAll),
  })
}
