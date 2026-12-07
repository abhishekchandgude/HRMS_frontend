/* Secondary "to-do" sections: things I owe rather than decisions (manager reviews, interview feedback). */
import { MessageSquareText, UserRound } from 'lucide-react'
import * as React from 'react'

import { REVIEW_TODO_PARAMS, useInterviewFeedbackTodo } from '@/api/approvals'
import { useReviews } from '@/api/performance'
import type { Interview } from '@/api/recruitment'
import { Badge, Button } from '@/components/ui'
import { fmtDate, fmtDateTime, fmtRelative, todayISO } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { FeedbackModal } from '@/features/recruitment/components/InterviewModals'
import { InboxRow, OpenLink, SectionCard } from './components'

/* ---------------------------------------------------------------- Manager reviews in active cycles
 * GET /performance/reviews/?scope=to_review: pending_manager reviews in an active cycle where I am the
 * reviewer (admin/HR also see the ones without a reviewer); never my own. */
export function ReviewTodoSection() {
  const q = useReviews(REVIEW_TODO_PARAMS)
  const rows = q.data?.results ?? []
  const today = todayISO()
  return (
    <SectionCard kind="review" count={q.data?.count} shown={rows.length} isPending={q.isPending} error={q.error}>
      {rows.map((r) => {
        const due = r.cycle_detail.manager_review_due
        const overdue = !!due && due < today
        return (
          <InboxRow key={r.id} who={<EmployeeCell e={r.employee_detail} />}
            actions={<OpenLink to={`/performance/reviews/${r.id}`} label="Write review" />}>
            <p className="flex flex-wrap items-center gap-x-2">
              <span>{r.cycle_detail.name}</span>
              {!r.reviewer && <Badge color="bg-slate-100 text-slate-600">No reviewer assigned</Badge>}
            </p>
            <p className="text-xs text-slate-500">
              {due ? <span className={overdue ? 'font-medium text-rose-600' : undefined}>{overdue ? 'Overdue since' : 'Due'} {fmtDate(due)}</span> : 'No due date'}
              {r.self_submitted_at ? ` · self-review in ${fmtRelative(r.self_submitted_at)}` : ''}
            </p>
          </InboxRow>
        )
      })}
    </SectionCard>
  )
}

/* ---------------------------------------------------------------- Interview feedback I owe (admin / HR / manager) */
export function InterviewTodoSection() {
  const q = useInterviewFeedbackTodo()
  const [feedback, setFeedback] = React.useState<Interview | null>(null)
  const rows = q.data ?? []
  return (
    <>
      <SectionCard kind="interview" count={q.data?.length} isPending={q.isPending} error={q.error}>
        {rows.map((iv) => (
          <InboxRow key={iv.id}
            who={
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500"><UserRound className="h-4 w-4" /></span>
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-800">{iv.candidate_name}</p>
                  <p className="truncate text-xs text-slate-500">{iv.job_title}</p>
                </div>
              </div>
            }
            actions={<>
              <Button size="sm" variant="secondary" onClick={() => setFeedback(iv)}><MessageSquareText className="h-4 w-4" /> Give feedback</Button>
              <OpenLink to={`/recruitment/applications/${iv.application}`} />
            </>}>
            <p>{iv.round_name}</p>
            <p className="text-xs text-slate-500">{fmtDateTime(iv.scheduled_at)} · {iv.feedback.length} of {iv.interviewers.length} feedback in</p>
          </InboxRow>
        ))}
      </SectionCard>
      <FeedbackModal interview={feedback} onClose={() => setFeedback(null)} />
    </>
  )
}
