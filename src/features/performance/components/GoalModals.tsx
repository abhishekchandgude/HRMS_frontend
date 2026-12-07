import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type Goal, type GoalInput, GOAL_STATUSES, type GoalStatus, useAllCycles, useCheckIn, useGoals, useSaveGoal, useTeamMembers } from '@/api/performance'
import { useCan } from '@/app/guards'
import { Alert, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { useAuthStore } from '@/stores/auth'

import { EmployeePicker } from '@/features/attendance/components/shared'
import { GoalStatusBadge, ProgressBar } from './shared'

/* ---------------------------------------------------------------- create / edit goal */
type GoalFormProps = { onClose: () => void; goal?: Goal | null; defaultEmployee?: string; onSaved?: (g: Goal) => void }

/** Mounted fresh each time it opens, so form state initialises straight from props. */
export function GoalFormModal({ open, ...props }: GoalFormProps & { open: boolean }) {
  if (!open) return null
  return <GoalForm key={props.goal?.id ?? `new-${props.defaultEmployee ?? ''}`} {...props} />
}

function GoalForm({ onClose, goal, defaultEmployee, onSaved }: GoalFormProps) {
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const save = useSaveGoal()
  const cycles = useAllCycles()
  const team = useTeamMembers(isStaff ? null : employeeId)
  const editing = !!goal

  const [employee, setEmployee] = React.useState(goal?.employee ?? defaultEmployee ?? '')
  const [title, setTitle] = React.useState(goal?.title ?? '')
  const [description, setDescription] = React.useState(goal?.description ?? '')
  const [keyResult, setKeyResult] = React.useState(goal?.key_result ?? '')
  const [cycle, setCycle] = React.useState(goal?.cycle ?? '')
  const [weight, setWeight] = React.useState(String(goal?.weight ?? 0))
  const [due, setDue] = React.useState(goal?.due_date ?? '')
  const errs = fieldErrors(save.error)

  // Closed cycles reject new goals; keep the goal's current cycle selectable when editing.
  const cycleOptions = (cycles.data ?? []).filter((c) => c.status !== 'closed' || c.id === goal?.cycle)
  const owner = editing ? goal.employee : employee || employeeId || ''
  const teamOptions = team.data ?? []
  const canPickOwner = !editing && (isStaff || teamOptions.length > 0)
  const needsOwner = !editing && isStaff && !employeeId

  // Weight budget: an employee's goal weights in one cycle may total at most 100%.
  const siblings = useGoals({ employee: owner, cycle, page_size: 100 }, !!owner && !!cycle)
  const used = (siblings.data?.results ?? []).filter((g) => g.id !== goal?.id).reduce((s, g) => s + g.weight, 0)
  const weightNum = Number(weight) || 0

  const submit = async () => {
    const body: GoalInput = {
      title: title.trim(),
      description,
      key_result: keyResult,
      cycle: cycle || null,
      weight: weightNum,
      due_date: due || null,
    }
    if (!editing && employee) body.employee = employee
    try {
      const g = await save.mutateAsync({ id: goal?.id, body })
      toast.success(editing ? 'Goal updated' : 'Goal created', !editing && employee && employee !== employeeId ? `${g.employee_detail.full_name} has been notified.` : undefined)
      onSaved?.(g)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error(editing ? 'Could not update goal' : 'Could not create goal', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="lg" title={editing ? 'Edit goal' : 'New goal'} description={editing ? `${goal.employee_detail.full_name}` : 'Set a clear, measurable objective. Progress is tracked through check-ins.'} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={!title.trim() || (needsOwner && !employee)}>{editing ? 'Save changes' : 'Create goal'}</Button>
      </>
    }>
      <div className="space-y-4">
        {save.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(save.error)}</Alert>}
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        {canPickOwner && (
          <FormField label="Goal owner" required={needsOwner} error={errs.employee} hint={isStaff ? undefined : 'You can set goals for yourself or your direct reports.'}>
            {isStaff ? (
              <EmployeePicker value={employee} onChange={(id) => setEmployee(id)} allowEmpty={!!employeeId} placeholder="Myself" />
            ) : (
              <Select value={employee} onChange={(e) => setEmployee(e.target.value)}>
                <option value="">Myself</option>
                {[...teamOptions].sort((a, b) => a.full_name.localeCompare(b.full_name)).map((e) => <option key={e.id} value={e.id}>{e.full_name} ({e.employee_code})</option>)}
              </Select>
            )}
          </FormField>
        )}
        <FormField label="Title" required error={errs.title}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Reduce average ticket resolution time" autoFocus />
        </FormField>
        <FormField label="Key result" error={errs.key_result} hint="The measurable target that tells you the goal is achieved.">
          <Textarea value={keyResult} onChange={(e) => setKeyResult(e.target.value)} className="min-h-[60px]" placeholder="e.g. From 36h to under 24h by the end of the quarter" />
        </FormField>
        <FormField label="Description" error={errs.description}>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Context, approach, dependencies…" />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Review cycle" error={errs.cycle} className="sm:col-span-1">
            <Select value={cycle} onChange={(e) => setCycle(e.target.value)} disabled={cycles.isPending}>
              <option value="">{cycles.isPending ? 'Loading…' : 'No cycle'}</option>
              {cycleOptions.map((c) => <option key={c.id} value={c.id}>{c.name}{c.status !== 'active' ? ` (${c.status})` : ''}</option>)}
            </Select>
          </FormField>
          <FormField label="Weight (%)" error={errs.weight} hint={cycle && owner ? (siblings.isPending ? 'Checking allocation…' : `${used}% already allocated in this cycle`) : 'Relative importance within a cycle'}>
            <Input type="number" min={0} max={100} step={1} value={weight} onChange={(e) => setWeight(e.target.value)} className="tabular-nums" aria-invalid={!!errs.weight || (!!cycle && used + weightNum > 100)} />
          </FormField>
          <FormField label="Due date" error={errs.due_date}>
            <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
          </FormField>
        </div>
        {cycle && owner && !siblings.isPending && used + weightNum > 100 && (
          <Alert kind="warning">Goal weights in this cycle would total {used + weightNum}%. The maximum is 100%, so lower this weight to {Math.max(0, 100 - used)}% or less.</Alert>
        )}
      </div>
    </Modal>
  )
}

/* ---------------------------------------------------------------- check-in */
export function CheckInModal({ goal, onClose }: { goal: Goal | null; onClose: () => void }) {
  if (!goal) return null
  return <CheckInForm key={goal.id} goal={goal} onClose={onClose} />
}

function CheckInForm({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const checkIn = useCheckIn()
  const [progress, setProgress] = React.useState(goal.progress)
  const [status, setStatus] = React.useState<GoalStatus | ''>('')
  const [note, setNote] = React.useState('')
  const errs = fieldErrors(checkIn.error)

  // Mirror the server's automatic status so the user sees what will be saved.
  const autoStatus: GoalStatus = progress === 100 ? 'completed' : goal.status === 'not_started' && progress > 0 ? 'on_track' : goal.status
  const effective: GoalStatus = status ? (status === 'not_started' && progress > 0 ? 'on_track' : status) : autoStatus

  const submit = async () => {
    try {
      await checkIn.mutateAsync({ id: goal.id, body: { progress, ...(status ? { status } : {}), note: note.trim() } })
      toast.success('Check-in saved', `${goal.title}: ${progress}%`)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not save check-in', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Check in" description={goal.title} footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={checkIn.isPending}>Save check-in</Button>
      </>
    }>
      <div className="space-y-4">
        {checkIn.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(checkIn.error)}</Alert>}
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <div className="mb-1 flex items-center justify-between text-xs text-slate-500">
            <span>Current</span>
            <GoalStatusBadge status={goal.status} />
          </div>
          <ProgressBar value={goal.progress} status={goal.status} />
        </div>
        <FormField label="New progress" required error={errs.progress}>
          <div className="flex items-center gap-3">
            <input type="range" min={0} max={100} step={5} value={progress} onChange={(e) => setProgress(Number(e.target.value))} className="h-2 flex-1 cursor-pointer accent-primary-600" aria-label="Progress" />
            <div className="relative w-20">
              <Input type="number" min={0} max={100} value={progress} onChange={(e) => setProgress(Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))))} className="pr-6 text-right tabular-nums" aria-label="Progress percent" />
              <span className="pointer-events-none absolute right-2 top-2 text-sm text-slate-400">%</span>
            </div>
          </div>
        </FormField>
        <FormField label="Status" error={errs.status} hint={status ? undefined : 'Automatic: 100% marks the goal completed; moving a not-started goal forward marks it on track.'}>
          <Select value={status} onChange={(e) => setStatus(e.target.value as GoalStatus | '')}>
            <option value="">Automatic</option>
            {GOAL_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </FormField>
        <div className="flex items-center gap-2 text-xs text-slate-500">Will be saved as <GoalStatusBadge status={effective} /></div>
        <FormField label="Note" error={errs.note}>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What moved since the last check-in? Any blockers?" />
        </FormField>
      </div>
    </Modal>
  )
}
