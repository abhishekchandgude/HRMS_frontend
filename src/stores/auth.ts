import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Role = 'admin' | 'hr' | 'manager' | 'employee'

export interface AuthUser {
  id: string
  email: string
  first_name: string
  last_name: string
  full_name: string
  phone: string
  avatar: string | null
  is_superuser: boolean
  must_change_password: boolean
}

export interface TenantInfo {
  tenant_id: string
  name: string
  slug: string
  logo: string | null
  timezone: string
  settings: Record<string, unknown>
  role: Role
  is_default: boolean
}

export interface AuthPayload {
  access: string
  refresh: string
  user: AuthUser
  tenant: TenantInfo | null
  memberships: TenantInfo[]
}

interface AuthState {
  access: string | null
  refresh: string | null
  user: AuthUser | null
  tenant: TenantInfo | null
  memberships: TenantInfo[]
  employeeId: string | null
  setSession: (p: AuthPayload) => void
  setTokens: (access: string, refresh: string) => void
  setUser: (u: Partial<AuthUser>) => void
  setEmployeeId: (id: string | null) => void
  logout: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      access: null,
      refresh: null,
      user: null,
      tenant: null,
      memberships: [],
      employeeId: null,
      setSession: (p) =>
        set({ access: p.access, refresh: p.refresh, user: p.user, tenant: p.tenant, memberships: p.memberships }),
      setTokens: (access, refresh) => set({ access, refresh }),
      setUser: (u) => set((s) => ({ user: s.user ? { ...s.user, ...u } : s.user })),
      setEmployeeId: (employeeId) => set({ employeeId }),
      logout: () => set({ access: null, refresh: null, user: null, tenant: null, memberships: [], employeeId: null }),
    }),
    { name: 'hrms-auth' },
  ),
)

export const useRole = () => useAuthStore((s) => s.tenant?.role ?? null)
export const useIsStaff = () => useAuthStore((s) => s.tenant?.role === 'admin' || s.tenant?.role === 'hr')
export const useIsApprover = () =>
  useAuthStore((s) => ['admin', 'hr', 'manager'].includes(s.tenant?.role ?? ''))
export const useIsAuthenticated = () => useAuthStore((s) => Boolean(s.access && s.user))
