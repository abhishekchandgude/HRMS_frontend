import { Eye } from 'lucide-react'
import * as React from 'react'

import { useAnnouncementStats } from '@/api/announcements'
import { errorMessage } from '@/api/client'
import { Card, CardBody, CardHeader, EmptyState, Skeleton, Tabs } from '@/components/ui'

import { PeopleTable, ProgressBar } from './shared'

type Tab = 'unread' | 'read'

/** Staff only: who in the audience has / has not opened the announcement. */
export function ReadReceiptsCard({ announcementId, scheduled }: { announcementId: string; scheduled: boolean }) {
  const stats = useAnnouncementStats(announcementId)
  const [tab, setTab] = React.useState<Tab>('unread')
  const s = stats.data

  return (
    <Card>
      <CardHeader title="Read receipts" description={scheduled ? 'This post is scheduled; receipts start once it goes live.' : 'Working employees in the audience who have a login.'} />
      <CardBody>
        {stats.isPending ? (
          <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-40" /></div>
        ) : stats.isError ? (
          <EmptyState title="Could not load read receipts" description={errorMessage(stats.error)} className="py-8" />
        ) : !s || s.audience === 0 ? (
          <EmptyState icon={<Eye className="h-8 w-8" />} title="No one in the audience yet" description="No working employee with a login matches this audience." className="py-8" />
        ) : (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-sm">
                <span><b className="text-lg tabular-nums">{s.read}</b> <span className="text-slate-500">of {s.audience} read</span></span>
                <span className="font-medium tabular-nums text-slate-700">{s.read_pct}%</span>
              </div>
              <ProgressBar pct={s.read_pct} />
            </div>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'unread', label: 'Not read', count: s.unread }, { value: 'read', label: 'Read', count: s.read }]} />
            {tab === 'unread' ? (
              <PeopleTable key="unread" rows={s.not_read_by.map((r) => ({ employee: r.employee, at: null }))} emptyTitle="Everyone has read it" emptyDescription="All of the audience has opened this announcement." />
            ) : (
              <PeopleTable key="read" rows={s.read_by.map((r) => ({ employee: r.employee, at: r.read_at }))} timeLabel="Read" emptyTitle="No one has read it yet" emptyDescription="Read receipts appear when people open the announcement." />
            )}
          </div>
        )}
      </CardBody>
    </Card>
  )
}
