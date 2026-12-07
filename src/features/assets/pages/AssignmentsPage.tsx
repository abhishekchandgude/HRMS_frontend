import { ArrowLeftRight, Undo2 } from 'lucide-react'
import * as React from 'react'

import { type AssetAssignment, useAssetSummary, useAssignments } from '@/api/assets'
import { errorMessage } from '@/api/client'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, EmptyState, Pagination, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { EmployeeCell, EmployeePicker } from '@/features/attendance/components/shared'
import { ReturnModal } from '../components/ReturnModal'
import { AssetCell, AssetsShell, ConditionText, Muted, OverdueBadge } from '../components/shared'
import { isOverdue } from '../utils'

const PAGE = 20
type Scope = 'open' | 'returned' | 'all'

/**
 * Admin/HR: every assignment, with returns. Managers: the same list scoped by the backend to
 * themselves and everyone below them in the reporting chain (read-only).
 */
export function AssignmentsPage() {
  const { isStaff } = useCan()
  const [scope, setScope] = React.useState<Scope>('open')
  const [employee, setEmployee] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [returnTarget, setReturnTarget] = React.useState<AssetAssignment | null>(null)
  const summary = useAssetSummary(isStaff)

  const q = useAssignments({
    page,
    page_size: PAGE,
    ...(scope === 'open' ? { open: 'true' } : scope === 'returned' ? { open: 'false' } : {}),
    ...(employee ? { employee } : {}),
  })
  const overdue = summary.data?.overdue_returns ?? 0

  return (
    <AssetsShell description={isStaff ? 'Who has what, and everything that has been handed back.' : 'Assets currently with you and the people who report to you.'}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Tabs value={scope} onChange={(v) => { setScope(v); setPage(1) }}
          tabs={[{ value: 'open', label: 'Currently assigned' }, { value: 'returned', label: 'Returned' }, { value: 'all', label: 'All' }]} />
        {isStaff && <EmployeePicker value={employee} onChange={(id) => { setEmployee(id); setPage(1) }} className="w-64" />}
      </div>
      {isStaff && scope === 'open' && overdue > 0 && (
        <Alert kind="warning" className="mb-4">{overdue} assignment{overdue === 1 ? ' is' : 's are'} past the expected return date. They are flagged as overdue below.</Alert>
      )}

      {q.isPending ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : !q.data.results.length ? (
        <Card>
          <EmptyState icon={<ArrowLeftRight className="h-8 w-8" />}
            title={scope === 'open' ? 'Nothing is assigned right now' : scope === 'returned' ? 'No returns recorded' : 'No assignments yet'}
            description={employee ? 'Try another employee or clear the filter.' : isStaff ? 'Assign assets from the inventory to see them here.' : 'Assets issued to you or your team will appear here.'} />
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Asset</th><th>Employee</th><th>Assigned</th><th>Return by</th><th>Returned</th><th>Condition (out → in)</th>{isStaff && <th />}</tr></THead>
            <TBody>
              {q.data.results.map((r) => (
                <tr key={r.id}>
                  {/* Non-staff can only open assets that are still with them or their team. */}
                  <td><AssetCell a={r.asset_detail} link={isStaff || r.is_open} /></td>
                  <td><EmployeeCell e={r.employee_detail} /></td>
                  <td className="whitespace-nowrap">{fmtDate(r.assigned_at)}{r.assigned_by_name && <div className="text-xs text-slate-500">by {r.assigned_by_name}</div>}</td>
                  <td className="whitespace-nowrap">{r.expected_return ? <span className={isOverdue(r) ? 'font-medium text-rose-700' : ''}>{fmtDate(r.expected_return)}</span> : <Muted />} {isOverdue(r) && <OverdueBadge />}</td>
                  <td className="whitespace-nowrap">{r.returned_at ? <>{fmtDate(r.returned_at)}{r.returned_by_name && <div className="text-xs text-slate-500">by {r.returned_by_name}</div>}</> : <span className="text-xs font-medium text-sky-700">With employee</span>}</td>
                  <td className="whitespace-nowrap"><ConditionText condition={r.condition_out} />{r.returned_at && <> <span className="text-slate-400">→</span> <ConditionText condition={r.condition_in} /></>}</td>
                  {isStaff && (
                    <td className="text-right">
                      {r.is_open && <Button size="sm" variant="ghost" onClick={() => setReturnTarget(r)}><Undo2 className="h-4 w-4" /> Return</Button>}
                    </td>
                  )}
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}

      {returnTarget && (
        <ReturnModal asset={returnTarget.asset_detail} holder={returnTarget.employee_detail.full_name}
          assignedAt={returnTarget.assigned_at} onClose={() => setReturnTarget(null)} />
      )}
    </AssetsShell>
  )
}
