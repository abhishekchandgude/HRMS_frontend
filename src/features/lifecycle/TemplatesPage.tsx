import { ClipboardList, Pencil, Plus, Power, Star, Trash2 } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { type ChecklistTemplate, type LifecycleKind, useDeleteTemplate, useSaveTemplate, useTemplates } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, Skeleton, Tabs } from '@/components/ui'
import { toast } from '@/lib/toast'

import { RoleBadge } from './components/shared'
import { TemplateModal } from './components/TemplateModal'
import { offsetLabel } from './lib'

/** Checklist templates. HR / admin manage them; managers can look (the API allows them to list). */
export default function TemplatesPage() {
  const { isStaff } = useCan()
  const [kind, setKind] = React.useState<LifecycleKind>('onboarding')
  const [showInactive, setShowInactive] = React.useState(false)
  const [editing, setEditing] = React.useState<ChecklistTemplate | null>(null)
  const [creating, setCreating] = React.useState(false)
  const [deleting, setDeleting] = React.useState<ChecklistTemplate | null>(null)
  const q = useTemplates({ kind, ...(showInactive ? {} : { is_active: true }) })
  const save = useSaveTemplate()
  const remove = useDeleteTemplate()
  const [busyId, setBusyId] = React.useState<string | null>(null)

  const patchTemplate = async (t: ChecklistTemplate, body: { is_default?: boolean; is_active?: boolean }, done: string) => {
    setBusyId(t.id)
    try {
      await save.mutateAsync({ id: t.id, ...body })
      toast.success(done, t.name)
    } catch (err) {
      toast.error('Could not update the template', errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const doDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success('Template removed', 'If checklists were started from it, it was deactivated instead of deleted.')
      setDeleting(null)
    } catch (err) {
      toast.error('Could not delete the template', errorMessage(err))
    }
  }

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <Tabs value={kind} onChange={setKind} tabs={[{ value: 'onboarding', label: 'Onboarding' }, { value: 'offboarding', label: 'Offboarding' }]} />
        <div className="flex items-center gap-4">
          <Checkbox checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} label="Show inactive" />
          {isStaff && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New template</Button>}
        </div>
      </div>

      <Alert kind="info" className="mb-4">
        {kind === 'onboarding'
          ? 'The default onboarding template starts automatically for every new employee. HR can start any active template by hand.'
          : 'When HR accepts a resignation, the default offboarding template (or the oldest active one) starts automatically, with due dates counted from the last working day.'}
        {!isStaff && ' Only HR and admins can change templates.'}
      </Alert>

      {q.isPending ? (
        <div className="grid gap-4 lg:grid-cols-2"><Skeleton className="h-56" /><Skeleton className="h-56" /></div>
      ) : !q.data?.length ? (
        <Card>
          <EmptyState icon={<ClipboardList className="h-8 w-8" />} title={`No ${showInactive ? '' : 'active '}${kind} templates`}
            description={isStaff ? 'Create a template with the steps every checklist should follow.' : 'HR has not set up any template of this kind yet.'}
            action={isStaff ? <Button onClick={() => setCreating(true)}>New template</Button> : undefined} />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {q.data.map((t) => <TemplateCard key={t.id} t={t} canEdit={isStaff} busy={busyId === t.id}
            onEdit={() => setEditing(t)} onDelete={() => setDeleting(t)}
            onToggleActive={() => patchTemplate(t, { is_active: !t.is_active }, t.is_active ? 'Template deactivated' : 'Template activated')}
            onMakeDefault={() => patchTemplate(t, { is_default: true }, 'Default template updated')} />)}
        </div>
      )}

      {isStaff && (
        <>
          <TemplateModal open={creating || !!editing} onClose={() => { setCreating(false); setEditing(null) }} template={editing} kind={kind} />
          <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={doDelete} loading={remove.isPending} danger confirmLabel="Delete template"
            title={`Delete “${deleting?.name ?? ''}”?`}
            description="Checklists already started keep their tasks. If any checklist was started from this template it is deactivated (and loses its default flag) instead of being deleted." />
        </>
      )}
    </div>
  )
}

function TemplateCard({ t, canEdit, busy, onEdit, onDelete, onToggleActive, onMakeDefault }: {
  t: ChecklistTemplate
  canEdit: boolean
  busy: boolean
  onEdit: () => void
  onDelete: () => void
  onToggleActive: () => void
  onMakeDefault: () => void
}) {
  const [expanded, setExpanded] = React.useState(false)
  const tasks = [...t.tasks].sort((a, b) => a.order - b.order)
  const shown = expanded ? tasks : tasks.slice(0, 5)
  return (
    <Card className={t.is_active ? undefined : 'opacity-75'}>
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-slate-900">
            {t.name}
            {t.is_default && <Badge color="bg-amber-100 text-amber-800"><Star className="mr-1 h-3 w-3" /> Default</Badge>}
            {!t.is_active && <Badge>Inactive</Badge>}
          </h2>
          {t.description && <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>}
          <p className="mt-1 text-xs text-slate-400">{t.task_count} task{t.task_count === 1 ? '' : 's'}</p>
        </div>
        {canEdit && (
          <div className="flex shrink-0 gap-1">
            <Button variant="ghost" size="sm" onClick={onEdit} aria-label="Edit template" title="Edit"><Pencil className="h-4 w-4" /></Button>
            <Button variant="ghost" size="sm" className="text-rose-600" onClick={onDelete} aria-label="Delete template" title="Delete"><Trash2 className="h-4 w-4" /></Button>
          </div>
        )}
      </div>
      {!tasks.length ? <p className="px-5 py-4 text-sm text-slate-500">No tasks yet.</p> : (
        <ol className="divide-y divide-slate-100">
          {shown.map((task, i) => (
            <li key={task.id ?? i} className="flex items-start justify-between gap-3 px-5 py-2 text-sm">
              <div className="min-w-0">
                <p className="text-slate-800">{task.title}</p>
                {task.description && <p className="text-xs text-slate-500">{task.description}</p>}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <RoleBadge role={task.assignee_role} />
                <span className="text-xs text-slate-500">{offsetLabel(task.due_offset_days, t.kind)}</span>
              </div>
            </li>
          ))}
        </ol>
      )}
      {(tasks.length > 5 || canEdit) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-2.5">
          {tasks.length > 5 ? <Button variant="link" size="sm" onClick={() => setExpanded((v) => !v)}>{expanded ? 'Show fewer' : `Show all ${tasks.length} tasks`}</Button> : <span />}
          {canEdit && (
            <div className="flex gap-1">
              {t.is_active && !t.is_default && <Button variant="secondary" size="sm" onClick={onMakeDefault} disabled={busy}><Star className="h-3.5 w-3.5" /> Make default</Button>}
              <Button variant="secondary" size="sm" onClick={onToggleActive} loading={busy}><Power className="h-3.5 w-3.5" /> {t.is_active ? 'Deactivate' : 'Activate'}</Button>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
