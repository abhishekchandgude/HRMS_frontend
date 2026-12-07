import { BookOpen, ChevronRight, FileText, Paperclip, Plus } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { type Policy, POLICY_CATEGORIES, usePendingPolicies, usePolicies } from '@/api/announcements'
import { errorMessage } from '@/api/client'
import { useCan } from '@/app/guards'
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Pagination, SearchInput, Select, Skeleton } from '@/components/ui'
import { cn, fmtDate } from '@/lib/utils'

import { PolicyFormModal } from './components/PolicyFormModal'
import { PolicyCategoryBadge } from './components/shared'
import { useDebounced, usePageFor } from './utils'

const PAGE = 15
const SORTS: { value: string; label: string }[] = [
  { value: 'title', label: 'Title A–Z' },
  { value: '-effective_date', label: 'Effective date (newest)' },
  { value: '-published_at', label: 'Recently published' },
  { value: '-created_at', label: 'Recently created' },
]
type PublishedFilter = '' | 'published' | 'draft'
type AckFilter = '' | 'required' | 'info'

export default function PolicyLibrary() {
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const [search, setSearch] = React.useState('')
  const [category, setCategory] = React.useState('')
  const [published, setPublished] = React.useState<PublishedFilter>('')
  const [ack, setAck] = React.useState<AckFilter>('')
  const [ordering, setOrdering] = React.useState('title')
  const [createOpen, setCreateOpen] = React.useState(false)
  const q = useDebounced(search.trim())
  const [page, setPage] = usePageFor([q, category, published, ack, ordering])

  const list = usePolicies({
    page, page_size: PAGE, search: q, category, ordering,
    ...(published ? { is_published: published === 'published' } : {}),
    ...(ack ? { requires_acknowledgement: ack === 'required' } : {}),
  })
  const pending = usePendingPolicies()
  const pendingCount = pending.data?.count ?? 0
  const filtered = !!(q || category || published || ack)

  return (
    <div>
      <PageHeader title="Policies" description={isStaff ? 'Write, publish and version company policies, and track who has acknowledged them.' : 'Company policies and documents. Read them and acknowledge the ones that ask for it.'}
        actions={isStaff ? <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New policy</Button> : undefined} />

      {pendingCount > 0 && (
        <Alert kind="warning" className="mb-4">
          <span>
            You have <b>{pendingCount}</b> {pendingCount === 1 ? 'policy' : 'policies'} waiting for your acknowledgement.{' '}
            {ack !== 'required' && <button type="button" className="font-medium underline" onClick={() => { setAck('required'); setPublished('') }}>Show policies that need acknowledgement</button>}
          </span>
        </Alert>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search title or summary…" className="w-64" />
        <Select value={category} onChange={(e) => setCategory(e.target.value)} className="w-48" aria-label="Category">
          <option value="">All categories</option>
          {POLICY_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
        {isStaff && (
          <Select value={published} onChange={(e) => setPublished(e.target.value as PublishedFilter)} className="w-36" aria-label="Status">
            <option value="">All statuses</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
          </Select>
        )}
        <Select value={ack} onChange={(e) => setAck(e.target.value as AckFilter)} className="w-56" aria-label="Acknowledgement">
          <option value="">Any acknowledgement</option>
          <option value="required">Needs acknowledgement</option>
          <option value="info">For information only</option>
        </Select>
        <Select value={ordering} onChange={(e) => setOrdering(e.target.value)} className="w-52" aria-label="Sort">
          {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </div>

      {list.isPending ? (
        <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : list.isError ? (
        <Card><EmptyState title="Could not load policies" description={errorMessage(list.error)} action={<Button variant="secondary" onClick={() => list.refetch()}>Try again</Button>} /></Card>
      ) : !list.data.results.length ? (
        <Card>
          <EmptyState icon={<BookOpen className="h-10 w-10" />} title={filtered ? 'No matching policies' : 'No policies yet'}
            description={filtered ? 'Try a different search or filter.' : isStaff ? 'Add your first policy. It stays a draft until you publish it.' : 'Published company policies will appear here.'}
            action={!filtered && isStaff ? <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New policy</Button> : undefined} />
        </Card>
      ) : (
        <>
          <Card className={cn('transition-opacity', list.isPlaceholderData && 'opacity-60')}>
            <ul className="divide-y divide-slate-100">
              {list.data.results.map((p) => <li key={p.id}><PolicyRow p={p} isStaff={isStaff} /></li>)}
            </ul>
          </Card>
          <Pagination page={page} pageSize={PAGE} count={list.data.count} onPage={setPage} />
        </>
      )}

      {isStaff && <PolicyFormModal open={createOpen} onClose={() => setCreateOpen(false)} onSaved={(p) => navigate(`/policies/${p.id}`)} />}
    </div>
  )
}

function PolicyRow({ p, isStaff }: { p: Policy; isStaff: boolean }) {
  const needsMyAck = p.is_published && p.requires_acknowledgement && !p.acknowledged
  return (
    <Link to={`/policies/${p.id}`} className="flex items-start gap-4 px-5 py-4 hover:bg-slate-50">
      <div className={cn('mt-0.5 rounded-md p-2', needsMyAck ? 'bg-amber-50 text-amber-600' : 'bg-primary-50 text-primary-600')}><FileText className="h-5 w-5" /></div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-medium text-slate-900">{p.title}</p>
          <span className="text-xs text-slate-500">v{p.version}</span>
          {isStaff && !p.is_published && <Badge color="bg-slate-200 text-slate-700">Draft</Badge>}
        </div>
        {p.summary && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{p.summary}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <PolicyCategoryBadge category={p.category} />
          {p.effective_date && <span>Effective {fmtDate(p.effective_date)}</span>}
          {p.file_name && <span className="inline-flex items-center gap-1"><Paperclip className="h-3 w-3" />{p.file_name}</span>}
          {isStaff && p.is_published && p.requires_acknowledgement && p.ack_count !== null && <span>{p.ack_count} acknowledged</span>}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 self-center">
        {p.is_published && p.requires_acknowledgement && (
          p.acknowledged
            ? <Badge color="bg-emerald-100 text-emerald-800">Acknowledged</Badge>
            : <Badge color="bg-amber-100 text-amber-800">Action needed</Badge>
        )}
        <ChevronRight className="h-4 w-4 text-slate-400" />
      </div>
    </Link>
  )
}
