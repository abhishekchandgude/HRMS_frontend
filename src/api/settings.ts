import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'

import { del, get, type Paginated, patch, post } from '@/api/client'
import type { AuditLog, Employee, Invitation, JoinRequest, LeaveType, Member, Notification, Tenant } from '@/api/types'
import { type AuthUser, useAuthStore } from '@/stores/auth'

/* ------------------------------------------------------------ profile */
export function useMyEmployee() {
  return useQuery({
    queryKey: ['employees', 'me'],
    queryFn: async () => {
      try {
        return await get<Employee>('/employees/me/')
      } catch (err) {
        if (axios.isAxiosError(err) && err.response?.status === 404) return null
        throw err
      }
    },
  })
}

export function useUpdateMe() {
  const qc = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  return useMutation({
    mutationFn: (body: FormData | Partial<Pick<AuthUser, 'first_name' | 'last_name' | 'phone'>>) =>
      patch<AuthUser>('/auth/me/', body),
    onSuccess: (u) => {
      setUser(u)
      qc.invalidateQueries({ queryKey: ['me'] })
    },
  })
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { current_password: string; new_password: string }) =>
      post<{ detail: string }>('/auth/change-password/', body),
  })
}

/* ------------------------------------------------------------ notifications */
export function useNotifications(params: { page: number; is_read?: boolean; kind?: string }) {
  return useQuery({
    queryKey: ['notifications', 'list', params],
    queryFn: () => get<Paginated<Notification>>('/notifications/', { params: { ...params, page_size: 20 } }),
  })
}

/** Polled by the header bell; the Notifications page reads the same cache entry. */
export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: () => get<{ count: number }>('/notifications/unread-count/'),
    refetchInterval: 60_000,
  })
}

export function useMarkRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => post(`/notifications/${id}/read/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

export function useMarkAllRead() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post<{ updated: number }>('/notifications/read-all/'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  })
}

/* ------------------------------------------------------------ tenant */
export function useTenant() {
  return useQuery({ queryKey: ['tenant', 'me'], queryFn: () => get<Tenant>('/tenants/me/') })
}

export function useUpdateTenant() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: FormData | Record<string, unknown>) => patch<Tenant>('/tenants/me/', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tenant'] })
      qc.invalidateQueries({ queryKey: ['me'] })
    },
  })
}

/* ------------------------------------------------------------ members */
export function useMembers(params: { page: number; search?: string; role?: string; is_active?: string }) {
  return useQuery({
    queryKey: ['members', params],
    queryFn: () => get<Paginated<Member>>('/auth/members/', { params: { ...params, page_size: 25 } }),
  })
}

export function useUpdateMember() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; role?: string; is_active?: boolean }) =>
      patch<Member>(`/auth/members/${id}/`, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members'] }),
  })
}

/* ------------------------------------------------------------ join requests */
export function useJoinRequests(params: { page: number; status?: string }) {
  return useQuery({
    queryKey: ['join-requests', params],
    queryFn: () => get<Paginated<JoinRequest>>('/auth/join-requests/', { params: { ...params, page_size: 25 } }),
  })
}

export function useDecideJoinRequest() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, decision, ...body }: { id: string; decision: 'approve' | 'reject'; role?: string; note?: string }) =>
      post<JoinRequest>(`/auth/join-requests/${id}/${decision}/`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['join-requests'] })
      qc.invalidateQueries({ queryKey: ['members'] })
    },
  })
}

/* ------------------------------------------------------------ invitations */
export function useInvitations(page: number) {
  return useQuery({
    queryKey: ['invitations', page],
    queryFn: () => get<Paginated<Invitation>>('/auth/invitations/', { params: { page, page_size: 25 } }),
  })
}

export function useCreateInvitation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { email: string; role: string; employee?: string }) => post<Invitation>('/auth/invitations/', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invitations'] }),
  })
}

export function useDeleteInvitation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/auth/invitations/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invitations'] }),
  })
}

export function useResendInvitation() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => post<{ detail: string }>(`/auth/invitations/${id}/resend/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['invitations'] }),
  })
}

/* ------------------------------------------------------------ leave types */
export function useLeaveTypes(includeInactive = true) {
  return useQuery({
    queryKey: ['leave-types', includeInactive],
    queryFn: () =>
      get<Paginated<LeaveType>>('/leave/types/', {
        params: { page_size: 100, ...(includeInactive ? {} : { is_active: true }) },
      }),
  })
}

export type LeaveTypePayload = Omit<LeaveType, 'id' | 'policy'> & { policy: NonNullable<LeaveType['policy']> }

export function useSaveLeaveType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<LeaveTypePayload> & { id?: string }) =>
      id ? patch<LeaveType>(`/leave/types/${id}/`, body) : post<LeaveType>('/leave/types/', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-types'] }),
  })
}

export function useDeleteLeaveType() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/leave/types/${id}/`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['leave-types'] }),
  })
}

/* ------------------------------------------------------------ audit */
export function useAuditLogs(params: { page: number; action?: string; model?: string; search?: string }) {
  return useQuery({
    queryKey: ['audit', params],
    queryFn: () => get<Paginated<AuditLog>>('/audit/logs/', { params: { ...params, page_size: 25 } }),
  })
}
