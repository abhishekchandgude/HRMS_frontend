import { Pencil, Plus, Tags, Trash2 } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { type ExpenseCategory, useDeleteCategory, useExpenseCategories } from '@/api/expenses'
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, Pagination, SearchInput, Select, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'

import { CategoryFormModal } from './components/CategoryFormModal'
import { compact, fmtAmount, useDebounced, usePageFor, useViewer } from './utils'

const PAGE = 25

/** Everyone sees the active categories and their rules; admin/HR can add, edit, deactivate and delete. */
export function CategoriesTab() {
  const { isStaff } = useViewer()
  const [search, setSearch] = React.useState('')
  const [active, setActive] = React.useState<'' | 'true' | 'false'>(isStaff ? '' : 'true')
  const [editing, setEditing] = React.useState<ExpenseCategory | null>(null)
  const [formOpen, setFormOpen] = React.useState(false)
  const [toDelete, setToDelete] = React.useState<ExpenseCategory | null>(null)
  const remove = useDeleteCategory()
  const debounced = useDebounced(search.trim())
  const [page, setPage] = usePageFor(`${debounced}|${active}`)

  const q = useExpenseCategories(compact({ search: debounced, is_active: isStaff ? active : 'true', page, page_size: PAGE }))

  const openForm = (c: ExpenseCategory | null) => {
    setEditing(c)
    setFormOpen(true)
  }
  const confirmDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success('Category removed', 'If it was already used on claims, it was deactivated instead of deleted.')
      setToDelete(null)
    } catch (err) {
      toast.error('Could not remove category', errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader title="Expense categories"
        description={isStaff ? 'What employees can claim, the per-claim limits and whether a receipt is needed.' : 'What you can claim, the limit per claim and whether a receipt is needed.'}
        action={isStaff ? <Button size="sm" onClick={() => openForm(null)}><Plus className="h-4 w-4" /> Add category</Button> : undefined} />
      <div className="flex flex-wrap gap-3 px-5 py-3">
        <SearchInput value={search} onChange={setSearch} placeholder="Search categories…" className="w-full sm:w-64" />
        {isStaff && (
          <Select value={active} onChange={(e) => setActive(e.target.value as '' | 'true' | 'false')} className="w-full sm:w-44" aria-label="Status">
            <option value="">All categories</option>
            <option value="true">Active only</option>
            <option value="false">Inactive only</option>
          </Select>
        )}
      </div>
      {q.isPending ? <div className="px-5 pb-5"><Skeleton className="h-40 w-full" /></div> : q.isError ? <div className="px-5 pb-5"><Alert kind="error">{errorMessage(q.error, 'Could not load categories.')}</Alert></div> : !q.data.results.length ? (
        <EmptyState icon={<Tags className="h-8 w-8" />} title={search || active ? 'No matching categories' : 'No expense categories'}
          description={isStaff ? 'Add categories such as Travel or Food so employees can classify their expenses.' : 'HR has not set up any expense categories yet.'}
          action={isStaff && !search && !active ? <Button onClick={() => openForm(null)}><Plus className="h-4 w-4" /> Add category</Button> : undefined} />
      ) : (
        <>
          <Table className="rounded-none border-0 border-t">
            <THead><tr><th>Category</th><th className="text-right">Limit per claim</th><th>Receipt</th>{isStaff && <th>Status</th>}{isStaff && <th />}</tr></THead>
            <TBody>
              {q.data.results.map((c) => (
                <tr key={c.id} className={c.is_active ? undefined : 'opacity-70'}>
                  <td className="max-w-md">
                    <p className="font-medium text-slate-800">{c.name}</p>
                    {c.description && <p className="text-xs text-slate-500">{c.description}</p>}
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums">{c.max_per_claim ? fmtAmount(c.max_per_claim) : <span className="text-slate-400">No limit</span>}</td>
                  <td>{c.receipt_required ? <Badge color="bg-amber-100 text-amber-800">Required</Badge> : <Badge>Optional</Badge>}</td>
                  {isStaff && <td>{c.is_active ? <Badge color="bg-emerald-100 text-emerald-800">Active</Badge> : <Badge color="bg-slate-100 text-slate-500">Inactive</Badge>}</td>}
                  {isStaff && (
                    <td className="whitespace-nowrap text-right">
                      <Button size="sm" variant="ghost" onClick={() => openForm(c)} aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setToDelete(c)} aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></Button>
                    </td>
                  )}
                </tr>
              ))}
            </TBody>
          </Table>
          <div className="px-4"><Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} /></div>
        </>
      )}

      <CategoryFormModal open={formOpen} onClose={() => setFormOpen(false)} category={editing} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={confirmDelete} danger loading={remove.isPending}
        title={`Remove “${toDelete?.name ?? ''}”?`} confirmLabel="Remove"
        description="Unused categories are deleted. If any claim already uses this category it is deactivated instead, so past claims keep their history and nobody can pick it for new items." />
    </Card>
  )
}
