import { ChevronDown, ChevronRight, Minimize2, Maximize2, Network } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { type TreeNode, useEmployeeTree } from '@/api/employees'
import { errorMessage } from '@/api/client'
import { Alert, Avatar, Button, EmptyState, PageHeader, PageLoader, StatusBadge } from '@/components/ui'
import { cn } from '@/lib/utils'

function countAll(nodes: TreeNode[]): number {
  return nodes.reduce((s, n) => s + 1 + countAll(n.children), 0)
}

function collectIds(nodes: TreeNode[], out: Set<string>) {
  for (const n of nodes) {
    if (n.children.length) out.add(n.id)
    collectIds(n.children, out)
  }
  return out
}

export default function OrgChartPage() {
  const q = useEmployeeTree()
  const [collapsed, setCollapsed] = React.useState<Set<string>>(new Set())

  const toggle = (id: string) =>
    setCollapsed((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  if (q.isPending) return <PageLoader />
  if (q.isError) return <Alert kind="error">{errorMessage(q.error)}</Alert>

  const total = countAll(q.data)
  const expandable = collectIds(q.data, new Set())

  return (
    <div>
      <PageHeader
        title="Org chart"
        description={`${total} active ${total === 1 ? 'person' : 'people'} by reporting line.`}
        breadcrumb={<Link to="/employees" className="hover:text-slate-800">People</Link>}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setCollapsed(new Set())} disabled={collapsed.size === 0}><Maximize2 className="h-4 w-4" /> Expand all</Button>
            <Button variant="secondary" size="sm" onClick={() => setCollapsed(new Set(expandable))} disabled={collapsed.size === expandable.size}><Minimize2 className="h-4 w-4" /> Collapse all</Button>
          </>
        }
      />
      {q.data.length === 0 ? (
        <EmptyState icon={<Network className="h-10 w-10" />} title="No employees yet" description="Add employees and set their reporting manager to build the chart." />
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white p-4 overflow-x-auto">
          <ul className="space-y-1">
            {q.data.map((n) => <Node key={n.id} node={n} depth={0} collapsed={collapsed} toggle={toggle} />)}
          </ul>
        </div>
      )}
    </div>
  )
}

function Node({ node, depth, collapsed, toggle }: { node: TreeNode; depth: number; collapsed: Set<string>; toggle: (id: string) => void }) {
  const navigate = useNavigate()
  const hasKids = node.children.length > 0
  const isCollapsed = collapsed.has(node.id)
  const descendants = countAll(node.children)
  return (
    <li>
      <div className={cn('group flex items-center gap-2 rounded-md py-1.5 pr-3 hover:bg-slate-50', depth > 0 && 'relative')} style={{ paddingLeft: depth * 28 + 4 }}>
        {depth > 0 && <span className="absolute left-0 top-0 bottom-0 border-l border-dashed border-slate-200" style={{ left: depth * 28 - 10 }} aria-hidden />}
        <button
          onClick={() => hasKids && toggle(node.id)}
          className={cn('h-6 w-6 flex items-center justify-center rounded text-slate-500', hasKids ? 'hover:bg-slate-200' : 'invisible')}
          aria-label={isCollapsed ? 'Expand' : 'Collapse'}
          aria-expanded={!isCollapsed}
        >
          {isCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        <button onClick={() => navigate(`/employees/${node.id}`)} className="flex flex-1 items-center gap-3 text-left min-w-0">
          <Avatar name={node.full_name} src={node.avatar} size="sm" />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-slate-900 group-hover:text-primary-700">{node.full_name}</span>
            <span className="block truncate text-xs text-slate-500">
              {node.designation_title ?? 'No designation'}{node.department_name ? ` · ${node.department_name}` : ''}
            </span>
          </span>
        </button>
        <div className="flex items-center gap-2 shrink-0">
          {node.status !== 'active' && <StatusBadge status={node.status} />}
          {hasKids && <span className="text-xs text-slate-400 tabular-nums">{descendants} report{descendants === 1 ? '' : 's'}</span>}
        </div>
      </div>
      {hasKids && !isCollapsed && (
        <ul className="space-y-1">
          {node.children.map((c) => <Node key={c.id} node={c} depth={depth + 1} collapsed={collapsed} toggle={toggle} />)}
        </ul>
      )}
    </li>
  )
}
