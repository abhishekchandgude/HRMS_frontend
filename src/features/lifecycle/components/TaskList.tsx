import { CheckCircle2, Circle, Loader2, MessageSquarePlus, RotateCcw } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import { type ChecklistStatus, type ChecklistTask, useToggleTask } from '@/api/lifecycle'
import { useCan } from '@/app/guards'
import { Avatar, Button, FormField, Input, Modal } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDateTime, todayISO } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { DueDate, KindBadge, RoleBadge } from './shared'

/**
 * Checklist tasks with complete / reopen actions.
 * Complete is offered when the API says `can_act`. Reopen is also allowed by the API on a
 * completed (not cancelled) checklist for HR/admin or the task's assignee, which `can_act` does not cover.
 */
export function TaskList({ tasks, checklistStatus, showContext = false }: { tasks: ChecklistTask[]; checklistStatus?: ChecklistStatus; showContext?: boolean }) {
  const { isStaff } = useCan()
  const userId = useAuthStore((s) => s.user?.id)
  const toggle = useToggleTask()
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [noteFor, setNoteFor] = React.useState<ChecklistTask | null>(null)
  const today = todayISO()

  const canComplete = (t: ChecklistTask) => !t.is_done && t.can_act
  const canReopen = (t: ChecklistTask) =>
    t.is_done && (t.can_act || (checklistStatus === 'completed' && (isStaff || (!!t.assignee && t.assignee === userId))))

  const run = async (t: ChecklistTask, done: boolean, note = '') => {
    setBusyId(t.id)
    try {
      await toggle.mutateAsync({ id: t.id, done, note })
      toast.success(done ? 'Task completed' : 'Task reopened', t.title)
      return true
    } catch (err) {
      toast.error(done ? 'Could not complete the task' : 'Could not reopen the task', errorMessage(err))
      return false
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      <ul className="divide-y divide-slate-100">
        {tasks.map((t) => {
          const busy = busyId === t.id
          const completable = canComplete(t)
          const reopenable = canReopen(t)
          return (
            <li key={t.id} className="flex gap-3 px-5 py-3">
              <button
                type="button"
                className={cn('mt-0.5 shrink-0 rounded-full', completable ? 'text-slate-400 hover:text-emerald-600' : 'cursor-default', t.is_done ? 'text-emerald-600' : 'text-slate-300')}
                disabled={!completable || busy}
                onClick={() => run(t, true)}
                aria-label={t.is_done ? 'Done' : completable ? `Mark "${t.title}" as done` : 'Not done'}
                title={completable ? 'Mark as done' : undefined}
              >
                {busy ? <Loader2 className="h-5 w-5 animate-spin text-primary-600" /> : t.is_done ? <CheckCircle2 className="h-5 w-5" /> : <Circle className="h-5 w-5" />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={cn('text-sm font-medium', t.is_done ? 'text-slate-500 line-through decoration-slate-300' : 'text-slate-800')}>{t.title}</p>
                {t.description && <p className="mt-0.5 text-xs text-slate-500">{t.description}</p>}
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <RoleBadge role={t.assignee_role} />
                  <span>{t.assignee_name ? `Assigned to ${t.assignee_name}` : 'HR / admin pool'}</span>
                  <span aria-hidden>·</span>
                  {t.is_done ? <span className="text-emerald-700">Done{t.done_by_name ? ` by ${t.done_by_name}` : ''} · {fmtDateTime(t.done_at)}</span> : <DueDate date={t.due_date} done={t.is_done} today={today} />}
                </div>
                {t.note && <p className="mt-1 text-xs italic text-slate-600">“{t.note}”</p>}
                {showContext && (
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    {t.employee_detail && (
                      <span className="inline-flex items-center gap-1.5 text-slate-700">
                        <Avatar name={t.employee_detail.full_name} src={t.employee_detail.avatar} size="sm" className="h-5 w-5 text-[9px]" />
                        {t.employee_detail.full_name}
                      </span>
                    )}
                    <KindBadge kind={t.checklist_kind} />
                    <Link to={`/lifecycle/checklists/${t.checklist}`} className="text-primary-600 hover:underline">{t.checklist_name}</Link>
                  </div>
                )}
              </div>
              <div className="flex shrink-0 items-start gap-1">
                {completable && (
                  <Button variant="ghost" size="sm" onClick={() => setNoteFor(t)} disabled={busy} title="Complete with a note">
                    <MessageSquarePlus className="h-4 w-4" /><span className="hidden sm:inline">Done with note</span>
                  </Button>
                )}
                {reopenable && (
                  <Button variant="ghost" size="sm" onClick={() => run(t, false)} disabled={busy} title="Reopen task">
                    <RotateCcw className="h-4 w-4" /><span className="hidden sm:inline">Reopen</span>
                  </Button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {noteFor && <CompleteWithNoteModal task={noteFor} onClose={() => setNoteFor(null)} />}
    </>
  )
}

/** Mounted only while open, so its state starts fresh each time. */
function CompleteWithNoteModal({ task, onClose }: { task: ChecklistTask; onClose: () => void }) {
  const toggle = useToggleTask()
  const [note, setNote] = React.useState('')
  const errs = fieldErrors(toggle.error)
  const submit = async () => {
    try {
      await toggle.mutateAsync({ id: task.id, done: true, note: note.trim() })
      toast.success('Task completed', task.title)
      onClose()
    } catch (err) {
      if (!fieldErrors(err).note) toast.error('Could not complete the task', errorMessage(err))
    }
  }
  return (
    <Modal open onClose={onClose} title="Complete task" description={task.title} size="sm" footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="success" onClick={submit} loading={toggle.isPending}><CheckCircle2 className="h-4 w-4" /> Mark as done</Button>
      </>
    }>
      <FormField label="Note" hint="Optional. Visible to everyone who can see this checklist." error={errs.note}>
        <Input value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="e.g. Laptop serial ABC123 handed over" autoFocus />
      </FormField>
    </Modal>
  )
}
