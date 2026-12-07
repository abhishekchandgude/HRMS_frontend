import { Paperclip } from 'lucide-react'
import * as React from 'react'

import { openPrivateFile } from '@/lib/files'
import { cn } from '@/lib/utils'

/** A link-styled button that opens a private file through the authenticated API. */
export function PrivateFileLink({
  url,
  name,
  children,
  className,
  icon = true,
  title,
}: {
  url: string
  name?: string | null
  children?: React.ReactNode
  className?: string
  icon?: boolean
  title?: string
}) {
  const [busy, setBusy] = React.useState(false)
  const open = async (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (busy) return
    setBusy(true)
    try {
      await openPrivateFile(url, name)
    } finally {
      setBusy(false)
    }
  }
  return (
    <button
      type="button"
      onClick={open}
      disabled={busy}
      title={title ?? name ?? undefined}
      className={cn('inline-flex min-w-0 items-center gap-1 text-left text-primary-600 hover:underline disabled:opacity-60', className)}
    >
      {icon && <Paperclip className="h-3.5 w-3.5 shrink-0" />}
      {children ?? <span className="truncate">{name || 'Open file'}</span>}
    </button>
  )
}
