import { Paperclip, X } from 'lucide-react'
import * as React from 'react'

import { type Policy, POLICY_CATEGORIES, POLICY_FILE_ACCEPT, type PolicyCategory, useSavePolicy } from '@/api/announcements'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { fileSize, policyFileError } from '../utils'

const SUMMARY_MAX = 500

interface Props {
  open: boolean
  onClose: () => void
  /** Edit this policy; omit to create a new (draft) policy. */
  policy?: Policy | null
  onSaved?: (p: Policy) => void
}

/* The form mounts only while open (keyed by record), so every opening starts from fresh state. */
export function PolicyFormModal(props: Props) {
  if (!props.open) return null
  return <PolicyForm key={props.policy?.id ?? 'new'} {...props} />
}

function PolicyForm({ onClose, policy, onSaved }: Props) {
  const isEdit = !!policy
  const save = useSavePolicy()
  const [title, setTitle] = React.useState(policy?.title ?? '')
  const [category, setCategory] = React.useState<PolicyCategory>(policy?.category ?? 'general')
  const [version, setVersion] = React.useState(policy?.version ?? '1.0')
  const [summary, setSummary] = React.useState(policy?.summary ?? '')
  const [body, setBody] = React.useState(policy?.body ?? '')
  const [effectiveDate, setEffectiveDate] = React.useState(policy?.effective_date ?? '')
  const [requiresAck, setRequiresAck] = React.useState(policy?.requires_acknowledgement ?? false)
  const [file, setFile] = React.useState<File | null>(null)
  const [removeFile, setRemoveFile] = React.useState(false)
  const [localErrs, setLocalErrs] = React.useState<Record<string, string>>({})
  const fileInput = React.useRef<HTMLInputElement>(null)

  const errs = { ...fieldErrors(save.error), ...localErrs }
  const showGeneralError = save.isError && !Object.keys(fieldErrors(save.error)).length
  const keepsExistingFile = isEdit && !!policy?.file && !removeFile && !file

  const pickFile = (f: File | null) => {
    setFile(f)
    setLocalErrs((e) => {
      const next = { ...e }
      delete next.file
      const err = policyFileError(f)
      if (err) next.file = err
      return next
    })
  }

  const submit = async () => {
    const local: Record<string, string> = {}
    if (!title.trim()) local.title = 'Title is required.'
    if (!isEdit && !version.trim()) local.version = 'Version is required.'
    if (!body.trim() && !file && !keepsExistingFile) local.body = 'Add the policy text or attach a file.'
    const fileErr = policyFileError(file)
    if (fileErr) local.file = fileErr
    setLocalErrs(local)
    if (Object.keys(local).length) return

    const fields: Record<string, string | boolean | null> = {
      title: title.trim(),
      category,
      summary: summary.trim(),
      body,
      effective_date: effectiveDate || null,
      requires_acknowledgement: requiresAck,
      ...(isEdit ? {} : { version: version.trim() }),
    }
    let payload: FormData | Record<string, unknown>
    if (file) {
      const fd = new FormData()
      Object.entries(fields).forEach(([k, v]) => fd.append(k, v === null ? '' : String(v)))
      fd.append('file', file)
      payload = fd
    } else {
      payload = { ...fields, ...(isEdit && removeFile && policy?.file ? { file: null } : {}) }
    }
    try {
      const saved = await save.mutateAsync({ id: policy?.id, body: payload })
      toast.success(isEdit ? 'Policy updated' : 'Policy saved as draft', isEdit ? undefined : 'Publish it when you are ready to share it.')
      onSaved?.(saved)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not save policy', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="lg" title={isEdit ? 'Edit policy' : 'New policy'}
      description={isEdit ? `Editing v${policy?.version} in place. Use "New version" for changes that need re-acknowledgement.` : 'New policies start as drafts. Publish when ready.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending}>{isEdit ? 'Save changes' : 'Save draft'}</Button>
        </>
      }>
      <div className="space-y-4">
        {showGeneralError && <Alert kind="error">{errorMessage(save.error)}</Alert>}
        <div className="grid gap-3 sm:grid-cols-[1fr_200px]">
          <FormField label="Title" required error={errs.title}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Code of conduct" autoFocus />
          </FormField>
          <FormField label="Category" error={errs.category}>
            <Select value={category} onChange={(e) => setCategory(e.target.value as PolicyCategory)}>
              {POLICY_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </FormField>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Version" required={!isEdit} error={errs.version} hint={isEdit ? 'Change it with "New version" on the policy page.' : undefined}>
            <Input value={version} onChange={(e) => setVersion(e.target.value)} maxLength={20} disabled={isEdit} placeholder="1.0" />
          </FormField>
          <FormField label="Effective date" error={errs.effective_date}>
            <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </FormField>
        </div>

        <FormField label="Summary" error={errs.summary} hint={`${summary.length}/${SUMMARY_MAX} · Shown in the policy list and in notifications.`}>
          <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={SUMMARY_MAX} rows={2} placeholder="One or two sentences on what this policy covers." />
        </FormField>

        <FormField label="Policy text" error={errs.body} hint="Supports **bold**, _italic_, bullet lists and links. Optional if you attach a document.">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} placeholder="Write the policy, or attach it as a document below." />
        </FormField>

        <FormField label="Document" error={errs.file} hint="PDF or Word, up to 10 MB.">
          <div className="space-y-2">
            {isEdit && policy?.file && !file && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                <span className={removeFile ? 'flex min-w-0 items-center gap-1.5 text-slate-400 line-through' : 'flex min-w-0 items-center gap-1.5 text-slate-700'}>
                  <Paperclip className="h-4 w-4 shrink-0" /><span className="truncate">{policy.file_name ?? 'Attached document'}</span>
                </span>
                <Button variant="link" size="sm" onClick={() => setRemoveFile((v) => !v)}>{removeFile ? 'Keep' : 'Remove'}</Button>
              </div>
            )}
            {file ? (
              <div className="flex items-center justify-between gap-2 rounded-md border border-primary-200 bg-primary-50/50 px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-1.5"><Paperclip className="h-4 w-4 shrink-0 text-primary-600" /><span className="truncate">{file.name}</span><span className="shrink-0 text-xs text-slate-500">{fileSize(file.size)}</span></span>
                <button type="button" onClick={() => { pickFile(null); if (fileInput.current) fileInput.current.value = '' }} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Remove selected file"><X className="h-4 w-4" /></button>
              </div>
            ) : null}
            <Input ref={fileInput} type="file" accept={POLICY_FILE_ACCEPT} className="py-1" aria-invalid={!!errs.file}
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
          </div>
        </FormField>

        <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <Checkbox label="Employees must read and acknowledge this policy" checked={requiresAck} onChange={(e) => setRequiresAck(e.target.checked)} />
          <p className="mt-1 pl-6 text-xs text-slate-500">You can track who has acknowledged it and send reminders.</p>
        </div>
      </div>
    </Modal>
  )
}
