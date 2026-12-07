import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, download, get, type Paginated, patch, post } from '@/api/client'
import type { EmployeeLite } from '@/api/types'

/* ==========================================================================
 * Types (mirror apps/payroll/serializers.py). Model DecimalFields arrive as
 * strings; values computed in views (YTD, CTC on the employees list) arrive
 * as JSON numbers.
 * ======================================================================== */
export type Money = string | number

export type ComponentKind = 'earning' | 'deduction'
export type ComponentCalculation = 'fixed' | 'percent_ctc' | 'percent_basic' | 'balancing'

export interface SalaryComponent {
  id: string
  name: string
  code: string
  kind: ComponentKind
  calculation: ComponentCalculation
  /** Amount for `fixed`, percent for the `% of` types, ignored for `balancing`. */
  value: string
  taxable: boolean
  is_active: boolean
  order: number
  created_at: string
}

export type SalaryComponentPayload = Pick<SalaryComponent, 'name' | 'code' | 'kind' | 'calculation' | 'value' | 'taxable' | 'is_active' | 'order'>

export interface PtSlab {
  up_to: number | null
  amount: number
}
export interface TdsSlab {
  up_to: number | null
  rate: number
}

export interface PayrollConfig {
  pf_enabled: boolean
  pf_employee_rate: string
  pf_employer_rate: string
  pf_wage_ceiling: string | null
  esi_enabled: boolean
  esi_employee_rate: string
  esi_employer_rate: string
  esi_gross_limit: string
  pt_enabled: boolean
  pt_slabs: PtSlab[]
  tds_enabled: boolean
  tds_regime: string
  tds_slabs: TdsSlab[]
  tds_standard_deduction: string
  tds_rebate_limit: string
  tds_cess_rate: string
  lop_basis: 'calendar'
  currency: string
  country: string
  updated_at: string
}

export type PayrollConfigPayload = Partial<Omit<PayrollConfig, 'tds_regime' | 'currency' | 'country' | 'updated_at' | 'pf_wage_ceiling' | 'pt_slabs' | 'tds_slabs'>> & {
  pf_wage_ceiling?: string | null
  pt_slabs?: { up_to: number | string | null; amount: number | string }[]
  tds_slabs?: { up_to: number | string | null; rate: number | string }[]
}

/** A structure line: monthly amount, snapshot of the component at save time. */
export interface StructureLine {
  component: string
  code: string
  name: string
  kind: ComponentKind
  taxable: boolean
  amount: string
}

export interface SalaryStructure {
  id: string
  employee: string
  employee_detail: EmployeeLite
  annual_ctc: string
  effective_from: string
  lines: StructureLine[]
  employer_pf: string
  monthly_gross: string
  monthly_deductions: string
  notes: string
  currency: string
  /** null when the serializer had no "current" context (create/update responses). */
  is_current: boolean | null
  created_at: string
  updated_at: string
}

export interface SalaryStructurePayload {
  employee?: string
  annual_ctc: string
  effective_from: string
  lines: { component: string; amount: string }[]
  notes: string
}

export interface MyStructures {
  current: SalaryStructure | null
  history: SalaryStructure[]
  currency: string
}

export interface StructureSuggestion {
  annual_ctc: string
  monthly_ctc: string
  monthly_gross: string
  employer_pf: string
  lines: StructureLine[]
  warnings: string[]
}

export interface SalaryEmployeeRow {
  employee: EmployeeLite
  annual_ctc: Money | null
  effective_from: string | null
  structure_id: string | null
}

export type PayRunStatus = 'draft' | 'processed' | 'paid'

export interface PayRun {
  id: string
  year: number
  month: number
  period_label: string
  status: PayRunStatus
  notes: string
  employee_count: number
  total_gross: string
  total_deductions: string
  total_net: string
  total_employer: string
  computed_at: string | null
  processed_at: string | null
  payment_date: string | null
  paid_at: string | null
  currency: string
  created_at: string
}

export interface RunSummary {
  computed: number
  skipped: { employee: string; name: string; reason: string }[]
  removed: number
}

export type PayRunWithSummary = PayRun & { summary: RunSummary }

export interface PayslipListItem {
  id: string
  run: string
  year: number
  month: number
  period_label: string
  run_status: PayRunStatus
  payment_date: string | null
  employee: string
  employee_detail: EmployeeLite
  days_in_month: string
  working_days: string
  lop_days: string
  lop_override: string | null
  paid_days: string
  gross_earnings: string
  total_deductions: string
  net_pay: string
  employer_contributions: string
  annual_ctc: string
  has_adjustments: boolean
  currency: string
}

export interface PayslipLine {
  code: string
  name: string
  kind: ComponentKind
  amount: string
  adjustment?: boolean
}

export interface EmployerLine {
  code: string
  name: string
  amount: string
}

export type AdjustmentCategory = 'bonus' | 'arrears' | 'reimbursement' | 'recovery' | 'other'

export interface Adjustment {
  category: AdjustmentCategory
  kind: ComponentKind
  amount: string
  note: string
  taxable: boolean
}

export interface PayslipEmployeeInfo {
  employee_code?: string
  full_name?: string
  designation?: string
  department?: string
  location?: string
  date_joined?: string | null
  date_exited?: string | null
  work_email?: string
  bank_name?: string
  account_masked?: string
  ifsc?: string
  pan?: string
}

export interface TdsInfo {
  estimate: boolean
  regime: string
  projected_annual_income: string
  standard_deduction: string
  taxable_income: string
  annual_tax: string
}

export interface PayslipMeta {
  tds?: TdsInfo
  lop_source?: 'override' | 'attendance'
}

export interface PayslipCompany {
  name: string
  address: string
  logo: string | null
  country: string
}

export interface Payslip extends PayslipListItem {
  lines: PayslipLine[]
  employer_lines: EmployerLine[]
  adjustments: Adjustment[]
  employee_info: PayslipEmployeeInfo
  meta: PayslipMeta
  company: PayslipCompany | null
  updated_at: string
}

export interface PayslipYtd {
  label: string
  from: string
  to: string
  count: number
  gross: Money
  deductions: Money
  net: Money
  tds: Money
  pf: Money
}

export interface MyPayslips {
  results: PayslipListItem[]
  /** null when the user has no employee profile. */
  ytd: PayslipYtd | null
  currency: string
}

export interface AdjustmentsPayload {
  adjustments: { category: AdjustmentCategory; kind?: ComponentKind; amount: string; note: string; taxable?: boolean }[]
  lop_override?: string | null
}

/* ==========================================================================
 * Query keys
 * ======================================================================== */
export const payrollKeys = {
  all: ['payroll'] as const,
  settings: ['payroll', 'settings'] as const,
  components: ['payroll', 'components'] as const,
  myStructures: ['payroll', 'structures', 'me'] as const,
  structures: (params: Record<string, unknown>) => ['payroll', 'structures', 'list', params] as const,
  salaryEmployees: (params: Record<string, unknown>) => ['payroll', 'structures', 'employees', params] as const,
  runs: (params: Record<string, unknown>) => ['payroll', 'runs', 'list', params] as const,
  run: (id: string) => ['payroll', 'runs', 'detail', id] as const,
  runPayslips: (id: string, search: string) => ['payroll', 'runs', 'detail', id, 'payslips', search] as const,
  myPayslips: (fy?: number) => ['payroll', 'payslips', 'me', fy ?? 'latest'] as const,
  payslips: (params: Record<string, unknown>) => ['payroll', 'payslips', 'list', params] as const,
  payslip: (id: string) => ['payroll', 'payslips', 'detail', id] as const,
}

function invalidatePayroll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: payrollKeys.all })
  qc.invalidateQueries({ queryKey: ['dashboard'] })
}

/* ==========================================================================
 * Settings (admin / HR)
 * ======================================================================== */
export function usePayrollSettings(enabled = true) {
  return useQuery({
    queryKey: payrollKeys.settings,
    queryFn: () => get<PayrollConfig>('/payroll/settings/'),
    enabled,
    staleTime: 5 * 60_000,
  })
}

export function useUpdatePayrollSettings() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: PayrollConfigPayload) => patch<PayrollConfig>('/payroll/settings/', body),
    onSuccess: (data) => {
      qc.setQueryData(payrollKeys.settings, data)
      invalidatePayroll(qc)
    },
  })
}

/* ==========================================================================
 * Salary components (admin / HR). Not paginated.
 * ======================================================================== */
export function useSalaryComponents(enabled = true) {
  return useQuery({
    queryKey: payrollKeys.components,
    queryFn: () => get<SalaryComponent[]>('/payroll/components/'),
    enabled,
    staleTime: 60_000,
  })
}

export function useSaveComponent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: SalaryComponentPayload & { id?: string }) =>
      id ? patch<SalaryComponent>(`/payroll/components/${id}/`, body) : post<SalaryComponent>('/payroll/components/', body),
    onSuccess: () => invalidatePayroll(qc),
  })
}

export function useDeleteComponent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/payroll/components/${id}/`),
    onSuccess: () => invalidatePayroll(qc),
  })
}

/* ==========================================================================
 * Salary structures
 * ======================================================================== */
/** The caller's own structure (any role). */
export function useMyStructures() {
  return useQuery({
    queryKey: payrollKeys.myStructures,
    queryFn: () => get<MyStructures>('/payroll/structures/me/'),
  })
}

/** Structures list. Staff see everyone's (filter by `employee`); others only their own. */
export function useStructures(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: payrollKeys.structures(params),
    queryFn: () => get<Paginated<SalaryStructure>>('/payroll/structures/', { params }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

/** Admin / HR: employees with their current CTC (`missing=1` = no structure yet). */
export function useSalaryEmployees(params: { page?: number; page_size?: number; search?: string; missing?: '1' }, enabled = true) {
  return useQuery({
    queryKey: payrollKeys.salaryEmployees(params),
    queryFn: () => get<Paginated<SalaryEmployeeRow>>('/payroll/structures/employees/', { params }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function useSuggestStructure() {
  return useMutation({
    mutationFn: (annual_ctc: string) => post<StructureSuggestion>('/payroll/structures/suggest/', { annual_ctc }),
  })
}

export function useSaveStructure() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: SalaryStructurePayload & { id?: string }) =>
      id ? patch<SalaryStructure>(`/payroll/structures/${id}/`, body) : post<SalaryStructure>('/payroll/structures/', body),
    onSuccess: () => {
      invalidatePayroll(qc)
      qc.invalidateQueries({ queryKey: ['employees', 'detail'] })
    },
  })
}

export function useDeleteStructure() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/payroll/structures/${id}/`),
    onSuccess: () => {
      invalidatePayroll(qc)
      qc.invalidateQueries({ queryKey: ['employees', 'detail'] })
    },
  })
}

/* ==========================================================================
 * Pay runs (admin / HR)
 * ======================================================================== */
export function usePayRuns(params: Record<string, unknown>) {
  return useQuery({
    queryKey: payrollKeys.runs(params),
    queryFn: () => get<Paginated<PayRun>>('/payroll/runs/', { params }),
    placeholderData: keepPreviousData,
  })
}

export function usePayRun(id: string | undefined) {
  return useQuery({
    queryKey: payrollKeys.run(id ?? ''),
    queryFn: () => get<PayRun>(`/payroll/runs/${id}/`),
    enabled: !!id,
  })
}

/** Every payslip of a run (not paginated), optionally filtered by employee name / code. */
export function useRunPayslips(id: string | undefined, search = '') {
  return useQuery({
    queryKey: payrollKeys.runPayslips(id ?? '', search),
    queryFn: () => get<PayslipListItem[]>(`/payroll/runs/${id}/payslips/`, { params: search ? { search } : undefined }),
    enabled: !!id,
    placeholderData: keepPreviousData,
  })
}

export function useCreatePayRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { year: number; month: number; notes: string }) => post<PayRunWithSummary>('/payroll/runs/', body),
    onSuccess: () => invalidatePayroll(qc),
  })
}

export function useRecalculatePayRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => post<PayRunWithSummary>(`/payroll/runs/${id}/recalculate/`),
    onSuccess: () => invalidatePayroll(qc),
  })
}

export function useProcessPayRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => post<PayRun>(`/payroll/runs/${id}/process/`),
    onSuccess: () => invalidatePayroll(qc),
  })
}

export function useMarkPayRunPaid() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payment_date }: { id: string; payment_date: string }) =>
      post<PayRun>(`/payroll/runs/${id}/mark-paid/`, { payment_date }),
    onSuccess: () => {
      invalidatePayroll(qc)
      qc.invalidateQueries({ queryKey: ['notifications'] })
    },
  })
}

export function useDeletePayRun() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/payroll/runs/${id}/`),
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: payrollKeys.run(id) })
      invalidatePayroll(qc)
    },
  })
}

const pad2 = (n: number) => String(n).padStart(2, '0')

export function downloadBankSheet(run: Pick<PayRun, 'id' | 'year' | 'month'>) {
  return download(`/payroll/runs/${run.id}/bank-export/`, `bank-transfer-${run.year}-${pad2(run.month)}.xlsx`)
}

export function downloadPayrollRegister(run: Pick<PayRun, 'id' | 'year' | 'month'>) {
  return download(`/payroll/runs/${run.id}/register-export/`, `payroll-register-${run.year}-${pad2(run.month)}.xlsx`)
}

/* ==========================================================================
 * Payslips
 * ======================================================================== */
/** The caller's own payslips from processed / paid runs, with year-to-date totals for financial year `fy`. */
export function useMyPayslips(fy?: number) {
  return useQuery({
    queryKey: payrollKeys.myPayslips(fy),
    queryFn: () => get<MyPayslips>('/payroll/payslips/me/', { params: fy ? { fy } : undefined }),
    placeholderData: keepPreviousData,
  })
}

/** Staff: every payslip (filter by `employee` / `run`). Others: only their own processed ones. */
export function usePayslips(params: Record<string, unknown>, enabled = true) {
  return useQuery({
    queryKey: payrollKeys.payslips(params),
    queryFn: () => get<Paginated<PayslipListItem>>('/payroll/payslips/', { params }),
    enabled,
    placeholderData: keepPreviousData,
  })
}

export function usePayslip(id: string | undefined) {
  return useQuery({
    queryKey: payrollKeys.payslip(id ?? ''),
    queryFn: () => get<Payslip>(`/payroll/payslips/${id}/`),
    enabled: !!id,
  })
}

export function useSavePayslipAdjustments() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: AdjustmentsPayload & { id: string }) => post<Payslip>(`/payroll/payslips/${id}/adjustments/`, body),
    onSuccess: (data) => {
      qc.setQueryData(payrollKeys.payslip(data.id), data)
      invalidatePayroll(qc)
    },
  })
}
