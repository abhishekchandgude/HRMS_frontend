/** Shared API response shapes (mirrors backend serializers). */

export interface EmployeeLite {
  id: string
  employee_code: string
  full_name: string
  first_name: string
  last_name: string
  work_email: string
  avatar: string | null
  designation_title: string | null
  department_name: string | null
  status: EmployeeStatus
}

export type EmployeeStatus = 'probation' | 'active' | 'notice' | 'exited'
export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern'

export interface EmployeeRow extends EmployeeLite {
  phone: string
  department: string | null
  designation: string | null
  location: string | null
  location_name: string | null
  manager: string | null
  manager_name: string | null
  employment_type: EmploymentType
  date_joined: string | null
  has_login: boolean
}

export interface Employee extends EmployeeRow {
  user: string | null
  user_email: string | null
  personal_email: string
  date_of_birth: string | null
  gender: string
  marital_status: string
  blood_group: string
  nationality: string
  shift: string | null
  shift_name: string | null
  manager_detail: EmployeeLite | null
  probation_end_date: string | null
  date_exited: string | null
  exit_reason: string
  notes: string
  reports_count: number
  created_at: string
  updated_at: string
}

export interface Department {
  id: string
  name: string
  code: string
  description: string
  parent: string | null
  parent_name: string | null
  head: string | null
  head_name: string | null
  is_active: boolean
  employee_count: number
}

export interface Designation {
  id: string
  title: string
  code: string
  level: number
  description: string
  is_active: boolean
  employee_count: number
}

export interface Location {
  id: string
  name: string
  code: string
  address: string
  city: string
  state: string
  country: string
  timezone: string
  is_head_office: boolean
  is_active: boolean
  /** Office coordinates for geofenced check-in; both null when not set. */
  latitude: number | null
  longitude: number | null
  /** Allowed check-in distance from the office, in metres. */
  geofence_radius_m: number
  employee_count: number
}

export interface Shift {
  id: string
  name: string
  start_time: string
  end_time: string
  is_night_shift: boolean
  break_minutes: number
  grace_minutes: number
  half_day_minutes: number
  full_day_minutes: number
  working_days: number[]
  is_default: boolean
  is_active: boolean
}

export interface Holiday {
  id: string
  name: string
  date: string
  location: string | null
  location_name: string | null
  is_optional: boolean
  description: string
}

export type AttendanceStatus =
  | 'present'
  | 'half_day'
  | 'absent'
  | 'on_leave'
  | 'holiday'
  | 'weekend'
  | 'missing_checkout'

export interface AttendanceRecord {
  id: string
  employee: string
  employee_detail: EmployeeLite
  date: string
  check_in: string | null
  check_out: string | null
  status: AttendanceStatus
  source: 'web' | 'manual' | 'regularized' | 'system'
  worked_minutes: number
  worked_hours: number
  late_minutes: number
  early_leave_minutes: number
  is_late: boolean
  shift: string | null
  shift_name: string | null
  leave_request: string | null
  note: string
  check_in_latitude?: number | null
  check_in_longitude?: number | null
  check_in_distance_m?: number | null
  check_in_accuracy_m?: number | null
  check_out_distance_m?: number | null
  outside_geofence?: boolean
}

export interface AttendanceSummary {
  present: number
  half_day: number
  absent: number
  on_leave: number
  holiday: number
  weekend: number
  missing_checkout: number
  late: number
  worked_minutes: number
}

export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled'

export interface Regularization {
  id: string
  employee: string
  employee_detail: EmployeeLite
  date: string
  requested_check_in: string | null
  requested_check_out: string | null
  reason: string
  status: RequestStatus
  approver_name: string | null
  decided_at: string | null
  decision_note: string
  created_at: string
}

export interface LeavePolicy {
  accrual: 'yearly' | 'monthly' | 'none'
  days_per_year: string
  carry_forward_max: string
  applicable_after_days: number
  prorate_on_joining: boolean
  employment_types: string[]
}

export interface LeaveType {
  id: string
  name: string
  code: string
  color: string
  description: string
  is_paid: boolean
  requires_approval: boolean
  allow_half_day: boolean
  allow_negative_balance: boolean
  max_days_per_request: string | null
  min_notice_days: number
  allow_past_dates: boolean
  approval_levels: 1 | 2
  is_comp_off: boolean
  comp_off_validity_days: number
  allow_encashment: boolean
  encashment_max_days: string | null
  encashment_min_balance: string
  is_active: boolean
  policy: LeavePolicy | null
}

export interface LeaveBalance {
  id: string
  employee: string
  employee_detail: EmployeeLite
  leave_type: string
  leave_type_detail: LeaveType
  year: number
  opening: string
  accrued: string
  adjusted: string
  used: string
  pending: string
  encashed: string
  entitled: string
  available: string
}

export type HalfDay = 'full' | 'first' | 'second'

export interface LeaveRequest {
  id: string
  employee: string
  employee_detail: EmployeeLite
  leave_type: string
  leave_type_name: string
  leave_type_color: string
  start_date: string
  end_date: string
  start_half: HalfDay
  end_half: HalfDay
  days: string
  reason: string
  status: RequestStatus
  approver_name: string | null
  decided_at: string | null
  decision_note: string
  approval_levels: 1 | 2
  approval_stage: 1 | 2
  manager_approver_name: string | null
  manager_approved_at: string | null
  manager_note: string
  contact_during_leave: string
  attachment: string | null
  attachment_name: string | null
  created_at: string
}

export interface CompOffClaim {
  id: string
  employee: string
  employee_detail: EmployeeLite
  leave_type: string
  leave_type_name: string
  work_date: string
  days: string
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'expired'
  approver_name: string | null
  decided_at: string | null
  decision_note: string
  credit_year: number | null
  expires_on: string | null
  expired_days: string
  created_at: string
}

export interface LeaveEncashment {
  id: string
  employee: string
  employee_detail: EmployeeLite
  leave_type: string
  leave_type_name: string
  year: number
  days: string
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'paid'
  per_day_rate: string | null
  amount: string | null
  approver_name: string | null
  decided_at: string | null
  decision_note: string
  pay_run_label: string | null
  paid_at: string | null
  created_at: string
}

export type NotificationKind =
  | 'leave' | 'attendance' | 'employee' | 'payroll' | 'expense' | 'helpdesk' | 'announcement'
  | 'performance' | 'recruitment' | 'lifecycle' | 'asset' | 'security' | 'system'

export interface Notification {
  id: string
  kind: NotificationKind
  title: string
  body: string
  link: string
  is_read: boolean
  read_at: string | null
  created_at: string
}

export interface Member {
  id: string
  user_id: string
  email: string
  full_name: string
  role: 'admin' | 'hr' | 'manager' | 'employee'
  is_active: boolean
  last_used_at: string | null
  created_at: string
  employee_id: string | null
}

export interface JoinRequest {
  id: string
  email: string
  full_name: string
  status: 'pending' | 'approved' | 'rejected'
  role: Member['role'] | ''
  note: string
  decided_by_name: string | null
  decided_at: string | null
  created_at: string
}

export interface Invitation {
  id: string
  email: string
  role: string
  employee: string | null
  invited_by_name: string | null
  expires_at: string
  accepted_at: string | null
  status: 'pending' | 'accepted' | 'expired'
  created_at: string
}

export interface Tenant {
  id: string
  name: string
  slug: string
  status: string
  plan: string
  max_employees: number
  timezone: string
  country: string
  currency: string
  industry: string
  website: string
  contact_email: string
  contact_phone: string
  address: string
  logo: string | null
  settings: {
    work_week: number[]
    week_start: number
    date_format: string
    leave_year_start_month: number
    allow_web_checkin: boolean
    attendance_geofence?: 'off' | 'warn' | 'enforce'
    employee_code_prefix: string
    employee_code_next: number
  }
  created_at: string
}

export interface AuditLog {
  id: string
  action: string
  model: string
  object_id: string
  object_repr: string
  changes: Record<string, unknown>
  actor: string | null
  actor_email: string | null
  ip_address: string | null
  created_at: string
}

export interface DashboardSummary {
  role: string
  today: string
  employee: EmployeeLite | null
  attendance_today?: {
    status: AttendanceStatus | null
    check_in: string | null
    check_out: string | null
    can_check_in: boolean
    can_check_out: boolean
    geofence?: 'off' | 'warn' | 'enforce'
  }
  leave_balances?: LeaveBalance[]
  my_recent_leave?: LeaveRequest[]
  upcoming_holidays: { name: string; date: string; is_optional: boolean }[]
  pending_approvals?: { leave: number; regularization: number }
  pending_leave_preview?: LeaveRequest[]
  team_today?: { total: number; present: number; on_leave: number; absent: number; not_marked: number }
  on_leave_today?: EmployeeLite[]
  org?: {
    headcount: number
    on_probation: number
    on_notice: number
    joined_this_month: number
    exited_this_month: number
    without_login: number
    by_department: { department__name: string | null; n: number }[]
  }
  new_joiners?: EmployeeLite[]
  attendance_trend?: { date: string; present: number; absent: number; on_leave: number }[]
}

export interface ReportResult {
  headers: string[]
  rows: (string | number)[][]
  [k: string]: unknown
}
