import { CalendarClock, CheckCircle2, Clock, ExternalLink, MapPin, MessageSquare, MoreHorizontal, Pencil, Phone, Trash2, Video } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { errorMessage } from '@/api/client'
import { type Interview, type InterviewStatus, useDeleteInterview, useSaveInterview } from '@/api/recruitment'
import { Avatar, Button, ConfirmDialog } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDateTime, fmtRelative } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { MODE_LABEL, isPast } from '../lib'
import { FeedbackModal, ScheduleInterviewModal } from './InterviewModals'
import { InterviewStatusBadge, RatingStars, RecommendationBadge } from './shared'

const MODE_ICON = { video: Video, phone: Phone, onsite: MapPin }

type StatusAction = { status: InterviewStatus; title: string; description: string; label: string; done: string; danger?: boolean }
const STATUS_ACTIONS: Record<'completed' | 'no_show' | 'cancelled', StatusAction> = {
  completed: { status: 'completed', title: 'Mark interview completed?', description: 'Interviewers who have not given feedback yet can still submit it.', label: 'Mark completed', done: 'Marked completed' },
  no_show: { status: 'no_show', title: 'Mark as no-show?', description: 'Records that the candidate did not attend this interview.', label: 'Mark no-show', done: 'Marked as no-show', danger: true },
  cancelled: { status: 'cancelled', title: 'Cancel this interview?', description: 'Interviewers will no longer be able to submit feedback for it. You can schedule a new round afterwards.', label: 'Cancel interview', done: 'Interview cancelled', danger: true },
}

export function InterviewCard({ interview: iv, isStaff, showCandidate = false }: { interview: Interview; isStaff: boolean; showCandidate?: boolean }) {
  const [editOpen, setEditOpen] = React.useState(false)
  const [feedbackOpen, setFeedbackOpen] = React.useState(false)
  const [statusAction, setStatusAction] = React.useState<StatusAction | null>(null)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [menuOpen, setMenuOpen] = React.useState(false)
  const save = useSaveInterview()
  const remove = useDeleteInterview()
  const userId = useAuthStore((s) => s.user?.id)
  const ModeIcon = MODE_ICON[iv.mode]
  const given = new Set(iv.feedback.map((f) => f.interviewer))
  const scheduled = iv.status === 'scheduled'
  const canGiveFeedback = iv.is_interviewer && iv.status !== 'cancelled'
  const myFeedbackGiven = !!userId && given.has(userId)

  const applyStatus = async () => {
    if (!statusAction) return
    try {
      await save.mutateAsync({ id: iv.id, body: { status: statusAction.status } })
      toast.success(statusAction.done, `${iv.candidate_name} · ${iv.round_name}`)
      setStatusAction(null)
    } catch (err) {
      toast.error('Could not update interview', errorMessage(err))
    }
  }

  const doDelete = async () => {
    try {
      await remove.mutateAsync(iv.id)
      toast.success('Interview deleted', iv.round_name)
      setDeleteOpen(false)
    } catch (err) {
      toast.error('Could not delete interview', errorMessage(err))
    }
  }

  return (
    <div className={cn('rounded-lg border bg-white p-4', iv.my_feedback_pending ? 'border-amber-300' : 'border-slate-200')}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">{iv.round_name}</p>
            <InterviewStatusBadge status={iv.status} />
            {iv.my_feedback_pending && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">Your feedback is due</span>}
          </div>
          {showCandidate && (
            <p className="mt-0.5 text-sm text-slate-600">
              <Link to={`/recruitment/applications/${iv.application}`} className="font-medium text-primary-700 hover:underline">{iv.candidate_name}</Link>
              <span className="text-slate-400"> · </span>{iv.job_title}
            </p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1"><CalendarClock className="h-3.5 w-3.5" /> {fmtDateTime(iv.scheduled_at)} <span className="text-slate-400">({fmtRelative(iv.scheduled_at)})</span></span>
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {iv.duration_minutes} min</span>
            <span className="inline-flex items-center gap-1"><ModeIcon className="h-3.5 w-3.5" /> {MODE_LABEL[iv.mode]}{iv.location ? ` · ${iv.location}` : ''}</span>
            {iv.meeting_link && (
              <a href={iv.meeting_link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary-700 hover:underline">
                <ExternalLink className="h-3.5 w-3.5" /> Join link
              </a>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canGiveFeedback && (
            <Button size="sm" variant={iv.my_feedback_pending ? 'primary' : 'secondary'} onClick={() => setFeedbackOpen(true)}>
              <MessageSquare className="h-4 w-4" /> {myFeedbackGiven ? 'Edit my feedback' : 'Give feedback'}
            </Button>
          )}
          {isStaff && (
            <>
              <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)} aria-label="Edit interview"><Pencil className="h-4 w-4" /> Edit</Button>
              <div className="relative">
                <Button size="sm" variant="ghost" onClick={() => setMenuOpen((o) => !o)} aria-label="More actions" aria-expanded={menuOpen}><MoreHorizontal className="h-4 w-4" /></Button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 z-20 mt-1 w-44 overflow-hidden rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg">
                      {scheduled && (['completed', 'no_show', 'cancelled'] as const).map((k) => (
                        <button key={k} className={cn('block w-full px-3 py-1.5 text-left hover:bg-slate-50', STATUS_ACTIONS[k].danger && 'text-rose-700')} onClick={() => { setMenuOpen(false); setStatusAction(STATUS_ACTIONS[k]) }}>
                          {STATUS_ACTIONS[k].label}
                        </button>
                      ))}
                      <button className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-rose-700 hover:bg-rose-50" onClick={() => { setMenuOpen(false); setDeleteOpen(true) }}>
                        <Trash2 className="h-3.5 w-3.5" /> Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* interviewers & who has given feedback */}
      <div className="mt-3 flex flex-wrap gap-2">
        {iv.interviewers_detail.map((u) => (
          <span key={u.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 py-0.5 pl-0.5 pr-2 text-xs text-slate-700" title={given.has(u.id) ? 'Feedback submitted' : 'Feedback pending'}>
            <Avatar name={u.full_name} size="sm" className="h-5 w-5 text-[9px]" />
            {u.full_name}
            {given.has(u.id) ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : scheduled && !isPast(iv.scheduled_at) ? null : <Clock className="h-3.5 w-3.5 text-amber-500" />}
          </span>
        ))}
      </div>

      {iv.notes && <p className="mt-3 whitespace-pre-wrap rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">{iv.notes}</p>}

      {iv.feedback.length > 0 && (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          {iv.feedback.map((f) => (
            <div key={f.id} className="rounded-md border border-slate-100 bg-slate-50/60 p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-slate-800">{f.interviewer_detail?.full_name ?? 'Interviewer'}</span>
                <RatingStars value={f.rating} size="sm" />
                <RecommendationBadge value={f.recommendation} />
                <span className="ml-auto text-xs text-slate-400">{fmtRelative(f.updated_at)}</span>
              </div>
              {(f.strengths || f.concerns) && (
                <div className="mt-2 grid gap-2 text-xs sm:grid-cols-2">
                  {f.strengths && <div><p className="font-medium text-emerald-700">Strengths</p><p className="whitespace-pre-wrap text-slate-700">{f.strengths}</p></div>}
                  {f.concerns && <div><p className="font-medium text-rose-700">Concerns</p><p className="whitespace-pre-wrap text-slate-700">{f.concerns}</p></div>}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <ScheduleInterviewModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        application={{ id: iv.application, candidate_name: iv.candidate_name, job_title: iv.job_title }}
        interview={iv}
      />
      <FeedbackModal interview={feedbackOpen ? iv : null} onClose={() => setFeedbackOpen(false)} />
      <ConfirmDialog
        open={!!statusAction}
        onClose={() => setStatusAction(null)}
        onConfirm={applyStatus}
        title={statusAction?.title ?? ''}
        description={statusAction?.description}
        confirmLabel={statusAction?.label}
        danger={statusAction?.danger}
        loading={save.isPending}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={doDelete}
        title="Delete this interview?"
        description={`${iv.round_name} and any feedback on it will be removed permanently. To keep a record, cancel it instead.`}
        confirmLabel="Delete"
        danger
        loading={remove.isPending}
      />
    </div>
  )
}
