import { BellRing, Users } from 'lucide-react'
import * as React from 'react'

import { type Policy, usePolicyStatus, useRemindPolicy } from '@/api/announcements'
import { errorMessage } from '@/api/client'
import { Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, Skeleton, Tabs } from '@/components/ui'
import { toast } from '@/lib/toast'

import { PeopleTable, ProgressBar } from './shared'

type Tab = 'pending' | 'acknowledged'

/** Staff only: acknowledgement of the current version by every working employee, plus reminders. */
export function PolicyStatusCard({ policy }: { policy: Policy }) {
  const status = usePolicyStatus(policy.id)
  const remind = useRemindPolicy()
  const [tab, setTab] = React.useState<Tab>('pending')
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const s = status.data
  const canRemind = policy.is_published && policy.requires_acknowledgement && !!s && s.pending > 0

  const onRemind = async () => {
    try {
      const r = await remind.mutateAsync(policy.id)
      toast.success(r.reminded ? `Reminder sent to ${r.reminded} ${r.reminded === 1 ? 'person' : 'people'}` : 'No one to remind', r.reminded ? 'They were notified in the app and by email.' : 'Pending employees have no active login.')
      setConfirmOpen(false)
    } catch (err) {
      toast.error('Could not send reminders', errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader title="Acknowledgements" description={`Version ${s?.version ?? policy.version} · all working employees`}
        action={canRemind ? <Button variant="secondary" size="sm" onClick={() => setConfirmOpen(true)}><BellRing className="h-4 w-4" /> Remind pending</Button> : undefined} />
      <CardBody>
        {status.isPending ? (
          <div className="space-y-3"><Skeleton className="h-12" /><Skeleton className="h-40" /></div>
        ) : status.isError ? (
          <EmptyState title="Could not load acknowledgements" description={errorMessage(status.error)} className="py-8" />
        ) : !s || s.total === 0 ? (
          <EmptyState icon={<Users className="h-8 w-8" />} title="No employees yet" description="Acknowledgements are tracked for every working employee." className="py-8" />
        ) : (
          <div className="space-y-4">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between text-sm">
                <span><b className="text-lg tabular-nums">{s.acknowledged}</b> <span className="text-slate-500">of {s.total} acknowledged</span></span>
                <span className="font-medium tabular-nums text-slate-700">{s.acknowledged_pct}%</span>
              </div>
              <ProgressBar pct={s.acknowledged_pct} />
            </div>
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'pending', label: 'Pending', count: s.pending }, { value: 'acknowledged', label: 'Acknowledged', count: s.acknowledged }]} />
            {tab === 'pending' ? (
              <PeopleTable key="pending" rows={s.pending_by.map((r) => ({ employee: r.employee, at: null }))} emptyTitle="Everyone has acknowledged" emptyDescription={`All working employees have acknowledged v${s.version}.`} />
            ) : (
              <PeopleTable key="acknowledged" rows={s.acknowledged_by.map((r) => ({ employee: r.employee, at: r.acknowledged_at }))} timeLabel="Acknowledged" emptyTitle="No acknowledgements yet" emptyDescription={`Nobody has acknowledged v${s.version} yet.`} />
            )}
          </div>
        )}
      </CardBody>
      <ConfirmDialog open={confirmOpen} onClose={() => setConfirmOpen(false)} onConfirm={onRemind} loading={remind.isPending}
        title="Send reminders?" confirmLabel="Send reminders"
        description={`Everyone who has not acknowledged v${policy.version} (${s?.pending ?? 0} pending) gets an in-app notification and an email.`} />
    </Card>
  )
}
