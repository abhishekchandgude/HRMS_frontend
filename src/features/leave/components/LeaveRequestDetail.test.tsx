import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { leaveRequest } from '@/test/leaveFixtures'
import { dateRange, LeaveRequestDetail } from './LeaveRequestDetail'

describe('dateRange', () => {
  it('shows single days, ranges and half days', () => {
    expect(dateRange(leaveRequest({ start_date: '2026-12-14', end_date: '2026-12-14' }))).toBe('14 Dec 2026')
    expect(dateRange(leaveRequest({ start_date: '2026-12-14', end_date: '2026-12-14', start_half: 'first' }))).toBe('14 Dec 2026 (1st half)')
    expect(dateRange(leaveRequest({ start_half: 'second', end_half: 'first' }))).toBe('14 Dec (2nd half) – 15 Dec 2026 (1st half)')
  })
})

describe('LeaveRequestDetail approval stage', () => {
  it('says a single-level request awaits approval', () => {
    render(<LeaveRequestDetail req={leaveRequest()} onClose={() => {}} />)
    expect(screen.getByText('Awaiting approval')).toBeInTheDocument()
  })

  it('says a two-level request awaits the manager, then HR', () => {
    render(<LeaveRequestDetail req={leaveRequest({ approval_levels: 2 })} onClose={() => {}} />)
    expect(screen.getByText('Awaiting manager, then HR')).toBeInTheDocument()
  })

  it('shows who approved at manager stage and that HR is next', () => {
    render(<LeaveRequestDetail onClose={() => {}} req={leaveRequest({
      approval_levels: 2, approval_stage: 2, manager_approver_name: 'Max Manager', manager_approved_at: '2026-12-05T11:00:00Z', manager_note: 'Fine by me',
    })} />)
    expect(screen.getByText('Awaiting HR approval')).toBeInTheDocument()
    expect(screen.getByText('Manager approved')).toBeInTheDocument()
    expect(screen.getByText(/Max Manager/)).toBeInTheDocument()
    expect(screen.getByText('“Fine by me”')).toBeInTheDocument()
  })

  it('renders nothing without a request', () => {
    const { container } = render(<LeaveRequestDetail req={null} onClose={() => {}} />)
    expect(container).toBeEmptyDOMElement()
  })
})
