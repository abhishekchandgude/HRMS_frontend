import { render, renderHook, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'

import { signInAs } from '@/test/render'
import { useAuthStore } from '@/stores/auth'

import { RequireAuth, RequireRole, useCan } from './guards'

function at(path: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route element={element}><Route path="/secret" element={<p>secret page</p>} /></Route>
        <Route path="/login" element={<p>login page</p>} />
        <Route path="/forbidden" element={<p>forbidden page</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('route guards', () => {
  it('sends signed-out visitors to login', () => {
    useAuthStore.getState().logout()
    at('/secret', <RequireAuth />)
    expect(screen.getByText('login page')).toBeInTheDocument()
  })

  it('lets only the listed roles through', () => {
    signInAs('employee')
    at('/secret', <RequireRole roles={['admin', 'hr']} />)
    expect(screen.getByText('forbidden page')).toBeInTheDocument()
  })

  it('admits a matching role', () => {
    signInAs('hr')
    at('/secret', <RequireRole roles={['admin', 'hr']} />)
    expect(screen.getByText('secret page')).toBeInTheDocument()
  })

  it.each([
    ['admin', true, true],
    ['hr', true, true],
    ['manager', false, true],
    ['employee', false, false],
  ] as const)('useCan for %s', (role, isStaff, isApprover) => {
    signInAs(role)
    const { result } = renderHook(() => useCan())
    expect(result.current).toMatchObject({ role, isStaff, isApprover })
  })
})
