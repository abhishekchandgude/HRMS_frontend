/* The notification row shared by the header bell menu and the Notifications page. */
import { Check, ChevronRight } from 'lucide-react'
import { format, parseISO } from 'date-fns'

import type { Notification } from '@/api/types'
import { cn } from '@/lib/utils'

import { kindMeta, notificationTime } from './kinds'

export function NotificationIcon({ kind, size = 'md' }: { kind: string; size?: 'sm' | 'md' }) {
  const { icon: Icon, tint } = kindMeta(kind)
  return (
    <span className={cn('flex shrink-0 items-center justify-center rounded-lg ring-1 ring-inset', tint, size === 'sm' ? 'h-8 w-8' : 'h-9 w-9')} aria-hidden>
      <Icon className={size === 'sm' ? 'h-4 w-4' : 'h-[18px] w-[18px]'} />
    </span>
  )
}

export function NotificationRow({
  n,
  onOpen,
  onMarkRead,
  compact,
}: {
  n: Notification
  onOpen: (n: Notification) => void
  onMarkRead?: (n: Notification) => void
  compact?: boolean
}) {
  const meta = kindMeta(n.kind)
  return (
    <div className={cn('group relative flex items-start gap-3 transition-colors hover:bg-slate-50', compact ? 'px-4 py-3' : 'px-5 py-4', !n.is_read && 'bg-primary-50/30')}>
      {!n.is_read && <span className="absolute left-0 top-0 bottom-0 w-0.5 bg-primary-500" aria-hidden />}
      <NotificationIcon kind={n.kind} size={compact ? 'sm' : 'md'} />
      <button onClick={() => onOpen(n)} className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-primary-500/40 after:absolute after:inset-0 after:content-['']">
        <div className="flex items-baseline justify-between gap-3">
          <p className={cn('truncate text-sm', n.is_read ? 'text-slate-700' : 'font-semibold text-slate-900')}>{n.title}</p>
          <time dateTime={n.created_at} title={format(parseISO(n.created_at), 'dd MMM yyyy, HH:mm')} className="shrink-0 text-xs text-slate-400 tabular-nums">
            {notificationTime(n.created_at)}
          </time>
        </div>
        {n.body && <p className={cn('mt-0.5 text-[13px] leading-5 text-slate-500', compact ? 'line-clamp-2' : 'line-clamp-3')}>{n.body}</p>}
        {!compact && (
          <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
            <span className="font-medium text-slate-500">{meta.label}</span>
            {!n.is_read && <><span aria-hidden>·</span><span className="font-medium text-primary-600">New</span></>}
          </p>
        )}
      </button>
      {!compact && (
        <div className="relative z-10 flex shrink-0 items-center gap-1 self-center">
          {onMarkRead && !n.is_read && (
            <button
              onClick={() => onMarkRead(n)}
              className="rounded-md p-1.5 text-slate-400 opacity-0 transition hover:bg-white hover:text-primary-600 hover:ring-1 hover:ring-slate-200 focus:opacity-100 group-hover:opacity-100"
              aria-label="Mark as read"
              title="Mark as read"
            >
              <Check className="h-4 w-4" />
            </button>
          )}
          {n.link && <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-slate-400" aria-hidden />}
        </div>
      )}
    </div>
  )
}
