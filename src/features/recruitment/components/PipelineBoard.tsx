import { ArrowRightLeft, GripVertical } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type ApplicationListItem, type Stage, useMoveStage } from '@/api/recruitment'
import { Avatar } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn } from '@/lib/utils'

import { PIPELINE_STAGES, STAGE_DOT, STAGE_LABEL, daysAgoLabel, fmtYears } from '../lib'
import { OfferStatusBadge, RatingStars } from './shared'
import { HireModal, MoveStageModal, RejectModal, WithdrawDialog } from './StageModals'

/**
 * Stage-column board. Hiring managers and HR drag cards between columns;
 * Rejected / Withdrawn / Hired open a confirmation step instead of moving straight away.
 */
export function PipelineBoard({
  applications,
  canManage,
  isStaff,
  showClosed,
}: {
  applications: ApplicationListItem[]
  canManage: boolean
  isStaff: boolean
  showClosed: boolean
}) {
  const navigate = useNavigate()
  const move = useMoveStage()
  const [dragId, setDragId] = React.useState<string | null>(null)
  const [overStage, setOverStage] = React.useState<Stage | null>(null)
  const [moveTarget, setMoveTarget] = React.useState<ApplicationListItem | null>(null)
  const [rejectTarget, setRejectTarget] = React.useState<ApplicationListItem | null>(null)
  const [withdrawTarget, setWithdrawTarget] = React.useState<ApplicationListItem | null>(null)
  const [hireTarget, setHireTarget] = React.useState<ApplicationListItem | null>(null)

  const columns: Stage[] = showClosed ? [...PIPELINE_STAGES, 'rejected', 'withdrawn'] : PIPELINE_STAGES
  const byStage = React.useMemo(() => {
    const m = new Map<Stage, ApplicationListItem[]>()
    for (const a of applications) m.set(a.stage, [...(m.get(a.stage) ?? []), a])
    return m
  }, [applications])
  const dragged = applications.find((a) => a.id === dragId) ?? null

  const drop = (app: ApplicationListItem, target: Stage) => {
    if (target === app.stage) return
    if (target === 'hired') {
      if (isStaff) setHireTarget(app)
      else toast.error('Only HR can hire', 'Ask HR to complete the hire once the offer is accepted.')
      return
    }
    if (target === 'rejected') return setRejectTarget(app)
    if (target === 'withdrawn') return setWithdrawTarget(app)
    if (target === 'offer' && !isStaff && !app.offer_status) {
      toast.error('HR prepares the offer', 'Ask them to create the offer and move this candidate.')
      return
    }
    move.mutate(
      { id: app.id, stage: target },
      {
        onSuccess: () => toast.success(`Moved to ${STAGE_LABEL[target]}`, app.candidate_name),
        onError: (err) => toast.error('Could not move candidate', errorMessage(err)),
      },
    )
  }

  return (
    <>
      <div className="flex gap-3 overflow-x-auto pb-3">
        {columns.map((stage) => {
          const items = byStage.get(stage) ?? []
          const canDropHere = canManage && !!dragged && dragged.stage !== stage
          return (
            <div
              key={stage}
              className={cn(
                'flex w-64 shrink-0 flex-col rounded-lg border bg-slate-100/70 transition-colors',
                overStage === stage && canDropHere ? 'border-primary-400 bg-primary-50' : 'border-slate-200',
                (stage === 'rejected' || stage === 'withdrawn') && 'bg-slate-50',
              )}
              onDragOver={(e) => {
                if (!canDropHere) return
                e.preventDefault()
                e.dataTransfer.dropEffect = 'move'
                if (overStage !== stage) setOverStage(stage)
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverStage(null)
              }}
              onDrop={(e) => {
                e.preventDefault()
                setOverStage(null)
                if (dragged && canDropHere) drop(dragged, stage)
                setDragId(null)
              }}
            >
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <span className={cn('h-2 w-2 rounded-full', STAGE_DOT[stage])} />
                  {STAGE_LABEL[stage]}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-xs font-medium tabular-nums text-slate-600">{items.length}</span>
              </div>
              <div className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
                {!items.length && (
                  <p className="rounded-md border border-dashed border-slate-300 px-2 py-6 text-center text-xs text-slate-400">
                    {canDropHere ? 'Drop here' : 'No candidates'}
                  </p>
                )}
                {items.map((a) => {
                  const draggable = canManage && a.stage !== 'hired'
                  return (
                    <div
                      key={a.id}
                      role="button"
                      tabIndex={0}
                      draggable={draggable}
                      onDragStart={(e) => {
                        e.dataTransfer.setData('text/plain', a.id)
                        e.dataTransfer.effectAllowed = 'move'
                        setDragId(a.id)
                      }}
                      onDragEnd={() => { setDragId(null); setOverStage(null) }}
                      onClick={() => navigate(`/recruitment/applications/${a.id}`)}
                      onKeyDown={(e) => e.key === 'Enter' && navigate(`/recruitment/applications/${a.id}`)}
                      className={cn(
                        'group cursor-pointer rounded-md border border-slate-200 bg-white p-2.5 shadow-sm transition hover:border-primary-300 hover:shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
                        dragId === a.id && 'opacity-50',
                      )}
                    >
                      <div className="flex items-start gap-2">
                        {draggable && <GripVertical className="mt-0.5 h-4 w-4 shrink-0 cursor-grab text-slate-300 group-hover:text-slate-400" />}
                        <Avatar name={a.candidate_name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-slate-900">{a.candidate_name}</p>
                          <p className="truncate text-xs text-slate-500">
                            {[a.candidate_title, a.candidate_company].filter(Boolean).join(' @ ') || a.candidate_email}
                          </p>
                        </div>
                        {canManage && a.stage !== 'hired' && (
                          <button
                            type="button"
                            className="rounded p-1 text-slate-400 opacity-0 hover:bg-slate-100 hover:text-slate-700 focus-visible:opacity-100 group-hover:opacity-100"
                            aria-label={`Move ${a.candidate_name}`}
                            title="Move to another stage"
                            onClick={(e) => { e.stopPropagation(); setMoveTarget(a) }}
                          >
                            <ArrowRightLeft className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                        {a.rating ? <RatingStars value={a.rating} size="sm" /> : null}
                        {fmtYears(a.total_experience) && <span>{fmtYears(a.total_experience)}</span>}
                        {a.offer_status && <OfferStatusBadge status={a.offer_status} />}
                        <span className="ml-auto" title="Time in this stage">{daysAgoLabel(a.stage_changed_at)}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      <MoveStageModal app={moveTarget} isStaff={isStaff} onClose={() => setMoveTarget(null)} />
      <RejectModal app={rejectTarget} onClose={() => setRejectTarget(null)} />
      <WithdrawDialog app={withdrawTarget} onClose={() => setWithdrawTarget(null)} />
      <HireModal app={hireTarget} onClose={() => setHireTarget(null)} />
    </>
  )
}
