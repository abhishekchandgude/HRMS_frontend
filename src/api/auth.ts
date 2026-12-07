import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { get, post } from '@/api/client'
import { type AuthPayload, type AuthUser, type TenantInfo, useAuthStore } from '@/stores/auth'

export interface MeResponse extends AuthUser {
  role: string | null
  tenant: TenantInfo | null
  employee_id: string | null
  memberships: { tenant_id: string; name: string; slug: string; role: string }[]
  /** True until the user finishes or skips the first-login tour in this organisation. */
  show_guide: boolean
}

export function useMe(enabled = true) {
  const setEmployeeId = useAuthStore((s) => s.setEmployeeId)
  const setUser = useAuthStore((s) => s.setUser)
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      const me = await get<MeResponse>('/auth/me/')
      setEmployeeId(me.employee_id)
      setUser(me)
      return me
    },
    enabled,
    staleTime: 5 * 60 * 1000,
  })
}

/* Mark the first-login tour as done so it is never shown again for this organisation. */
export function useCompleteGuide() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post<{ show_guide: boolean }>('/auth/guide/complete/'),
    onSuccess: () => qc.setQueryData<MeResponse>(['me'], (me) => (me ? { ...me, show_guide: false } : me)),
  })
}

export function useLogin() {
  const setSession = useAuthStore((s) => s.setSession)
  return useMutation({
    mutationFn: (body: { email: string; password: string; tenant_id?: string }) => post<AuthPayload>('/auth/login/', body),
    onSuccess: (data) => setSession(data),
  })
}

export interface SignupResult {
  /* pending: new company, waits for the platform super-admin. join_pending: waits for the chosen company's admins. */
  status: 'pending' | 'join_pending'
  company: string
  /* the new company's code (its slug); only sent when a new company registers */
  company_code?: string
  email: string
  detail: string
}

export interface CompanyMatch { id: string; name: string }
export interface CompanyLookup { matches: CompanyMatch[]; personal_email: boolean }

/* Find a company to join by its code or the domain of a work email (never the full address).
   The full company list is never public. */
export function useCompanyLookup(query: { code: string } | { domain: string } | null) {
  return useQuery({
    queryKey: ['company-lookup', query],
    queryFn: () => post<CompanyLookup>('/tenants/lookup/', query),
    enabled: !!query,
    staleTime: 60 * 1000,
    retry: false,
  })
}

/* Signup never logs in: a new company waits for a platform super-admin, a join request (tenant_id) for that company's admins. */
export function useSignup() {
  return useMutation({
    mutationFn: (body: {
      tenant_id?: string
      company_name?: string
      first_name: string
      last_name?: string
      email: string
      password: string
      timezone?: string
      country?: string
    }) => post<SignupResult>('/tenants/signup/', body),
  })
}

export function useSwitchTenant() {
  const setSession = useAuthStore((s) => s.setSession)
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (tenant_id: string) => post<AuthPayload>('/auth/switch-tenant/', { tenant_id }),
    onSuccess: (data) => {
      setSession(data)
      qc.clear()
    },
  })
}

export function useLogout() {
  const logout = useAuthStore((s) => s.logout)
  const qc = useQueryClient()
  return async () => {
    const refresh = useAuthStore.getState().refresh
    try {
      if (refresh) await post('/auth/logout/', { refresh })
    } catch {
      /* ignore */
    }
    logout()
    qc.clear()
  }
}
