import type { LeaveBalance, LeaveRequest, LeaveType } from '@/api/types'

export const employee = { id: 'emp-1', full_name: 'Eve Adams', employee_code: 'EMP001', avatar: null, designation_title: 'Engineer', department_name: 'Tech' } as never

export function leaveType(over: Partial<LeaveType> = {}): LeaveType {
  return {
    id: 'lt-el', name: 'Earned Leave', code: 'EL', color: '#2563eb', description: '', is_paid: true, requires_approval: true,
    allow_half_day: true, allow_negative_balance: false, max_days_per_request: null, min_notice_days: 0, allow_past_dates: true,
    approval_levels: 1, is_comp_off: false, comp_off_validity_days: 60, allow_encashment: false, encashment_max_days: null,
    encashment_min_balance: '0.0', is_active: true, policy: null, ...over,
  }
}

export function balance(lt: LeaveType, over: Partial<LeaveBalance> = {}): LeaveBalance {
  return {
    id: `bal-${lt.id}`, employee: 'emp-1', employee_detail: employee, leave_type: lt.id, leave_type_detail: lt, year: 2026,
    opening: '0.0', accrued: '12.0', adjusted: '0.0', used: '0.0', pending: '0.0', encashed: '0.0', entitled: '12.0', available: '12.0', ...over,
  }
}

export function leaveRequest(over: Partial<LeaveRequest> = {}): LeaveRequest {
  return {
    id: 'lr-1', employee: 'emp-1', employee_detail: employee, leave_type: 'lt-el', leave_type_name: 'Earned Leave', leave_type_color: '#2563eb',
    start_date: '2026-12-14', end_date: '2026-12-15', start_half: 'full', end_half: 'full', days: '2.0', reason: 'Family trip',
    status: 'pending', approver_name: null, decided_at: null, decision_note: '', approval_levels: 1, approval_stage: 1,
    manager_approver_name: null, manager_approved_at: null, manager_note: '', contact_during_leave: '', attachment: null,
    attachment_name: null, created_at: '2026-12-05T10:00:00Z', ...over,
  }
}
