import { CheckCircle2, Inbox, PackageCheck, XCircle } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { type AssetRequest, type AssetRequestStatus, useAssetCategories, useAssetRequests, useAssetSummary } from '@/api/assets'
import { errorMessage } from '@/api/client'
import { Alert, Button, Card, EmptyState, Pagination, SearchInput, Select, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDateTime, fmtRelative } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { FulfilModal } from '../components/FulfilModal'
import { RejectRequestModal } from '../components/RejectRequestModal'
import { AssetsShell, CategoryIcon, RequestStatusBadge } from '../components/shared'
import { useDebounced } from '../utils'

const PAGE = 20
type Tab = AssetRequestStatus | 'all'

/** Admin/HR: every employee asset request; fulfil (assign an asset) or reject pending ones. */
export function RequestsPage() {
  const [tab, setTab] = React.useState<Tab>('pending')
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search.trim())
  const [category, setCategory] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [fulfilTarget, setFulfilTarget] = React.useState<AssetRequest | null>(null)
  const [rejectTarget, setRejectTarget] = React.useState<AssetRequest | null>(null)
  const summary = useAssetSummary()
  const categories = useAssetCategories()
  const stockByCategory = React.useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c.in_stock_count])), [categories.data])

  const q = useAssetRequests({
    page,
    page_size: PAGE,
    // Pending requests are worked first-come, first-served; history newest first.
    ordering: tab === 'pending' ? 'created_at' : '-created_at',
    ...(tab !== 'all' ? { status: tab } : {}),
    ...(debounced ? { search: debounced } : {}),
    ...(category ? { category } : {}),
  })
  const filtered = !!(debounced || category)
  const resetPage = () => setPage(1)

  return (
    <AssetsShell description="Asset requests raised by employees. Fulfil a request by assigning an in-stock asset, or reject it with a reason.">
      <Tabs className="mb-4" value={tab} onChange={(v) => { setTab(v); resetPage() }} tabs={[
        { value: 'pending', label: 'Pending', count: summary.data?.pending_requests },
        { value: 'fulfilled', label: 'Fulfilled' },
        { value: 'rejected', label: 'Rejected' },
        { value: 'cancelled', label: 'Cancelled' },
        { value: 'all', label: 'All' },
      ]} />
      <div className="mb-4 grid gap-3 md:grid-cols-4">
        <SearchInput value={search} onChange={(v) => { setSearch(v); resetPage() }} placeholder="Search employee or reason…" className="md:col-span-2" />
        <Select value={category} onChange={(e) => { setCategory(e.target.value); resetPage() }} aria-label="Category">
          <option value="">All categories</option>
          {(categories.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <span className="self-center text-sm text-slate-500">{q.data ? `${q.data.count} request${q.data.count === 1 ? '' : 's'}` : ''}</span>
      </div>

      {q.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : !q.data.results.length ? (
        <Card>
          {tab === 'pending' && !filtered
            ? <EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="All caught up" description="No asset requests are waiting for a decision." />
            : <EmptyState icon={<Inbox className="h-8 w-8" />} title="No requests found" description={filtered ? 'Try a different search or category.' : undefined} />}
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Wants</th><th>Reason</th><th>Requested</th><th>Status</th><th>Outcome</th><th /></tr></THead>
            <TBody>
              {q.data.results.map((r) => {
                const inStock = stockByCategory.get(r.category)
                return (
                  <tr key={r.id}>
                    <td><EmployeeCell e={r.employee_detail} /></td>
                    <td className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-2 font-medium text-slate-800"><CategoryIcon name={r.category_name} className="h-4 w-4 text-slate-400" />{r.category_name}</span>
                      {r.status === 'pending' && inStock !== undefined && (
                        <div className={inStock > 0 ? 'text-xs text-emerald-700' : 'text-xs text-amber-700'}>{inStock > 0 ? `${inStock} in stock` : 'None in stock'}</div>
                      )}
                    </td>
                    <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={r.reason}>{r.reason}</p></td>
                    <td className="whitespace-nowrap text-xs text-slate-500" title={fmtDateTime(r.created_at)}>{fmtRelative(r.created_at)}</td>
                    <td><RequestStatusBadge status={r.status} /></td>
                    <td className="text-xs text-slate-600"><Outcome r={r} /></td>
                    <td className="whitespace-nowrap text-right">
                      {r.status === 'pending' && <>
                        <Button size="sm" variant="success" onClick={() => setFulfilTarget(r)}><PackageCheck className="h-4 w-4" /> Fulfil</Button>
                        <Button size="sm" variant="ghost" className="ml-1 text-rose-600" onClick={() => setRejectTarget(r)}><XCircle className="h-4 w-4" /> Reject</Button>
                      </>}
                    </td>
                  </tr>
                )
              })}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}

      {fulfilTarget && <FulfilModal req={fulfilTarget} onClose={() => setFulfilTarget(null)} />}
      {rejectTarget && <RejectRequestModal req={rejectTarget} onClose={() => setRejectTarget(null)} />}
    </AssetsShell>
  )
}

function Outcome({ r }: { r: AssetRequest }) {
  if (r.status === 'pending') return <span className="text-slate-400">—</span>
  const by = r.decided_at ? <div className="text-slate-500">{r.decided_by_name ? `${r.decided_by_name} · ` : ''}{fmtDateTime(r.decided_at)}</div> : null
  if (r.status === 'fulfilled') {
    const a = r.assignment_detail?.asset_detail
    return <>{a ? <Link to={`/assets/items/${a.id}`} className="font-medium text-primary-700 hover:underline"><span className="font-mono">{a.asset_tag}</span> · {a.name}</Link> : <div>Fulfilled</div>}{r.decision_note && <div className="italic">“{r.decision_note}”</div>}{by}</>
  }
  if (r.status === 'rejected') return <>{r.decision_note && <div className="italic text-rose-700">“{r.decision_note}”</div>}{by}</>
  return <span className="text-slate-500">Withdrawn by the employee{r.decided_at ? ` · ${fmtDateTime(r.decided_at)}` : ''}</span>
}
