import { addDays, parseISO } from 'date-fns'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import { type LifecycleKind, useStartChecklist, useTemplates } from '@/api/lifecycle'
import type { EmployeeLite } from '@/api/types'
import { Alert, Button, FormField, Input, Modal, Select, Skeleton } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate } from '@/lib/utils'

import { EmployeeCell, EmployeePicker } from '@/features/attendance/components/shared'
import { anchorLabel, KIND_LABEL, offsetLabel } from '../lib'
import { RoleBadge } from './shared'

type Props = {
  onClose: () => void
  kind?: LifecycleKind
  /** Lock the modal to one employee (e.g. from a resignation). */
  employee?: EmployeeLite
  anchorDate?: string | null
  navigateOnStart?: boolean
}

/** HR / admin: POST /lifecycle/checklists/ {employee, template, anchor_date?}. */
export function StartChecklistModal({ open, ...props }: Props & { open: boolean }) {
  return open ? <StartChecklistDialog {...props} /> : null
}

function StartChecklistDialog({ onClose, kind: initialKind = 'onboarding', employee: fixedEmployee, anchorDate, navigateOnStart = true }: Props) {
  const navigate = useNavigate()
  const start = useStartChecklist()
  const [kind, setKind] = React.useState<LifecycleKind>(initialKind)
  const [employee, setEmployee] = React.useState(fixedEmployee?.id ?? '')
  const [picked, setPicked] = React.useState('')
  const [anchor, setAnchor] = React.useState(anchorDate ?? '')
  const templates = useTemplates({ kind, is_active: true })
  const errs = fieldErrors(start.error)

  // The chosen template, else the kind's default (or first) active template.
  const list = templates.data ?? []
  const tpl = list.find((t) => t.id === picked) ?? list.find((t) => t.is_default) ?? list[0]
  const template = tpl?.id ?? ''

  const submit = async () => {
    try {
      const checklist = await start.mutateAsync({ employee, template, anchor_date: anchor || null })
      toast.success(`${KIND_LABEL[checklist.kind]} checklist started`, `${checklist.total} task(s) for ${checklist.employee_detail.full_name}. Assignees have been notified.`)
      onClose()
      if (navigateOnStart) navigate(`/lifecycle/checklists/${checklist.id}`)
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not start the checklist', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Start a checklist" description="Copies the template's tasks to the employee and notifies every assignee." size="lg" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={start.isPending} disabled={!employee || !template}>Start checklist</Button>
      </>
    }>
      <div className="space-y-4">
        {start.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(start.error)}</Alert>}
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Type" required>
            <Select value={kind} onChange={(e) => { setKind(e.target.value as LifecycleKind); setPicked('') }}>
              <option value="onboarding">Onboarding</option>
              <option value="offboarding">Offboarding</option>
            </Select>
          </FormField>
          <FormField label="Template" required error={errs.template}>
            <Select value={template} onChange={(e) => setPicked(e.target.value)} disabled={templates.isPending || !list.length}>
              {templates.isPending && <option value="">Loading…</option>}
              {!templates.isPending && !list.length && <option value="">No active {kind} templates</option>}
              {list.map((t) => <option key={t.id} value={t.id}>{t.name}{t.is_default ? ' (default)' : ''}</option>)}
            </Select>
          </FormField>
        </div>
        <FormField label="Employee" required error={errs.employee}>
          {fixedEmployee ? <div className="rounded-md border border-slate-200 px-3 py-2"><EmployeeCell e={fixedEmployee} /></div> : <EmployeePicker value={employee} onChange={setEmployee} allowEmpty={false} />}
        </FormField>
        <FormField label={anchorLabel(kind)} error={errs.anchor_date}
          hint={kind === 'onboarding' ? 'Task due dates are counted from this day. Leave empty to use the employee\'s joining date.' : 'Task due dates are counted from this day. Leave empty to use the accepted last working day of the employee\'s open resignation, or today.'}>
          <Input type="date" value={anchor} onChange={(e) => setAnchor(e.target.value)} />
        </FormField>
        {kind === 'offboarding' && <Alert kind="info">An offboarding checklist is linked to the employee's open resignation, if there is one.</Alert>}

        <div className="rounded-md border border-slate-200">
          <div className="border-b border-slate-100 bg-slate-50 px-3 py-2 text-xs font-medium uppercase tracking-wide text-slate-500">
            {tpl ? `${tpl.task_count} task(s) in “${tpl.name}”` : 'Template tasks'}
          </div>
          {templates.isPending ? <div className="p-3"><Skeleton className="h-20" /></div> : !tpl ? (
            <p className="p-3 text-sm text-slate-500">Pick a template to preview its tasks.</p>
          ) : !tpl.tasks.length ? (
            <p className="p-3 text-sm text-slate-500">This template has no tasks; the checklist will be marked complete straight away.</p>
          ) : (
            <ul className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
              {tpl.tasks.map((t) => (
                <li key={t.id ?? `${t.order}-${t.title}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                  <span className="min-w-0 truncate">{t.title}</span>
                  <span className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                    <RoleBadge role={t.assignee_role} />
                    {anchor ? fmtDate(addDays(parseISO(anchor), t.due_offset_days)) : offsetLabel(t.due_offset_days, kind)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  )
}
