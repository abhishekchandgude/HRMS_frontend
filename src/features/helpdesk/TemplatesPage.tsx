import { Braces, Eye, FileText, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import * as React from 'react'

import {
  LETTER_KINDS,
  type LetterKind,
  type LetterTemplate,
  useDeleteTemplate,
  useLetterTemplates,
  usePreviewLetter,
  useSaveTemplate,
  useTemplatePlaceholders,
} from '@/api/helpdesk'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, FormField, Input, Modal, SearchInput, Select, Skeleton, Table, Tabs, TBody, THead, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate } from '@/lib/utils'

import { EmployeeSelect, HelpdeskHeader } from './components/shared'
import { describeError, formErrors, formLevelError } from './utils'

type Filter = 'active' | 'inactive' | 'all'

export function TemplatesPage() {
  const templates = useLetterTemplates()
  const save = useSaveTemplate()
  const remove = useDeleteTemplate()
  const [filter, setFilter] = React.useState<Filter>('active')
  const [kind, setKind] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [editing, setEditing] = React.useState<LetterTemplate | 'new' | null>(null)
  const [deleting, setDeleting] = React.useState<LetterTemplate | null>(null)

  const all = templates.data ?? []
  const term = search.trim().toLowerCase()
  const rows = all
    .filter((t) => (filter === 'all' ? true : filter === 'active' ? t.is_active : !t.is_active))
    .filter((t) => !kind || t.kind === kind)
    .filter((t) => !term || t.name.toLowerCase().includes(term))
  const counts = { active: all.filter((t) => t.is_active).length, inactive: all.filter((t) => !t.is_active).length }

  const reactivate = async (t: LetterTemplate) => {
    try {
      await save.mutateAsync({ id: t.id, is_active: true })
      toast.success(`${t.name} is active again`)
    } catch (err) {
      toast.error('Could not reactivate the template', describeError(err))
    }
  }

  const doDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success('Template removed', 'If letters were issued from it, it was deactivated instead.')
      setDeleting(null)
    } catch (err) {
      toast.error('Could not remove the template', describeError(err))
    }
  }

  return (
    <div>
      <HelpdeskHeader description="Reusable letter texts. Placeholders are filled in with the employee's details when a letter is issued." actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New template</Button>} />

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-3">
          <Tabs value={filter} onChange={setFilter} className="border-b-0" tabs={[
            { value: 'active', label: 'Active', count: templates.data ? counts.active : undefined },
            { value: 'inactive', label: 'Inactive', count: templates.data ? counts.inactive : undefined },
            { value: 'all', label: 'All' },
          ]} />
          <div className="mb-2 flex w-full flex-wrap gap-2 sm:w-auto">
            <Select value={kind} onChange={(e) => setKind(e.target.value)} className="sm:w-52" aria-label="Letter type">
              <option value="">All letter types</option>
              {LETTER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
            <SearchInput value={search} onChange={setSearch} placeholder="Search templates…" className="w-full sm:w-56" />
          </div>
        </div>
        {templates.isPending ? <div className="p-5"><Skeleton className="h-48 w-full" /></div> : templates.isError ? (
          <div className="p-5"><Alert kind="error">{describeError(templates.error)}</Alert></div>
        ) : !rows.length ? (
          term || kind ? <EmptyState title="No matching templates" description="Try a different search or letter type." />
            : filter === 'inactive' ? <EmptyState icon={<FileText className="h-8 w-8" />} title="No inactive templates" description="Templates removed after letters were issued from them show up here." />
            : <EmptyState icon={<FileText className="h-8 w-8" />} title="No templates yet" description="Create a template so letters can be issued in a couple of clicks." action={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New template</Button>} />
        ) : (
          <Table className="rounded-none border-0 border-t">
            <THead><tr><th>Name</th><th>Type</th><th>Status</th><th>Updated</th><th /></tr></THead>
            <TBody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td className="max-w-md">
                    <p className="font-medium text-slate-800">{t.name}</p>
                    <p className="truncate text-xs text-slate-400">{t.body.replace(/\s+/g, ' ').slice(0, 140)}</p>
                  </td>
                  <td className="whitespace-nowrap text-slate-600">{t.kind_display}</td>
                  <td>{t.is_active ? <Badge color="bg-emerald-100 text-emerald-800">Active</Badge> : <Badge>Inactive</Badge>}</td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{fmtDate(t.updated_at)}</td>
                  <td className="whitespace-nowrap text-right">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}><Pencil className="h-4 w-4" /></Button>
                    {t.is_active
                      ? <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setDeleting(t)} aria-label={`Remove ${t.name}`}><Trash2 className="h-4 w-4" /></Button>
                      : <Button variant="ghost" size="sm" onClick={() => reactivate(t)} disabled={save.isPending}><RotateCcw className="h-4 w-4" /> Reactivate</Button>}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      <TemplateModal value={editing} onClose={() => setEditing(null)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={doDelete} loading={remove.isPending} danger confirmLabel="Remove"
        title={`Remove “${deleting?.name ?? ''}”?`}
        description="The template will no longer be offered when issuing letters. If letters were already issued from it, it is deactivated instead of deleted; issued letters are never changed." />
    </div>
  )
}

const FIELDS = ['name', 'kind', 'body', 'is_active'] as const

function TemplateModal({ value, onClose }: { value: LetterTemplate | 'new' | null; onClose: () => void }) {
  // mounted per template so the form always starts from that template's values
  if (value === null) return null
  const existing = value === 'new' ? null : value
  return <TemplateDialog key={existing?.id ?? 'new'} existing={existing} onClose={onClose} />
}

function TemplateDialog({ existing, onClose }: { existing: LetterTemplate | null; onClose: () => void }) {
  const save = useSaveTemplate()
  const placeholders = useTemplatePlaceholders()
  const preview = usePreviewLetter()
  const [name, setName] = React.useState(existing?.name ?? '')
  const [kind, setKind] = React.useState<LetterKind>(existing?.kind ?? 'custom')
  const [body, setBody] = React.useState(existing?.body ?? '')
  const [active, setActive] = React.useState(existing?.is_active ?? true)
  const [employee, setEmployee] = React.useState('')
  const bodyRef = React.useRef<HTMLTextAreaElement>(null)
  const errs = formErrors(save.error)
  const topError = formLevelError(save.error, FIELDS)

  const insert = (token: string) => {
    const el = bodyRef.current
    if (!el) return setBody((b) => b + token)
    const start = el.selectionStart ?? body.length
    const end = el.selectionEnd ?? body.length
    const next = body.slice(0, start) + token + body.slice(end)
    setBody(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(start + token.length, start + token.length)
    })
  }

  const runPreview = async () => {
    if (!employee || !body.trim()) return
    try {
      await preview.mutateAsync({ employee, body })
    } catch (err) {
      toast.error('Could not render the preview', describeError(err))
    }
  }

  const submit = async () => {
    if (!name.trim() || !body.trim()) return
    try {
      await save.mutateAsync({ ...(existing ? { id: existing.id } : {}), name: name.trim(), kind, body, is_active: active })
      toast.success(existing ? 'Template updated' : 'Template created')
      onClose()
    } catch (err) {
      if (!Object.keys(formErrors(err)).some((k) => (FIELDS as readonly string[]).includes(k))) toast.error('Could not save the template', describeError(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="xl" title={existing ? `Edit ${existing.name}` : 'New letter template'} description="Write the letter as plain text. Click a placeholder to insert it where the cursor is." footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={!name.trim() || !body.trim()}>{existing ? 'Save changes' : 'Create template'}</Button>
      </>
    }>
      <div className="space-y-4">
        {topError && <Alert kind="error">{topError}</Alert>}
        <div className="grid gap-3 sm:grid-cols-[1fr_240px]">
          <FormField label="Name" required error={errs.name}>
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="e.g. Experience letter" autoFocus aria-invalid={!!errs.name || undefined} />
          </FormField>
          <FormField label="Letter type" required error={errs.kind} hint="Used by default for requests of this type.">
            <Select value={kind} onChange={(e) => setKind(e.target.value as LetterKind)}>
              {LETTER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
          </FormField>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
          <FormField label="Letter text" required error={errs.body}>
            <Textarea ref={bodyRef} value={body} onChange={(e) => setBody(e.target.value)} rows={18} className="font-serif leading-relaxed" placeholder={'Date: {{today}}\n\nTO WHOMSOEVER IT MAY CONCERN\n\nThis is to certify that {{employee.full_name}} …'} aria-invalid={!!errs.body || undefined} />
          </FormField>
          <div>
            <p className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-600"><Braces className="h-3.5 w-3.5" /> Placeholders</p>
            {placeholders.isPending ? <Skeleton className="h-40 w-full" /> : (
              <div className="flex max-h-[380px] flex-wrap gap-1.5 overflow-y-auto">
                {(placeholders.data ?? []).map((p) => (
                  <button key={p} type="button" onClick={() => insert(p)} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] text-slate-700 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700">
                    {p}
                  </button>
                ))}
              </div>
            )}
            <p className="mt-2 text-xs text-slate-500">Unknown placeholders are left as typed. Values that are missing for an employee (e.g. exit date) come out blank.</p>
          </div>
        </div>

        <Checkbox label="Active (offered when issuing letters)" checked={active} onChange={(e) => setActive(e.target.checked)} />

        <div className="rounded-md border border-slate-200">
          <div className="flex flex-wrap items-end gap-2 border-b border-slate-100 bg-slate-50 px-3 py-2">
            <FormField label="Preview for" className="min-w-[220px] flex-1">
              <EmployeeSelect value={employee} onChange={setEmployee} allowEmpty={false} />
            </FormField>
            <Button variant="secondary" onClick={runPreview} loading={preview.isPending} disabled={!employee || !body.trim()}><Eye className="h-4 w-4" /> Preview</Button>
          </div>
          {preview.data ? (
            <>
              {(preview.variables?.body !== body || preview.variables?.employee !== employee) && (
                <p className="border-b border-amber-100 bg-amber-50 px-4 py-1.5 text-xs text-amber-800">The text or employee changed since this preview. Preview again to refresh it.</p>
              )}
              <div className="max-h-72 overflow-y-auto whitespace-pre-wrap break-words px-4 py-3 font-serif text-sm leading-relaxed text-slate-800">{preview.data.body}</div>
            </>
          ) : (
            <p className="px-4 py-3 text-xs text-slate-500">Pick an employee to see the text with their details filled in. Nothing is saved or sent.</p>
          )}
        </div>
      </div>
    </Modal>
  )
}
