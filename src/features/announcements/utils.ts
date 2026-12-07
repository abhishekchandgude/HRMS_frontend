import { format, parseISO } from 'date-fns'
import * as React from 'react'

import {
  ANNOUNCEMENT_CATEGORIES,
  type Announcement,
  type AnnouncementCategory,
  POLICY_CATEGORIES,
  POLICY_FILE_MAX_BYTES,
  type PolicyCategory,
} from '@/api/announcements'

/** ISO timestamp -> value for <input type="datetime-local"> (local time). */
export function toLocalInput(iso?: string | null): string {
  if (!iso) return ''
  const d = parseISO(iso)
  return Number.isNaN(d.getTime()) ? '' : format(d, "yyyy-MM-dd'T'HH:mm")
}

/** <input type="datetime-local"> value (local time) -> ISO timestamp, or null when empty. */
export function fromLocalInput(value: string): string | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

export type AnnouncementState = 'scheduled' | 'live' | 'expired'

export function announcementState(a: Pick<Announcement, 'is_published' | 'is_expired'>): AnnouncementState {
  if (!a.is_published) return 'scheduled'
  return a.is_expired ? 'expired' : 'live'
}

export function announcementCategory(value: AnnouncementCategory) {
  return ANNOUNCEMENT_CATEGORIES.find((c) => c.value === value) ?? ANNOUNCEMENT_CATEGORIES[0]
}

export function policyCategoryLabel(value: PolicyCategory) {
  return POLICY_CATEGORIES.find((c) => c.value === value)?.label ?? value
}

export function audienceLabel(a: Pick<Announcement, 'audience_all' | 'department_names' | 'location_names'>): string {
  if (a.audience_all) return 'Everyone'
  const parts = [...a.department_names, ...a.location_names]
  return parts.length ? parts.join(', ') : 'No audience'
}

/** Plain-text preview of a (lightly markdown-formatted) body. */
export function plainPreview(text: string): string {
  return text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^\s*([-*•]|\d+[.)])\s+/gm, '• ')
    .trim()
}

/** Mirrors the backend check (PDF / Word, max 10 MB) so users get instant feedback. */
export function policyFileError(file: File | null): string | undefined {
  if (!file) return undefined
  const ext = file.name.slice(file.name.lastIndexOf('.')).toLowerCase()
  if (!['.pdf', '.doc', '.docx'].includes(ext)) return 'Only PDF or Word documents are allowed.'
  if (file.size > POLICY_FILE_MAX_BYTES) return 'File is larger than 10 MB.'
  return undefined
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function monthShort(month: number): string {
  return MONTHS[month - 1] ?? ''
}

export function whenLabel(daysUntil: number): string {
  if (daysUntil === 0) return 'Today'
  if (daysUntil === 1) return 'Tomorrow'
  return `In ${daysUntil} days`
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`
}

export { useDebounced } from '@/lib/useDebounced'

/** Page number that snaps back to 1 whenever `filters` change (derived, no effect needed). */
export function usePageFor(filters: unknown[]): [number, (page: number) => void] {
  const key = JSON.stringify(filters)
  const [state, setState] = React.useState({ key, page: 1 })
  const page = state.key === key ? state.page : 1
  const setPage = React.useCallback((p: number) => setState({ key, page: p }), [key])
  return [page, setPage]
}
