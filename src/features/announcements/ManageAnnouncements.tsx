import { BarChart3, Megaphone, Pencil, Pin, Plus, Siren, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { ANNOUNCEMENT_CATEGORIES, type Announcement, useAnnouncements, useDeleteAnnouncement } from '@/api/announcements'
import { errorMessage } from '@/api/client'
import { Button, Card, ConfirmDialog, EmptyState, PageHeader, Pagination, SearchInput, Select, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDateTime } from '@/lib/utils'

import { AnnouncementFormModal } from './components/AnnouncementFormModal'
import { AnnouncementCategoryBadge, AnnouncementStateBadge, BackLink } from './components/shared'
import { audienceLabel, plainPreview, useDebounced, usePageFor } from './utils'

const PAGE = 15
const SORTS: { value: string; label: string }[] = [
  { value: '', label: 'Pinned first, newest' },
  { value: '-publish_at', label: 'Publish date (newest)' },
  { value: 'publish_at', label: 'Publish date (oldest)' },
  { value: '-created_at', label: 'Recently created' },
  { value: 'title', label: 'Title A–Z' },
]
type Flag = '' | 'pinned' | 'important'

/** Admin / HR: every announcement including scheduled and expired ones (`scope=all`). */
export default function ManageAnnouncements() {
  const [search, setSearch] = React.useState('')
  const [category, setCategory] = React.useState('')
  const [flag, setFlag] = React.useState<Flag>('')
  const [ordering, setOrdering] = React.useState('')
  const [editing, setEditing] = React.useState<Announcement | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState<Announcement | null>(null)
  const q = useDebounced(search.trim())
  const [page, setPage] = usePageFor([q, category, flag, ordering])

  const list = useAnnouncements({
    scope: 'all', page, page_size: PAGE, search: q, category, ordering,
    ...(flag === 'pinned' ? { pinned: true } : flag === 'important' ? { important: true } : {}),
  })
  const remove = useDeleteAnnouncement()
  const filtered = !!(q || category || flag)

  const onDelete = async () => {
    if (!deleting) return
    try {
      await remove.mutateAsync(deleting.id)
      toast.success('Announcement deleted')
      setDeleting(null)
    } catch (err) {
      toast.error('Could not delete announcement', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader title="Manage announcements" description="Every post, including scheduled and expired ones. Open a post to see who has read it."
        breadcrumb={<BackLink to="/announcements" label="Announcements feed" />}
        actions={<Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New announcement</Button>} />

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search title or text…" className="w-64" />
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-40" aria-label="Category">
          <option value="">All categories</option>
          {ANNOUNCEMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
        <Select value={flag} onChange={(e) => setFlag(e.target.value as Flag)} className="w-36" aria-label="Flags">
          <option value="">All posts</option>
          <option value="pinned">Pinned</option>
          <option value="important">Important</option>
        </Select>
        <Select value={ordering} onChange={(e) => setOrdering(e.target.value)} className="w-52" aria-label="Sort">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </div>

      {list.isPending ? (
        <Skeleton className="h-72" />
      ) : list.isError ? (
        <Card><EmptyState title="Could not load announcements" description={errorMessage(list.error)} action={<Button variant="secondary" onClick={() => list.refetch()}>Try again</Button>} /></Card>
      ) : !list.data.results.length ? (
        <Card>
          <EmptyState icon={<Megaphone className="h-10 w-10" />} title={filtered ? 'No matching announcements' : 'No announcements yet'}
            description={filtered ? 'Try a different search or filter.' : 'Share news, events and urgent updates with everyone or with specific teams.'}
            action={filtered ? undefined : <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New announcement</Button>} />
        </Card>
      ) : (
        <>
          <Table className={cn('transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <THead><tr><th>Announcement</th><th>Category</th><th>Audience</th><th>Publish at</th><th>Expires</th><th>Status</th><th /></tr></THead>
            <TBody>
              {list.data.results.map((a) => (
                <tr key={a.id}>
                  <td className="max-w-sm">
                    <Link to={`/announcements/${a.id}`} className="flex items-center gap-1.5 font-medium text-slate-900 hover:text-primary-700">
                      {a.pinned && <Pin className="h-3.5 w-3.5 shrink-0 text-primary-600" aria-label="Pinned" />}
                      {a.important && <Siren className="h-3.5 w-3.5 shrink-0 text-rose-600" aria-label="Important" />}
                      <span className="truncate">{a.title}</span>
                    </Link>
                    <p className="line-clamp-1 text-xs text-slate-500">{plainPreview(a.body)}</p>
                  </td>
                  <td><AnnouncementCategoryBadge category={a.category} /></td>
                  <td className="max-w-[12rem]"><span className="line-clamp-2 text-slate-600" title={audienceLabel(a)}>{audienceLabel(a)}</span></td>
                  <td className="whitespace-nowrap text-slate-600">{fmtDateTime(a.publish_at)}</td>
                  <td className="whitespace-nowrap text-slate-600">{a.expires_at ? fmtDateTime(a.expires_at) : <span className="text-slate-400">Never</span>}</td>
                  <td><AnnouncementStateBadge a={a} /></td>
                  <td className="whitespace-nowrap text-right">
                    <Link to={`/announcements/${a.id}`} className="inline-flex h-8 items-center rounded-md px-2 text-slate-600 hover:bg-slate-100" title="Read receipts" aria-label="Read receipts"><BarChart3 className="h-4 w-4" /></Link>
                    <Button variant="ghost" size="sm" onClick={() => setEditing(a)} title="Edit" aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setDeleting(a)} title="Delete" aria-label="Delete"><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={list.data.count} onPage={setPage} />
        </>
      )}

      <AnnouncementFormModal open={createOpen || !!editing} onClose={() => { setCreateOpen(false); setEditing(null) }} announcement={editing} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={onDelete} loading={remove.isPending} danger
        title="Delete announcement?" confirmLabel="Delete"
        description={deleting ? `"${deleting.title}" and its read receipts will be permanently removed. This cannot be undone.` : undefined} />
    </div>
  )
}
