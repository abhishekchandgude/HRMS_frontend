import { Plus } from 'lucide-react'
import * as React from 'react'
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router'

import { usePendingClaims } from '@/api/expenses'
import { useCan } from '@/app/guards'
import { Button, PageHeader, Tabs } from '@/components/ui'
import { useAuthStore } from '@/stores/auth'

import { AllClaimsTab } from './AllClaimsTab'
import { ApprovalsTab } from './ApprovalsTab'
import { CategoriesTab } from './CategoriesTab'
import { ClaimDetailPage } from './ClaimDetailPage'
import { ClaimFormModal } from './components/ClaimFormModal'
import { MyClaimsTab } from './MyClaimsTab'
import { ReimbursementsTab } from './ReimbursementsTab'
import { ReportsTab } from './ReportsTab'
import { BASE, type ExpensesOutlet } from './utils'

/**
 * Expenses module (mounted at /expenses/*).
 *   /expenses                 my claims (everyone)
 *   /expenses/approvals       claims waiting for my decision (manager / HR / admin)
 *   /expenses/reimbursements  approved claims to pay out (HR / admin)
 *   /expenses/all             team claims (manager) or all claims (HR / admin)
 *   /expenses/reports         spend summary (HR / admin)
 *   /expenses/categories      categories: read-only for everyone, managed by HR / admin
 *   /expenses/claims/:id      claim detail with items, actions and history
 */
export default function ExpensesPage() {
  return (
    <Routes>
      <Route element={<ExpensesLayout />}>
        <Route index element={<MyClaimsTab />} />
        <Route path="approvals" element={<Allow approver><ApprovalsTab /></Allow>} />
        <Route path="reimbursements" element={<Allow staff><ReimbursementsTab /></Allow>} />
        <Route path="all" element={<Allow approver><AllClaimsTab /></Allow>} />
        <Route path="reports" element={<Allow staff><ReportsTab /></Allow>} />
        <Route path="categories" element={<CategoriesTab />} />
      </Route>
      <Route path="claims/:id" element={<ClaimDetailPage />} />
      <Route path="*" element={<Navigate to={BASE} replace />} />
    </Routes>
  )
}

function Allow({ staff, approver, children }: { staff?: boolean; approver?: boolean; children: React.ReactNode }) {
  const { isStaff, isApprover } = useCan()
  if ((staff && !isStaff) || (approver && !isApprover)) return <Navigate to={BASE} replace />
  return <>{children}</>
}

function ExpensesLayout() {
  const { isStaff, isApprover } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const location = useLocation()
  const navigate = useNavigate()
  const pending = usePendingClaims(isApprover)
  const [newOpen, setNewOpen] = React.useState(false)

  const current = location.pathname.slice(BASE.length).replace(/^\/+/, '').split('/')[0] ?? ''
  const tabs = [
    { value: '', label: 'My claims' },
    ...(isApprover ? [{ value: 'approvals', label: 'Approvals', count: pending.data?.length || undefined }] : []),
    ...(isStaff ? [{ value: 'reimbursements', label: 'Reimbursements' }] : []),
    ...(isApprover ? [{ value: 'all', label: isStaff ? 'All claims' : 'Team claims' }] : []),
    ...(isStaff ? [{ value: 'reports', label: 'Reports' }] : []),
    { value: 'categories', label: 'Categories' },
  ]
  const outlet: ExpensesOutlet = React.useMemo(() => ({ openNewClaim: () => setNewOpen(true), canCreate: !!employeeId }), [employeeId])

  return (
    <div>
      <PageHeader title="Expenses"
        description={isApprover ? 'Claim your work expenses, review claims and track reimbursements.' : 'Claim work expenses with receipts and track them until they are paid.'}
        actions={
          <Button onClick={() => setNewOpen(true)} disabled={!employeeId} title={employeeId ? undefined : 'Your account is not linked to an employee profile'}>
            <Plus className="h-4 w-4" /> New claim
          </Button>
        } />
      <Tabs className="mb-5" value={current} onChange={(v) => navigate(v ? `${BASE}/${v}` : BASE)} tabs={tabs} />
      <Outlet context={outlet} />
      <ClaimFormModal open={newOpen} onClose={() => setNewOpen(false)} />
    </div>
  )
}
