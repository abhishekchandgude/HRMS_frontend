import { ArrowLeft, Lock, MessageSquare, Send } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import {
  type Ticket,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
  type TicketUpdate,
  useAddComment,
  useCloseTicket,
  useRateTicket,
  useTicket,
  useTicketAssignees,
  useTicketCategories,
  useTicketComments,
  useUpdateTicket,
} from '@/api/helpdesk'
import { useCan } from '@/app/guards'
import { PrivateFileLink } from '@/components/PrivateFileLink'
import { Alert, Avatar, Badge, Button, Card, CardBody, CardHeader, Checkbox, ConfirmDialog, DL, EmptyState, FormField, PageHeader, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDateTime, fmtRelative } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeeCell, PriorityBadge, StarInput, Stars, TicketStatusBadge } from './components/shared'
import { describeError, formErrors, HELPDESK_BASE, priorityLabel, ticketStatusLabel } from './utils'

export function TicketDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const ticket = useTicket(id)
  const close = useCloseTicket(id)
  const [confirmClose, setConfirmClose] = React.useState(false)

  if (ticket.isPending) return <DetailSkeleton />
  if (ticket.isError || !ticket.data) {
    return (
      <Card>
        <EmptyState icon={<MessageSquare className="h-8 w-8" />} title="Ticket not found" description="It may not exist, or you may not have access to it." action={<Button variant="secondary" onClick={() => navigate(HELPDESK_BASE)}><ArrowLeft className="h-4 w-4" /> Back to tickets</Button>} />
      </Card>
    )
  }

  const t = ticket.data
  // Non-staff can only ever load their own tickets; staff may also have raised this one themselves.
  const isOwner = !isStaff || (!!employeeId && t.employee === employeeId)
  const done = t.status === 'resolved' || t.status === 'closed'

  const doClose = async () => {
    try {
      await close.mutateAsync()
      toast.success(`Ticket ${t.code} closed`)
      setConfirmClose(false)
    } catch (err) {
      toast.error('Could not close the ticket', describeError(err))
    }
  }

  return (
    <div>
      <PageHeader
        breadcrumb={<><Link to={HELPDESK_BASE} className="hover:text-slate-700 hover:underline">Helpdesk</Link> <span className="text-slate-300">/</span> <span className="font-mono">{t.code}</span></>}
        title={t.subject}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <TicketStatusBadge status={t.status} />
            <PriorityBadge priority={t.priority} />
            {t.category_name && <Badge>{t.category_name}</Badge>}
            <span className="text-slate-500">Raised {fmtRelative(t.created_at)}{isStaff && !isOwner ? ` by ${t.employee_detail.full_name}` : ''}</span>
          </span>
        }
        actions={<>
          <Button variant="secondary" onClick={() => navigate(HELPDESK_BASE)}><ArrowLeft className="h-4 w-4" /> All tickets</Button>
          {isOwner && t.status !== 'closed' && <Button variant="secondary" onClick={() => setConfirmClose(true)}>Close ticket</Button>}
        </>}
      />

      {isOwner && t.status === 'resolved' && (
        <Alert kind="success" className="mb-4">HR marked this ticket as resolved. If your issue is sorted, rate the help you got or close the ticket. Still need help? Reply below and the ticket reopens.</Alert>
      )}
      {isOwner && t.status === 'waiting_on_employee' && (
        <Alert kind="warning" className="mb-4">HR is waiting for your reply before they can continue.</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Thread ticket={t} isOwner={isOwner} />
        <div className="space-y-4 self-start">
          {isStaff && <TriageCard t={t} />}
          <DetailsCard t={t} isStaff={isStaff} />
          {(!!t.rating || (isOwner && done)) && <RatingCard t={t} canRate={isOwner && done} />}
        </div>
      </div>

      <ConfirmDialog open={confirmClose} onClose={() => setConfirmClose(false)} onConfirm={doClose} loading={close.isPending} confirmLabel="Close ticket"
        title={`Close ticket ${t.code}?`}
        description={isStaff ? 'The ticket will be marked closed.' : 'Close this ticket if you no longer need help. You will not be able to reply afterwards; raise a new ticket if something else comes up.'} />
    </div>
  )
}

function DetailSkeleton() {
  return (
    <div>
      <Skeleton className="mb-2 h-4 w-40" />
      <Skeleton className="mb-6 h-8 w-96 max-w-full" />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Skeleton className="h-96" />
        <Skeleton className="h-72" />
      </div>
    </div>
  )
}

/* ====================================================================== conversation */
function Message({ author, time, staff, internal, mine, children }: { author: string; time: string; staff?: boolean; internal?: boolean; mine?: boolean; children: React.ReactNode }) {
  return (
    <div className={cn('flex gap-3', mine && 'flex-row-reverse')}>
      <Avatar name={author} size="sm" className="mt-5" />
      <div className={cn('flex min-w-0 max-w-[85%] flex-col', mine ? 'items-end' : 'items-start')}>
        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="font-medium text-slate-700">{author}</span>
          {staff && <Badge color="bg-primary-50 text-primary-700">HR</Badge>}
          {internal && <Badge color="bg-amber-100 text-amber-800"><Lock className="mr-1 h-3 w-3" />Internal note</Badge>}
          <span title={fmtDateTime(time)}>{fmtRelative(time)}</span>
        </div>
        <div className={cn(
          'whitespace-pre-wrap break-words rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed text-slate-800',
          internal ? 'border-amber-200 bg-amber-50' : staff ? 'border-primary-100 bg-primary-50/60' : 'border-slate-200 bg-white',
        )}>
          {children}
        </div>
      </div>
    </div>
  )
}

function Thread({ ticket: t, isOwner }: { ticket: Ticket; isOwner: boolean }) {
  const { isStaff } = useCan()
  const userId = useAuthStore((s) => s.user?.id)
  const employeeId = useAuthStore((s) => s.employeeId)
  const comments = useTicketComments(t.id)
  const add = useAddComment(t.id)
  const [body, setBody] = React.useState('')
  const [internal, setInternal] = React.useState(false)
  const scroller = React.useRef<HTMLDivElement>(null)
  const count = comments.data?.length ?? 0
  const bodyError = formErrors(add.error).body

  React.useEffect(() => {
    const el = scroller.current
    if (el) el.scrollTop = el.scrollHeight
  }, [count])

  const canReply = isStaff || t.status !== 'closed'
  const send = async () => {
    const text = body.trim()
    if (!text || add.isPending) return
    try {
      await add.mutateAsync(isStaff ? { body: text, is_internal: internal } : { body: text })
      toast.success(internal && isStaff ? 'Internal note added' : 'Reply sent')
      setBody('')
      add.reset()
    } catch (err) {
      if (!formErrors(err).body) toast.error('Could not send', describeError(err))
    }
  }

  const ownerHint = isOwner && !(isStaff && internal)
    ? t.status === 'resolved' ? 'Replying will reopen this ticket.'
      : t.status === 'waiting_on_employee' ? 'Your reply moves the ticket back to HR.'
      : null
    : null

  return (
    <Card className="flex min-w-0 flex-col">
      <CardHeader title="Conversation" description={count ? `${count} repl${count === 1 ? 'y' : 'ies'}` : 'No replies yet'} />
      <div ref={scroller} className="max-h-[620px] space-y-5 overflow-y-auto bg-slate-50/60 px-5 py-5">
        <Message author={t.employee_detail.full_name} time={t.created_at} mine={!!employeeId && t.employee === employeeId}>
          {t.description}
          {t.attachment && (
            <PrivateFileLink url={t.attachment} name={t.attachment_name} className="mt-3 flex w-fit gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-primary-700 hover:bg-slate-100 hover:no-underline" />
          )}
        </Message>
        {comments.isPending ? (
          <div className="space-y-3"><Skeleton className="h-16 w-2/3" /><Skeleton className="ml-auto h-16 w-2/3" /></div>
        ) : comments.isError ? (
          <Alert kind="error">Could not load the conversation. {describeError(comments.error)}</Alert>
        ) : (
          comments.data?.map((c) => (
            <Message key={c.id} author={c.author_name ?? 'Former user'} time={c.created_at} staff={c.is_staff_reply} internal={c.is_internal} mine={!!userId && c.author === userId}>
              {c.body}
            </Message>
          ))
        )}
        {!comments.isPending && !count && (
          <p className="text-center text-xs text-slate-400">{isStaff ? 'Reply to the employee, or add an internal note for the HR team.' : 'HR will reply here. You will get a notification when they do.'}</p>
        )}
      </div>

      <div className="border-t border-slate-100 p-4">
        {!canReply ? (
          <Alert kind="info">This ticket is closed. Raise a new ticket if you need more help.</Alert>
        ) : (
          <>
            <Textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                  e.preventDefault()
                  send()
                }
              }}
              rows={3}
              placeholder={isStaff && internal ? 'Internal note: only HR and admins can see this…' : 'Write a reply…'}
              className={cn(isStaff && internal && 'border-amber-300 bg-amber-50/60')}
              aria-invalid={!!bodyError || undefined}
              aria-label="Reply"
            />
            {bodyError && <p className="mt-1 text-xs text-rose-600">{bodyError}</p>}
            {ownerHint && <p className="mt-1 text-xs text-slate-500">{ownerHint}</p>}
            {isStaff && t.status === 'closed' && <p className="mt-1 text-xs text-slate-500">This ticket is closed; the employee cannot reply to it.</p>}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              {isStaff ? (
                <Checkbox label="Internal note (hidden from the employee)" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
              ) : (
                <span className="text-xs text-slate-400">Ctrl + Enter to send</span>
              )}
              <Button onClick={send} loading={add.isPending} disabled={!body.trim()} variant={isStaff && internal ? 'secondary' : 'primary'}>
                {isStaff && internal ? <Lock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                {isStaff && internal ? 'Add note' : 'Send reply'}
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  )
}

/* ====================================================================== side panel */
function TriageCard({ t }: { t: Ticket }) {
  const userId = useAuthStore((s) => s.user?.id ?? '')
  const update = useUpdateTicket(t.id)
  const assignees = useTicketAssignees()
  const categories = useTicketCategories()
  const [pending, setPending] = React.useState<keyof TicketUpdate | null>(null)

  const change = async (field: keyof TicketUpdate, body: TicketUpdate, message: string) => {
    setPending(field)
    try {
      await update.mutateAsync(body)
      toast.success(message)
    } catch (err) {
      toast.error('Could not update the ticket', describeError(err))
    } finally {
      setPending(null)
    }
  }

  const staff = assignees.data ?? []
  const assigneeMissing = !!t.assignee && !staff.some((u) => u.id === t.assignee)
  const cats = (categories.data ?? []).filter((c) => c.is_active || c.id === t.category)
  const busy = update.isPending

  return (
    <Card>
      <CardHeader title="Triage" description="Status and assignment changes notify the people involved." />
      <CardBody className="space-y-3">
        <FormField label="Status">
          <Select value={t.status} disabled={busy} aria-busy={pending === 'status'}
            onChange={(e) => { const s = e.target.value as TicketStatus; change('status', { status: s }, `Status changed to ${ticketStatusLabel(s).toLowerCase()}`) }}>
            {TICKET_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </FormField>
        <FormField label="Assignee">
          <Select value={t.assignee ?? ''} disabled={busy || assignees.isPending} aria-busy={pending === 'assignee'}
            onChange={(e) => {
              const v = e.target.value || null
              const name = staff.find((u) => u.id === v)?.full_name
              change('assignee', { assignee: v }, v ? `Assigned to ${v === userId ? 'you' : name ?? 'the selected user'}` : 'Ticket unassigned')
            }}>
            <option value="">Unassigned</option>
            {staff.map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}{u.id === userId ? ' (you)' : ''}</option>)}
            {assigneeMissing && <option value={t.assignee ?? ''}>{t.assignee_name ?? 'Former staff member'}</option>}
          </Select>
          {t.assignee !== userId && (
            <Button variant="link" size="sm" className="text-xs" disabled={busy}
              onClick={() => change('assignee', t.status === 'open' ? { assignee: userId, status: 'in_progress' } : { assignee: userId }, t.status === 'open' ? 'Assigned to you and moved to in progress' : 'Assigned to you')}>
              {t.status === 'open' ? 'Assign to me and start' : 'Assign to me'}
            </Button>
          )}
        </FormField>
        <FormField label="Priority">
          <Select value={t.priority} disabled={busy} aria-busy={pending === 'priority'}
            onChange={(e) => { const p = e.target.value as TicketPriority; change('priority', { priority: p }, `Priority set to ${priorityLabel(p).toLowerCase()}`) }}>
            {TICKET_PRIORITIES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </Select>
        </FormField>
        <FormField label="Category">
          <Select value={t.category ?? ''} disabled={busy || categories.isPending} aria-busy={pending === 'category'}
            onChange={(e) => change('category', { category: e.target.value || null }, 'Category updated')}>
            <option value="">No category</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}{c.is_active ? '' : ' (inactive)'}</option>)}
          </Select>
        </FormField>
      </CardBody>
    </Card>
  )
}

function DetailsCard({ t, isStaff }: { t: Ticket; isStaff: boolean }) {
  const items: { label: string; value: React.ReactNode }[] = [
    { label: 'Raised by', value: <EmployeeCell e={t.employee_detail} /> },
    ...(!isStaff
      ? [
          { label: 'Category', value: t.category_name ?? '—' },
          { label: 'Handled by', value: t.assignee_name ?? 'HR team' },
        ]
      : []),
    { label: 'Raised on', value: fmtDateTime(t.created_at) },
    { label: 'Last activity', value: t.last_activity_at ? fmtDateTime(t.last_activity_at) : '—' },
    ...(t.resolved_at ? [{ label: 'Resolved on', value: fmtDateTime(t.resolved_at) }] : []),
    ...(t.closed_at ? [{ label: 'Closed on', value: fmtDateTime(t.closed_at) }] : []),
    ...(t.attachment
      ? [{ label: 'Attachment', value: <PrivateFileLink url={t.attachment} name={t.attachment_name} className="max-w-full" /> }]
      : []),
  ]
  return (
    <Card>
      <CardHeader title="Details" description={<span className="font-mono">{t.code}</span>} />
      <CardBody><DL cols={1} items={items} /></CardBody>
    </Card>
  )
}

function RatingCard({ t, canRate }: { t: Ticket; canRate: boolean }) {
  const rate = useRateTicket(t.id)
  const [editing, setEditing] = React.useState(!t.rating)
  const [rating, setRating] = React.useState(t.rating ?? 0)
  const [comment, setComment] = React.useState(t.rating_comment ?? '')
  const errs = formErrors(rate.error)

  const submit = async () => {
    if (!rating) return
    try {
      await rate.mutateAsync({ rating, comment: comment.trim() })
      toast.success('Thanks for your feedback')
      setEditing(false)
    } catch (err) {
      const fe = formErrors(err)
      if (!fe.rating && !fe.comment) toast.error('Could not save your rating', describeError(err))
    }
  }

  if (canRate && editing) {
    return (
      <Card>
        <CardHeader title={t.rating ? 'Update your rating' : 'How did we do?'} description="Your rating helps HR improve." />
        <CardBody className="space-y-3">
          <StarInput value={rating} onChange={setRating} />
          {errs.rating && <p className="text-xs text-rose-600">{errs.rating}</p>}
          <FormField label="Comment" error={errs.comment}>
            <Textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} placeholder="Optional: what went well, what could be better?" />
          </FormField>
          <div className="flex justify-end gap-2">
            {t.rating && <Button variant="ghost" size="sm" onClick={() => { setEditing(false); setRating(t.rating ?? 0); setComment(t.rating_comment) }}>Cancel</Button>}
            <Button size="sm" onClick={submit} loading={rate.isPending} disabled={!rating}>Submit rating</Button>
          </div>
        </CardBody>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader title="Employee rating" action={canRate ? <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>Change</Button> : undefined} />
      <CardBody>
        {t.rating ? (
          <>
            <Stars value={t.rating} />
            {t.rating_comment ? <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">“{t.rating_comment}”</p> : <p className="mt-2 text-xs text-slate-400">No comment left.</p>}
          </>
        ) : (
          <p className="text-sm text-slate-500">Not rated yet.</p>
        )}
      </CardBody>
    </Card>
  )
}
