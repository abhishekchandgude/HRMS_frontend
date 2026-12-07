import { ArrowRight, MessageSquareHeart, Send, Sparkles, ThumbsUp, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useSearchParams } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import { useEmployeesLite } from '@/api/leave'
import { type Feedback, FEEDBACK_KINDS, FEEDBACK_VISIBILITIES, type FeedbackKind, type FeedbackVisibility, useDeleteFeedback, useFeedback, useGiveFeedback, useTeamMembers } from '@/api/performance'
import { useCan } from '@/app/guards'
import { Alert, Avatar, Button, Card, ConfirmDialog, EmptyState, FormField, Modal, Pagination, SearchInput, Select, Skeleton, Tabs, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDateTime, fmtRelative } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { EmployeePicker } from '@/features/attendance/components/shared'
import { FeedbackKindBadge, VisibilityBadge } from './components/shared'
import { cleanParams, pickView, useDebounced, useKeyedState, usePage } from './utils'

const PAGE = 15
type View = 'received' | 'given' | 'team' | 'all'

export function FeedbackTab() {
  const { isStaff, isApprover } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const team = useTeamMembers(employeeId)
  const hasTeam = !!employeeId && (isApprover || (team.data?.length ?? 0) > 0)
  const [sp, setSp] = useSearchParams()

  const views: { value: View; label: string }[] = [
    ...(employeeId ? [{ value: 'received' as const, label: 'Received' }, { value: 'given' as const, label: 'Given' }] : []),
    ...(hasTeam ? [{ value: 'team' as const, label: 'My team' }] : []),
    ...(isStaff ? [{ value: 'all' as const, label: 'All feedback' }] : []),
  ]
  const view = pickView(sp.get('view'), views.map((v) => v.value))
  const setView = (v: View) => setSp((p) => { const n = new URLSearchParams(p); n.set('view', v); return n }, { replace: true })

  const [search, setSearch] = React.useState('')
  const [kind, setKind] = React.useState('')
  const [person, setPerson] = useKeyedState('', view ?? '')
  const q = useDebounced(search)
  const [page, setPage] = usePage(view, q, kind, person)

  const list = useFeedback(
    cleanParams({ page, page_size: PAGE, direction: view === 'all' ? undefined : view, search: q, kind, recipient: view === 'team' || view === 'all' ? person : undefined }),
    !!view,
  )

  const [giveOpen, setGiveOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState<Feedback | null>(null)
  const del = useDeleteFeedback()
  const confirmDelete = async () => {
    if (!deleting) return
    try {
      await del.mutateAsync(deleting.id)
      toast.success('Feedback deleted')
      setDeleting(null)
    } catch (err) {
      toast.error('Could not delete feedback', errorMessage(err))
    }
  }

  const giveButton = employeeId
    ? <Button onClick={() => setGiveOpen(true)}><Send className="h-4 w-4" /> Give feedback</Button>
    : null

  if (!view) {
    return <Card><EmptyState icon={<MessageSquareHeart className="h-8 w-8" />} title="No employee profile" description="Feedback is exchanged between employees. Ask HR to link your account to an employee record." /></Card>
  }

  const rows = list.data?.results ?? []
  const filtered = !!(q || kind || person)
  const emptyCopy: Record<View, { title: string; description: string }> = {
    received: { title: 'No feedback received yet', description: 'Praise and suggestions colleagues send you will appear here.' },
    given: { title: "You haven't given feedback yet", description: 'Recognise a colleague’s work or share a suggestion. It only takes a minute.' },
    team: { title: 'No feedback for your team yet', description: 'Feedback your direct reports receive, including notes private to you, appears here.' },
    all: { title: 'No feedback yet', description: 'Feedback exchanged across the organisation appears here.' },
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        {views.length > 1 ? <Tabs value={view} onChange={setView} tabs={views} /> : <div />}
        {giveButton}
      </div>

      <Card className="mb-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <SearchInput value={search} onChange={setSearch} placeholder="Search messages…" />
          <Select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Kind">
            <option value="">Praise and suggestions</option>
            {FEEDBACK_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </Select>
          {view === 'all' ? (
            <EmployeePicker value={person} onChange={(id) => setPerson(id)} placeholder="Any recipient" />
          ) : view === 'team' ? (
            <Select value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Recipient">
              <option value="">Whole team</option>
              {[...(team.data ?? [])].sort((a, b) => a.full_name.localeCompare(b.full_name)).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </Select>
          ) : null}
        </div>
      </Card>

      <Card>
        {list.isPending ? (
          <div className="space-y-4 p-5">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        ) : !rows.length ? (
          <EmptyState icon={<MessageSquareHeart className="h-8 w-8" />}
            title={filtered ? 'Nothing matches these filters' : emptyCopy[view].title}
            description={filtered ? 'Try clearing a filter.' : emptyCopy[view].description}
            action={!filtered && view !== 'all' ? giveButton : undefined} />
        ) : (
          <ul className="divide-y divide-slate-100">
            {rows.map((f) => (
              <FeedbackItem key={f.id} f={f} view={view} canDelete={isStaff || f.giver === employeeId} onDelete={() => setDeleting(f)} />
            ))}
          </ul>
        )}
      </Card>
      <Pagination page={page} pageSize={PAGE} count={list.data?.count ?? 0} onPage={setPage} />

      <GiveFeedbackModal open={giveOpen} onClose={() => setGiveOpen(false)} />
      <ConfirmDialog open={!!deleting} onClose={() => setDeleting(null)} onConfirm={confirmDelete} loading={del.isPending} danger confirmLabel="Delete"
        title="Delete this feedback?" description={deleting ? `Your feedback to ${deleting.recipient_detail.full_name} will be permanently removed.` : undefined} />
    </div>
  )
}

function FeedbackItem({ f, view, canDelete, onDelete }: { f: Feedback; view: View; canDelete: boolean; onDelete: () => void }) {
  const lead = view === 'given' ? f.recipient_detail : f.giver_detail
  return (
    <li className="flex gap-3 px-5 py-4">
      <Avatar name={lead.full_name} src={lead.avatar} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {view === 'received' ? (
            <span><b className="font-medium text-slate-900">{f.giver_detail.full_name}</b> <span className="text-slate-500">sent you</span></span>
          ) : view === 'given' ? (
            <span><span className="text-slate-500">You sent</span> <b className="font-medium text-slate-900">{f.recipient_detail.full_name}</b></span>
          ) : (
            <span className="inline-flex items-center gap-1.5"><b className="font-medium text-slate-900">{f.giver_detail.full_name}</b><ArrowRight className="h-3.5 w-3.5 text-slate-400" /><b className="font-medium text-slate-900">{f.recipient_detail.full_name}</b></span>
          )}
          <FeedbackKindBadge kind={f.kind} />
          <VisibilityBadge visibility={f.visibility} />
        </div>
        <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700">{f.message}</p>
        <p className="mt-1 text-xs text-slate-400" title={fmtDateTime(f.created_at)}>{fmtRelative(f.created_at)}</p>
      </div>
      {canDelete && (
        <Button variant="ghost" size="sm" className="self-start text-slate-400 hover:text-rose-600" onClick={onDelete} aria-label="Delete feedback" title="Delete"><Trash2 className="h-4 w-4" /></Button>
      )}
    </li>
  )
}

/* ---------------------------------------------------------------- give feedback */
const KIND_ICON: Record<FeedbackKind, React.ReactNode> = {
  praise: <ThumbsUp className="h-4 w-4" />,
  suggestion: <Sparkles className="h-4 w-4" />,
}

export function GiveFeedbackModal({ open, onClose, recipientId }: { open: boolean; onClose: () => void; recipientId?: string }) {
  if (!open) return null
  return <GiveFeedbackForm key={recipientId ?? ''} onClose={onClose} recipientId={recipientId} />
}

function GiveFeedbackForm({ onClose, recipientId }: { onClose: () => void; recipientId?: string }) {
  const employeeId = useAuthStore((s) => s.employeeId)
  const people = useEmployeesLite()
  const give = useGiveFeedback()
  const [recipient, setRecipient] = React.useState(recipientId ?? '')
  const [kind, setKind] = React.useState<FeedbackKind>('praise')
  const [visibility, setVisibility] = React.useState<FeedbackVisibility>('recipient_and_manager')
  const [message, setMessage] = React.useState('')
  const errs = fieldErrors(give.error)

  const options = React.useMemo(
    () => (people.data ?? []).filter((e) => e.id !== employeeId).sort((a, b) => a.full_name.localeCompare(b.full_name)),
    [people.data, employeeId],
  )
  const chosen = options.find((e) => e.id === recipient)

  const submit = async () => {
    try {
      await give.mutateAsync({ recipient, kind, visibility, message: message.trim() })
      toast.success('Feedback sent', visibility === 'manager_only' ? 'Shared privately with their manager.' : chosen ? `${chosen.full_name} has been notified.` : undefined)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not send feedback', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title="Give feedback" description="Recognise good work or share a suggestion to help someone grow." footer={
      <>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={give.isPending} disabled={!recipient || !message.trim()}><Send className="h-4 w-4" /> Send</Button>
      </>
    }>
      <div className="space-y-4">
        {give.isError && !Object.keys(errs).length && <Alert kind="error">{errorMessage(give.error)}</Alert>}
        {errs.detail && <Alert kind="error">{errs.detail}</Alert>}
        <FormField label="To" required error={errs.recipient}>
          <Select value={recipient} onChange={(e) => setRecipient(e.target.value)} disabled={people.isPending} autoFocus>
            <option value="">{people.isPending ? 'Loading…' : 'Choose a colleague'}</option>
            {options.map((e) => <option key={e.id} value={e.id}>{e.full_name}{e.designation_title ? ` · ${e.designation_title}` : ''}</option>)}
          </Select>
        </FormField>
        <FormField label="Type" error={errs.kind}>
          <div className="grid grid-cols-2 gap-2" role="radiogroup">
            {FEEDBACK_KINDS.map((k) => (
              <button key={k.value} type="button" role="radio" aria-checked={kind === k.value} onClick={() => setKind(k.value)}
                className={cn('flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-sm font-medium transition-colors',
                  kind === k.value ? 'border-primary-600 bg-primary-50 text-primary-700' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')}>
                {KIND_ICON[k.value]} {k.label}
              </button>
            ))}
          </div>
        </FormField>
        <FormField label="Who can see it" error={errs.visibility}>
          <div className="space-y-2" role="radiogroup">
            {FEEDBACK_VISIBILITIES.map((v) => (
              <label key={v.value} className={cn('flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2', visibility === v.value ? 'border-primary-300 bg-primary-50/50' : 'border-slate-200')}>
                <input type="radio" name="fb-visibility" className="mt-0.5 h-4 w-4 accent-primary-600" checked={visibility === v.value} onChange={() => setVisibility(v.value)} />
                <span>
                  <span className="block text-sm font-medium text-slate-800">{v.label}</span>
                  <span className="block text-xs text-slate-500">{v.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </FormField>
        <FormField label="Message" required error={errs.message} hint={`${message.length} / 5000`}>
          <Textarea value={message} maxLength={5000} onChange={(e) => setMessage(e.target.value)} className="min-h-[120px]"
            placeholder={kind === 'praise' ? 'What did they do well, and what impact did it have?' : 'What could they try differently, and why?'} />
        </FormField>
      </div>
    </Modal>
  )
}
