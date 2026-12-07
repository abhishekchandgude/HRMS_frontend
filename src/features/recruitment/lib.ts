/* Recruitment constants and helpers (kept out of .tsx files so fast refresh stays happy). */
import { differenceInCalendarDays, format, parseISO } from 'date-fns'
import * as React from 'react'
import { useSearchParams } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import type {
  CandidateSource,
  EmploymentType,
  InterviewMode,
  InterviewStatus,
  JobStatus,
  OfferStatus,
  Recommendation,
  Stage,
} from '@/api/recruitment'
import { toast } from '@/lib/toast'

/* ---------------------------------------------------------------- stages */
export const PIPELINE_STAGES: Stage[] = ['applied', 'screening', 'interview', 'offer', 'hired']
export const ACTIVE_STAGES: Stage[] = ['applied', 'screening', 'interview', 'offer']
export const CLOSED_STAGES: Stage[] = ['hired', 'rejected', 'withdrawn']
export const ALL_STAGES: Stage[] = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected', 'withdrawn']
/** Stages a recruiter can move an application to (`hired` only via the hire action). */
export const MOVABLE_STAGES: Exclude<Stage, 'hired'>[] = ['applied', 'screening', 'interview', 'offer', 'rejected', 'withdrawn']

export const STAGE_LABEL: Record<Stage, string> = {
  applied: 'Applied',
  screening: 'Screening',
  interview: 'Interview',
  offer: 'Offer',
  hired: 'Hired',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
}

export const STAGE_COLOR: Record<Stage, string> = {
  applied: 'bg-slate-100 text-slate-700',
  screening: 'bg-sky-100 text-sky-800',
  interview: 'bg-indigo-100 text-indigo-800',
  offer: 'bg-amber-100 text-amber-800',
  hired: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
  withdrawn: 'bg-slate-200 text-slate-600',
}

export const STAGE_DOT: Record<Stage, string> = {
  applied: 'bg-slate-400',
  screening: 'bg-sky-500',
  interview: 'bg-indigo-500',
  offer: 'bg-amber-500',
  hired: 'bg-emerald-500',
  rejected: 'bg-rose-500',
  withdrawn: 'bg-slate-400',
}

export const isClosedStage = (s: Stage) => CLOSED_STAGES.includes(s)

/* ---------------------------------------------------------------- jobs */
export const JOB_STATUSES: [JobStatus, string][] = [
  ['draft', 'Draft'],
  ['open', 'Open'],
  ['on_hold', 'On hold'],
  ['closed', 'Closed'],
]
export const JOB_STATUS_LABEL = Object.fromEntries(JOB_STATUSES) as Record<JobStatus, string>
export const JOB_STATUS_COLOR: Record<JobStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  open: 'bg-emerald-100 text-emerald-800',
  on_hold: 'bg-amber-100 text-amber-800',
  closed: 'bg-slate-200 text-slate-600',
}

export const EMPLOYMENT_TYPES: [EmploymentType, string][] = [
  ['full_time', 'Full time'],
  ['part_time', 'Part time'],
  ['contract', 'Contract'],
  ['intern', 'Intern'],
]
export const EMPLOYMENT_LABEL = Object.fromEntries(EMPLOYMENT_TYPES) as Record<EmploymentType, string>

/* ---------------------------------------------------------------- candidates */
export const SOURCES: [CandidateSource, string][] = [
  ['careers_page', 'Careers page'],
  ['referral', 'Referral'],
  ['job_board', 'Job board'],
  ['agency', 'Agency'],
  ['linkedin', 'LinkedIn'],
  ['other', 'Other'],
]
export const SOURCE_LABEL = Object.fromEntries(SOURCES) as Record<CandidateSource, string>

/* ---------------------------------------------------------------- interviews */
export const INTERVIEW_MODES: [InterviewMode, string][] = [
  ['video', 'Video'],
  ['phone', 'Phone'],
  ['onsite', 'On-site'],
]
export const MODE_LABEL = Object.fromEntries(INTERVIEW_MODES) as Record<InterviewMode, string>

export const INTERVIEW_STATUSES: [InterviewStatus, string][] = [
  ['scheduled', 'Scheduled'],
  ['completed', 'Completed'],
  ['cancelled', 'Cancelled'],
  ['no_show', 'No show'],
]
export const INTERVIEW_STATUS_LABEL = Object.fromEntries(INTERVIEW_STATUSES) as Record<InterviewStatus, string>
export const INTERVIEW_STATUS_COLOR: Record<InterviewStatus, string> = {
  scheduled: 'bg-sky-100 text-sky-800',
  completed: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-100 text-slate-600',
  no_show: 'bg-rose-100 text-rose-800',
}

export const RECOMMENDATIONS: [Recommendation, string][] = [
  ['strong_yes', 'Strong yes'],
  ['yes', 'Yes'],
  ['no', 'No'],
  ['strong_no', 'Strong no'],
]
export const RECOMMENDATION_LABEL = Object.fromEntries(RECOMMENDATIONS) as Record<Recommendation, string>
export const RECOMMENDATION_COLOR: Record<Recommendation, string> = {
  strong_yes: 'bg-emerald-600 text-white',
  yes: 'bg-emerald-100 text-emerald-800',
  no: 'bg-rose-100 text-rose-800',
  strong_no: 'bg-rose-600 text-white',
}

/* ---------------------------------------------------------------- offers */
export const OFFER_STATUSES: [OfferStatus, string][] = [
  ['draft', 'Draft'],
  ['sent', 'Sent'],
  ['accepted', 'Accepted'],
  ['declined', 'Declined'],
  ['withdrawn', 'Withdrawn'],
]
export const OFFER_STATUS_LABEL = Object.fromEntries(OFFER_STATUSES) as Record<OfferStatus, string>
export const OFFER_STATUS_COLOR: Record<OfferStatus, string> = {
  draft: 'bg-slate-100 text-slate-700',
  sent: 'bg-sky-100 text-sky-800',
  accepted: 'bg-emerald-100 text-emerald-800',
  declined: 'bg-rose-100 text-rose-800',
  withdrawn: 'bg-slate-200 text-slate-600',
}

/* ---------------------------------------------------------------- formatting */
export function experienceRange(min: number | null | undefined, max: number | null | undefined) {
  const has = (v: number | null | undefined): v is number => v !== null && v !== undefined
  if (has(min) && has(max)) return min === max ? `${min} yrs` : `${min}–${max} yrs`
  if (has(min)) return `${min}+ yrs`
  if (has(max)) return `Up to ${max} yrs`
  return null
}

export function fmtYears(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (Number.isNaN(n)) return null
  return `${Number.isInteger(n) ? n : n.toFixed(1)} yr${n === 1 ? '' : 's'}`
}

export function fmtAmount(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === '') return '—'
  const n = Number(v)
  return Number.isNaN(n) ? String(v) : n.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

/** Whole days since an ISO timestamp (0 = today). */
export function daysSince(iso: string | null | undefined) {
  if (!iso) return null
  return Math.max(0, differenceInCalendarDays(new Date(), parseISO(iso)))
}

export function daysAgoLabel(iso: string | null | undefined) {
  const d = daysSince(iso)
  if (d === null) return ''
  return d === 0 ? 'today' : d === 1 ? '1 day' : `${d} days`
}

/** "Posted today / yesterday / 5 days ago / on 02 Mar 2026" for a YYYY-MM-DD date. */
export function postedLabel(date: string | null | undefined) {
  const d = daysSince(date)
  if (d === null || !date) return null
  if (d === 0) return 'Posted today'
  if (d === 1) return 'Posted yesterday'
  if (d < 31) return `Posted ${d} days ago`
  return `Posted on ${format(parseISO(date), 'dd MMM yyyy')}`
}

/** ISO timestamp -> value for <input type="datetime-local"> (local time). */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return ''
  return format(parseISO(iso), "yyyy-MM-dd'T'HH:mm")
}

/** <input type="datetime-local"> value -> ISO timestamp (UTC). */
export function fromLocalInput(v: string) {
  return v ? new Date(v).toISOString() : ''
}

/** Next round hour, as a datetime-local value: a sensible default for scheduling. */
export function defaultInterviewSlot() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(11, 0, 0, 0)
  return format(d, "yyyy-MM-dd'T'HH:mm")
}

export function isPast(iso: string | null | undefined) {
  return !!iso && parseISO(iso).getTime() < Date.now()
}

export function careersUrl(slug: string, jobId?: string) {
  return `${window.location.origin}/careers/${slug}${jobId ? `/jobs/${jobId}` : ''}`
}

/* ---------------------------------------------------------------- resume upload */
export const RESUME_ACCEPT = '.pdf,.doc,.docx'
const RESUME_MAX_BYTES = 5 * 1024 * 1024

/** Mirrors services.validate_resume so users get instant feedback. */
export function resumeProblem(file: File | null) {
  if (!file) return null
  const name = file.name.toLowerCase()
  if (!['.pdf', '.doc', '.docx'].some((ext) => name.endsWith(ext))) return 'Upload the resume as a PDF, DOC or DOCX file.'
  if (file.size > RESUME_MAX_BYTES) return 'The resume must be 5 MB or smaller.'
  return null
}

/* ---------------------------------------------------------------- errors */
/**
 * Toast an API error unless it is a field error the form already shows inline.
 * `detail` / `non_field_errors` and unknown fields are always toasted.
 */
export function reportError(err: unknown, title: string, shownFields: string[] = []) {
  const errs = fieldErrors(err)
  if (shownFields.some((f) => errs[f])) return
  toast.error(title, errorMessage(err))
}

/** Field errors from a mutation, minus the generic `detail` entry. */
export function formErrors(err: unknown) {
  const errs = fieldErrors(err)
  delete errs.detail
  delete errs.non_field_errors
  return errs
}

/* ---------------------------------------------------------------- hooks */
export function useDebounced<T>(value: T, delay = 300) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}

/** Filters kept in the URL (shareable, survive back/forward). Changing a filter resets `page`. */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams()
  const value = (k: string) => params.get(k) ?? ''
  const set = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(updates)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in updates)) next.delete('page')
    setParams(next, { replace: true })
  }
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const clear = () => setParams(new URLSearchParams(), { replace: true })
  return { value, set, page, clear, params }
}
