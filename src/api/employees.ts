import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { AttendanceRecord, Employee, EmployeeLite, EmployeeRow, Invitation, LeaveBalance } from '@/api/types'

export interface EmployeeListParams {
  page?: number
  page_size?: number
  search?: string
  status?: string
  department?: string
  designation?: string
  location?: string
  manager?: string
  employment_type?: string
  ordering?: string
  exclude_exited?: '0' | '1'
}

export interface Address {
  id: string
  kind: 'current' | 'permanent'
  line1: string
  line2: string
  city: string
  state: string
  postal_code: string
  country: string
}

export interface EmergencyContact {
  id: string
  name: string
  relationship: string
  phone: string
  email: string
  is_primary: boolean
}

export interface BankDetail {
  id: string
  account_holder: string
  bank_name: string
  account_number_masked: string
  ifsc_or_swift: string
  branch: string
}

export interface EmployeeDocument {
  id: string
  title: string
  kind: 'id_proof' | 'address_proof' | 'education' | 'experience' | 'contract' | 'other'
  file: string
  file_name: string | null
  expires_at: string | null
  is_verified: boolean
  notes: string
  uploaded_by: string | null
  created_at: string
}

export interface EmploymentHistory {
  id: string
  effective_date: string
  department: string | null
  department_name: string | null
  designation: string | null
  designation_title: string | null
  manager: string | null
  manager_name: string | null
  status: string
  note: string
  created_at: string
}

export interface TreeNode extends EmployeeLite {
  children: TreeNode[]
}

export interface ImportResult {
  created: number
  errors: { row: number; errors: Record<string, string[]> }[]
}

const clean = (p: object) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '' && v !== null))

export const employeeKeys = {
  all: ['employees'] as const,
  list: (p: EmployeeListParams) => ['employees', 'list', p] as const,
  detail: (id: string) => ['employees', 'detail', id] as const,
  lite: (search?: string) => ['employees', 'lite', search ?? ''] as const,
  tree: ['employees', 'tree'] as const,
  sub: (id: string, res: string) => ['employees', 'detail', id, res] as const,
}

export function useEmployees(params: EmployeeListParams) {
  return useQuery({
    queryKey: employeeKeys.list(params),
    queryFn: () => get<Paginated<EmployeeRow>>('/employees/', { params: clean(params) }),
    placeholderData: (prev) => prev,
  })
}

export function useEmployee(id: string | undefined) {
  return useQuery({
    queryKey: employeeKeys.detail(id ?? ''),
    queryFn: () => get<Employee>(`/employees/${id}/`),
    enabled: !!id,
    retry: false,
  })
}

export function useEmployeesLite(search?: string, enabled = true) {
  return useQuery({
    queryKey: employeeKeys.lite(search),
    queryFn: () => get<EmployeeLite[]>('/employees/lite/', { params: clean({ search }) }),
    enabled,
    staleTime: 60_000,
  })
}

export function useEmployeeTree() {
  return useQuery({ queryKey: employeeKeys.tree, queryFn: () => get<TreeNode[]>('/employees/tree/') })
}

export function useEmployeeHistory(id: string) {
  return useQuery({
    queryKey: employeeKeys.sub(id, 'history'),
    queryFn: () => get<EmploymentHistory[]>(`/employees/${id}/history/`),
  })
}

export function useEmployeeBalances(id: string, enabled = true) {
  return useQuery({
    queryKey: employeeKeys.sub(id, 'balances'),
    queryFn: () => get<LeaveBalance[]>(`/leave/balances/employee/${id}/`),
    enabled,
  })
}

export function useEmployeeAttendance(id: string, from: string, to: string) {
  return useQuery({
    queryKey: [...employeeKeys.sub(id, 'attendance'), from, to],
    queryFn: () =>
      get<Paginated<AttendanceRecord>>('/attendance/records/', {
        params: { employee: id, date__gte: from, date__lte: to, page_size: 100, ordering: 'date' },
      }),
  })
}

export function useSaveEmployee(id?: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      id ? patch<Employee>(`/employees/${id}/`, body) : post<Employee>('/employees/', body),
    onSuccess: (emp) => {
      qc.invalidateQueries({ queryKey: employeeKeys.all })
      qc.setQueryData(employeeKeys.detail(emp.id), emp)
    },
  })
}

export function useExitEmployee() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/employees/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: employeeKeys.all }),
  })
}

export function useInviteEmployee(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { email?: string; role: string }) => post<Invitation>(`/employees/${id}/invite/`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: employeeKeys.detail(id) }),
  })
}

export function useImportEmployees() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData()
      fd.append('file', file)
      return post<ImportResult>('/employees/import/', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: employeeKeys.all }),
  })
}

export interface BulkManagerResult {
  updated: number
  manager_promoted: boolean
  manager_name: string | null
}

/** Set (or clear, with manager=null) the reporting manager of many employees in one go. */
export function useBulkSetManager() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { employee_ids: string[]; manager: string | null }) => post<BulkManagerResult>('/employees/bulk-manager/', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: employeeKeys.all }),
  })
}

/* ---- sub-resources: addresses, emergency contacts, bank, documents ---- */
export function useSubResource<T>(employeeId: string, resource: string, enabled = true) {
  return useQuery({
    queryKey: employeeKeys.sub(employeeId, resource),
    queryFn: () => get<T[]>(`/employees/${employeeId}/${resource}/`),
    enabled,
  })
}

export function useSubMutations(employeeId: string, resource: string) {
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: employeeKeys.sub(employeeId, resource) })
  const base = `/employees/${employeeId}/${resource}/`
  const save = useMutation({
    mutationFn: ({ id, body, multipart }: { id?: string; body: Record<string, unknown> | FormData; multipart?: boolean }) => {
      const cfg = multipart ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined
      return id ? patch(`${base}${id}/`, body, cfg) : post(base, body, cfg)
    },
    onSuccess: invalidate,
  })
  const remove = useMutation({ mutationFn: (id: string) => del(`${base}${id}/`), onSuccess: invalidate })
  return { save, remove }
}
