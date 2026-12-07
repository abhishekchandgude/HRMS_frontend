/* Static description of every inbox section (labels, icons, module links). Non-component helpers live here
 * so the component files only export components. */
import { CalendarClock, CalendarDays, ClipboardCheck, Coins, Sunrise, DoorOpen, FileText, type LucideIcon, MessageSquareText, Package, Receipt, Timer } from 'lucide-react'

import type { InboxKind } from '@/api/approvals'

export interface InboxMeta {
  /** Card title / tile label. */
  title: string
  /** Short label for tabs. */
  tab: string
  icon: LucideIcon
  /** Module page where the full queue (and anything needing more input) lives. */
  link: string
  linkLabel: string
  empty: string
  /** To-dos are things I owe, not decisions; shown after the approvals and kept visually secondary. */
  todo?: boolean
}

export const INBOX_META: Record<InboxKind, InboxMeta> = {
  leave: { title: 'Leave requests', tab: 'Leave', icon: CalendarDays, link: '/leave/approvals', linkLabel: 'All leave approvals', empty: 'No leave requests waiting.' },
  compoff: { title: 'Comp-off claims', tab: 'Comp-off', icon: Sunrise, link: '/leave/approvals', linkLabel: 'Leave approvals', empty: 'No comp-off claims waiting.' },
  encashment: { title: 'Leave encashment', tab: 'Encashment', icon: Coins, link: '/leave/approvals', linkLabel: 'Leave approvals', empty: 'No encashment requests waiting.' },
  regularization: { title: 'Attendance regularizations', tab: 'Regularizations', icon: CalendarClock, link: '/attendance/regularizations', linkLabel: 'All requests', empty: 'No regularizations waiting.' },
  overtime: { title: 'Overtime', tab: 'Overtime', icon: Timer, link: '/attendance/overtime', linkLabel: 'All overtime', empty: 'No overtime waiting for approval.' },
  expense: { title: 'Expense claims', tab: 'Expenses', icon: Receipt, link: '/expenses/approvals', linkLabel: 'Expense approvals', empty: 'No expense claims waiting for you.' },
  resignation: { title: 'Resignations', tab: 'Resignations', icon: DoorOpen, link: '/lifecycle/exits', linkLabel: 'Exits', empty: 'No resignations waiting for a decision.' },
  asset: { title: 'Asset requests', tab: 'Assets', icon: Package, link: '/assets/requests', linkLabel: 'All asset requests', empty: 'No asset requests waiting.' },
  letter: { title: 'Letter requests', tab: 'Letters', icon: FileText, link: '/helpdesk/letters', linkLabel: 'All letter requests', empty: 'No letter requests waiting.' },
  review: { title: 'Manager reviews to write', tab: 'Reviews', icon: ClipboardCheck, link: '/performance/reviews', linkLabel: 'Reviews', empty: 'No reviews waiting for you.', todo: true },
  interview: { title: 'Interview feedback you owe', tab: 'Interviews', icon: MessageSquareText, link: '/recruitment/interviews', linkLabel: 'My interviews', empty: 'No interview feedback outstanding.', todo: true },
}

export const APPROVAL_KINDS: InboxKind[] = ['leave', 'compoff', 'encashment', 'regularization', 'overtime', 'expense', 'resignation', 'asset', 'letter']
export const TODO_KINDS: InboxKind[] = ['review', 'interview']

/** Value of the `?type=` filter: one approval type, all approvals, or the to-do group. */
export type InboxFilter = 'all' | 'todo' | Exclude<InboxKind, 'review' | 'interview'>

export function parseFilter(raw: string | null): InboxFilter {
  if (raw === 'todo') return 'todo'
  return raw && (APPROVAL_KINDS as string[]).includes(raw) ? (raw as InboxFilter) : 'all'
}

/** Short "first N of M" note for capped lists. */
export function cappedNote(shown: number, total: number) {
  return total > shown ? `Showing ${shown} of ${total}.` : null
}
