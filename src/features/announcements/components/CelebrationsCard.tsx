import { Cake, PartyPopper, Trophy } from 'lucide-react'

import { useCelebrations } from '@/api/announcements'
import { Avatar, Card, CardBody, CardHeader, EmptyState, Skeleton } from '@/components/ui'
import { cn } from '@/lib/utils'

import { monthShort, ordinal, whenLabel } from '../utils'

const DAYS = 30
const MAX = 8

/** Upcoming birthdays (day + month only) and work anniversaries. */
export function CelebrationsCard() {
  const q = useCelebrations(DAYS)
  const rows = q.data ?? []

  return (
    <Card>
      <CardHeader title="Celebrations" description={`Birthdays and work anniversaries in the next ${DAYS} days`} />
      <CardBody className="p-0">
        {q.isPending ? (
          <div className="space-y-3 p-5">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10" />)}</div>
        ) : q.isError || !rows.length ? (
          <EmptyState icon={<PartyPopper className="h-7 w-7" />} title={q.isError ? 'Could not load celebrations' : 'Nothing coming up'} description={q.isError ? undefined : 'Birthdays and anniversaries will show here.'} className="py-8" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.slice(0, MAX).map((c) => {
              const birthday = c.type === 'birthday'
              const today = c.days_until === 0
              return (
                <li key={`${c.type}-${c.employee.id}`} className={cn('flex items-center gap-3 px-5 py-3', today && 'bg-amber-50/60')}>
                  <div className="relative">
                    <Avatar name={c.employee.full_name} src={c.employee.avatar} size="sm" />
                    <span className={cn('absolute -bottom-1 -right-1 rounded-full p-0.5 ring-2 ring-white', birthday ? 'bg-pink-500' : 'bg-amber-500')}>
                      {birthday ? <Cake className="h-2.5 w-2.5 text-white" /> : <Trophy className="h-2.5 w-2.5 text-white" />}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{c.employee.full_name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {birthday ? 'Birthday' : `${ordinal(c.years ?? 0)} work anniversary`}
                      {c.employee.department_name ? ` · ${c.employee.department_name}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={cn('text-xs font-medium', today ? 'text-amber-700' : 'text-slate-700')}>{whenLabel(c.days_until)}</p>
                    <p className="text-[11px] text-slate-500">{c.day} {monthShort(c.month)}</p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {rows.length > MAX && <p className="border-t border-slate-100 px-5 py-2 text-xs text-slate-500">and {rows.length - MAX} more in the next {DAYS} days</p>}
      </CardBody>
    </Card>
  )
}
