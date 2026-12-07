import { ArrowLeft, FileText, Star } from 'lucide-react'
import type * as React from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import type { InterviewStatus, JobStatus, OfferStatus, Recommendation, Stage } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { PrivateFileLink } from '@/components/PrivateFileLink'
import { Badge, PageHeader, Skeleton, Tabs } from '@/components/ui'
import { cn } from '@/lib/utils'

import {
  INTERVIEW_STATUS_COLOR,
  INTERVIEW_STATUS_LABEL,
  JOB_STATUS_COLOR,
  JOB_STATUS_LABEL,
  OFFER_STATUS_COLOR,
  OFFER_STATUS_LABEL,
  RECOMMENDATION_COLOR,
  RECOMMENDATION_LABEL,
  STAGE_COLOR,
  STAGE_DOT,
  STAGE_LABEL,
} from '../lib'

/* ---------------------------------------------------------------- badges */
export function StageBadge({ stage, className }: { stage: Stage; className?: string }) {
  return (
    <Badge color={STAGE_COLOR[stage]} className={cn('gap-1.5', className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', STAGE_DOT[stage])} />
      {STAGE_LABEL[stage]}
    </Badge>
  )
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <Badge color={JOB_STATUS_COLOR[status]}>{JOB_STATUS_LABEL[status]}</Badge>
}

export function InterviewStatusBadge({ status }: { status: InterviewStatus }) {
  return <Badge color={INTERVIEW_STATUS_COLOR[status]}>{INTERVIEW_STATUS_LABEL[status]}</Badge>
}

export function OfferStatusBadge({ status }: { status: OfferStatus }) {
  return <Badge color={OFFER_STATUS_COLOR[status]}>{OFFER_STATUS_LABEL[status]}</Badge>
}

export function RecommendationBadge({ value }: { value: Recommendation }) {
  return <Badge color={RECOMMENDATION_COLOR[value]}>{RECOMMENDATION_LABEL[value]}</Badge>
}

/* ---------------------------------------------------------------- rating */
export function RatingStars({
  value,
  onChange,
  size = 'md',
  disabled,
  label = 'Rating',
}: {
  value: number | null | undefined
  onChange?: (v: number | null) => void
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  label?: string
}) {
  const sz = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-6 w-6' }[size]
  const v = value ?? 0
  if (!onChange) {
    if (!value) return <span className="text-xs text-slate-400">Not rated</span>
    return (
      <span className="inline-flex items-center gap-0.5" aria-label={`${label}: ${value} of 5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Star key={n} className={cn(sz, n <= v ? 'fill-amber-400 text-amber-400' : 'text-slate-300')} />
        ))}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-0.5" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={n === v}
          aria-label={`${n} star${n === 1 ? '' : 's'}`}
          title={n === v ? 'Click again to clear' : `${n} of 5`}
          disabled={disabled}
          onClick={() => onChange(n === v ? null : n)}
          className="rounded p-0.5 transition-transform hover:scale-110 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          <Star className={cn(sz, n <= v ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300')} />
        </button>
      ))}
    </span>
  )
}

/* ---------------------------------------------------------------- module header / nav */
type Section = 'overview' | 'jobs' | 'candidates' | 'applications' | 'interviews' | 'offers'

export function ModuleHeader({ description, actions }: { description?: React.ReactNode; actions?: React.ReactNode }) {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const seg = pathname.replace(/^\/recruitment\/?/, '').split('/')[0]
  const current: Section = (['jobs', 'candidates', 'applications', 'interviews', 'offers'] as const).find((s) => s === seg) ?? 'overview'
  const tabs: { value: Section; label: string }[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'jobs', label: 'Jobs' },
    { value: 'candidates', label: 'Candidates' },
    { value: 'applications', label: 'Applications' },
    { value: 'interviews', label: 'Interviews' },
    ...(isStaff ? [{ value: 'offers' as const, label: 'Offers' }] : []),
  ]
  return (
    <>
      <PageHeader title="Recruitment" description={description} actions={actions} />
      <Tabs
        tabs={tabs}
        value={current}
        onChange={(t) => navigate(t === 'overview' ? '/recruitment' : `/recruitment/${t}`)}
        className="mb-5 overflow-x-auto"
      />
    </>
  )
}

export function BackLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} className="mb-3 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800">
      <ArrowLeft className="h-3 w-3" /> {children}
    </Link>
  )
}

/* ---------------------------------------------------------------- misc */
/** Resumes are private: opened through the authenticated API, never a public URL. */
export function ResumeLink({ url, name, compact }: { url: string | null | undefined; name?: string | null; compact?: boolean }) {
  if (!url) return <span className="text-slate-400">{compact ? '—' : 'No resume uploaded'}</span>
  return (
    <PrivateFileLink url={url} name={name} icon={false} className="max-w-full text-primary-700">
      <FileText className="h-4 w-4 shrink-0" />
      <span className="truncate">{compact ? 'Resume' : name || 'Resume'}</span>
    </PrivateFileLink>
  )
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full" />
      ))}
    </div>
  )
}

export function Muted({ children }: { children?: React.ReactNode }) {
  return <span className="text-slate-400">{children ?? '—'}</span>
}

/** Plain text with light structure: lines starting with "-", "*" or "•" become bullets. */
export function FormattedText({ text, className }: { text: string; className?: string }) {
  const blocks: { type: 'p' | 'ul'; lines: string[] }[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim()
    const bullet = /^[-*•]\s+/.test(line)
    if (!line) {
      blocks.push({ type: 'p', lines: [] })
      continue
    }
    const last = blocks[blocks.length - 1]
    const type = bullet ? 'ul' : 'p'
    const content = bullet ? line.replace(/^[-*•]\s+/, '') : line
    if (last && last.type === type && last.lines.length) last.lines.push(content)
    else blocks.push({ type, lines: [content] })
  }
  return (
    <div className={cn('space-y-3 text-sm leading-relaxed text-slate-700', className)}>
      {blocks.filter((b) => b.lines.length).map((b, i) =>
        b.type === 'ul' ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.lines.map((l, j) => <li key={j}>{l}</li>)}
          </ul>
        ) : (
          <p key={i} className="whitespace-pre-wrap">{b.lines.join('\n')}</p>
        ),
      )}
    </div>
  )
}
