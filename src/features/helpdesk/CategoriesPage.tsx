import { Pencil, Plus, RotateCcw, Tags, Trash2 } from 'lucide-react'
import * as React from 'react'

import { type TicketCategory, useDeleteCategory, useSaveCategory, useTicketAssignees, useTicketCategories } from '@/api/helpdesk'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, FormField, Input, Modal, SearchInput, Select, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'

import { HelpdeskHeader } from './components/shared'
import { describeError, formErrors, formLevelError } from './utils'

type Filter = 'active' | 'inactive' | 'all'

export function CategoriesPage() {
  const categories = useTicketCategories()
  const save = useSaveCategory()
  const remove = useDeleteCategory()
  const [filter, setFilter] = React.useState<Filter>('active')
  const [search, setSearch] = React.useState('')
  const [editing, setEditing] = React.useState<TicketCategory | 'new' | null>(null)
  const [deleting, setDeleting] = React.useState<TicketCategory | null>(null)

  const all = categories.data ?? []
  const term = search.trim().toLowerCase()
  const rows = all
    .filter((c) => (filter === 'all' ? true : filter === 'active' ? c.is_active : !c.is_active))
    .filter((c) => !term || c.name.toLowerCase().includes(term) || c.description.toLowerCase().includes(term))
  const counts = { active: all.filter((c) => c.is_active).length, inactive: all.filter((c) => !c.is_active).length }

  const reactivate = async (c: TicketCategory) => {
    try {
      await save.mutateAsync({ id: c.id, is_active: true })
      toast.success(`${c.name} is active again`)
    } catch (err) {
      toast.error('Could not reactivate the category', describeError(err))
    }
  }

  const doDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success('Category removed', 'If tickets used it, it was deactivated instead so their history is kept.')
      setDeleting(null)
    } catch (err) {
      toast.error('Could not remove the category', describeError(err))
    }
  }

  return (
    <div>
      <HelpdeskHeader description="Categories help employees route their tickets. A default assignee receives new tickets in that category automatically." actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New category</Button>} />

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-3">
          <Tabs value={filter} onChange={setFilter} className="border-b-0" tabs={[
            { value: 'active', label: 'Active', count: categories.data ? counts.active : undefined },
            { value: 'inactive', label: 'Inactive', count: categories.data ? counts.inactive : undefined },
            { value: 'all', label: 'All' },
          ]} />
          <SearchInput value={search} onChange={setSearch} placeholder="Search categories…" className="mb-2 w-full sm:w-64" />
        </div>
        {categories.isPending ? <div className="p-5"><Skeleton className="h-48 w-full" /></div> : categories.isError ? (
          <div className="p-5"><Alert kind="error">{describeError(categories.error)}</Alert></div>
        ) : !rows.length ? (
          term ? <EmptyState title="No matching categories" description="Try a different search term." />
            : filter === 'inactive' ? <EmptyState icon={<Tags className="h-8 w-8" />} title="No inactive categories" description="Categories that are removed while tickets still use them show up here." />
            : <EmptyState icon={<Tags className="h-8 w-8" />} title="No categories yet" description="Add categories such as Payroll or IT access so employees can route their tickets." action={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New category</Button>} />
        ) : (
          <Table className="rounded-none border-0 border-t">
            <THead><tr><th>Name</th><th>Description</th><th>Default assignee</th><th>Status</th><th /></tr></THead>
            <TBody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td className="whitespace-nowrap font-medium text-slate-800">{c.name}</td>
                  <td className="max-w-md text-slate-600">{c.description || <span className="text-slate-400">—</span>}</td>
                  <td className="whitespace-nowrap">{c.default_assignee_name ?? <span className="text-slate-400">All HR (no default)</span>}</td>
                  <td>{c.is_active ? <Badge color="bg-emerald-100 text-emerald-800">Active</Badge> : <Badge>Inactive</Badge>}</td>
                  <td className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></Button>
                    {c.is_active
                      ? <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setDeleting(c)} aria-label={`Remove ${c.name}`}><Trash2 className="h-4 w-4" /></Button>
                      : <Button variant="ghost" size="sm" onClick={() => reactivate(c)} disabled={save.isPending}><RotateCcw className="h-4 w-4" /> Reactivate</Button>}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <CategoryModal value={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={doDelete} loading={remove.isPending} danger confirmLabel="Remove"
        title={`Remove “${deleting?.name ?? ''}”?`}
        description="Employees will no longer be able to pick this category. If any tickets use it, it is deactivated instead of deleted so their history is kept." />
    </div>
  )
}

const FIELDS = ['name', 'description', 'default_assignee', 'is_active'] as const

function CategoryModal({ value, onClose }: { value: TicketCategory | 'new' | null; onClose: () => void }) {
  // mounted per category so the form always starts from that category's values
  if (value === null) return null
  const existing = value === 'new' ? null : value
  return <CategoryDialog key={existing?.id ?? 'new'} existing={existing} onClose={onClose} />
}

function CategoryDialog({ existing, onClose }: { existing: TicketCategory | null; onClose: () => void }) {
  const save = useSaveCategory()
  const assignees = useTicketAssignees()
  const [name, setName] = React.useState(existing?.name ?? '')
  const [description, setDescription] = React.useState(existing?.description ?? '')
  const [assignee, setAssignee] = React.useState(existing?.default_assignee ?? '')
  const [active, setActive] = React.useState(existing?.is_active ?? true)
  const errs = formErrors(save.error)
  const topError = formLevelError(save.error, FIELDS)

  const staff = assignees.data ?? []
  const assigneeMissing = !!existing?.default_assignee && !staff.some((u) => u.id === existing.default_assignee)

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault()
    if (!name.trim()) return
    try {
      await save.mutateAsync({ ...(existing ? { id: existing.id } : {}), name: name.trim(), description: description.trim(), default_assignee: assignee || null, is_active: active })
      toast.success(existing ? 'Category updated' : 'Category created')
      onClose()
    } catch (err) {
      if (!Object.keys(formErrors(err)).some((k) => (FIELDS as readonly string[]).includes(k))) toast.error('Could not save the category', describeError(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={existing ? `Edit ${existing.name}` : 'New category'} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => submit()} loading={save.isPending} disabled={!name.trim()}>{existing ? 'Save changes' : 'Create category'}</Button>
      </>
    }>
      <form onSubmit={submit} className="space-y-4">
        {topError && <Alert kind="error">{topError}</Alert>}
        <FormField label="Name" required error={errs.name}>
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Payroll" autoFocus aria-invalid={!!errs.name || undefined} />
        </FormField>
        <FormField label="Description" error={errs.description} hint="Shown to employees when they pick a category.">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} placeholder="e.g. Salary, payslips, deductions and tax questions" />
        </FormField>
        <FormField label="Default assignee" error={errs.default_assignee} hint="New tickets in this category are assigned to this person. Leave empty to notify all HR and admins.">
          <Select value={assignee} onChange={(e) => setAssignee(e.target.value)} disabled={assignees.isPending} aria-invalid={!!errs.default_assignee || undefined}>
            <option value="">No default assignee</option>
            {staff.map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
            {assigneeMissing && <option value={existing?.default_assignee ?? ''}>{existing?.default_assignee_name ?? 'Former staff member'}</option>}
          </Select>
        </FormField>
        <Checkbox label="Active (employees can choose this category)" checked={active} onChange={(e) => setActive(e.target.checked)} />
      </form>
    </Modal>
  )
}
