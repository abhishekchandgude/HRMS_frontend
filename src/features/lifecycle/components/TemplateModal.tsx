import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type AssigneeRole, type ChecklistTemplate, type LifecycleKind, useSaveTemplate } from '@/api/lifecycle'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

import { ASSIGNEE_ROLES, KIND_LABEL, nestedTaskErrors, offsetLabel, taskListError } from '../lib'

interface Row {
  key: number
  title: string
  description: string
  assignee_role: AssigneeRole
  due_offset_days: string
}

let seq = 0
const newRow = (r?: Partial<Row>): Row => ({ key: ++seq, title: '', description: '', assignee_role: 'hr', due_offset_days: '0', ...r })

type Props = { onClose: () => void; template?: ChecklistTemplate | null; kind: LifecycleKind }

/** HR / admin: create or edit a checklist template. Saving replaces the template's task list. */
export function TemplateModal({ open, ...props }: Props & { open: boolean }) {
  return open ? <TemplateDialog key={props.template?.id ?? 'new'} {...props} /> : null
}

function TemplateDialog({ onClose, template, kind: initialKind }: Props) {
  const save = useSaveTemplate()
  const [kind, setKind] = React.useState<LifecycleKind>(template?.kind ?? initialKind)
  const [name, setName] = React.useState(template?.name ?? '')
  const [description, setDescription] = React.useState(template?.description ?? '')
  const [isDefault, setIsDefault] = React.useState(template?.is_default ?? false)
  const [isActive, setIsActive] = React.useState(template?.is_active ?? true)
  const [rows, setRows] = React.useState<Row[]>(() => template
    ? [...template.tasks].sort((a, b) => a.order - b.order).map((t) => newRow({ title: t.title, description: t.description ?? '', assignee_role: t.assignee_role, due_offset_days: String(t.due_offset_days) }))
    : [newRow()])
  const [touched, setTouched] = React.useState(false)

  const errs = fieldErrors(save.error)
  const rowErrs = nestedTaskErrors(save.error)
  const listErr = taskListError(save.error)
  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const move = (i: number, d: -1 | 1) => setRows((rs) => {
    const j = i + d
    if (j < 0 || j >= rs.length) return rs
    const copy = [...rs]
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
    return copy
  })
  const offsetInvalid = (v: string) => v.trim() === '' || !Number.isInteger(Number(v)) || Math.abs(Number(v)) > 365
  const invalid = !name.trim() || rows.some((r) => !r.title.trim() || offsetInvalid(r.due_offset_days))

  const submit = async () => {
    setTouched(true)
    if (invalid) return
    const body = {
      name: name.trim(),
      description: description.trim(),
      is_default: isDefault,
      is_active: isActive,
      tasks: rows.map((r, i) => ({ order: i + 1, title: r.title.trim(), description: r.description.trim(), assignee_role: r.assignee_role, due_offset_days: Number(r.due_offset_days) })),
    }
    try {
      await save.mutateAsync(template ? { id: template.id, ...body } : { kind, ...body })
      toast.success(template ? 'Template saved' : 'Template created', template ? 'Changes apply to checklists started from now on.' : undefined)
      onClose()
    } catch (err) {
      const fe = fieldErrors(err)
      if (!Object.keys(fe).length) toast.error('Could not save the template', errorMessage(err))
      else if (Object.keys(nestedTaskErrors(err)).length) toast.error('Some tasks need fixing', 'See the highlighted rows.')
    }
  }

  return (
    <Modal open onClose={onClose} size="xl" title={template ? `Edit template: ${template.name}` : `New ${KIND_LABEL[kind].toLowerCase()} template`}
      description="Tasks are copied to each checklist when it starts; editing a template does not change checklists already running." footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending}>{template ? 'Save template' : 'Create template'}</Button>
        </>
      }>
      <div className="space-y-4">
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
          <FormField label="Type" required error={errs.kind} hint={template ? 'Cannot change after creation.' : undefined}>
            <Select value={kind} onChange={(e) => setKind(e.target.value as LifecycleKind)} disabled={!!template}>
              <option value="onboarding">Onboarding</option>
              <option value="offboarding">Offboarding</option>
            </Select>
          </FormField>
          <FormField label="Name" required error={errs.name ?? (touched && !name.trim() ? 'Name is required' : undefined)}>
            <Input value={name} maxLength={120} onChange={(e) => setName(e.target.value)} placeholder={kind === 'onboarding' ? 'e.g. Engineering onboarding' : 'e.g. Standard offboarding'} />
          </FormField>
        </div>
        <FormField label="Description" error={errs.description}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[60px]" placeholder="When to use this template" />
        </FormField>
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          <Checkbox checked={isActive} onChange={(e) => setIsActive(e.target.checked)} label="Active (can be used to start checklists)" />
          <Checkbox checked={isDefault} onChange={(e) => setIsDefault(e.target.checked)}
            label={kind === 'onboarding' ? 'Default: start automatically for every new employee' : 'Default: start automatically when HR accepts a resignation'} />
        </div>
        {isDefault && !isActive && <Alert kind="warning">An inactive template is never started automatically, even when it is the default.</Alert>}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-slate-800">Tasks <span className="font-normal text-slate-500">({rows.length})</span></p>
            <Button size="sm" variant="secondary" onClick={() => setRows((rs) => [...rs, newRow()])}><Plus className="h-4 w-4" /> Add task</Button>
          </div>
          {listErr && <Alert kind="error" className="mb-2">{listErr}</Alert>}
          {!rows.length ? (
            <p className="rounded-md border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">No tasks. A checklist started from an empty template is marked complete straight away.</p>
          ) : (
            <ol className="space-y-2">
              {rows.map((r, i) => {
                const re = rowErrs[i] ?? {}
                const titleErr = re.title ?? (touched && !r.title.trim() ? 'Title is required' : undefined)
                const offsetErr = re.due_offset_days ?? (touched && offsetInvalid(r.due_offset_days) ? 'Whole days between -365 and 365' : undefined)
                return (
                  <li key={r.key} className={cn('rounded-md border p-3', Object.keys(re).length || titleErr || offsetErr ? 'border-rose-300 bg-rose-50/40' : 'border-slate-200')}>
                    <div className="flex items-start gap-2">
                      <span className="mt-2 w-5 shrink-0 text-right text-xs font-medium text-slate-400">{i + 1}.</span>
                      <div className="grid flex-1 gap-2 md:grid-cols-[1fr_170px_150px]">
                        <FormField error={titleErr}>
                          <Input value={r.title} maxLength={160} onChange={(e) => update(r.key, { title: e.target.value })} placeholder="Task title" aria-label={`Task ${i + 1} title`} aria-invalid={!!titleErr} />
                        </FormField>
                        <FormField error={re.assignee_role}>
                          <Select value={r.assignee_role} onChange={(e) => update(r.key, { assignee_role: e.target.value as AssigneeRole })} aria-label={`Task ${i + 1} assignee`}>
                            {ASSIGNEE_ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                          </Select>
                        </FormField>
                        <FormField error={offsetErr} hint={offsetErr ? undefined : offsetLabel(Number(r.due_offset_days) || 0, kind)}>
                          <Input type="number" step={1} min={-365} max={365} value={r.due_offset_days} onChange={(e) => update(r.key, { due_offset_days: e.target.value })} aria-label={`Task ${i + 1} due offset in days`} aria-invalid={!!offsetErr} />
                        </FormField>
                        <FormField error={re.description} className="md:col-span-3">
                          <Input value={r.description} onChange={(e) => update(r.key, { description: e.target.value })} placeholder="Instructions (optional)" aria-label={`Task ${i + 1} description`} />
                        </FormField>
                      </div>
                      <div className="flex shrink-0 flex-col gap-0.5">
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></Button>
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-1.5" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></Button>
                        <Button type="button" variant="ghost" size="sm" className="h-7 px-1.5 text-rose-600" onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))} aria-label="Remove task"><Trash2 className="h-3.5 w-3.5" /></Button>
                      </div>
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
          <p className="mt-2 text-xs text-slate-500">Due offset: days from the {kind === 'onboarding' ? 'joining date' : 'last working day'} (negative = before). Employee and manager tasks go to that person; HR and admin tasks go to the shared HR / admin pool.</p>
        </div>
      </div>
    </Modal>
  )
}
