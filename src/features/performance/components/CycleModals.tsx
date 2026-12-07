import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { useDepartmentsLite } from '@/api/leave'
import { type CycleInput, type ReviewCycle, useAllCycles, useCycleTransition, useDeleteCycle, useSaveCycle } from '@/api/performance'
import { Alert, Button, Checkbox, ConfirmDialog, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate } from '@/lib/utils'

const MAX_QUESTIONS = 20
const DEFAULT_QUESTIONS = [
  'What were your most important achievements this period?',
  'What did not go as planned, and what did you learn from it?',
  'Which skills or behaviours do you want to develop next?',
  'What support do you need from your manager or team?',
]

/* ---------------------------------------------------------------- create / edit cycle */
type CycleFormProps = { onClose: () => void; cycle?: ReviewCycle | null; onSaved?: (c: ReviewCycle) => void }

/** Mounted fresh each time it opens, so form state initialises straight from props. */
export function CycleFormModal({ open, ...props }: CycleFormProps & { open: boolean }) {
  if (!open) return null
  return <CycleForm key={props.cycle?.id ?? 'new'} {...props} />
}

function CycleForm({ onClose, cycle, onSaved }: CycleFormProps) {
  const save = useSaveCycle()
  const depts = useDepartmentsLite()
  const existing = useAllCycles()
  const editing = !!cycle
  const locked = editing && cycle.status !== 'draft'

  const [name, setName] = React.useState(cycle?.name ?? '')
  const [description, setDescription] = React.useState(cycle?.description ?? '')
  const [start, setStart] = React.useState(cycle?.period_start ?? '')
  const [end, setEnd] = React.useState(cycle?.period_end ?? '')
  const [selfDue, setSelfDue] = React.useState(cycle?.self_review_due ?? '')
  const [mgrDue, setMgrDue] = React.useState(cycle?.manager_review_due ?? '')
  const [scale, setScale] = React.useState(cycle?.rating_scale ?? 5)
  const [departments, setDepartments] = React.useState<string[]>(cycle?.departments ?? [])
  const [questions, setQuestions] = React.useState<string[]>(() => (cycle ? (cycle.questions.length ? cycle.questions : ['']) : DEFAULT_QUESTIONS))
  const errs = fieldErrors(save.error)

  const setQ = (i: number, v: string) => setQuestions((qs) => qs.map((q, j) => (j === i ? v : q)))
  const moveQ = (i: number, d: -1 | 1) => setQuestions((qs) => {
    const n = [...qs]
    const [x] = n.splice(i, 1)
    n.splice(i + d, 0, x)
    return n
  })
  const toggleDept = (id: string) => setDepartments((ds) => (ds.includes(id) ? ds.filter((d) => d !== id) : [...ds, id]))

  const filledQuestions = questions.map((q) => q.trim()).filter(Boolean)
  const dateError = start && end && end < start ? 'Period end must be on or after the start.' : undefined
  const dueError = selfDue && mgrDue && mgrDue < selfDue ? 'Manager review is due after the self-review.' : undefined
  // Names are unique per organisation; the server only reports a generic conflict, so check up front.
  const nameTaken = (existing.data ?? []).some((c) => c.id !== cycle?.id && c.name === name.trim())

  const submit = async () => {
    const body: CycleInput = {
      name: name.trim(),
      description,
      period_start: start,
      period_end: end,
      self_review_due: selfDue || null,
      manager_review_due: mgrDue || null,
    }
    // Questions, scale and departments are locked once the cycle is launched.
    if (!locked) Object.assign(body, { questions: filledQuestions, rating_scale: scale, departments })
    try {
      const c = await save.mutateAsync({ id: cycle?.id, body })
      toast.success(editing ? 'Cycle updated' : 'Review cycle created', editing ? undefined : 'Launch it when you are ready to open self-reviews.')
      onSaved?.(c)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error(editing ? 'Could not update cycle' : 'Could not create cycle', errorMessage(err))
    }
  }

  const activeDepts = depts.data ?? []

  return (
    <Modal open onClose={onClose} size="xl" title={editing ? `Edit ${cycle.name}` : 'New review cycle'}
      description={editing ? undefined : 'Draft cycles are visible only to HR. Launching creates a review for every eligible employee.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending} disabled={!name.trim() || nameTaken || !start || !end || !!dateError || !!dueError}>{editing ? 'Save changes' : 'Create draft'}</Button>
        </>
      }>
      <div className="space-y-5">
        {save.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(save.error)}</Alert>}
        {(errs.detail || errs.non_field_errors) && <Alert kind="error">{errs.detail ?? errs.non_field_errors}</Alert>}
        {locked && <Alert kind="info">This cycle has been launched, so its questions, rating scale and departments can no longer change. You can still edit the name, description and dates.</Alert>}

        <div className="grid gap-4 md:grid-cols-2">
          <FormField label="Name" required error={errs.name ?? (nameTaken ? 'A review cycle with this name already exists.' : undefined)} className="md:col-span-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} placeholder="e.g. H2 2026 performance review" autoFocus />
          </FormField>
          <FormField label="Description" error={errs.description} className="md:col-span-2">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-[60px]" placeholder="What this cycle covers and how ratings will be used (optional)" />
          </FormField>
          <FormField label="Period start" required error={errs.period_start}>
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} />
          </FormField>
          <FormField label="Period end" required error={errs.period_end ?? dateError}>
            <Input type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} aria-invalid={!!dateError} />
          </FormField>
          <FormField label="Self-review due" error={errs.self_review_due}>
            <Input type="date" value={selfDue} onChange={(e) => setSelfDue(e.target.value)} />
          </FormField>
          <FormField label="Manager review due" error={errs.manager_review_due ?? dueError}>
            <Input type="date" value={mgrDue} min={selfDue || undefined} onChange={(e) => setMgrDue(e.target.value)} aria-invalid={!!dueError} />
          </FormField>
        </div>

        <div className="grid gap-4 md:grid-cols-[180px_1fr]">
          <FormField label="Rating scale" error={errs.rating_scale} hint="Ratings run from 1 to this number.">
            <Select value={scale} onChange={(e) => setScale(Number(e.target.value))} disabled={locked}>
              {Array.from({ length: 8 }, (_, i) => i + 3).map((n) => <option key={n} value={n}>1 – {n}</option>)}
            </Select>
          </FormField>
          <FormField label="Departments" error={errs.departments} hint={departments.length ? `${departments.length} selected` : 'None selected: every department is included.'}>
            {depts.isPending ? <p className="text-sm text-slate-400">Loading departments…</p> : !activeDepts.length ? <p className="text-sm text-slate-500">No departments set up; the cycle covers everyone.</p> : (
              <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto rounded-md border border-slate-200 p-2 sm:grid-cols-2">
                {activeDepts.map((d) => <Checkbox key={d.id} label={d.name} checked={departments.includes(d.id)} onChange={() => toggleDept(d.id)} disabled={locked} />)}
              </div>
            )}
          </FormField>
        </div>

        <FormField label="Questions" error={errs.questions} hint={`Employees answer these in their self-review and managers in theirs. At least one is needed to launch; up to ${MAX_QUESTIONS}.`}>
          <ol className="space-y-2">
            {questions.map((q, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-right text-xs tabular-nums text-slate-400">{i + 1}.</span>
                <Input value={q} onChange={(e) => setQ(i, e.target.value)} maxLength={500} disabled={locked} placeholder="Write a prompt…" />
                {!locked && (
                  <div className="flex shrink-0">
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => moveQ(i, -1)} disabled={i === 0} aria-label="Move up"><ArrowUp className="h-3.5 w-3.5" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" onClick={() => moveQ(i, 1)} disabled={i === questions.length - 1} aria-label="Move down"><ArrowDown className="h-3.5 w-3.5" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-rose-600" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} aria-label="Remove question"><X className="h-3.5 w-3.5" /></Button>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {!locked && (
            <Button type="button" variant="secondary" size="sm" className="mt-2" onClick={() => setQuestions((qs) => [...qs, ''])} disabled={questions.length >= MAX_QUESTIONS}>
              <Plus className="h-4 w-4" /> Add question
            </Button>
          )}
        </FormField>
      </div>
    </Modal>
  )
}

/* ---------------------------------------------------------------- launch / close / delete confirmations */
export type CycleAction = 'launch' | 'close' | 'delete'

export function CycleActionDialog({ cycle, action, onClose, onDone }: { cycle: ReviewCycle | null; action: CycleAction | null; onClose: () => void; onDone?: (action: CycleAction) => void }) {
  const transition = useCycleTransition()
  const del = useDeleteCycle()
  if (!cycle || !action) return null

  const run = async () => {
    try {
      if (action === 'delete') {
        await del.mutateAsync(cycle.id)
        toast.success('Cycle deleted')
      } else {
        const c = await transition.mutateAsync({ id: cycle.id, action })
        toast.success(action === 'launch' ? 'Cycle launched' : 'Cycle closed',
          action === 'launch' ? `${c.review_count ?? 0} review(s) created. Employees have been asked for their self-review.` : 'Employees with completed reviews can now see their results.')
      }
      onDone?.(action)
      onClose()
    } catch (err) {
      toast.error(action === 'launch' ? 'Could not launch cycle' : action === 'close' ? 'Could not close cycle' : 'Could not delete cycle', errorMessage(err))
    }
  }

  const pending = (cycle.review_count ?? 0) - (cycle.completed_count ?? 0)
  const copy = {
    launch: {
      title: `Launch ${cycle.name}?`,
      description: `A review is created for every current employee${cycle.departments.length ? ` in ${cycle.department_names.join(', ')}` : ''} (with their reporting manager as reviewer), and each is notified to write a self-review${cycle.self_review_due ? ` by ${fmtDate(cycle.self_review_due)}` : ''}. Questions, rating scale and departments are locked from now on.`,
      label: 'Launch cycle',
    },
    close: {
      title: `Close ${cycle.name}?`,
      description: `${pending > 0 ? `${pending} review(s) are still incomplete and can no longer be submitted. ` : ''}Every employee will be able to see their completed review results, whether or not HR shared them. A closed cycle cannot be reopened.`,
      label: 'Close cycle',
    },
    delete: {
      title: `Delete ${cycle.name}?`,
      description: 'This draft cycle will be permanently removed.',
      label: 'Delete cycle',
    },
  }[action]

  return (
    <ConfirmDialog open onClose={onClose} onConfirm={run} loading={transition.isPending || del.isPending} danger={action !== 'launch'}
      title={copy.title} description={copy.description} confirmLabel={copy.label} />
  )
}
