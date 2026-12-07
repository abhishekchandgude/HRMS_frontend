import type * as React from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { type Role, useAuthStore, useIsAuthenticated } from '@/stores/auth'

export function RequireAuth() {
  const authed = useIsAuthenticated()
  const location = useLocation()
  if (!authed) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

export function RequireGuest() {
  const authed = useIsAuthenticated()
  if (authed) return <Navigate to="/" replace />
  return <Outlet />
}

export function RequireRole({ roles }: { roles: Role[] }) {
  const role = useAuthStore((s) => s.tenant?.role)
  if (!role || !roles.includes(role)) return <Navigate to="/forbidden" replace />
  return <Outlet />
}

/* Platform super-admins only (manage every company). */
export function RequireSuperuser() {
  const isSuper = useAuthStore((s) => Boolean(s.user?.is_superuser))
  if (!isSuper) return <Navigate to="/forbidden" replace />
  return <Outlet />
}

/* Home: a super-admin without a company lands on the platform overview. */
export function HomeRedirect({ children }: { children: React.ReactNode }) {
  const isSuper = useAuthStore((s) => Boolean(s.user?.is_superuser))
  const hasTenant = useAuthStore((s) => Boolean(s.tenant))
  if (isSuper && !hasTenant) return <Navigate to="/platform" replace />
  return <>{children}</>
}

export function useCan() {
  const role = useAuthStore((s) => s.tenant?.role ?? null)
  const isStaff = role === 'admin' || role === 'hr'
  const isApprover = isStaff || role === 'manager'
  const isSuperuser = useAuthStore((s) => Boolean(s.user?.is_superuser))
  return { role, isStaff, isApprover, isAdmin: role === 'admin', isSuperuser }
}
