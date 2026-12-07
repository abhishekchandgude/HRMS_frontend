import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import * as client from '@/api/client'
import { renderWithProviders, signInAs } from '@/test/render'

import { ClaimCompOffModal, EncashModal } from './CompOffEncash'
import { balance, leaveType } from '@/test/leaveFixtures'

vi.mock('@/api/client', async (orig) => ({ ...(await orig<typeof import('@/api/client')>()), post: vi.fn(), get: vi.fn() }))
const post = vi.mocked(client.post)

beforeEach(() => {
  signInAs('employee')
  post.mockReset()
})

describe('ClaimCompOffModal', () => {
  it('sends the worked day, credit and reason', async () => {
    post.mockResolvedValue({ id: 'c1' })
    const onClose = vi.fn()
    const { container } = renderWithProviders(<ClaimCompOffModal open onClose={onClose} validityDays={45} />)
    expect(screen.getByText(/within 45 days/)).toBeInTheDocument()
    const submit = screen.getByRole('button', { name: 'Submit claim' })
    expect(submit).toBeDisabled() // a date is required

    const user = userEvent.setup()
    const date = container.ownerDocument.querySelector('input[type="date"]') as HTMLInputElement
    await user.type(date, '2026-11-28')
    await user.selectOptions(screen.getByRole('combobox'), '0.5')
    await user.type(screen.getByPlaceholderText(/Production release/), 'Weekend deploy')
    await user.click(submit)

    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith('/leave/comp-off/', { work_date: '2026-11-28', days: '0.5', reason: 'Weekend deploy' })
  })

  it('shows the server field error next to the field', async () => {
    const { AxiosError } = await import('axios')
    const err = new AxiosError('bad', '400', undefined, undefined, {
      status: 400, data: { code: 'invalid', detail: 'Validation failed.', errors: { work_date: ['That was a regular working day, not a weekly off or holiday.'] } },
    } as never)
    post.mockRejectedValue(err)
    const { container } = renderWithProviders(<ClaimCompOffModal open onClose={() => {}} validityDays={60} />)
    const user = userEvent.setup()
    await user.type(container.ownerDocument.querySelector('input[type="date"]') as HTMLInputElement, '2026-11-27')
    await user.click(screen.getByRole('button', { name: 'Submit claim' }))
    expect(await screen.findByText(/regular working day/)).toBeInTheDocument()
  })
})

describe('EncashModal', () => {
  const el = leaveType({ allow_encashment: true, encashment_max_days: '10.0', encashment_min_balance: '3.0' })

  it('explains how much can be encashed and submits', async () => {
    post.mockResolvedValue({ id: 'e1' })
    const onClose = vi.fn()
    renderWithProviders(<EncashModal open onClose={onClose} balances={[balance(el, { available: '8.0' })]} />)
    expect(screen.getByText('Up to 5 day(s) now, keeping 3. Max 10 a year.')).toBeInTheDocument()

    const user = userEvent.setup()
    await user.type(screen.getByPlaceholderText('e.g. 5'), '4')
    await user.click(screen.getByRole('button', { name: 'Send to HR' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith('/leave/encashments/', { leave_type: 'lt-el', days: '4', reason: '' })
  })

  it('never suggests a negative amount', () => {
    renderWithProviders(<EncashModal open onClose={() => {}} balances={[balance(el, { available: '1.0' })]} />)
    expect(screen.getByText(/Up to 0 day\(s\) now/)).toBeInTheDocument()
  })
})
