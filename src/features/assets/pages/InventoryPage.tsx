import { Boxes, Plus, Undo2, UserPlus } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { type Asset, type AssetStatus, ASSET_STATUSES, useAssetCategories, useAssets, useAssetSummary } from '@/api/assets'
import { errorMessage } from '@/api/client'
import { Alert, Button, EmptyState, Pagination, SearchInput, Select, Skeleton, Stat, Table, TBody, THead } from '@/components/ui'
import { cn, fmtDate, todayISO } from '@/lib/utils'

import { EmployeeCell, EmployeePicker } from '@/features/attendance/components/shared'
import { AssetFormModal } from '../components/AssetFormModal'
import { AssignModal } from '../components/AssignModal'
import { ReturnModal } from '../components/ReturnModal'
import { AssetCell, AssetsShell, AssetStatusBadge, Muted, OverdueBadge } from '../components/shared'
import { isOverdue, useDebounced } from '../utils'

const PAGE_SIZE = 25
const ORDERINGS: [string, string][] = [
  ['asset_tag', 'Tag (A–Z)'],
  ['name', 'Name (A–Z)'],
  ['-created_at', 'Recently added'],
  ['-purchase_date', 'Newest purchase'],
  ['warranty_end', 'Warranty ending first'],
  ['status', 'Status'],
]
const TILES: { status: AssetStatus; label: string }[] = [
  { status: 'in_stock', label: 'In stock' },
  { status: 'assigned', label: 'Assigned' },
  { status: 'in_repair', label: 'In repair' },
  { status: 'retired', label: 'Retired' },
  { status: 'lost', label: 'Lost' },
]

/** Admin/HR: the full inventory with filters, plus add / assign / return. */
export function InventoryPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search.trim())
  const [createOpen, setCreateOpen] = React.useState(false)
  const [assignTarget, setAssignTarget] = React.useState<Asset | null>(null)
  const [returnTarget, setReturnTarget] = React.useState<Asset | null>(null)

  const page = Number(params.get('page') ?? 1)
  const status = params.get('status') ?? ''
  const category = params.get('category') ?? ''
  const assignedTo = params.get('assigned_to') ?? ''
  const ordering = params.get('ordering') ?? 'asset_tag'

  const setParam = (key: string, value: string | null) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      if (value) next.set(key, value)
      else next.delete(key)
      if (key !== 'page') next.delete('page')
      return next
    }, { replace: true })
  }
  const onSearch = (v: string) => {
    setSearch(v)
    if (page !== 1) setParam('page', null)
  }

  const summary = useAssetSummary()
  const categories = useAssetCategories()
  const q = useAssets({
    page,
    page_size: PAGE_SIZE,
    ordering,
    ...(debounced ? { search: debounced } : {}),
    ...(status ? { status } : {}),
    ...(category ? { category } : {}),
    ...(assignedTo ? { assigned_to: assignedTo } : {}),
  })
  const filtered = !!(debounced || status || category || assignedTo)
  const today = todayISO()

  return (
    <AssetsShell description="Every company-owned asset, who has it and what state it is in."
      actions={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Add asset</Button>}>
      <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {TILES.map((t) => (
          <button key={t.status} type="button" className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            onClick={() => setParam('status', status === t.status ? null : t.status)} aria-pressed={status === t.status}>
            <Stat label={t.label} value={summary.data?.[t.status] ?? '–'}
              className={cn('h-full transition-colors hover:border-primary-300', status === t.status && 'border-primary-500 ring-1 ring-primary-500')} />
          </button>
        ))}
        <button type="button" className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" onClick={() => navigate('/assets/assignments')}>
          <Stat label="Overdue returns" value={summary.data?.overdue_returns ?? '–'} hint="Past expected return"
            className={cn('h-full transition-colors hover:border-primary-300', (summary.data?.overdue_returns ?? 0) > 0 && 'border-rose-200 bg-rose-50/40')} />
        </button>
        <button type="button" className="rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" onClick={() => navigate('/assets/requests')}>
          <Stat label="Pending requests" value={summary.data?.pending_requests ?? '–'} hint="Waiting for HR"
            className={cn('h-full transition-colors hover:border-primary-300', (summary.data?.pending_requests ?? 0) > 0 && 'border-amber-200 bg-amber-50/40')} />
        </button>
      </div>

      <div className="mb-4 grid gap-3 md:grid-cols-6">
        <SearchInput value={search} onChange={onSearch} placeholder="Search tag, name, serial, brand, location…" className="md:col-span-2" />
        <Select value={status} onChange={(e) => setParam('status', e.target.value || null)} aria-label="Status">
          <option value="">All statuses</option>
          {ASSET_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Select value={category} onChange={(e) => setParam('category', e.target.value || null)} aria-label="Category" disabled={categories.isPending}>
          <option value="">All categories</option>
          {(categories.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (inactive)'}</option>)}
        </Select>
        <EmployeePicker value={assignedTo} onChange={(id) => setParam('assigned_to', id || null)} placeholder="Assigned to anyone" />
        <Select value={ordering} onChange={(e) => setParam('ordering', e.target.value === 'asset_tag' ? null : e.target.value)} aria-label="Sort by">
          {ORDERINGS.map(([v, l]) => <option key={v} value={v}>Sort: {l}</option>)}
        </Select>
        {(filtered || ordering !== 'asset_tag') && (
          <div className="flex items-center gap-3 text-xs md:col-span-6">
            {q.data && <span className="text-slate-500">{q.data.count} asset{q.data.count === 1 ? '' : 's'}</span>}
            <button className="text-primary-600 hover:underline" onClick={() => { setSearch(''); setParams({}, { replace: true }) }}>Clear filters</button>
          </div>
        )}
      </div>

      {q.isPending ? (
        <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : q.data.count === 0 ? (
        <EmptyState icon={<Boxes className="h-10 w-10" />}
          title={filtered ? 'No assets match these filters' : 'No assets yet'}
          description={filtered ? 'Try a different search or clear the filters.' : 'Add laptops, phones, monitors and other equipment to start tracking who has what.'}
          action={filtered ? undefined : <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> Add asset</Button>} />
      ) : (
        <>
          <Table>
            <THead>
              <tr><th>Asset</th><th>Brand / model</th><th>Serial no.</th><th>Status</th><th>Assigned to</th><th>Location</th><th>Warranty</th><th /></tr>
            </THead>
            <TBody>
              {q.data.results.map((a) => {
                const ca = a.current_assignment
                const warrantyOver = !!a.warranty_end && a.warranty_end < today
                return (
                  <tr key={a.id} className="cursor-pointer" onClick={() => navigate(`/assets/items/${a.id}`)}>
                    <td><AssetCell a={a} /></td>
                    <td className="text-slate-700">{[a.brand, a.model].filter(Boolean).join(' ') || <Muted />}</td>
                    <td className="font-mono text-xs text-slate-600">{a.serial_number || <Muted />}</td>
                    <td><AssetStatusBadge status={a.status} /></td>
                    <td>
                      {ca ? (
                        <div className="space-y-0.5">
                          <EmployeeCell e={ca.employee_detail} />
                          <p className="text-xs text-slate-500">since {fmtDate(ca.assigned_at)} {isOverdue(ca) && <OverdueBadge />}</p>
                        </div>
                      ) : <Muted />}
                    </td>
                    <td className="text-slate-700">{a.location || <Muted />}</td>
                    <td className={cn('whitespace-nowrap', warrantyOver ? 'text-slate-400' : 'text-slate-700')}>
                      {a.warranty_end ? <>{fmtDate(a.warranty_end)}{warrantyOver && <div className="text-xs">expired</div>}</> : <Muted />}
                    </td>
                    <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                      {a.status === 'in_stock' && <Button size="sm" variant="secondary" onClick={() => setAssignTarget(a)}><UserPlus className="h-4 w-4" /> Assign</Button>}
                      {a.status === 'assigned' && ca && <Button size="sm" variant="ghost" onClick={() => setReturnTarget(a)}><Undo2 className="h-4 w-4" /> Return</Button>}
                    </td>
                  </tr>
                )
              })}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE_SIZE} count={q.data.count} onPage={(p) => setParam('page', String(p))} />
        </>
      )}

      {createOpen && <AssetFormModal onClose={() => setCreateOpen(false)} onSaved={(a) => navigate(`/assets/items/${a.id}`)} />}
      {assignTarget && <AssignModal asset={assignTarget} onClose={() => setAssignTarget(null)} />}
      {returnTarget?.current_assignment && (
        <ReturnModal asset={returnTarget} holder={returnTarget.current_assignment.employee_detail.full_name}
          assignedAt={returnTarget.current_assignment.assigned_at} onClose={() => setReturnTarget(null)} />
      )}
    </AssetsShell>
  )
}
