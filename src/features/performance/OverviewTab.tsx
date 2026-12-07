import { AlertTriangle, ArrowRight, CalendarRange, CheckCircle2, ClipboardCheck, MessageSquareHeart, PenLine, Plus, Send, Target, TrendingUp } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { useCycles, useFeedback, useGoals, useReviews } from '@/api/performance'
import { useCan } from '@/app/guards'
import { Alert, Avatar, Button, Card, CardHeader, EmptyState, Skeleton, Stat } from '@/components/ui'
import { fmtDate, fmtRelative } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { GiveFeedbackModal } from './FeedbackTab'
import { GoalFormModal } from './components/GoalModals'
import { CycleStatusBadge, FeedbackKindBadge, GoalStatusBadge, ProgressBar } from './components/shared'
import { BASE, isOverdue } from './utils'

export function OverviewTab() {
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const navigate = useNavigate()
  const hasProfile = !!employeeId

  const goals = useGoals({ scope: 'mine', page_size: 100, ordering: 'due_date' }, hasProfile)
  const myReviews = useReviews({ scope: 'mine', page_size: 10, ordering: '-created_at' }, hasProfile)
  const toReview = useReviews({ scope: 'to_review', page_size: 1 })
  const received = useFeedback({ direction: 'received', page_size: 4 }, hasProfile)
  const activeCycles = useCycles({ status: 'active', page_size: 10 }, isStaff)
  const [goalOpen, setGoalOpen] = React.useState(false)
  const [feedbackOpen, setFeedbackOpen] = React.useState(false)

  const all = goals.data?.results ?? []
  const open = all.filter((g) => g.status !== 'completed')
  const completed = all.length - open.length
  const attention = open.filter((g) => g.status === 'at_risk' || g.status === 'behind' || isOverdue(g.due_date, g.status)).length
  const avg = all.length ? Math.round(all.reduce((s, g) => s + g.progress, 0) / all.length) : null

  const selfOpen = (myReviews.data?.results ?? []).filter((r) => r.permissions.self_review)
  // Only the most recent review's results are worth a call-out; older ones live on the Reviews tab.
  const results = (myReviews.data?.results ?? []).slice(0, 1).filter((r) => r.status === 'completed' && r.results_visible)
  const toReviewCount = toReview.data?.count ?? 0

  return (
    <div className="space-y-6">
      {!hasProfile && (
        <Alert kind="info">Your account is not linked to an employee profile, so you have no goals, reviews or feedback of your own.{isStaff ? ' You can still run review cycles and see everyone’s progress.' : ' Ask HR to link your profile.'}</Alert>
      )}

      {/* Things that need the user's attention right now */}
      {(selfOpen.length > 0 || toReviewCount > 0 || results.length > 0) && (
        <div className="grid gap-3 md:grid-cols-2">
          {selfOpen.map((r) => (
            <ActionCard key={r.id} icon={<PenLine className="h-5 w-5" />} tone="primary"
              title={`Your self-review for ${r.cycle_detail.name} is open`}
              body={r.cycle_detail.self_review_due ? `Due ${fmtDate(r.cycle_detail.self_review_due)}. Drafts stay private until you submit.` : 'Drafts stay private until you submit.'}
              action={<Button size="sm" onClick={() => navigate(`${BASE}/reviews/${r.id}`)}>{r.self_answers.length ? 'Continue' : 'Start'} self-review</Button>} />
          ))}
          {toReviewCount > 0 && (
            <ActionCard icon={<ClipboardCheck className="h-5 w-5" />} tone="sky"
              title={`${toReviewCount} manager review${toReviewCount === 1 ? '' : 's'} waiting for you`}
              body="These self-reviews are submitted and need your assessment."
              action={<Button size="sm" variant="secondary" onClick={() => navigate(`${BASE}/reviews?view=to_review`)}>Review now</Button>} />
          )}
          {results.map((r) => (
            <ActionCard key={r.id} icon={<CheckCircle2 className="h-5 w-5" />} tone="emerald"
              title={`Your ${r.cycle_detail.name} results are available`}
              body="See your manager's rating and comments."
              action={<Button size="sm" variant="secondary" onClick={() => navigate(`${BASE}/reviews/${r.id}`)}>View results</Button>} />
          ))}
        </div>
      )}

      {hasProfile && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {goals.isPending ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />) : (
            <>
              <Stat label="Open goals" value={<span className="tabular-nums">{open.length}</span>} hint={<span className="tabular-nums">{completed} completed</span>} icon={<Target className="h-5 w-5" />} />
              <Stat label="Average progress" value={avg === null ? '—' : <span className="tabular-nums">{avg}%</span>} hint="Across all your goals" icon={<TrendingUp className="h-5 w-5" />} />
              <Stat label="Need attention" value={<span className="tabular-nums">{attention}</span>} hint="At risk, behind or overdue" icon={<AlertTriangle className="h-5 w-5" />} />
              <Stat label="Feedback received" value={<span className="tabular-nums">{received.data?.count ?? 0}</span>} hint="Praise and suggestions" icon={<MessageSquareHeart className="h-5 w-5" />} />
            </>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {hasProfile && (
            <Card>
              <CardHeader title="My goals" description="Open goals, soonest due first"
                action={<div className="flex gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setGoalOpen(true)}><Plus className="h-4 w-4" /> New</Button>
                  <Link to={`${BASE}/goals`} className="inline-flex items-center gap-1 self-center text-xs font-medium text-primary-600 hover:underline">All goals <ArrowRight className="h-3 w-3" /></Link>
                </div>} />
              {goals.isPending ? <div className="space-y-3 p-5">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div> : !open.length ? (
                <EmptyState icon={<Target className="h-8 w-8" />} title={all.length ? 'Every goal is complete' : 'No goals yet'}
                  description={all.length ? 'Nice work. Set a new goal when you are ready.' : 'Set a goal with a measurable key result, then check in as you make progress.'}
                  action={<Button size="sm" onClick={() => setGoalOpen(true)}><Plus className="h-4 w-4" /> New goal</Button>} className="py-10" />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {open.slice(0, 6).map((g) => (
                    <li key={g.id}>
                      <Link to={`${BASE}/goals/${g.id}`} className="block px-5 py-3 hover:bg-slate-50/70">
                        <div className="mb-1.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-800">{g.title}</p>
                            <p className="text-xs text-slate-500">
                              {g.cycle_name ?? 'No cycle'}
                              {g.due_date && <> · <span className={isOverdue(g.due_date, g.status) ? 'font-medium text-rose-700' : ''}>due {fmtDate(g.due_date)}</span></>}
                            </p>
                          </div>
                          <GoalStatusBadge status={g.status} />
                        </div>
                        <ProgressBar value={g.progress} status={g.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {isStaff && (
            <Card>
              <CardHeader title="Active review cycles" action={<Link to={`${BASE}/cycles`} className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline">Manage cycles <ArrowRight className="h-3 w-3" /></Link>} />
              {activeCycles.isPending ? <div className="p-5"><Skeleton className="h-16" /></div> : !activeCycles.data?.results.length ? (
                <EmptyState icon={<CalendarRange className="h-8 w-8" />} title="No active cycle" description="Create and launch a review cycle to open self-reviews." className="py-10"
                  action={<Button size="sm" variant="secondary" onClick={() => navigate(`${BASE}/cycles`)}>Go to review cycles</Button>} />
              ) : (
                <ul className="divide-y divide-slate-100">
                  {activeCycles.data.results.map((c) => {
                    const total = c.review_count ?? 0
                    const done = c.completed_count ?? 0
                    return (
                      <li key={c.id}>
                        <Link to={`${BASE}/cycles/${c.id}`} className="block px-5 py-3 hover:bg-slate-50/70">
                          <div className="mb-1.5 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-slate-800">{c.name}</p>
                              <p className="text-xs text-slate-500">{c.manager_review_due ? `Manager reviews due ${fmtDate(c.manager_review_due)}` : `${fmtDate(c.period_start)} – ${fmtDate(c.period_end)}`}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs tabular-nums text-slate-500">{done}/{total}</span>
                              <CycleStatusBadge status={c.status} />
                            </div>
                          </div>
                          <ProgressBar value={total ? (done / total) * 100 : 0} barClassName="bg-emerald-500" />
                        </Link>
                      </li>
                    )
                  })}
                </ul>
              )}
            </Card>
          )}
        </div>

        {hasProfile && (
          <Card className="self-start">
            <CardHeader title="Recent feedback" action={<Button size="sm" variant="ghost" onClick={() => setFeedbackOpen(true)}><Send className="h-4 w-4" /> Give</Button>} />
            {received.isPending ? <div className="space-y-3 p-5">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12" />)}</div> : !received.data?.results.length ? (
              <EmptyState icon={<MessageSquareHeart className="h-7 w-7" />} title="Nothing yet" description="Praise and suggestions from colleagues will show up here." className="py-10" />
            ) : (
              <>
                <ul className="divide-y divide-slate-100">
                  {received.data.results.map((f) => (
                    <li key={f.id} className="flex gap-3 px-5 py-3">
                      <Avatar name={f.giver_detail.full_name} src={f.giver_detail.avatar} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-medium text-slate-800">{f.giver_detail.full_name}</span>
                          <FeedbackKindBadge kind={f.kind} />
                        </div>
                        <p className="mt-0.5 line-clamp-3 text-sm text-slate-600">{f.message}</p>
                        <p className="mt-0.5 text-xs text-slate-400">{fmtRelative(f.created_at)}</p>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="border-t border-slate-100 px-5 py-2.5 text-right">
                  <Link to={`${BASE}/feedback`} className="inline-flex items-center gap-1 text-xs font-medium text-primary-600 hover:underline">All feedback <ArrowRight className="h-3 w-3" /></Link>
                </div>
              </>
            )}
          </Card>
        )}
      </div>

      <GoalFormModal open={goalOpen} onClose={() => setGoalOpen(false)} />
      <GiveFeedbackModal open={feedbackOpen} onClose={() => setFeedbackOpen(false)} />
    </div>
  )
}

const TONES = {
  primary: 'border-primary-200 bg-primary-50/60 text-primary-700',
  sky: 'border-sky-200 bg-sky-50/60 text-sky-700',
  emerald: 'border-emerald-200 bg-emerald-50/60 text-emerald-700',
}

function ActionCard({ icon, title, body, action, tone }: { icon: React.ReactNode; title: string; body: string; action: React.ReactNode; tone: keyof typeof TONES }) {
  return (
    <div className={`flex items-start gap-3 rounded-lg border p-4 ${TONES[tone]}`}>
      <div className="mt-0.5 shrink-0">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">{title}</p>
        <p className="mt-0.5 text-xs text-slate-600">{body}</p>
        <div className="mt-3">{action}</div>
      </div>
    </div>
  )
}
