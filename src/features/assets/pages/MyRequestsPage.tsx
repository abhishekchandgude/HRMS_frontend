import { ClipboardList, PackagePlus } from 'lucide-react'
import * as React from 'react'

import { type AssetRequest, type AssetRequestStatus, REQUEST_STATUSES, useAssetRequests, useCancelRequest } from '@/api/assets'
import { errorMessage } from '@/api/client'
import { Alert, Button, Card, CardBody, ConfirmDialog, EmptyState, Pagination, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { RequestAssetModal } from '../components/RequestAssetModal'
import { AssetsShell, CategoryIcon, RequestStatusBadge } from '../components/shared'

const PAGE = 10
type Tab = 'all' | AssetRequestStatus

/** Everyone: my asset requests, raise new ones, cancel pending ones. */
export function MyRequestsPage() {
  const employeeId = useAuthStore((s) => s.employeeId)
  const [tab, setTab] = React.useState<Tab>('all')
  const [page, setPage] = React.useState(1)
  const [requestOpen, setRequestOpen] = React.useState(false)
  const [cancelTarget, setCancelTarget] = React.useState<AssetRequest | null>(null)
  const cancel = useCancelRequest()

  // Admin/HR see every request on this endpoint, so always scope to the caller's own employee record.
  const q = useAssetRequests({ page, page_size: PAGE, employee: employeeId, ...(tab !== 'all' ? { status: tab } : {}) }, !!employeeId)
  const changeTab = (t: Tab) => { setTab(t); setPage(1) }

  const confirmCancel = async () => {
    if (!cancelTarget) return
    try {
      await cancel.mutateAsync(cancelTarget.id)
      toast.success('Request cancelled')
      setCancelTarget(null)
    } catch (err) {
      toast.error('Could not cancel request', errorMessage(err))
    }
  }

  const requestButton = <Button onClick={() => setRequestOpen(true)}><PackagePlus className="h-4 w-4" /> Request an asset</Button>

  return (
    <AssetsShell description="Ask HR for equipment and follow each request to the end." actions={employeeId ? requestButton : undefined}>
      <Card>
        <div className="px-5 pt-2">
          <Tabs value={tab} onChange={changeTab} tabs={[{ value: 'all' as Tab, label: 'All' }, ...REQUEST_STATUSES.map(([value, label]) => ({ value: value as Tab, label }))]} />
        </div>
        {!employeeId ? (
          <EmptyState icon={<ClipboardList className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so you can't request assets." />
        ) : q.isPending ? (
          <CardBody><Skeleton className="h-40 w-full" /></CardBody>
        ) : q.isError ? (
          <CardBody><Alert kind="error">{errorMessage(q.error)}</Alert></CardBody>
        ) : !q.data.results.length ? (
          <EmptyState icon={<ClipboardList className="h-8 w-8" />} title={tab === 'all' ? 'No asset requests yet' : `No ${tab} requests`}
            description={tab === 'all' ? 'Need a laptop, monitor or phone? Raise a request and HR will be notified.' : undefined}
            action={tab === 'all' ? requestButton : undefined} />
        ) : (
          <>
            <Table className="rounded-none border-0 border-t">
              <THead><tr><th>Category</th><th>Reason</th><th>Requested</th><th>Status</th><th>Outcome</th><th /></tr></THead>
              <TBody>
                {q.data.results.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800"><CategoryIcon name={r.category_name} className="h-4 w-4 text-slate-400" />{r.category_name}</span>
                    </td>
                    <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={r.reason}>{r.reason}</p></td>
                    <td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(r.created_at)}</td>
                    <td><RequestStatusBadge status={r.status} /></td>
                    <td className="text-xs text-slate-600"><Outcome r={r} /></td>
                    <td className="text-right">
                      {r.status === 'pending' && <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setCancelTarget(r)}>Cancel</Button>}
                    </td>
                  </tr>
                ))}
              </TBody>
            </Table>
            <div className="px-4"><Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} /></div>
          </>
        )}
      </Card>

      {requestOpen && <RequestAssetModal onClose={() => setRequestOpen(false)} />}
      <ConfirmDialog open={!!cancelTarget} onClose={() => setCancelTarget(null)} onConfirm={confirmCancel} loading={cancel.isPending} danger
        title="Cancel asset request" confirmLabel="Cancel request"
        description={cancelTarget ? `Withdraw your ${cancelTarget.category_name} request from ${fmtDate(cancelTarget.created_at)}? HR will no longer see it as pending.` : undefined} />
    </AssetsShell>
  )
}

function Outcome({ r }: { r: AssetRequest }) {
  if (r.status === 'pending') return <span className="text-slate-500">Waiting for HR</span>
  const by = r.decided_at ? <div className="text-slate-500">{r.decided_by_name ? `${r.decided_by_name} · ` : ''}{fmtDateTime(r.decided_at)}</div> : null
  if (r.status === 'fulfilled') {
    const a = r.assignment_detail?.asset_detail
    return <>{a ? <div>Assigned <span className="font-mono">{a.asset_tag}</span> · {a.name}</div> : <div>Fulfilled</div>}{r.decision_note && <div className="italic">“{r.decision_note}”</div>}{by}</>
  }
  if (r.status === 'rejected') return <>{r.decision_note && <div className="italic text-rose-700">“{r.decision_note}”</div>}{by}</>
  return <span className="text-slate-500">Cancelled{r.decided_at ? ` ${fmtDate(r.decided_at)}` : ''}</span>
}
