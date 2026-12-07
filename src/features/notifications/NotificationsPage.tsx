import { BellOff, CheckCheck } from 'lucide-react'
import * as React from 'react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { useMarkAllRead, useMarkRead, useNotifications, useUnreadNotificationCount } from '@/api/settings'
import type { Notification } from '@/api/types'
import { Button, Card, EmptyState, PageHeader, Pagination, Select, Skeleton, Tabs } from '@/components/ui'
import { toast } from '@/lib/toast'

import { groupByDay, NOTIFICATION_KINDS } from './kinds'
import { NotificationRow } from './NotificationRow'

type Filter = 'all' | 'unread'
const PAGE_SIZE = 20

export default function NotificationsPage() {
  const [filter, setFilter] = React.useState<Filter>('all')
  const [kind, setKind] = React.useState('')
  const [page, setPage] = React.useState(1)
  const navigate = useNavigate()
  const { data, isPending, isError, error } = useNotifications({
    page,
    ...(filter === 'unread' ? { is_read: false } : {}),
    ...(kind ? { kind } : {}),
  })
  const unread = useUnreadNotificationCount().data?.count
  const markRead = useMarkRead()
  const markAll = useMarkAllRead()

  const open = (n: Notification) => {
    if (!n.is_read) markRead.mutate(n.id)
    if (n.link) navigate(n.link)
  }
  const onMarkAll = async () => {
    try {
      const r = await markAll.mutateAsync()
      toast.success(r.updated === 1 ? '1 notification marked as read' : `${r.updated} notifications marked as read`)
    } catch (e) {
      toast.error('Could not mark notifications as read', errorMessage(e))
    }
  }
  const reset = (fn: () => void) => { fn(); setPage(1) }

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Notifications"
        description={unread ? `You have ${unread} unread ${unread === 1 ? 'notification' : 'notifications'}.` : 'Approvals, decisions and updates addressed to you.'}
        actions={
          <Button variant="secondary" onClick={onMarkAll} loading={markAll.isPending} disabled={!unread}>
            <CheckCheck /> Mark all as read
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 px-5 pt-1">
          <Tabs
            className="border-b-0"
            value={filter}
            onChange={(v) => reset(() => setFilter(v))}
            tabs={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread', count: unread || undefined }]}
          />
          <Select aria-label="Filter by type" value={kind} onChange={(e) => reset(() => setKind(e.target.value))} className="mb-2 h-8 w-48 text-[13px]">
            <option value="">All types</option>
            {Object.entries(NOTIFICATION_KINDS).map(([value, k]) => <option key={value} value={value}>{k.label}</option>)}
          </Select>
        </div>

        {isPending ? (
          <ListSkeleton />
        ) : isError ? (
          <EmptyState title="Could not load notifications" description={errorMessage(error)} />
        ) : data.results.length === 0 ? (
          <EmptyState
            icon={<BellOff />}
            title={filter === 'unread' ? "You're all caught up" : kind ? 'No notifications of this type' : 'No notifications yet'}
            description={filter === 'unread' ? 'There is nothing new for you right now.' : 'Leave decisions, approval requests, announcements and other updates will appear here.'}
          />
        ) : (
          <>
            {groupByDay(data.results).map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h2 className="border-b border-slate-100 bg-slate-50/70 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.label}</h2>
                <ul className="divide-y divide-slate-100">
                  {g.items.map((n) => (
                    <li key={n.id}><NotificationRow n={n} onOpen={open} onMarkRead={(x) => markRead.mutate(x.id)} /></li>
                  ))}
                </ul>
              </section>
            ))}
            {data.count > PAGE_SIZE && (
              <div className="border-t border-slate-100 px-4">
                <Pagination page={page} pageSize={PAGE_SIZE} count={data.count} onPage={setPage} />
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  )
}

function ListSkeleton() {
  return (
    <div className="divide-y divide-slate-100" aria-busy>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-start gap-3 px-5 py-4">
          <Skeleton className="h-9 w-9 rounded-lg" />
          <div className="flex-1 space-y-2">
            <div className="flex justify-between gap-4"><Skeleton className="h-4 w-1/2" /><Skeleton className="h-3 w-16" /></div>
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      ))}
    </div>
  )
}
