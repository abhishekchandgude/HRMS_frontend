import { ArrowRight, Eye, Plus, Receipt, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type ExpenseClaim, useClaims, useDeleteClaim, usePendingClaims } from '@/api/expenses'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, CardBody, ConfirmDialog, EmptyState, Pagination, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { ClaimStatusBadge, MoneyText } from './components/shared'
import { BASE, claimPath, type FromState, IN_REVIEW, useExpensesOutlet, usePageFor, waitingOn } from './utils'

const PAGE = 10
type Filter = 'all' | 'draft' | 'review' | 'approved' | 'rejected' | 'reimbursed'
const FILTERS: { value: Filter; label: string; params: Record<string, string> }[] = [
  { value: 'all', label: 'All', params: {} },
  { value: 'draft', label: 'Drafts', params: { status: 'draft' } },
  { value: 'review', label: 'In review', params: { status__in: IN_REVIEW.join(',') } },
  { value: 'approved', label: 'Approved', params: { status: 'approved' } },
  { value: 'rejected', label: 'Rejected', params: { status: 'rejected' } },
  { value: 'reimbursed', label: 'Reimbursed', params: { status: 'reimbursed' } },
]
const EMPTY_TEXT: Record<Filter, string> = {
  all: 'Create a claim, add your expenses with receipts and submit it for approval.',
  draft: 'No drafts. Claims you have not submitted yet show up here.',
  review: 'Nothing is waiting for approval right now.',
  approved: 'No approved claims waiting to be paid.',
  rejected: 'No rejected claims. Rejected claims can be edited and resubmitted.',
  reimbursed: 'No reimbursed claims yet.',
}

export function MyClaimsTab() {
  const navigate = useNavigate()
  const { isApprover } = useCan()
  const { openNewClaim, canCreate } = useExpensesOutlet()
  const [filter, setFilter] = React.useState<Filter>('all')
  const [page, setPage] = usePageFor(filter)
  const [toDelete, setToDelete] = React.useState<ExpenseClaim | null>(null)
  const remove = useDeleteClaim()
  const pending = usePendingClaims(isApprover)

  const params = { mine: 1, page, page_size: PAGE, ordering: '-created_at', ...FILTERS.find((f) => f.value === filter)?.params }
  const q = useClaims(params)
  const from: FromState = { from: BASE }

  const confirmDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success('Draft deleted')
      setToDelete(null)
    } catch (err) {
      toast.error('Could not delete claim', errorMessage(err))
    }
  }

  return (
    <div className="space-y-4">
      {isApprover && !!pending.data?.length && (
        <Alert kind="info" className="items-center">
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span><b>{pending.data.length}</b> expense claim{pending.data.length === 1 ? ' is' : 's are'} waiting for your decision.</span>
            <Link to={`${BASE}/approvals`} className="inline-flex items-center gap-1 font-medium text-primary-700 hover:underline">Review now <ArrowRight className="h-3.5 w-3.5" /></Link>
          </span>
        </Alert>
      )}

      <Card>
        <div className="px-5 pt-2"><Tabs value={filter} onChange={setFilter} tabs={FILTERS.map(({ value, label }) => ({ value, label }))} /></div>
        {!canCreate && !q.data?.count ? (
          <EmptyState icon={<Receipt className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so you cannot raise expense claims. Ask HR to link your profile." />
        ) : q.isPending ? (
          <CardBody><Skeleton className="h-40 w-full" /></CardBody>
        ) : q.isError ? (
          <CardBody><Alert kind="error">{errorMessage(q.error, 'Could not load your claims.')}</Alert></CardBody>
        ) : !q.data.results.length ? (
          <EmptyState icon={<Receipt className="h-8 w-8" />} title={filter === 'all' ? 'No expense claims yet' : 'Nothing here'} description={EMPTY_TEXT[filter]}
            action={filter === 'all' && canCreate ? <Button onClick={openNewClaim}><Plus className="h-4 w-4" /> New claim</Button> : undefined} />
        ) : (
          <>
            <Table className="rounded-none border-0 border-t">
              <THead><tr><th>Claim</th><th className="text-right">Items</th><th className="text-right">Total</th><th>Status</th><th>Progress</th><th /></tr></THead>
              <TBody>
                {q.data.results.map((c) => (
                  <tr key={c.id} className="cursor-pointer" onClick={() => navigate(claimPath(c.id), { state: from })}>
                    <td className="max-w-xs">
                      <p className="truncate font-medium text-slate-800">{c.title}</p>
                      <p className="text-xs text-slate-500">Created {fmtDate(c.created_at)}</p>
                    </td>
                    <td className="text-right tabular-nums">{c.item_count}</td>
                    <td className="whitespace-nowrap text-right font-medium"><MoneyText value={c.total} currency={c.currency} /></td>
                    <td><ClaimStatusBadge status={c.status} /></td>
                    <td className="text-xs text-slate-500">
                      <p className={c.status === 'rejected' ? 'text-rose-700' : undefined}>{waitingOn(c)}</p>
                      {c.status === 'rejected' && c.rejection_reason ? <p className="line-clamp-1 italic" title={c.rejection_reason}>“{c.rejection_reason}”</p>
                        : c.submitted_at && c.status !== 'draft' ? <p>Submitted {fmtDateTime(c.submitted_at)}</p> : null}
                    </td>
                    <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="sm" onClick={() => navigate(claimPath(c.id), { state: from })} aria-label="Open claim"><Eye className="h-4 w-4" /></Button>
                      {c.status === 'draft' && <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setToDelete(c)} aria-label="Delete draft"><Trash2 className="h-4 w-4" /></Button>}
                    </td>
                  </tr>
                ))}
              </TBody>
            </Table>
            <div className="px-4"><Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} /></div>
          </>
        )}
      </Card>

      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={confirmDelete} danger loading={remove.isPending}
        title="Delete draft claim?" confirmLabel="Delete draft"
        description={toDelete ? `“${toDelete.title}” and its ${toDelete.item_count} item(s) will be permanently deleted.` : undefined} />
    </div>
  )
}
