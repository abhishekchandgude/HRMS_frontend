import { useMutation } from '@tanstack/react-query'
import { Bot, MessageSquare, RotateCcw, Send, Sparkles, X } from 'lucide-react'
import * as React from 'react'
import { useLocation, useNavigate } from 'react-router'

import { type ChatTurn, sendChat, useAssistantStatus } from '@/api/assistant'
import { errorMessage } from '@/api/client'
import { Avatar } from '@/components/ui'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { Markdown } from './Markdown'

interface Msg extends ChatTurn {
  id: number
  error?: boolean
}

/* Conversation lives in sessionStorage, keyed by tenant + user so switching organisation
   or account never shows another context's chat. */
function storageKey(tenantId: string, userId: string) {
  return `hrms-assistant:${tenantId}:${userId}`
}

function load(key: string): Msg[] {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as Msg[]) : []
  } catch {
    return []
  }
}

export function AssistantWidget() {
  const tenant = useAuthStore((s) => s.tenant)
  const user = useAuthStore((s) => s.user)
  const { data: status } = useAssistantStatus()
  // Remember the route the panel was opened on: on small screens it closes when the route
  // changes so it never hides the page; on larger screens it stays open while navigating.
  const [openedOn, setOpenedOn] = React.useState<string | null>(null)
  const location = useLocation()
  const open = openedOn !== null && (openedOn === location.pathname || window.innerWidth >= 640)
  const setOpen = (next: boolean) => setOpenedOn(next ? location.pathname : null)

  if (!tenant || !user || !status?.enabled) return null
  const key = storageKey(tenant.tenant_id, user.id)

  return (
    <>
      {open && (
        <ChatPanel
          key={key}
          storage={key}
          suggestions={status.suggestions}
          tenantName={tenant.name}
          userName={user.full_name}
          avatar={user.avatar}
          onClose={() => setOpen(false)}
        />
      )}
      <button
        onClick={() => setOpen(!open)}
        data-tour="assistant"
        aria-label={open ? 'Close assistant' : 'Open HR assistant'}
        className={cn(
          'fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full shadow-lg transition-colors',
          open ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-primary-600 text-white hover:bg-primary-700',
        )}
      >
        {open ? <X className="h-5 w-5" /> : <MessageSquare className="h-5 w-5" />}
      </button>
    </>
  )
}

function ChatPanel({
  storage,
  suggestions,
  tenantName,
  userName,
  avatar,
  onClose,
}: {
  storage: string
  suggestions: string[]
  tenantName: string
  userName: string
  avatar: string | null
  onClose: () => void
}) {
  const [messages, setMessages] = React.useState<Msg[]>(() => load(storage))
  const [input, setInput] = React.useState('')
  const listRef = React.useRef<HTMLDivElement>(null)
  const inputRef = React.useRef<HTMLTextAreaElement>(null)
  const navigate = useNavigate()

  React.useEffect(() => {
    sessionStorage.setItem(storage, JSON.stringify(messages.filter((m) => !m.error).slice(-40)))
  }, [messages, storage])

  const send = useMutation({
    mutationFn: ({ text, history }: { text: string; history: ChatTurn[] }) => sendChat(text, history),
    onSuccess: (res) => setMessages((m) => [...m, { id: Date.now(), role: 'assistant', content: res.reply }]),
    onError: (err) =>
      setMessages((m) => [...m, { id: Date.now(), role: 'assistant', content: errorMessage(err, 'The assistant could not answer right now.'), error: true }]),
  })

  React.useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, send.isPending])

  React.useEffect(() => inputRef.current?.focus(), [])

  const submit = (text: string) => {
    const t = text.trim()
    if (!t || send.isPending) return
    const history: ChatTurn[] = messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content }))
    setMessages((m) => [...m, { id: Date.now(), role: 'user', content: t }])
    setInput('')
    send.mutate({ text: t, history })
  }

  const reset = () => {
    setMessages([])
    sessionStorage.removeItem(storage)
    inputRef.current?.focus()
  }

  // Internal links inside answers navigate within the SPA instead of reloading.
  const onClickCapture = (e: React.MouseEvent) => {
    const a = (e.target as HTMLElement).closest('a')
    if (a && a.getAttribute('href')?.startsWith('/')) {
      e.preventDefault()
      navigate(a.getAttribute('href')!)
    }
  }

  return (
    <div
      role="dialog"
      aria-label="HR assistant"
      className="fixed inset-x-3 bottom-20 z-40 flex h-[min(80vh,600px)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl animate-fade-in sm:inset-x-auto sm:right-5 sm:w-[380px]"
    >
      <div className="flex items-center gap-3 border-b border-slate-100 bg-sidebar px-4 py-3 text-white">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600"><Sparkles className="h-4 w-4" /></div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-tight">HR Assistant</p>
          <p className="truncate text-[11px] text-slate-300">{tenantName} · answers only from your own data</p>
        </div>
        <button onClick={reset} className="rounded p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white" aria-label="New conversation" title="New conversation"><RotateCcw className="h-4 w-4" /></button>
        <button onClick={onClose} className="rounded p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white sm:hidden" aria-label="Close"><X className="h-4 w-4" /></button>
      </div>

      <div ref={listRef} onClickCapture={onClickCapture} className="flex-1 space-y-3 overflow-y-auto scrollbar-thin bg-slate-50 px-3 py-3 text-sm">
        {messages.length === 0 && (
          <div className="pt-2">
            <div className="flex items-start gap-2">
              <BotAvatar />
              <div className="rounded-2xl rounded-tl-sm bg-white px-3 py-2 shadow-sm border border-slate-100">
                Hi {userName.split(' ')[0]}! Ask me about your leave, attendance, holidays, your team, or how anything in the portal works.
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5 pl-9">
              {suggestions.map((s) => (
                <button key={s} onClick={() => submit(s)} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-700 hover:border-primary-300 hover:text-primary-700">
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m) => (
          <div key={m.id} className={cn('flex items-start gap-2', m.role === 'user' && 'flex-row-reverse')}>
            {m.role === 'user' ? <Avatar name={userName} src={avatar} size="sm" /> : <BotAvatar />}
            <div
              className={cn(
                'max-w-[85%] rounded-2xl px-3 py-2 shadow-sm',
                m.role === 'user'
                  ? 'rounded-tr-sm bg-primary-600 text-white whitespace-pre-wrap break-words'
                  : m.error
                    ? 'rounded-tl-sm border border-rose-200 bg-rose-50 text-rose-800'
                    : 'rounded-tl-sm border border-slate-100 bg-white text-slate-800',
              )}
            >
              {m.role === 'user' ? m.content : <Markdown text={m.content} />}
            </div>
          </div>
        ))}
        {send.isPending && (
          <div className="flex items-start gap-2">
            <BotAvatar />
            <div className="rounded-2xl rounded-tl-sm border border-slate-100 bg-white px-3 py-2.5 shadow-sm">
              <span className="inline-flex gap-1 align-middle">
                <Dot delay="0ms" /><Dot delay="150ms" /><Dot delay="300ms" />
              </span>
            </div>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => { e.preventDefault(); submit(input) }}
        className="flex items-end gap-2 border-t border-slate-100 bg-white px-3 py-2.5"
      >
        <textarea
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(input) }
          }}
          rows={1}
          maxLength={4000}
          placeholder="Ask about leave, attendance, policies…"
          className="max-h-28 min-h-[38px] flex-1 resize-none rounded-md border border-slate-300 px-3 py-2 text-sm placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500"
        />
        <button
          type="submit"
          disabled={!input.trim() || send.isPending}
          aria-label="Send"
          className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-md bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
      <p className="bg-white px-3 pb-2 text-center text-[10px] text-slate-400">AI answers can be wrong. Check the relevant page before acting on them.</p>
    </div>
  )
}

function BotAvatar() {
  return (
    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-700">
      <Bot className="h-4 w-4" />
    </div>
  )
}

function Dot({ delay }: { delay: string }) {
  return <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400" style={{ animationDelay: delay }} />
}
