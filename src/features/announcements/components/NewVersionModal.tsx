import { Paperclip, X } from 'lucide-react'
import * as React from 'react'

import { type Policy, POLICY_FILE_ACCEPT, usePolicyNewVersion } from '@/api/announcements'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, FormField, Input, Modal, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { fileSize, policyFileError } from '../utils'

const SUMMARY_MAX = 500

/** "1.0" -> "2.0", "3" -> "4", anything else -> "" (let the user type it). */
function suggestNext(version: string): string {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(version.trim())
  if (!m) return ''
  return m[2] !== undefined ? `${Number(m[1]) + 1}.0` : String(Number(m[1]) + 1)
}

interface Props { open: boolean; onClose: () => void; policy: Policy }

/** Replace the policy's content under a new version label. Acknowledgements are per version.
 *  The form mounts only while open, so every opening starts from the policy's current content. */
export function NewVersionModal(props: Props) {
  if (!props.open) return null
  return <NewVersionForm key={props.policy.id} {...props} />
}

function NewVersionForm({ onClose, policy }: Props) {
  const mutation = usePolicyNewVersion()
  const [version, setVersion] = React.useState(() => suggestNext(policy.version))
  const [summary, setSummary] = React.useState(policy.summary)
  const [body, setBody] = React.useState(policy.body)
  const [effectiveDate, setEffectiveDate] = React.useState(policy.effective_date ?? '')
  const [file, setFile] = React.useState<File | null>(null)
  const [localErrs, setLocalErrs] = React.useState<Record<string, string>>({})
  const fileInput = React.useRef<HTMLInputElement>(null)

  const errs = { ...fieldErrors(mutation.error), ...localErrs }
  const showGeneralError = mutation.isError && !Object.keys(fieldErrors(mutation.error)).length

  const submit = async () => {
    const local: Record<string, string> = {}
    const v = version.trim()
    if (!v) local.version = 'Version is required.'
    else if (v === policy.version) local.version = 'Use a new version label.'
    if (!body.trim() && !file && !policy.file) local.body = 'Add the policy text or attach a file.'
    const fileErr = policyFileError(file)
    if (fileErr) local.file = fileErr
    setLocalErrs(local)
    if (Object.keys(local).length) return

    const fields: Record<string, string | null> = { version: v, summary: summary.trim(), body, effective_date: effectiveDate || null }
    let payload: FormData | Record<string, unknown> = fields
    if (file) {
      const fd = new FormData()
      Object.entries(fields).forEach(([k, val]) => fd.append(k, val ?? ''))
      fd.append('file', file)
      payload = fd
    }
    try {
      const saved = await mutation.mutateAsync({ id: policy.id, body: payload })
      toast.success(`Version ${saved.version} saved`, saved.is_published ? (saved.requires_acknowledgement ? 'Everyone has been notified and asked to acknowledge again.' : 'Everyone has been notified of the update.') : undefined)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not save new version', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="lg" title="New version" description={`${policy.title} · currently v${policy.version}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={mutation.isPending}>{policy.is_published ? 'Publish new version' : 'Save new version'}</Button>
        </>
      }>
      <div className="space-y-4">
        {showGeneralError && <Alert kind="error">{errorMessage(mutation.error)}</Alert>}
        {policy.is_published ? (
          <Alert kind="warning">
            Everyone will be notified of the update.
            {policy.requires_acknowledgement && ' Acknowledgements are tracked per version, so every employee will need to acknowledge the new version again.'}
          </Alert>
        ) : (
          <Alert kind="info">This policy is a draft, so nobody is notified until you publish it.</Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="New version label" required error={errs.version} hint={`Must differ from v${policy.version} and any earlier acknowledged version.`}>
            <Input value={version} onChange={(e) => setVersion(e.target.value)} maxLength={20} placeholder="e.g. 2.0" autoFocus />
          </FormField>
          <FormField label="Effective date" error={errs.effective_date} hint="Update it if the new version takes effect on a different date.">
            <Input type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} />
          </FormField>
        </div>

        <FormField label="Summary" error={errs.summary} hint={`${summary.length}/${SUMMARY_MAX} · Describe what changed.`}>
          <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={SUMMARY_MAX} rows={2} />
        </FormField>

        <FormField label="Policy text" error={errs.body}>
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} />
        </FormField>

        <FormField label="Replace document" error={errs.file} hint={policy.file_name ? `Leave empty to keep ${policy.file_name}. PDF or Word, up to 10 MB.` : 'Optional. PDF or Word, up to 10 MB.'}>
          <div className="space-y-2">
            {file && (
              <div className="flex items-center justify-between gap-2 rounded-md border border-primary-200 bg-primary-50/50 px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-1.5"><Paperclip className="h-4 w-4 shrink-0 text-primary-600" /><span className="truncate">{file.name}</span><span className="shrink-0 text-xs text-slate-500">{fileSize(file.size)}</span></span>
                <button type="button" onClick={() => { setFile(null); if (fileInput.current) fileInput.current.value = '' }} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Remove selected file"><X className="h-4 w-4" /></button>
              </div>
            )}
            <Input ref={fileInput} type="file" accept={POLICY_FILE_ACCEPT} className="py-1" aria-invalid={!!errs.file}
              onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setLocalErrs((x) => ({ ...x, file: policyFileError(f) ?? '' })) }} />
          </div>
        </FormField>
      </div>
    </Modal>
  )
}
