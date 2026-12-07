/* Building blocks shared by the asset pages. */
import { Armchair, Car, Headphones, Keyboard, Laptop, Monitor, Package, Printer, Smartphone, Tablet } from 'lucide-react'
import type * as React from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { type AssetCondition, type AssetRequestStatus, type AssetStatus, useAssetSummary } from '@/api/assets'
import { useCan } from '@/app/guards'
import { Badge, PageHeader, Tabs } from '@/components/ui'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { ASSET_STATUS_COLORS, assetStatusLabel, CONDITION_COLORS, conditionLabel, REQUEST_STATUS_COLORS, requestStatusLabel } from '../utils'

/* ---------------------------------------------------------------- Module header + sub-navigation */
export function AssetsShell({ description, actions, children }: { description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode }) {
  const { isStaff, isApprover } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const summary = useAssetSummary(isStaff)

  const tabs: { value: string; label: string; count?: number }[] = []
  if (employeeId || !isStaff) tabs.push({ value: '/assets', label: 'My assets' }, { value: '/assets/my-requests', label: 'My requests' })
  if (isStaff) {
    tabs.push(
      { value: '/assets/inventory', label: 'Inventory' },
      { value: '/assets/assignments', label: 'Assignments' },
      { value: '/assets/requests', label: 'Requests', count: summary.data?.pending_requests || undefined },
      { value: '/assets/categories', label: 'Categories' },
    )
  } else if (isApprover) {
    tabs.push({ value: '/assets/assignments', label: 'Team assets' })
  }
  const current = pathname.replace(/\/+$/, '') || '/assets'

  return (
    <div>
      <PageHeader title="Assets" description={description} actions={actions} />
      {tabs.length > 1 && <Tabs className="mb-5 flex-wrap" tabs={tabs} value={current} onChange={(v) => navigate(v)} />}
      {children}
    </div>
  )
}

/* ---------------------------------------------------------------- Badges */
export function AssetStatusBadge({ status, className }: { status: AssetStatus; className?: string }) {
  return <Badge color={ASSET_STATUS_COLORS[status]} className={className}>{assetStatusLabel(status)}</Badge>
}

export function RequestStatusBadge({ status }: { status: AssetRequestStatus }) {
  return <Badge color={REQUEST_STATUS_COLORS[status]}>{requestStatusLabel(status)}</Badge>
}

export function ConditionText({ condition }: { condition: AssetCondition | '' | null | undefined }) {
  if (!condition) return <span className="text-slate-400">—</span>
  return <span className={cn('font-medium', CONDITION_COLORS[condition])}>{conditionLabel(condition)}</span>
}

export function OverdueBadge() {
  return <Badge color="bg-rose-100 text-rose-800">Overdue</Badge>
}

/* ---------------------------------------------------------------- Asset identity */
const ICONS: [RegExp, React.ComponentType<{ className?: string }>][] = [
  [/laptop|notebook|macbook/i, Laptop],
  [/phone|mobile/i, Smartphone],
  [/tablet|ipad/i, Tablet],
  [/monitor|display|screen/i, Monitor],
  [/keyboard|mouse/i, Keyboard],
  [/head(set|phone)|audio/i, Headphones],
  [/print|scan/i, Printer],
  [/chair|desk|furniture/i, Armchair],
  [/car|vehicle/i, Car],
]

export function CategoryIcon({ name, className }: { name?: string | null; className?: string }) {
  const Icon = ICONS.find(([re]) => name && re.test(name))?.[1] ?? Package
  return <Icon className={className} />
}

export function AssetCell({ a, link = false }: { a: { id: string; asset_tag: string; name: string; category_name?: string }; link?: boolean }) {
  const body = (
    <div className="flex min-w-0 items-center gap-2.5">
      <div className="shrink-0 rounded-md bg-slate-100 p-1.5 text-slate-500"><CategoryIcon name={a.category_name} className="h-4 w-4" /></div>
      <div className="min-w-0">
        <p className={cn('truncate font-medium text-slate-800', link && 'group-hover:text-primary-700')}>{a.name}</p>
        <p className="truncate text-xs text-slate-500"><span className="font-mono">{a.asset_tag}</span>{a.category_name ? ` · ${a.category_name}` : ''}</p>
      </div>
    </div>
  )
  return link ? <Link to={`/assets/items/${a.id}`} className="group block" onClick={(e) => e.stopPropagation()}>{body}</Link> : body
}

export function Muted({ children }: { children?: React.ReactNode }) {
  return <span className="text-slate-400">{children ?? '—'}</span>
}
