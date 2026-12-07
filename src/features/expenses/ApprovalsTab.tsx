import { CheckCircle2, Eye, XCircle } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { usePendingClaims } from '@/api/expenses'
import { Alert, Badge, Button, Card, EmptyState, Skeleton, Table, TBody, THead } from '@/components/ui'
import { fmtDateTime, fmtRelative } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { ClaimDecisionDialog, type DecisionTarget } from './components/DecisionDialogs'
import { MoneyText } from './components/shared'
import { BASE, claimPath, type FromState, useViewer } from './utils'

export function ApprovalsTab() {
  const navigate = useNavigate()
  const viewer = useViewer()
  const q = usePendingClaims()
  const [target, setTarget] = React.useState<DecisionTarget | null>(null)
  const from: FromState = { from: `${BASE}/approvals` }

  if (q.isPending) return <Skeleton className="h-48 w-full" />
  if (q.isError) return <Alert kind="error">{errorMessage(q.error, 'Could not load pending claims.')}</Alert>
  const rows = q.data
  if (!rows.length) {
    return (
      <Card>
        <EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="All caught up"
          description={viewer.isStaff
            ? 'No expense claims are waiting for you. Claims from employees with a reporting manager reach HR after the manager approves them.'
            : 'No expense claims from your team are waiting for your decision.'} />
      </Card>
    )
  }

  return (
    <>
      <Table>
        <THead><tr><th>Employee</th><th>Claim</th><th>Stage</th><th>Submitted</th><th className="text-right">Total</th><th /></tr></THead>
        <TBody>
          {rows.map((c) => {
            const managerStage = c.status === 'submitted' && !!c.manager_user
            return (
              <tr key={c.id}>
                <td><EmployeeCell e={c.employee_detail} /></td>
                <td className="max-w-xs">
                  <button className="block max-w-full truncate text-left font-medium text-slate-800 hover:underline" onClick={() => navigate(claimPath(c.id), { state: from })}>{c.title}</button>
                  <p className="text-xs text-slate-500">{c.item_count} item{c.item_count === 1 ? '' : 's'}{c.description ? ` · ${c.description.slice(0, 60)}${c.description.length > 60 ? '…' : ''}` : ''}</p>
                </td>
                <td>
                  {managerStage ? <Badge color="bg-amber-100 text-amber-800">Manager review</Badge> : <Badge color="bg-sky-100 text-sky-800">HR review</Badge>}
                  {c.status === 'manager_approved' && c.manager_approved_by_name && <p className="mt-0.5 text-xs text-slate-500">Approved by {c.manager_approved_by_name}</p>}
                </td>
                <td className="whitespace-nowrap text-xs text-slate-500" title={fmtDateTime(c.submitted_at)}>{fmtRelative(c.submitted_at)}</td>
                <td className="whitespace-nowrap text-right font-medium"><MoneyText value={c.total} currency={c.currency} /></td>
                <td className="whitespace-nowrap text-right">
                  <Button size="sm" variant="ghost" onClick={() => navigate(claimPath(c.id), { state: from })} aria-label="Review claim"><Eye className="h-4 w-4" /></Button>
                  <Button size="sm" variant="success" onClick={() => setTarget({ claim: c, action: 'approve' })}><CheckCircle2 className="h-4 w-4" /> Approve</Button>
                  <Button size="sm" variant="ghost" className="ml-1 text-rose-600" onClick={() => setTarget({ claim: c, action: 'reject' })}><XCircle className="h-4 w-4" /> Reject</Button>
                </td>
              </tr>
            )
          })}
        </TBody>
      </Table>
      <p className="mt-2 text-xs text-slate-500">Open a claim to check its items and receipts before deciding.</p>
      <ClaimDecisionDialog target={target} onClose={() => setTarget(null)} />
    </>
  )
}
