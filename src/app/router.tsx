import * as React from 'react'
import { createBrowserRouter, type RouteObject } from 'react-router'

import { HomeRedirect, RequireAuth, RequireGuest, RequireRole, RequireSuperuser } from '@/app/guards'
import { AppShell, Forbidden, NotFound } from '@/app/layouts/AppShell'
import { AuthLayout } from '@/app/layouts/AuthLayout'
import { PageLoader } from '@/components/ui'

/* Lazy-load feature pages so each module is its own chunk. */
const lazy = (loader: () => Promise<{ default: React.ComponentType }>) => {
  const C = React.lazy(loader)
  return (
    <React.Suspense fallback={<PageLoader />}>
      <C />
    </React.Suspense>
  )
}

const authRoutes: RouteObject[] = [
  { path: '/login', element: lazy(() => import('@/features/auth/LoginPage')) },
  { path: '/signup', element: lazy(() => import('@/features/auth/SignupPage')) },
  { path: '/forgot-password', element: lazy(() => import('@/features/auth/ForgotPasswordPage')) },
  { path: '/reset-password', element: lazy(() => import('@/features/auth/ResetPasswordPage')) },
]

const appRoutes: RouteObject[] = [
  { index: true, element: <HomeRedirect>{lazy(() => import('@/features/dashboard/DashboardPage'))}</HomeRedirect> },
  { path: 'profile', element: lazy(() => import('@/features/profile/ProfilePage')) },
  { path: 'notifications', element: lazy(() => import('@/features/notifications/NotificationsPage')) },

  { path: 'employees', element: lazy(() => import('@/features/employees/EmployeeListPage')) },
  { path: 'employees/new', element: lazy(() => import('@/features/employees/EmployeeFormPage')) },
  { path: 'employees/:id', element: lazy(() => import('@/features/employees/EmployeeDetailPage')) },
  { path: 'employees/:id/edit', element: lazy(() => import('@/features/employees/EmployeeFormPage')) },
  { path: 'org-chart', element: lazy(() => import('@/features/employees/OrgChartPage')) },

  { path: 'attendance', element: lazy(() => import('@/features/attendance/MyAttendancePage')) },
  { path: 'attendance/team', element: lazy(() => import('@/features/attendance/TeamAttendancePage')) },
  { path: 'attendance/records', element: lazy(() => import('@/features/attendance/AttendanceRecordsPage')) },
  { path: 'attendance/regularizations', element: lazy(() => import('@/features/attendance/RegularizationsPage')) },

  { path: 'leave', element: lazy(() => import('@/features/leave/MyLeavePage')) },
  { path: 'leave/calendar', element: lazy(() => import('@/features/leave/LeaveCalendarPage')) },
  { path: 'leave/approvals', element: lazy(() => import('@/features/leave/LeaveApprovalsPage')) },
  { path: 'leave/balances', element: lazy(() => import('@/features/leave/LeaveBalancesPage')) },

  { path: 'approvals', element: lazy(() => import('@/features/leave/ApprovalsInboxPage')) },

  /* Self-service modules: each page is role-aware and may use nested <Routes> under its splat. */
  { path: 'payroll/*', element: lazy(() => import('@/features/payroll/PayrollPage')) },
  { path: 'expenses/*', element: lazy(() => import('@/features/expenses/ExpensesPage')) },
  { path: 'helpdesk/*', element: lazy(() => import('@/features/helpdesk/HelpdeskPage')) },
  { path: 'announcements/*', element: lazy(() => import('@/features/announcements/AnnouncementsPage')) },
  { path: 'policies/*', element: lazy(() => import('@/features/announcements/PoliciesPage')) },
  { path: 'performance/*', element: lazy(() => import('@/features/performance/PerformancePage')) },
  { path: 'assets/*', element: lazy(() => import('@/features/assets/AssetsPage')) },
  { path: 'lifecycle/*', element: lazy(() => import('@/features/lifecycle/LifecyclePage')) },

  {
    element: <RequireRole roles={['admin', 'hr']} />,
    children: [
      { path: 'organization', element: lazy(() => import('@/features/organization/OrganizationPage')) },
      { path: 'settings', element: lazy(() => import('@/features/settings/SettingsPage')) },
      { path: 'settings/:tab', element: lazy(() => import('@/features/settings/SettingsPage')) },
      { path: 'audit', element: lazy(() => import('@/features/settings/AuditLogPage')) },
    ],
  },
  {
    element: <RequireRole roles={['admin', 'hr', 'manager']} />,
    children: [
      { path: 'attendance/roster', element: lazy(() => import('@/features/attendance/ShiftRosterPage')) },
      { path: 'attendance/overtime', element: lazy(() => import('@/features/attendance/OvertimePage')) },
      { path: 'reports', element: lazy(() => import('@/features/reports/ReportsPage')) },
      { path: 'recruitment/*', element: lazy(() => import('@/features/recruitment/RecruitmentPage')) },
    ],
  },
  {
    /* Platform super-admin: every company, signup approvals, all users. */
    element: <RequireSuperuser />,
    children: [
      { path: 'platform', element: lazy(() => import('@/features/platform/PlatformDashboardPage')) },
      { path: 'platform/approvals', element: lazy(() => import('@/features/platform/ApprovalsPage')) },
      { path: 'platform/companies', element: lazy(() => import('@/features/platform/CompaniesPage')) },
      { path: 'platform/companies/:id', element: lazy(() => import('@/features/platform/CompanyDetailPage')) },
      { path: 'platform/users', element: lazy(() => import('@/features/platform/PlatformUsersPage')) },
    ],
  },
  { path: 'forbidden', element: <Forbidden /> },
  { path: '*', element: <NotFound /> },
]

export const router = createBrowserRouter([
  { element: <RequireGuest />, children: [{ element: <AuthLayout />, children: authRoutes }] },
  // Accept-invite works for both guests and logged-in users.
  { element: <AuthLayout />, children: [{ path: '/accept-invite', element: lazy(() => import('@/features/auth/AcceptInvitePage')) }] },
  // Public careers page of a company: no login needed.
  { path: '/careers/:slug/*', element: lazy(() => import('@/features/recruitment/CareersPage')) },
  { element: <RequireAuth />, children: [{ path: '/', element: <AppShell />, children: appRoutes }] },
])
