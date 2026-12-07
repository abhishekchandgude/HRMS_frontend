import { Navigate, Route, Routes } from 'react-router'

import { useCan } from '@/app/guards'
import { useAuthStore } from '@/stores/auth'

import { AssetDetailPage } from './pages/AssetDetailPage'
import { AssignmentsPage } from './pages/AssignmentsPage'
import { CategoriesPage } from './pages/CategoriesPage'
import { InventoryPage } from './pages/InventoryPage'
import { MyAssetsPage } from './pages/MyAssetsPage'
import { MyRequestsPage } from './pages/MyRequestsPage'
import { RequestsPage } from './pages/RequestsPage'

/**
 * Assets module, mounted at /assets/* for every role. Visibility mirrors apps/assets/views.py:
 *  - everyone: my assets, my requests, asset detail (backend limits non-staff to assets currently with them / their team)
 *  - manager: team assignments (read-only)
 *  - admin/HR: inventory, all assignments, request handling, categories
 * Notification links point at /assets, /assets/requests and /assets/my-requests.
 */
export default function AssetsPage() {
  const { isStaff, isApprover } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const home = <Navigate to="/assets" replace />

  return (
    <Routes>
      {/* An admin/HR account without an employee profile has no assets of its own: start at the inventory. */}
      <Route index element={isStaff && !employeeId ? <Navigate to="/assets/inventory" replace /> : <MyAssetsPage />} />
      <Route path="my-requests" element={<MyRequestsPage />} />
      <Route path="items/:id" element={<AssetDetailPage />} />
      <Route path="assignments" element={isApprover ? <AssignmentsPage /> : home} />
      <Route path="inventory" element={isStaff ? <InventoryPage /> : home} />
      <Route path="requests" element={isStaff ? <RequestsPage /> : <Navigate to="/assets/my-requests" replace />} />
      <Route path="categories" element={isStaff ? <CategoriesPage /> : home} />
      <Route path="*" element={home} />
    </Routes>
  )
}
