import { CalendarRange, Lock, Pencil, Play, Plus, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { type CycleStatus, type ReviewCycle, useCycles } from '@/api/performance'
import { Button, Card, EmptyState, Pagination, SearchInput, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { CycleActionDialog, CycleFormModal } from './components/CycleModals'
import { CycleStatusBadge, ProgressBar, TableSkeleton } from './components/shared'
import { BASE, cleanParams, useCycleActionState, useDebounced, usePage } from './utils'

const PAGE = 20
type Filter = 'all' | CycleStatus

export function CyclesTab() {
  const navigate = useNavigate()
  const [filter, setFilter] = React.useState<Filter>('all')
  const [search, setSearch] = React.useState('')
  const q = useDebounced(search)
  const [page, setPage] = usePage(filter, q)
  const cycles = useCycles(cleanParams({ page, page_size: PAGE, status: filter === 'all' ? undefined : filter, search: q }))
  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<ReviewCycle | null>(null)
  const actions = useCycleActionState()

  const rows = cycles.data?.results ?? []
  const openForm = (c: ReviewCycle | null) => { setEditing(c); setFormOpen(true) }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <Tabs value={filter} onChange={setFilter} tabs={[{ value: 'all', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'active', label: 'Active' }, { value: 'closed', label: 'Closed' }]} />
        <div className="flex items-center gap-2">
          <SearchInput value={search} onChange={setSearch} placeholder="Search cycles…" className="w-56" />
          <Button onClick={() => openForm(null)}><Plus className="h-4 w-4" /> New cycle</Button>
        </div>
      </div>

      {cycles.isPending ? <TableSkeleton /> : !rows.length ? (
        <Card>
          <EmptyState icon={<CalendarRange className="h-8 w-8" />}
            title={q || filter !== 'all' ? 'No cycles match' : 'No review cycles yet'}
            description={q || filter !== 'all' ? 'Try another status or search term.' : 'Create a cycle with a review period and questions, then launch it to open self-reviews for everyone.'}
            action={!q && filter === 'all' ? <Button onClick={() => openForm(null)}><Plus className="h-4 w-4" /> New cycle</Button> : undefined} />
        </Card>
      ) : (
        <>
          <Table>
            <THead>
              <tr><th>Cycle</th><th>Review period</th><th>Due dates</th><th>Scope</th><th className="w-48">Completion</th><th>Status</th><th /></tr>
            </THead>
            <TBody>
              {rows.map((c) => {
                const total = c.review_count ?? 0
                const done = c.completed_count ?? 0
                return (
                  <tr key={c.id} className="cursor-pointer" onClick={() => navigate(`${BASE}/cycles/${c.id}`)}>
                    <td className="max-w-xs">
                      <p className="truncate font-medium text-slate-800">{c.name}</p>
                      <p className="truncate text-xs text-slate-500">{c.questions.length} question(s) · rating 1–{c.rating_scale}</p>
                    </td>
                    <td className="whitespace-nowrap text-xs text-slate-600">{fmtDate(c.period_start)} – {fmtDate(c.period_end)}</td>
                    <td className="whitespace-nowrap text-xs text-slate-600">
                      <div>Self: {c.self_review_due ? fmtDate(c.self_review_due) : '—'}</div>
                      <div>Manager: {c.manager_review_due ? fmtDate(c.manager_review_due) : '—'}</div>
                    </td>
                    <td className="max-w-[12rem] text-xs text-slate-600"><span className="line-clamp-2" title={c.department_names.join(', ')}>{c.department_names.length ? c.department_names.join(', ') : 'All departments'}</span></td>
                    <td>
                      {c.status === 'draft' ? <span className="text-xs text-slate-400">Not launched</span> : (
                        <div>
                          <ProgressBar value={total ? (done / total) * 100 : 0} barClassName="bg-emerald-500" />
                          <p className="mt-0.5 text-xs tabular-nums text-slate-500">{done} of {total} complete</p>
                        </div>
                      )}
                    </td>
                    <td><CycleStatusBadge status={c.status} /></td>
                    <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                      {c.status === 'draft' && <Button size="sm" variant="success" onClick={() => actions.request(c, 'launch')}><Play className="h-3.5 w-3.5" /> Launch</Button>}
                      {c.status === 'active' && <Button size="sm" variant="secondary" onClick={() => actions.request(c, 'close')}><Lock className="h-3.5 w-3.5" /> Close</Button>}
                      <Button size="sm" variant="ghost" onClick={() => openForm(c)} aria-label="Edit cycle" title="Edit"><Pencil className="h-4 w-4" /></Button>
                      {c.status === 'draft' && <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => actions.request(c, 'delete')} aria-label="Delete cycle" title="Delete"><Trash2 className="h-4 w-4" /></Button>}
                    </td>
                  </tr>
                )
              })}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={cycles.data?.count ?? 0} onPage={setPage} />
        </>
      )}

      <CycleFormModal open={formOpen} onClose={() => setFormOpen(false)} cycle={editing} onSaved={(c) => { if (!editing) navigate(`${BASE}/cycles/${c.id}`) }} />
      <CycleActionDialog cycle={actions.state?.cycle ?? null} action={actions.state?.action ?? null} onClose={actions.clear} />
    </div>
  )
}
