import { Navigate, Route, Routes } from 'react-router'

import { RequireRole } from '@/app/guards'

import ComponentsPage from './ComponentsPage'
import EmployeeSalaryPage from './EmployeeSalaryPage'
import MyPayPage from './MyPayPage'
import PayRunDetailPage from './PayRunDetailPage'
import PayRunsPage from './PayRunsPage'
import PayrollSettingsPage from './PayrollSettingsPage'
import PayslipPage from './PayslipPage'
import StructuresPage from './StructuresPage'

/**
 * Payroll module (mounted at /payroll/*).
 *  - everyone: own payslips + YTD and own salary structure; payslip detail (the API only serves their own, once processed)
 *  - admin / HR: pay runs, salary structures, components and statutory settings
 * Managers have no extra access: the backend never shows them their team's salaries.
 */
export default function PayrollPage() {
  return (
    <Routes>
      <Route index element={<MyPayPage />} />
      <Route path="payslips/:id" element={<PayslipPage />} />
      <Route element={<RequireRole roles={['admin', 'hr']} />}>
        <Route path="runs" element={<PayRunsPage />} />
        <Route path="runs/:id" element={<PayRunDetailPage />} />
        <Route path="structures" element={<StructuresPage />} />
        <Route path="structures/:employeeId" element={<EmployeeSalaryPage />} />
        <Route path="components" element={<ComponentsPage />} />
        <Route path="settings" element={<PayrollSettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/payroll" replace />} />
    </Routes>
  )
}
