import { Banknote, Eye, Wallet } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type ExpenseClaim, useClaims, useExpenseSummary } from '@/api/expenses'
import { Alert, Button, Card, EmptyState, Pagination, Skeleton, Stat, Table, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { ReimburseDialog } from './components/DecisionDialogs'
import { MoneyText } from './components/shared'
import { BASE, canReimburse, claimPath, fmtMoney, type FromState, useViewer } from './utils'

const PAGE = 20

/** Admin/HR: approved claims waiting to be paid out. */
export function ReimbursementsTab() {
  const navigate = useNavigate()
  const viewer = useViewer()
  const [page, setPage] = React.useState(1)
  const [target, setTarget] = React.useState<ExpenseClaim | null>(null)
  const q = useClaims({ status: 'approved', ordering: 'submitted_at', page, page_size: PAGE })
  const summary = useExpenseSummary({})
  const from: FromState = { from: `${BASE}/reimbursements` }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Awaiting payment" icon={<Wallet className="h-5 w-5" />}
          value={summary.data ? fmtMoney(summary.data.awaiting_reimbursement, summary.data.currency) : summary.isError ? '—' : '…'}
          hint="Total of all approved, unpaid claims" />
        <Stat label="Claims to pay" icon={<Banknote className="h-5 w-5" />} value={q.data ? q.data.count : q.isError ? '—' : '…'} hint="Oldest submissions first" />
      </div>

      {q.isPending ? <Skeleton className="h-48 w-full" /> : q.isError ? <Alert kind="error">{errorMessage(q.error, 'Could not load approved claims.')}</Alert> : !q.data.results.length ? (
        <Card><EmptyState icon={<Banknote className="h-8 w-8" />} title="Nothing to reimburse" description="Approved claims appear here until they are marked as paid." /></Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Claim</th><th>Approved</th><th className="text-right">Total</th><th /></tr></THead>
            <TBody>
              {q.data.results.map((c) => {
                const allowed = canReimburse(c, viewer)
                return (
                  <tr key={c.id}>
                    <td><EmployeeCell e={c.employee_detail} /></td>
                    <td className="max-w-xs">
                      <button className="block max-w-full truncate text-left font-medium text-slate-800 hover:underline" onClick={() => navigate(claimPath(c.id), { state: from })}>{c.title}</button>
                      <p className="text-xs text-slate-500">{c.item_count} item{c.item_count === 1 ? '' : 's'} · submitted {fmtDate(c.submitted_at)}</p>
                    </td>
                    <td className="text-xs text-slate-500">{c.approved_by_name ?? '—'}<div>{fmtDate(c.approved_at)}</div></td>
                    <td className="whitespace-nowrap text-right font-medium"><MoneyText value={c.total} currency={c.currency} /></td>
                    <td className="whitespace-nowrap text-right">
                      <Button size="sm" variant="ghost" onClick={() => navigate(claimPath(c.id), { state: from })} aria-label="Open claim"><Eye className="h-4 w-4" /></Button>
                      <Button size="sm" variant="success" disabled={!allowed} title={allowed ? undefined : 'You cannot reimburse your own claim'} onClick={() => setTarget(c)}>
                        <Banknote className="h-4 w-4" /> Mark reimbursed
                      </Button>
                    </td>
                  </tr>
                )
              })}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}
      <ReimburseDialog claim={target} onClose={() => setTarget(null)} />
    </div>
  )
}
