import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { Department, Designation, Holiday, Location, Shift } from '@/api/types'

export type OrgResource = 'locations' | 'departments' | 'designations' | 'shifts' | 'holidays'

export interface DepartmentNode extends Department {
  children: DepartmentNode[]
}

const clean = (p: object) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '' && v !== null))

export const orgKeys = {
  list: (res: OrgResource, params?: Record<string, unknown>) => ['org', res, params ?? {}] as const,
  tree: ['org', 'departments', 'tree'] as const,
}

/** Fetch every row of an org resource (they are small lists; page_size max is 100 so we page through). */
async function fetchAll<T>(res: OrgResource, params: Record<string, unknown> = {}) {
  const out: T[] = []
  let page = 1
  for (;;) {
    const data = await get<Paginated<T>>(`/org/${res}/`, { params: { ...clean(params), page, page_size: 100 } })
    out.push(...data.results)
    if (!data.next || page > 50) break
    page += 1
  }
  return out
}

export function useOrgList<T>(res: OrgResource, params: Record<string, unknown> = {}, enabled = true) {
  return useQuery({
    queryKey: orgKeys.list(res, params),
    queryFn: () => fetchAll<T>(res, params),
    enabled,
    staleTime: 60_000,
  })
}

export const useDepartments = (params?: Record<string, unknown>) => useOrgList<Department>('departments', params)
export const useDesignations = (params?: Record<string, unknown>) => useOrgList<Designation>('designations', params)
export const useLocations = (params?: Record<string, unknown>) => useOrgList<Location>('locations', params)
export const useShifts = (params?: Record<string, unknown>) => useOrgList<Shift>('shifts', params)
export const useHolidays = (params?: Record<string, unknown>) => useOrgList<Holiday>('holidays', params)

export function useDepartmentTree(enabled = true) {
  return useQuery({ queryKey: orgKeys.tree, queryFn: () => get<DepartmentNode[]>('/org/departments/tree/'), enabled })
}

export function useOrgMutations(res: OrgResource) {
  const qc = useQueryClient()
  const invalidate = () => qc.invalidateQueries({ queryKey: ['org', res] })
  const save = useMutation({
    mutationFn: ({ id, body }: { id?: string; body: Record<string, unknown> }) =>
      id ? patch(`/org/${res}/${id}/`, body) : post(`/org/${res}/`, body),
    onSuccess: invalidate,
  })
  const remove = useMutation({ mutationFn: (id: string) => del(`/org/${res}/${id}/`), onSuccess: invalidate })
  return { save, remove }
}
