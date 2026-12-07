import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type * as React from 'react'
import { MemoryRouter } from 'react-router'

import { type Role, useAuthStore } from '@/stores/auth'

/** Render inside a fresh query client and router (no retries, so failures surface at once). */
export function renderWithProviders(ui: React.ReactElement, { route = '/' }: { route?: string } = {}) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return {
    qc,
    ...render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
      </QueryClientProvider>,
    ),
  }
}

/** Put a signed-in user with `role` into the auth store. */
export function signInAs(role: Role, employeeId: string | null = 'emp-1') {
  useAuthStore.setState({
    access: 'token',
    refresh: 'refresh',
    user: {
      id: 'user-1', email: 'me@acme.test', first_name: 'Test', last_name: 'User', full_name: 'Test User',
      phone: '', avatar: null, is_superuser: false, must_change_password: false,
    },
    tenant: { tenant_id: 't-1', name: 'Acme', slug: 'acme', logo: null, timezone: 'Asia/Kolkata', settings: {}, role, is_default: true },
    memberships: [],
    employeeId,
  })
}
