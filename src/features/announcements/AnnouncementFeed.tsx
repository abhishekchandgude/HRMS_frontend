import { CheckCheck, ChevronRight, Megaphone, Plus, Settings2 } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import {
  ANNOUNCEMENT_CATEGORIES,
  type Announcement,
  useAnnouncements,
  useMarkAllAnnouncementsRead,
  useMarkAnnouncementRead,
  useUnreadAnnouncements,
} from '@/api/announcements'
import { errorMessage } from '@/api/client'
import { useCan } from '@/app/guards'
import { Avatar, Button, Card, EmptyState, PageHeader, Pagination, SearchInput, Select, Skeleton, Tabs } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDateTime, fmtRelative } from '@/lib/utils'

import { AnnouncementFormModal } from './components/AnnouncementFormModal'
import { CelebrationsCard } from './components/CelebrationsCard'
import { AnnouncementCategoryBadge, ImportantBadge, PinnedBadge } from './components/shared'
import { audienceLabel, plainPreview, useDebounced, usePageFor } from './utils'

const PAGE = 10
type Filter = 'all' | 'unread'

export default function AnnouncementFeed() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const [filter, setFilter] = React.useState<Filter>('all')
  const [category, setCategory] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [createOpen, setCreateOpen] = React.useState(false)
  const q = useDebounced(search.trim())
  const [page, setPage] = usePageFor([filter, category, q])

  const list = useAnnouncements({ page, page_size: PAGE, category, search: q, ...(filter === 'unread' ? { unread: 1 } : {}) })
  const unread = useUnreadAnnouncements()
  const markAll = useMarkAllAnnouncementsRead()
  const markRead = useMarkAnnouncementRead()
  const unreadCount = unread.data?.count ?? 0
  const filtered = !!(category || q)

  const onMarkAll = async () => {
    try {
      const r = await markAll.mutateAsync()
      toast.success(r.marked ? `${r.marked} announcement${r.marked === 1 ? '' : 's'} marked as read` : 'You are all caught up')
    } catch (err) {
      toast.error('Could not mark as read', errorMessage(err))
    }
  }
  const onMarkRead = (a: Announcement) =>
    markRead.mutate(a.id, { onError: (err) => toast.error('Could not mark as read', errorMessage(err)) })

  return (
    <div>
      <PageHeader title="Announcements" description="Company news, events and updates for you."
        actions={<>
          <Button variant="secondary" onClick={onMarkAll} loading={markAll.isPending} disabled={!unreadCount}><CheckCheck className="h-4 w-4" /> Mark all read</Button>
          {isStaff && <Button variant="secondary" onClick={() => navigate('/announcements/manage')}><Settings2 className="h-4 w-4" /> Manage</Button>}
          {isStaff && <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New announcement</Button>}
        </>} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <Tabs value={filter} onChange={setFilter} tabs={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread', count: unread.data ? unreadCount : undefined }]} />
            <div className="flex flex-wrap gap-2">
              <SearchInput value={search} onChange={setSearch} placeholder="Search announcements…" className="w-56" />
              <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-40" aria-label="Category">
                <option value="">All categories</option>
                {ANNOUNCEMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </Select>
            </div>
          </div>

          {list.isPending ? (
            <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36" />)}</div>
          ) : list.isError ? (
            <Card><EmptyState title="Could not load announcements" description={errorMessage(list.error)} action={<Button variant="secondary" onClick={() => list.refetch()}>Try again</Button>} /></Card>
          ) : !list.data.results.length ? (
            <Card>
              <EmptyState icon={<Megaphone className="h-10 w-10" />}
                title={filtered ? 'No matching announcements' : filter === 'unread' ? 'You are all caught up' : 'No announcements yet'}
                description={filtered ? 'Try a different search or category.' : filter === 'unread' ? 'You have read every announcement addressed to you.' : isStaff ? 'Post the first update for your team.' : 'Company news and updates will appear here.'}
                action={!filtered && filter === 'all' && isStaff ? <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New announcement</Button> : undefined} />
            </Card>
          ) : (
            <>
              <ul className={cn('space-y-3 transition-opacity', list.isPlaceholderData && 'opacity-60')}>
                {list.data.results.map((a) => (
                  <li key={a.id}><FeedItem a={a} onMarkRead={() => onMarkRead(a)} marking={markRead.isPending && markRead.variables === a.id} /></li>
                ))}
              </ul>
              <Pagination page={page} pageSize={PAGE} count={list.data.count} onPage={setPage} />
            </>
          )}
        </div>

        <div className="space-y-6 self-start">
          <CelebrationsCard />
        </div>
      </div>

      {isStaff && <AnnouncementFormModal open={createOpen} onClose={() => setCreateOpen(false)} />}
    </div>
  )
}

function FeedItem({ a, onMarkRead, marking }: { a: Announcement; onMarkRead: () => void; marking: boolean }) {
  const preview = plainPreview(a.body)
  return (
    <Card className={cn('relative overflow-hidden', !a.is_read && 'border-primary-200', a.category === 'urgent' && 'border-l-4 border-l-rose-500')}>
      <div className="flex gap-4 px-5 py-4">
        <span className={cn('mt-2 h-2 w-2 shrink-0 rounded-full', a.is_read ? 'bg-transparent' : 'bg-primary-600')} aria-label={a.is_read ? undefined : 'Unread'} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {a.pinned && <PinnedBadge />}
            {a.important && <ImportantBadge />}
            <AnnouncementCategoryBadge category={a.category} />
          </div>
          <Link to={`/announcements/${a.id}`} className="mt-1.5 block">
            <h3 className={cn('text-base text-slate-900 hover:text-primary-700', a.is_read ? 'font-medium' : 'font-semibold')}>{a.title}</h3>
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            {a.author_name && <span className="inline-flex items-center gap-1.5"><Avatar name={a.author_name} size="sm" className="h-5 w-5 text-[9px]" />{a.author_name}</span>}
            {a.author_name && <span aria-hidden>·</span>}
            <span title={fmtDateTime(a.publish_at)}>{fmtRelative(a.publish_at)}</span>
            {!a.audience_all && <><span aria-hidden>·</span><span className="truncate">For {audienceLabel(a)}</span></>}
          </div>
          {preview && <p className="mt-2 line-clamp-3 whitespace-pre-line text-sm text-slate-700">{preview}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link to={`/announcements/${a.id}`} className="inline-flex items-center gap-0.5 text-sm font-medium text-primary-600 hover:underline">Read more <ChevronRight className="h-4 w-4" /></Link>
            {!a.is_read && <Button variant="ghost" size="sm" onClick={onMarkRead} loading={marking}><CheckCheck className="h-3.5 w-3.5" /> Mark as read</Button>}
            {a.expires_at && <span className="ml-auto text-xs text-slate-400" title={fmtDateTime(a.expires_at)}>Expires {fmtRelative(a.expires_at)}</span>}
          </div>
        </div>
      </div>
    </Card>
  )
}
