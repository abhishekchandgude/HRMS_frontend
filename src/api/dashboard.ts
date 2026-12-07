import { useQuery } from '@tanstack/react-query'

import { get } from '@/api/client'
import type { DashboardSummary } from '@/api/types'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard', 'summary'],
    queryFn: () => get<DashboardSummary>('/dashboard/summary/'),
    refetchInterval: 120_000,
  })
}

// Check-in / check-out live with the attendance hooks (they also refresh the dashboard and send the location).
export { useCheckIn, useCheckOut } from '@/api/attendance'
