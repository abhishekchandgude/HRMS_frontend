import * as React from 'react'

import {
  type Letter,
  LETTER_KINDS,
  type LetterKind,
  type LetterRequest,
  useCreateLetterRequest,
  useIssueLetter,
  useIssueLetterRequest,
  useLetterRequestPreview,
  useLetterTemplates,
  usePreviewLetter,
  useRejectLetterRequest,
} from '@/api/helpdesk'
import { Alert, Button, FormField, Input, Modal, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDateTime } from '@/lib/utils'

import { describeError, formErrors, formLevelError, letterKindLabel } from '../utils'
import { EmployeeCell, EmployeeSelect } from './shared'

/* Each dialog's form is mounted only while it is open, so it always starts from a clean state. */

const PLACEHOLDER_HINT = 'Placeholders such as {{employee.full_name}} are filled in when the letter is issued.'

/* ====================================================================== employee: request a letter */
export function RequestLetterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <RequestLetterDialog onClose={onClose} /> : null
}

function RequestLetterDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateLetterRequest()
  const [kind, setKind] = React.useState<LetterKind | ''>('')
  const [purpose, setPurpose] = React.useState('')
  const errs = formErrors(create.error)
  const topError = formLevelError(create.error, ['kind', 'purpose'])

  const submit = async () => {
    if (!kind) return
    try {
      const req = await create.mutateAsync({ kind, purpose: purpose.trim() })
      toast.success('Letter requested', `HR has been notified about your ${req.kind_display.toLowerCase()} request.`)
      onClose()
    } catch (err) {
      const fe = formErrors(err)
      if (!fe.kind && !fe.purpose) toast.error('Could not send the request', describeError(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Request a letter" description="HR prepares the letter and you can download it here once it is issued." footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={create.isPending} disabled={!kind}>Send request</Button>
      </>
    }>
      <div className="space-y-4">
        {topError && <Alert kind="error">{topError}</Alert>}
        <FormField label="Letter type" required error={errs.kind}>
          <Select value={kind} onChange={(e) => setKind(e.target.value as LetterKind | '')} aria-invalid={!!errs.kind || undefined} autoFocus>
            <option value="">Choose a letter…</option>
            {LETTER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </Select>
        </FormField>
        <FormField label="Purpose" error={errs.purpose} hint={kind === 'custom' ? 'Describe the letter you need and what it should say.' : 'e.g. visa application, bank account, home loan.'}>
          <Textarea value={purpose} onChange={(e) => setPurpose(e.target.value)} rows={4} placeholder="Who is the letter for and why do you need it?" />
        </FormField>
      </div>
    </Modal>
  )
}

/* ====================================================================== HR: decline a request */
export function RejectRequestModal({ request, onClose }: { request: LetterRequest | null; onClose: () => void }) {
  return request ? <RejectRequestDialog key={request.id} request={request} onClose={onClose} /> : null
}

function RejectRequestDialog({ request, onClose }: { request: LetterRequest; onClose: () => void }) {
  const reject = useRejectLetterRequest()
  const [reason, setReason] = React.useState('')
  const errs = formErrors(reject.error)
  const topError = formLevelError(reject.error, ['reason'])

  const submit = async () => {
    if (!reason.trim()) return
    try {
      await reject.mutateAsync({ id: request.id, reason: reason.trim() })
      toast.success('Request declined', `${request.employee_detail.full_name} has been notified.`)
      onClose()
    } catch (err) {
      if (!formErrors(err).reason) toast.error('Could not decline the request', describeError(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Decline letter request" size="sm" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Back</Button>
        <Button variant="danger" onClick={submit} loading={reject.isPending} disabled={!reason.trim()}>Decline request</Button>
      </>
    }>
      <div className="space-y-3">
        {topError && <Alert kind="error">{topError}</Alert>}
        <div className="rounded-md bg-slate-50 p-3 text-sm">
          <EmployeeCell e={request.employee_detail} />
          <p className="mt-2 font-medium text-slate-800">{request.kind_display}</p>
          {request.purpose && <p className="mt-0.5 whitespace-pre-wrap text-slate-600">{request.purpose}</p>}
        </div>
        <FormField label="Reason (shared with the employee)" required error={errs.reason}>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} placeholder="Explain why the letter cannot be issued…" autoFocus aria-invalid={!!errs.reason || undefined} />
        </FormField>
      </div>
    </Modal>
  )
}

/* ====================================================================== HR: issue a letter for a request */
export function IssueRequestModal({ request, onClose }: { request: LetterRequest | null; onClose: () => void }) {
  return request ? <IssueRequestDialog key={request.id} request={request} onClose={onClose} /> : null
}

function IssueRequestDialog({ request, onClose }: { request: LetterRequest; onClose: () => void }) {
  const templates = useLetterTemplates({ is_active: true })
  const issue = useIssueLetterRequest()
  const [templateId, setTemplateId] = React.useState('')
  const preview = useLetterRequestPreview(request.id, templateId)
  // The letter text starts as the rendered template; once edited, the edits win until another template is picked.
  const [draft, setDraft] = React.useState<{ template: string; title: string; body: string } | null>(null)
  const edited = draft && draft.template === templateId ? draft : null
  const title = edited?.title ?? preview.data?.title ?? ''
  const body = edited?.body ?? preview.data?.body ?? ''
  const edit = (patch: { title?: string; body?: string }) => setDraft({ template: templateId, title, body, ...patch })

  const errs = formErrors(issue.error)
  const topError = formLevelError(issue.error, ['template', 'title', 'body'])
  const usedTemplate = templateId || preview.data?.template || ''
  const usedName = templates.data?.find((t) => t.id === usedTemplate)?.name

  const submit = async () => {
    if (!body.trim()) return
    try {
      await issue.mutateAsync({ id: request.id, template: usedTemplate || null, title: title.trim(), body })
      toast.success('Letter issued', `${request.employee_detail.full_name} can now view and download it.`)
      onClose()
    } catch (err) {
      const fe = formErrors(err)
      if (!fe.title && !fe.body && !fe.template) toast.error('Could not issue the letter', describeError(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="xl" title="Issue letter" description="Review and edit the letter before issuing it. The employee is notified straight away." footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={issue.isPending} disabled={!body.trim() || preview.isFetching}>Issue letter</Button>
      </>
    }>
      <div className="space-y-4">
        {topError && <Alert kind="error">{topError}</Alert>}
        <div className="grid gap-3 rounded-md bg-slate-50 p-3 text-sm sm:grid-cols-[1fr_auto]">
          <EmployeeCell e={request.employee_detail} />
          <div className="text-slate-600 sm:text-right">
            <p className="font-medium text-slate-800">{request.kind_display}</p>
            <p className="text-xs">Requested {fmtDateTime(request.created_at)}</p>
          </div>
          {request.purpose && <p className="whitespace-pre-wrap text-slate-600 sm:col-span-2"><span className="font-medium text-slate-700">Purpose: </span>{request.purpose}</p>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Template" error={errs.template} hint={usedName ? `Using “${usedName}”` : undefined}>
            <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)} disabled={templates.isPending}>
              <option value="">Default for {letterKindLabel(request.kind).toLowerCase()}</option>
              {(templates.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.kind_display})</option>)}
            </Select>
          </FormField>
          <FormField label="Title" error={errs.title}>
            <Input value={title} onChange={(e) => edit({ title: e.target.value })} maxLength={160} placeholder={request.kind_display} disabled={preview.isFetching} />
          </FormField>
        </div>
        {preview.isError && <Alert kind="error">Could not load the template: {describeError(preview.error)}</Alert>}
        {preview.data && !preview.data.template && !templateId && (
          <Alert kind="warning">There is no active template for this letter type. Write the letter below, or pick another template.</Alert>
        )}
        <FormField label="Letter" required error={errs.body} hint={PLACEHOLDER_HINT}>
          {preview.isFetching ? <Skeleton className="h-80 w-full" /> : (
            <Textarea value={body} onChange={(e) => edit({ body: e.target.value })} rows={16} className="font-serif leading-relaxed" aria-invalid={!!errs.body || undefined} />
          )}
        </FormField>
      </div>
    </Modal>
  )
}

/* ====================================================================== HR: issue a letter directly */
export function IssueLetterModal({ open, onClose, onIssued }: { open: boolean; onClose: () => void; onIssued?: (l: Letter) => void }) {
  return open ? <IssueLetterDialog onClose={onClose} onIssued={onIssued} /> : null
}

const DIRECT_FIELDS = ['employee', 'template', 'kind', 'title', 'body']

function IssueLetterDialog({ onClose, onIssued }: { onClose: () => void; onIssued?: (l: Letter) => void }) {
  const templates = useLetterTemplates({ is_active: true })
  const issue = useIssueLetter()
  const render = usePreviewLetter()
  const [employee, setEmployee] = React.useState('')
  const [templateId, setTemplateId] = React.useState('')
  const [kind, setKind] = React.useState<LetterKind>('custom')
  const [title, setTitle] = React.useState('')
  const [body, setBody] = React.useState('')
  // The last text / title we filled in ourselves, so the user's own edits are never overwritten.
  const [autoBody, setAutoBody] = React.useState('')
  const [autoTitle, setAutoTitle] = React.useState('')
  const errs = formErrors(issue.error)
  const topError = formLevelError(issue.error, DIRECT_FIELDS)

  const template = templates.data?.find((t) => t.id === templateId)
  const bodyUntouched = body === autoBody || !body.trim()

  const fill = (text: string) => {
    setAutoBody(text)
    setBody(text)
  }

  // Render the chosen template for the chosen employee (raw template text until an employee is picked).
  const renderTemplate = async (emp: string, tplId: string, raw: string) => {
    if (!emp) return fill(raw)
    try {
      const r = await render.mutateAsync({ employee: emp, template: tplId })
      fill(r.body)
    } catch (err) {
      toast.error('Could not load the template', describeError(err))
    }
  }

  const chooseTemplate = (id: string) => {
    setTemplateId(id)
    const tpl = templates.data?.find((t) => t.id === id)
    if (!tpl) return
    setKind(tpl.kind)
    if (!title || title === autoTitle) {
      setAutoTitle(tpl.name)
      setTitle(tpl.name)
    }
    if (bodyUntouched) renderTemplate(employee, tpl.id, tpl.body)
  }

  const chooseEmployee = (id: string) => {
    setEmployee(id)
    if (template && bodyUntouched) renderTemplate(id, template.id, template.body)
  }

  const submit = async () => {
    if (!employee || (!body.trim() && !templateId)) return
    try {
      const letter = await issue.mutateAsync({ employee, template: templateId || null, kind, title: title.trim(), body })
      toast.success('Letter issued', `${letter.employee_detail.full_name} has been notified.`)
      onClose()
      onIssued?.(letter)
    } catch (err) {
      const fe = formErrors(err)
      if (!DIRECT_FIELDS.some((k) => fe[k])) toast.error('Could not issue the letter', describeError(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="xl" title="Issue a letter" description="Create a letter for an employee from a template or from scratch. They are notified and can download it from Helpdesk." footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={issue.isPending} disabled={!employee || (!body.trim() && !templateId) || render.isPending}>Issue letter</Button>
      </>
    }>
      <div className="space-y-4">
        {topError && <Alert kind="error">{topError}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Employee" required error={errs.employee}>
            <EmployeeSelect value={employee} onChange={chooseEmployee} allowEmpty={false} invalid={!!errs.employee} />
          </FormField>
          <FormField label="Template" error={errs.template}>
            <Select value={templateId} onChange={(e) => chooseTemplate(e.target.value)} disabled={templates.isPending}>
              <option value="">No template (write from scratch)</option>
              {(templates.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.kind_display})</option>)}
            </Select>
          </FormField>
          <FormField label="Letter type" error={errs.kind}>
            <Select value={kind} onChange={(e) => setKind(e.target.value as LetterKind)}>
              {LETTER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
            </Select>
          </FormField>
          <FormField label="Title" error={errs.title} hint="Defaults to the template name or letter type.">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} placeholder={template?.name ?? letterKindLabel(kind)} />
          </FormField>
        </div>
        <FormField label="Letter" required={!templateId} error={errs.body} hint={PLACEHOLDER_HINT}>
          {render.isPending ? <Skeleton className="h-80 w-full" /> : (
            <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={16} className="font-serif leading-relaxed" placeholder={templateId ? 'Leave empty to use the template text as is.' : 'Write the letter…'} aria-invalid={!!errs.body || undefined} />
          )}
        </FormField>
        {template && !bodyUntouched && (
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => renderTemplate(employee, template.id, template.body)}>Replace with template text</Button>
          </div>
        )}
      </div>
    </Modal>
  )
}
