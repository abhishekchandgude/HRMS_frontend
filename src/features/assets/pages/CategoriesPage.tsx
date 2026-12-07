import { Pencil, Plus, Power, PowerOff, Tags, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { type AssetCategory, useAssetCategories, useDeleteCategory, useSaveCategory } from '@/api/assets'
import { errorMessage } from '@/api/client'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, SearchInput, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'

import { CategoryFormModal } from '../components/CategoryFormModal'
import { AssetsShell, CategoryIcon, Muted } from '../components/shared'

/** Admin/HR: asset categories (Laptop, Monitor, …) used by the inventory and by employee requests. */
export function CategoriesPage() {
  const cats = useAssetCategories()
  const save = useSaveCategory()
  const remove = useDeleteCategory()
  const [search, setSearch] = React.useState('')
  const [hideInactive, setHideInactive] = React.useState(false)
  const [editing, setEditing] = React.useState<AssetCategory | 'new' | null>(null)
  const [deleting, setDeleting] = React.useState<AssetCategory | null>(null)

  const term = search.trim().toLowerCase()
  const rows = (cats.data ?? []).filter((c) => (!hideInactive || c.is_active) && (!term || c.name.toLowerCase().includes(term) || c.description.toLowerCase().includes(term)))

  const toggleActive = async (c: AssetCategory) => {
    try {
      await save.mutateAsync({ id: c.id, is_active: !c.is_active })
      toast.success(c.is_active ? 'Category deactivated' : 'Category activated', c.name)
    } catch (err) {
      toast.error('Could not update category', errorMessage(err))
    }
  }

  const doDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success('Category deleted', deleting.name)
      setDeleting(null)
    } catch (err) {
      toast.error('Could not delete category', errorMessage(err))
      setDeleting(null)
    }
  }

  return (
    <AssetsShell description="Group assets by kind. Employees request assets by category."
      actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New category</Button>}>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <SearchInput value={search} onChange={setSearch} placeholder="Search categories…" className="w-full max-w-xs" />
        <Checkbox label="Hide inactive" checked={hideInactive} onChange={(e) => setHideInactive(e.target.checked)} />
      </div>

      {cats.isPending ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
      ) : cats.isError ? (
        <Alert kind="error">{errorMessage(cats.error)}</Alert>
      ) : !rows.length ? (
        <Card>
          {cats.data.length
            ? <EmptyState icon={<Tags className="h-8 w-8" />} title="No categories match" description="Try a different search, or show inactive categories." />
            : <EmptyState icon={<Tags className="h-8 w-8" />} title="No asset categories yet"
                description="Create categories such as Laptop, Monitor or Mobile phone before adding assets."
                action={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New category</Button>} />}
        </Card>
      ) : (
        <Table>
          <THead><tr><th>Category</th><th className="text-right">Assets</th><th className="text-right">In stock</th><th>Status</th><th /></tr></THead>
          <TBody>
            {rows.map((c) => (
              <tr key={c.id}>
                <td>
                  <div className="flex items-center gap-2.5">
                    <div className="shrink-0 rounded-md bg-slate-100 p-1.5 text-slate-500"><CategoryIcon name={c.name} className="h-4 w-4" /></div>
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800">{c.name}</p>
                      {c.description && <p className="line-clamp-1 max-w-md text-xs text-slate-500" title={c.description}>{c.description}</p>}
                    </div>
                  </div>
                </td>
                <td className="text-right tabular-nums">
                  {c.asset_count ? <Link to={`/assets/inventory?category=${c.id}`} className="text-primary-700 hover:underline">{c.asset_count}</Link> : <Muted>0</Muted>}
                </td>
                <td className="text-right tabular-nums">{c.in_stock_count || <Muted>0</Muted>}</td>
                <td>{c.is_active ? <Badge color="bg-emerald-100 text-emerald-800">Active</Badge> : <Badge>Inactive</Badge>}</td>
                <td className="whitespace-nowrap text-right">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleActive(c)} loading={save.isPending && save.variables?.id === c.id}
                    title={c.is_active ? 'Stop employees requesting this category' : 'Allow requests for this category again'}>
                    {c.is_active ? <><PowerOff className="h-4 w-4" /> Deactivate</> : <><Power className="h-4 w-4" /> Activate</>}
                  </Button>
                  <Button size="sm" variant="ghost" className="text-rose-600" disabled={c.asset_count > 0} onClick={() => setDeleting(c)}
                    aria-label={`Delete ${c.name}`} title={c.asset_count > 0 ? 'In use by assets: deactivate it instead' : 'Delete'}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}

      {editing && <CategoryFormModal category={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={doDelete} danger loading={remove.isPending}
        title="Delete category" confirmLabel="Delete"
        description={deleting ? `Delete “${deleting.name}”? Categories that have assets or requests can't be deleted; deactivate them instead.` : undefined} />
    </AssetsShell>
  )
}
