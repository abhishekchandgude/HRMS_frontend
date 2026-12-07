import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Bell,
  BellOff,
  CheckCheck,
  BookOpen,
  Briefcase,
  Building2,
  Laptop,
  LifeBuoy,
  Megaphone,
  Receipt,
  Target,
  UserCheck,
  Wallet,
  CalendarCheck,
  CalendarDays,
  ChevronDown,
  ChevronsUpDown,
  ClipboardCheck,
  ClipboardList,
  Compass,
  Gauge,
  UserCog,
  FileBarChart2,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Settings,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
  ChevronRight,
} from 'lucide-react'
import * as React from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'

import { useCompleteGuide, useLogout, useMe, useSwitchTenant } from '@/api/auth'
import { useUnreadNotificationCount } from '@/api/settings'
import { get, post } from '@/api/client'
import { usePlatformStats } from '@/api/platform'
import type { Notification } from '@/api/types'
import { Avatar, Button, Spinner } from '@/components/ui'
import { AssistantWidget } from '@/features/assistant/AssistantWidget'
import { ProductTour } from '@/features/onboarding/ProductTour'
import { TOUR_STEPS } from '@/features/onboarding/steps'
import { NotificationRow } from '@/features/notifications/NotificationRow'
import { cn, roleLabel } from '@/lib/utils'
import { toast } from '@/lib/toast'
import { type Role, useAuthStore } from '@/stores/auth'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  roles?: Role[]
  badge?: number
}

/* Shown to platform super-admins (is_superuser), above any company menus. */
const PLATFORM_NAV: NavItem[] = [
  { to: '/platform', label: 'Overview', icon: Gauge },
  { to: '/platform/approvals', label: 'Approvals', icon: ClipboardCheck },
  { to: '/platform/companies', label: 'Companies', icon: Building2 },
  { to: '/platform/users', label: 'Users', icon: UserCog },
]

const NAV: { section?: string; items: NavItem[] }[] = [
  {
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/attendance', label: 'Attendance', icon: CalendarCheck },
      { to: '/leave', label: 'Leave', icon: CalendarDays },
      { to: '/employees', label: 'People', icon: Users },
      { to: '/announcements', label: 'Announcements', icon: Megaphone },
    ],
  },
  {
    section: 'Self-service',
    items: [
      { to: '/payroll', label: 'Payroll', icon: Wallet },
      { to: '/expenses', label: 'Expenses', icon: Receipt },
      { to: '/helpdesk', label: 'Helpdesk', icon: LifeBuoy },
      { to: '/performance', label: 'Performance', icon: Target },
      { to: '/assets', label: 'Assets', icon: Laptop },
      { to: '/policies', label: 'Policies', icon: BookOpen },
      { to: '/lifecycle', label: 'Joining & exit', icon: UserCheck },
    ],
  },
  {
    section: 'Manage',
    items: [
      { to: '/approvals', label: 'Approvals', icon: ClipboardList, roles: ['admin', 'hr', 'manager'] },
      { to: '/recruitment', label: 'Recruitment', icon: Briefcase, roles: ['admin', 'hr', 'manager'] },
      { to: '/organization', label: 'Organization', icon: Network, roles: ['admin', 'hr'] },
      { to: '/reports', label: 'Reports', icon: FileBarChart2, roles: ['admin', 'hr', 'manager'] },
      { to: '/audit', label: 'Audit log', icon: ShieldCheck, roles: ['admin', 'hr'] },
      { to: '/settings', label: 'Settings', icon: Settings, roles: ['admin', 'hr'] },
    ],
  },
]

export function AppShell() {
  const [open, setOpen] = React.useState(false)
  const location = useLocation()
  const role = useAuthStore((s) => s.tenant?.role)
  const hasTenant = useAuthStore((s) => Boolean(s.tenant))
  const isSuper = useAuthStore((s) => Boolean(s.user?.is_superuser))
  const { data: stats } = usePlatformStats(isSuper)
  const user = useAuthStore((s) => s.user)
  const tenantId = useAuthStore((s) => s.tenant?.tenant_id ?? null)
  const tenantName = useAuthStore((s) => s.tenant?.name ?? '')
  const { data: me } = useMe()
  const completeGuide = useCompleteGuide()
  // First sign-in to an organisation: the server says show_guide until the tour is finished or
  // skipped once, then it is saved and never comes back.
  const [dismissedFor, setDismissedFor] = React.useState<string | null>(null)
  const firstTour = Boolean(me?.show_guide && tenantId && dismissedFor !== tenantId)
  // "Take the tour" from the user menu: a replay handled in the browser only, no API call.
  const [replay, setReplay] = React.useState(false)
  const touring = firstTour || replay
  React.useEffect(() => setOpen(false), [location.pathname])
  // on small screens the menu is off-canvas: slide it in while the tour points at it
  const sidebarOpen = open || (touring && window.innerWidth < 1024)
  const endTour = () => {
    if (firstTour) {
      setDismissedFor(tenantId)
      completeGuide.mutate()
    }
    setReplay(false)
  }

  const companyNav = hasTenant
    ? NAV.map((g) => ({ ...g, items: g.items.filter((i) => !i.roles || (role && i.roles.includes(role))) })).filter((g) => g.items.length)
    : []
  const platformNav = isSuper
    ? [{ section: 'Platform', items: PLATFORM_NAV.map((i) => (i.to === '/platform/approvals' ? { ...i, badge: stats?.companies.pending } : i)) }]
    : []
  const visible = [...platformNav, ...companyNav.map((g, i) => (i === 0 && isSuper ? { ...g, section: g.section ?? 'My company' } : g))]

  return (
    <div className="min-h-screen lg:flex">
      {/* mobile overlay */}
      {sidebarOpen && <div className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        aria-label="Main navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-64 flex flex-col bg-sidebar text-slate-300 border-r border-sidebar-border transition-transform duration-200 ease-out lg:sticky lg:top-0 lg:h-screen lg:shrink-0 lg:translate-x-0',
          sidebarOpen ? 'translate-x-0 shadow-2xl lg:shadow-none' : '-translate-x-full',
        )}
      >
        {/* brand */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-sidebar-border px-5">
          <NavLink to={hasTenant ? '/' : '/platform'} className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-sm ring-1 ring-inset ring-white/15">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <p className="text-[15px] font-semibold tracking-tight text-white">HRMS</p>
              <p className="text-[11px] text-slate-500">People workspace</p>
            </div>
          </NavLink>
          <button className="rounded-md p-1 text-slate-400 hover:bg-sidebar-hover hover:text-white lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <TenantSwitcher />

        <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 pb-4 pt-2 space-y-6">
          {visible.map((g, i) => (
            <div key={i}>
              {g.section && <p className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-500">{g.section}</p>}
              <div className="space-y-px">
                {g.items.map((it) => (
                  <NavLink
                    key={it.to}
                    to={it.to}
                    end={it.to === '/' || it.to === '/platform'}
                    data-tour={`nav:${it.to}`}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex h-9 items-center gap-3 rounded-md px-3 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-400/60',
                        isActive ? 'bg-sidebar-active text-white' : 'text-slate-400 hover:bg-sidebar-hover hover:text-slate-100',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r-full bg-primary-400" />}
                        <it.icon className={cn('h-[18px] w-[18px] shrink-0 transition-colors', isActive ? 'text-primary-300' : 'text-slate-500 group-hover:text-slate-300')} />
                        <span className="flex-1 truncate">{it.label}</span>
                        {!!it.badge && (
                          <span className="min-w-5 rounded-full bg-amber-400/15 px-1.5 text-center text-[11px] font-semibold leading-5 text-amber-300 ring-1 ring-inset ring-amber-400/30">
                            {it.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <SidebarFooter />
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/85 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <button className="-ml-1 rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
          <Crumb groups={visible} pathname={location.pathname} />
          {hasTenant && <NotificationsBell />}
          <UserMenu onStartTour={hasTenant ? () => setReplay(true) : undefined} />
        </header>
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
      {hasTenant && <AssistantWidget />}
      {touring && (
        <ProductTour
          steps={TOUR_STEPS}
          context={{ role: role ?? null, firstName: user?.first_name || user?.full_name || 'there', company: tenantName }}
          onClose={endTour}
        />
      )}
    </div>
  )
}

function TenantSwitcher() {
  const tenant = useAuthStore((s) => s.tenant)
  const memberships = useAuthStore((s) => s.memberships)
  const switchTenant = useSwitchTenant()
  const [open, setOpen] = React.useState(false)
  const navigate = useNavigate()
  const isSuper = useAuthStore((s) => Boolean(s.user?.is_superuser))
  if (!tenant) {
    return isSuper ? (
      <div className="px-3 py-3">
        <div className="flex items-center gap-2.5 rounded-lg border border-sidebar-border bg-white/[0.03] px-2.5 py-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-amber-400/15 text-amber-300 ring-1 ring-inset ring-amber-400/30"><ShieldCheck className="h-4 w-4" /></div>
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-white">Platform admin</p>
            <p className="text-[11px] text-slate-500">All companies</p>
          </div>
        </div>
      </div>
    ) : null
  }
  const others = memberships.filter((m) => m.tenant_id !== tenant.tenant_id)
  return (
    <div className="relative px-3 py-3">
      <button
        onClick={() => others.length && setOpen((o) => !o)}
        aria-haspopup={others.length > 0 ? 'menu' : undefined}
        aria-expanded={others.length > 0 ? open : undefined}
        className={cn(
          'w-full flex items-center gap-2.5 rounded-lg border border-sidebar-border bg-white/[0.03] px-2.5 py-2 text-left transition-colors',
          others.length ? 'hover:border-slate-700 hover:bg-white/[0.06]' : 'cursor-default',
        )}
      >
        <Avatar name={tenant.name} src={tenant.logo} size="sm" className="rounded-md bg-primary-600 text-white" />
        <div className="flex-1 min-w-0">
          <p className="truncate text-[13px] font-medium text-white">{tenant.name}</p>
          <p className="text-[11px] text-slate-500">{roleLabel(tenant.role)}</p>
        </div>
        {others.length > 0 && <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-500" />}
      </button>
      {open && (
        <div className="absolute left-3 right-3 z-50 mt-1 rounded-lg bg-white shadow-xl border border-slate-200 py-1 animate-fade-in">
          <p className="px-3 pb-1 pt-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-slate-400">Switch organisation</p>
          {others.map((m) => (
            <button
              key={m.tenant_id}
              className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-50 flex items-center gap-2"
              onClick={async () => {
                setOpen(false)
                try {
                  await switchTenant.mutateAsync(m.tenant_id)
                  toast.success(`Switched to ${m.name}`)
                  navigate('/')
                } catch {
                  toast.error('Could not switch organisation')
                }
              }}
            >
              <Avatar name={m.name} size="sm" />
              <span className="flex-1 truncate">{m.name}</span>
              <span className="text-xs text-slate-400">{roleLabel(m.role)}</span>
            </button>
          ))}
          {switchTenant.isPending && <div className="px-3 py-2"><Spinner className="h-4 w-4" /></div>}
        </div>
      )}
    </div>
  )
}

function SidebarFooter() {
  const user = useAuthStore((s) => s.user)
  if (!user) return null
  return (
    <div className="shrink-0 border-t border-sidebar-border p-3">
      <NavLink
        to="/profile"
        className={({ isActive }) =>
          cn('flex items-center gap-2.5 rounded-md px-2 py-2 transition-colors hover:bg-sidebar-hover', isActive && 'bg-sidebar-active')
        }
      >
        <Avatar name={user.full_name} src={user.avatar} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-slate-100">{user.full_name}</p>
          <p className="truncate text-[11px] text-slate-500">{user.email}</p>
        </div>
      </NavLink>
    </div>
  )
}

/** Section > page for the top bar, from the longest nav link that matches the current path. */
function Crumb({ groups, pathname }: { groups: { section?: string; items: NavItem[] }[]; pathname: string }) {
  let best: { section?: string; item: NavItem } | null = null
  for (const g of groups) {
    for (const it of g.items) {
      const hit = it.to === '/' ? pathname === '/' : pathname === it.to || pathname.startsWith(it.to + '/')
      if (hit && (!best || it.to.length > best.item.to.length)) best = { section: g.section, item: it }
    }
  }
  if (!best) return <div className="flex-1" />
  const Icon = best.item.icon
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-2 text-sm">
      <Icon className="hidden h-4 w-4 shrink-0 text-slate-400 sm:block" />
      {best.section && (
        <>
          <span className="hidden truncate text-slate-500 sm:inline">{best.section}</span>
          <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-slate-300 sm:block" />
        </>
      )}
      <span className="truncate font-medium text-slate-900">{best.item.label}</span>
    </nav>
  )
}

function NotificationsBell() {
  const [open, setOpen] = React.useState(false)
  const qc = useQueryClient()
  const navigate = useNavigate()
  const unread = useUnreadNotificationCount().data?.count ?? 0
  const { data, isError } = useQuery({
    queryKey: ['notifications', 'recent'],
    queryFn: () => get<{ results: Notification[] }>('/notifications/', { params: { page_size: 8 } }),
    enabled: open,
  })
  React.useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])
  const markAll = async () => {
    await post('/notifications/read-all/')
    qc.invalidateQueries({ queryKey: ['notifications'] })
  }
  const openItem = async (n: Notification) => {
    if (!n.is_read) await post(`/notifications/${n.id}/read/`)
    qc.invalidateQueries({ queryKey: ['notifications'] })
    setOpen(false)
    if (n.link) navigate(n.link)
  }
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        data-tour="notifications"
        className={cn('relative rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800', open && 'bg-slate-100 text-slate-800')}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-white tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div role="dialog" aria-label="Notifications" className="absolute right-0 z-40 mt-2 w-[22rem] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-900/5 animate-fade-in">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-900">Notifications</p>
                {unread > 0 && <span className="rounded-full bg-primary-50 px-1.5 py-0.5 text-[11px] font-medium text-primary-700 tabular-nums">{unread} new</span>}
              </div>
              {unread > 0 && (
                <button onClick={markAll} className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:text-primary-700">
                  <CheckCheck className="h-3.5 w-3.5" /> Mark all as read
                </button>
              )}
            </div>
            <div className="max-h-[26rem] overflow-y-auto divide-y divide-slate-100">
              {isError ? (
                <p className="px-4 py-8 text-center text-sm text-slate-500">Could not load notifications.</p>
              ) : !data ? (
                <div className="flex justify-center p-6"><Spinner /></div>
              ) : data.results.length === 0 ? (
                <div className="flex flex-col items-center px-6 py-10 text-center">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400"><BellOff className="h-5 w-5" /></div>
                  <p className="text-sm font-medium text-slate-900">You're all caught up</p>
                  <p className="mt-0.5 text-xs text-slate-500">New approvals and updates will show up here.</p>
                </div>
              ) : (
                data.results.map((n) => <NotificationRow key={n.id} n={n} onOpen={openItem} compact />)
              )}
            </div>
            <button
              onClick={() => { setOpen(false); navigate('/notifications') }}
              className="flex w-full items-center justify-center gap-1 border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              View all notifications <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function UserMenu({ onStartTour }: { onStartTour?: () => void }) {
  const user = useAuthStore((s) => s.user)
  const [open, setOpen] = React.useState(false)
  const logout = useLogout()
  const navigate = useNavigate()
  if (!user) return null
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} data-tour="user-menu" className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-slate-100">
        <Avatar name={user.full_name} src={user.avatar} size="sm" />
        <span className="hidden sm:block text-sm font-medium text-slate-700 max-w-[140px] truncate">{user.full_name}</span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-56 rounded-lg border border-slate-200 bg-white shadow-xl py-1 animate-fade-in">
            <div className="px-3 py-2 border-b border-slate-100">
              <p className="text-sm font-medium truncate">{user.full_name}</p>
              <p className="text-xs text-slate-500 truncate">{user.email}</p>
            </div>
            <button onClick={() => { setOpen(false); navigate('/profile') }} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><UserCircle2 className="h-4 w-4" /> My profile</button>
            {onStartTour && (
              <button onClick={() => { setOpen(false); onStartTour() }} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><Compass className="h-4 w-4" /> Take the tour</button>
            )}
            <button onClick={async () => { await logout(); navigate('/login') }} className="w-full flex items-center gap-2 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50"><LogOut className="h-4 w-4" /> Sign out</button>
          </div>
        </>
      )}
    </div>
  )
}

export function Forbidden() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <ShieldCheck className="h-12 w-12 text-slate-300 mb-3" />
      <h1>Access restricted</h1>
      <p className="text-slate-500 mt-1">Your role does not allow you to view this page.</p>
      <Button className="mt-4" variant="secondary" onClick={() => history.back()}>Go back</Button>
    </div>
  )
}

export function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-24 text-center">
      <h1>Page not found</h1>
      <p className="text-slate-500 mt-1">The page you are looking for does not exist.</p>
      <NavLink to="/" className="mt-4 text-primary-600 hover:underline">Back to dashboard</NavLink>
    </div>
  )
}
