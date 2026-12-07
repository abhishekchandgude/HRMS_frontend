import { useQuery } from '@tanstack/react-query'

import { download, get, type Paginated } from '@/api/client'
import type { Department, Designation, LeaveType, Location, ReportResult } from '@/api/types'

export type ReportKey =
  | 'headcount'
  | 'employees'
  | 'attendance-monthly'
  | 'attendance-daily'
  | 'leave-summary'
  | 'leave-requests'

export const REPORT_PATHS: Record<ReportKey, string> = {
  headcount: '/reports/headcount/',
  employees: '/reports/employees/',
  'attendance-monthly': '/reports/attendance/monthly/',
  'attendance-daily': '/reports/attendance/daily/',
  'leave-summary': '/reports/leave/summary/',
  'leave-requests': '/reports/leave/requests/',
}

export type ReportParams = Record<string, string | number | undefined>

export function useReport(key: ReportKey, params: ReportParams) {
  return useQuery({
    queryKey: ['reports', key, params],
    queryFn: () => get<ReportResult>(REPORT_PATHS[key], { params }),
  })
}

export function exportReport(key: ReportKey, params: ReportParams) {
  return download(REPORT_PATHS[key], `${key}.xlsx`, { ...params, export: 'xlsx' })
}

/* Lookup lists for filter bars (small, unpaginated by page_size). */
export function useDepartmentOptions() {
  return useQuery({
    queryKey: ['org', 'departments', 'options'],
    queryFn: () => get<Paginated<Department>>('/org/departments/', { params: { page_size: 100 } }),
    staleTime: 5 * 60_000,
  })
}
export function useLocationOptions() {
  return useQuery({
    queryKey: ['org', 'locations', 'options'],
    queryFn: () => get<Paginated<Location>>('/org/locations/', { params: { page_size: 100 } }),
    staleTime: 5 * 60_000,
  })
}
export function useDesignationOptions() {
  return useQuery({
    queryKey: ['org', 'designations', 'options'],
    queryFn: () => get<Paginated<Designation>>('/org/designations/', { params: { page_size: 100 } }),
    staleTime: 5 * 60_000,
  })
}
export function useLeaveTypeOptions() {
  return useQuery({
    queryKey: ['leave-types', 'options'],
    queryFn: () => get<Paginated<LeaveType>>('/leave/types/', { params: { page_size: 100 } }),
    staleTime: 5 * 60_000,
  })
}
