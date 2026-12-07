import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import * as client from '@/api/client'
import type { LeavePolicy } from '@/api/types'
import { leaveType } from '@/test/leaveFixtures'
import { renderWithProviders, signInAs } from '@/test/render'

import { LeaveTypesTab } from './LeaveTypesTab'

vi.mock('@/api/client', async (orig) => ({ ...(await orig<typeof import('@/api/client')>()), post: vi.fn(), get: vi.fn(), patch: vi.fn() }))
const get = vi.mocked(client.get)
const post = vi.mocked(client.post)

const policy: LeavePolicy = { accrual: 'yearly', days_per_year: '12.0', carry_forward_max: '0.0', applicable_after_days: 0, prorate_on_joining: true, employment_types: [] }

beforeEach(() => {
  signInAs('admin')
  get.mockResolvedValue({ count: 2, next: null, previous: null, results: [
    leaveType({ policy: { ...policy }, approval_levels: 2, allow_encashment: true, encashment_max_days: '10.0' }),
    leaveType({ id: 'lt-co', name: 'Comp off', code: 'CO', is_comp_off: true, comp_off_validity_days: 45, policy: { ...policy, accrual: 'none', days_per_year: '0.0' } }),
  ] })
  post.mockReset()
})

describe('LeaveTypesTab', () => {
  it('lists the approval, comp-off and encashment rules', async () => {
    renderWithProviders(<LeaveTypesTab />)
    expect(await screen.findByText('Manager + HR')).toBeInTheDocument()
    expect(screen.getByText('Encashable · max 10/yr')).toBeInTheDocument()
    expect(screen.getByText('Comp-off · 45d validity')).toBeInTheDocument()
  })

  it('creates a two-level comp-off type, hiding encashment for it', async () => {
    post.mockResolvedValue(leaveType())
    renderWithProviders(<LeaveTypesTab />)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: /New leave type/ }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByPlaceholderText('Casual Leave'), 'Compensatory off')
    await user.type(within(dialog).getByPlaceholderText('CL'), 'co')
    await user.selectOptions(within(dialog).getByDisplayValue('Manager or HR'), '2')
    expect(within(dialog).getByLabelText(/encash unused balance/)).toBeInTheDocument()
    await user.click(within(dialog).getByLabelText(/Comp-off: earned by working/))
    expect(within(dialog).queryByLabelText(/encash unused balance/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Create' }))

    await waitFor(() => expect(post).toHaveBeenCalled())
    const [url, body] = post.mock.calls[0]
    expect(url).toBe('/leave/types/')
    expect(body).toMatchObject({ name: 'Compensatory off', code: 'CO', approval_levels: 2, is_comp_off: true, allow_encashment: false, comp_off_validity_days: 60, encashment_max_days: null })
    expect((body as { policy: { days_per_year: string } }).policy.days_per_year).toBe('0')
  })

  it('is read-only for HR: rules are visible but there is no way to add, edit or delete', async () => {
    signInAs('hr')
    renderWithProviders(<LeaveTypesTab />)
    expect(await screen.findByText('Manager + HR')).toBeInTheDocument()
    expect(screen.getByText(/Only the company admin can add or change leave types/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /New leave type/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Edit / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Delete / })).not.toBeInTheDocument()
  })
})
