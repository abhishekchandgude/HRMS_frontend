import { ArrowLeft, CalendarClock, CircleCheck, Clock3, Pin, Siren } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import type { Announcement, AnnouncementCategory, PolicyCategory } from '@/api/announcements'
import type { EmployeeLite } from '@/api/types'
import { Avatar, Badge, EmptyState, Pagination, SearchInput, Table, TBody, THead } from '@/components/ui'
import { cn, fmtDateTime, fmtRelative } from '@/lib/utils'

import { announcementCategory, announcementState, policyCategoryLabel } from '../utils'

export function AnnouncementCategoryBadge({ category }: { category: AnnouncementCategory }) {
  const c = announcementCategory(category)
  return <Badge color={c.color}>{c.label}</Badge>
}

export function PolicyCategoryBadge({ category }: { category: PolicyCategory }) {
  return <Badge color="bg-indigo-50 text-indigo-700">{policyCategoryLabel(category)}</Badge>
}

export function AnnouncementStateBadge({ a }: { a: Pick<Announcement, 'is_published' | 'is_expired'> }) {
  const state = announcementState(a)
  if (state === 'scheduled') return <Badge color="bg-amber-100 text-amber-800"><CalendarClock className="mr-1 h-3 w-3" />Scheduled</Badge>
  if (state === 'expired') return <Badge color="bg-slate-100 text-slate-500"><Clock3 className="mr-1 h-3 w-3" />Expired</Badge>
  return <Badge color="bg-emerald-100 text-emerald-800"><CircleCheck className="mr-1 h-3 w-3" />Live</Badge>
}

export function PinnedBadge() {
  return <Badge color="bg-primary-50 text-primary-700"><Pin className="mr-1 h-3 w-3" />Pinned</Badge>
}

export function ImportantBadge() {
  return <Badge color="bg-rose-50 text-rose-700"><Siren className="mr-1 h-3 w-3" />Important</Badge>
}

export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-slate-500 hover:text-primary-700">
      <ArrowLeft className="h-3.5 w-3.5" /> {label}
    </Link>
  )
}

export function ProgressBar({ pct, className }: { pct: number; className?: string }) {
  const v = Math.max(0, Math.min(100, pct))
  return (
    <div className={cn('h-2 w-full rounded-full bg-slate-100', className)} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-2 rounded-full', v >= 100 ? 'bg-emerald-500' : 'bg-primary-600')} style={{ width: `${v}%` }} />
    </div>
  )
}

const PEOPLE_PAGE = 10

/** Searchable, client-paginated list of employees with an optional timestamp (read / acknowledged at). */
export function PeopleTable({ rows, timeLabel, emptyTitle, emptyDescription }: {
  rows: { employee: EmployeeLite; at: string | null }[]
  timeLabel?: string
  emptyTitle: string
  emptyDescription?: string
}) {
  const [search, setSearch] = React.useState('')
  const [page, setPage] = React.useState(1)
  const q = search.trim().toLowerCase()
  const filtered = q
    ? rows.filter(({ employee: e }) => [e.full_name, e.employee_code, e.department_name, e.designation_title].some((v) => v?.toLowerCase().includes(q)))
    : rows
  const pages = Math.max(1, Math.ceil(filtered.length / PEOPLE_PAGE))
  const current = Math.min(page, pages)
  const visible = filtered.slice((current - 1) * PEOPLE_PAGE, current * PEOPLE_PAGE)

  if (!rows.length) return <EmptyState title={emptyTitle} description={emptyDescription} className="py-10" />
  return (
    <div className="space-y-3">
      {rows.length > PEOPLE_PAGE && <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Search people…" className="max-w-xs" />}
      {!visible.length ? (
        <EmptyState title="No matches" description="Try a different name or employee code." className="py-8" />
      ) : (
        <Table>
          <THead><tr><th>Employee</th><th>Department</th>{timeLabel && <th>{timeLabel}</th>}</tr></THead>
          <TBody>
            {visible.map(({ employee: e, at }) => (
              <tr key={e.id}>
                <td>
                  <Link to={`/employees/${e.id}`} className="flex items-center gap-2.5 hover:text-primary-700">
                    <Avatar name={e.full_name} src={e.avatar} size="sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{e.full_name}</span>
                      <span className="block text-xs text-slate-500">{e.employee_code}{e.designation_title ? ` · ${e.designation_title}` : ''}</span>
                    </span>
                  </Link>
                </td>
                <td className="text-slate-600">{e.department_name ?? '—'}</td>
                {timeLabel && <td className="whitespace-nowrap text-slate-600" title={at ? fmtDateTime(at) : undefined}>{at ? fmtRelative(at) : '—'}</td>}
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <Pagination page={current} pageSize={PEOPLE_PAGE} count={filtered.length} onPage={setPage} />
    </div>
  )
}
