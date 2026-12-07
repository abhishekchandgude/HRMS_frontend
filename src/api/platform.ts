import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, type Paginated, patch, post } from '@/api/client'
import type { Tenant } from '@/api/types'

/* Platform super-admin API (/api/v1/platform/). */

export type CompanyStatus = 'pending' | 'active' | 'trial' | 'suspended' | 'rejected'
export type Plan = 'free' | 'pro' | 'enterprise'

export interface Company extends Omit<Tenant, 'status' | 'plan'> {
  status: CompanyStatus
  plan: Plan
  employee_count: number
  member_count: number
  admins: { id: string; full_name: string; email: string }[]
  reviewed_at: string | null
  reviewed_by_name: string | null
  review_note: string
  updated_at: string
}

export interface CompanyDetail extends Company {
  overview: {
    employees: { probation: number; active: number; notice: number; exited: number }
    departments: number
    locations: number
    pending_leave: number
    present_today: number
    admins: number
  }
}

export interface PlatformStats {
  companies: Record<CompanyStatus | 'total', number>
  users: { total: number; active: number; super_admins: number }
  employees: number
  signups_30d: number
  pending: Company[]
  recent: Company[]
}

export interface PlatformMember {
  id: string
  user_id: string
  email: string
  full_name: string
  role: 'admin' | 'hr' | 'manager' | 'employee'
  is_active: boolean
  user_active: boolean
  last_used_at: string | null
  last_login: string | null
  created_at: string
}

export interface PlatformEmployee {
  id: string
  employee_code: string
  full_name: string
  work_email: string
  department: string | null
  designation: string | null
  status: string
  employment_type: string
  date_joined: string | null
  has_login: boolean
}

export interface PlatformUser {
  id: string
  email: string
  full_name: string
  first_name: string
  last_name: string
  is_active: boolean
  is_superuser: boolean
  last_login: string | null
  date_joined: string
  companies: { tenant_id: string; name: string; status: CompanyStatus; role: string; is_active: boolean }[]
}

export type ReviewAction = 'approve' | 'reject' | 'suspend' | 'activate'

const KEY = ['platform'] as const

export function usePlatformStats(enabled = true) {
  return useQuery({ queryKey: [...KEY, 'stats'], queryFn: () => get<PlatformStats>('/platform/stats/'), enabled, refetchInterval: 60_000 })
}

export function useCompanies(params: { page?: number; search?: string; status?: string; plan?: string; ordering?: string }) {
  return useQuery({
    queryKey: [...KEY, 'companies', params],
    queryFn: () => get<Paginated<Company>>('/platform/companies/', { params }),
    placeholderData: keepPreviousData,
  })
}

export function useCompany(id: string | undefined) {
  return useQuery({
    queryKey: [...KEY, 'company', id],
    queryFn: () => get<CompanyDetail>(`/platform/companies/${id}/`),
    enabled: !!id,
  })
}

export function useCompanyMembers(id: string | undefined) {
  return useQuery({
    queryKey: [...KEY, 'company', id, 'members'],
    queryFn: () => get<PlatformMember[]>(`/platform/companies/${id}/members/`),
    enabled: !!id,
  })
}

export function useCompanyEmployees(id: string | undefined, params: { page?: number; search?: string; status?: string }) {
  return useQuery({
    queryKey: [...KEY, 'company', id, 'employees', params],
    queryFn: () => get<Paginated<PlatformEmployee>>(`/platform/companies/${id}/employees/`, { params }),
    enabled: !!id,
    placeholderData: keepPreviousData,
  })
}

export function usePlatformUsers(params: { page?: number; search?: string; is_active?: string; is_superuser?: string }) {
  return useQuery({
    queryKey: [...KEY, 'users', params],
    queryFn: () => get<Paginated<PlatformUser>>('/platform/users/', { params }),
    placeholderData: keepPreviousData,
  })
}

/* All mutations refresh every platform query: counts, lists and details move together. */
function useInvalidate() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ queryKey: KEY })
}

export function useReviewCompany() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, action, note, status }: { id: string; action: ReviewAction; note?: string; status?: 'active' | 'trial' }) =>
      post<Company>(`/platform/companies/${id}/${action}/`, { note, status }),
    onSuccess: invalidate,
  })
}

export function useUpdateCompany() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Partial<Pick<Company, 'name' | 'plan' | 'max_employees' | 'contact_email' | 'contact_phone' | 'industry' | 'website' | 'address' | 'timezone' | 'country' | 'currency'>>) =>
      patch<Company>(`/platform/companies/${id}/`, body),
    onSuccess: invalidate,
  })
}

export interface CreateCompanyBody {
  company_name: string
  first_name: string
  last_name?: string
  email: string
  password: string
  timezone: string
  country: string
  plan: Plan
  max_employees?: number
  status: 'active' | 'trial'
}

export function useCreateCompany() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: (body: CreateCompanyBody) => post<Company>('/platform/companies/', body),
    onSuccess: invalidate,
  })
}

export function useUpdateMember() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; role?: string; is_active?: boolean }) =>
      patch<PlatformMember>(`/platform/members/${id}/`, body),
    onSuccess: invalidate,
  })
}

export function useInviteToCompany() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; email: string; role: string }) =>
      post<{ email: string; role: string; expires_at: string }>(`/platform/companies/${id}/invite/`, body),
    onSuccess: invalidate,
  })
}

export function useUpdatePlatformUser() {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; is_active?: boolean }) => patch<PlatformUser>(`/platform/users/${id}/`, body),
    onSuccess: invalidate,
  })
}
