/* What each notification kind looks like, plus the date helpers the notification list uses. */
import { Bell, Briefcase, CalendarDays, Clock, DoorOpen, Laptop, LifeBuoy, type LucideIcon, Megaphone, Receipt, ShieldCheck, Target, UserRound, Wallet } from 'lucide-react'
import { format, isThisYear, isToday, isYesterday, parseISO, startOfDay, subDays } from 'date-fns'

import type { Notification, NotificationKind } from '@/api/types'
import { fmtRelative } from '@/lib/utils'

export const NOTIFICATION_KINDS: Record<NotificationKind, { label: string; icon: LucideIcon; tint: string }> = {
  leave: { label: 'Leave', icon: CalendarDays, tint: 'bg-sky-50 text-sky-600 ring-sky-100' },
  attendance: { label: 'Attendance', icon: Clock, tint: 'bg-emerald-50 text-emerald-600 ring-emerald-100' },
  employee: { label: 'Employee', icon: UserRound, tint: 'bg-indigo-50 text-indigo-600 ring-indigo-100' },
  payroll: { label: 'Payroll', icon: Wallet, tint: 'bg-teal-50 text-teal-600 ring-teal-100' },
  expense: { label: 'Expense', icon: Receipt, tint: 'bg-amber-50 text-amber-600 ring-amber-100' },
  helpdesk: { label: 'Helpdesk', icon: LifeBuoy, tint: 'bg-orange-50 text-orange-600 ring-orange-100' },
  announcement: { label: 'Announcement', icon: Megaphone, tint: 'bg-violet-50 text-violet-600 ring-violet-100' },
  performance: { label: 'Performance', icon: Target, tint: 'bg-fuchsia-50 text-fuchsia-600 ring-fuchsia-100' },
  recruitment: { label: 'Recruitment', icon: Briefcase, tint: 'bg-cyan-50 text-cyan-600 ring-cyan-100' },
  lifecycle: { label: 'Onboarding & exit', icon: DoorOpen, tint: 'bg-blue-50 text-blue-600 ring-blue-100' },
  asset: { label: 'Asset', icon: Laptop, tint: 'bg-slate-100 text-slate-600 ring-slate-200' },
  security: { label: 'Security', icon: ShieldCheck, tint: 'bg-rose-50 text-rose-600 ring-rose-100' },
  system: { label: 'System', icon: Bell, tint: 'bg-slate-100 text-slate-600 ring-slate-200' },
}

export const kindMeta = (kind: string) => NOTIFICATION_KINDS[kind as NotificationKind] ?? NOTIFICATION_KINDS.system

/** "2 hours ago" for today, "Yesterday, 14:05" / "3 Dec, 09:30" / "3 Dec 2025" further back. */
export function notificationTime(iso: string) {
  const d = parseISO(iso)
  if (isToday(d)) return fmtRelative(iso)
  if (isYesterday(d)) return `Yesterday, ${format(d, 'HH:mm')}`
  return isThisYear(d) ? format(d, 'd MMM, HH:mm') : format(d, 'd MMM yyyy')
}

/** Buckets for the page's date headings, newest first. */
export function groupByDay(items: Notification[]) {
  const weekAgo = startOfDay(subDays(new Date(), 6))
  const groups: { label: string; items: Notification[] }[] = []
  for (const n of items) {
    const d = parseISO(n.created_at)
    const label = isToday(d) ? 'Today' : isYesterday(d) ? 'Yesterday' : d >= weekAgo ? 'Earlier this week' : 'Older'
    const last = groups[groups.length - 1]
    if (last?.label === label) last.items.push(n)
    else groups.push({ label, items: [n] })
  }
  return groups
}
