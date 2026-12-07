import { CheckCircle2, Inbox, ListTodo } from 'lucide-react'
import type * as React from 'react'
import { useSearchParams } from 'react-router'

import { type InboxKind, type InboxSectionState, useInboxSections } from '@/api/approvals'
import { Card, EmptyState, PageHeader, Tabs } from '@/components/ui'
import { cn } from '@/lib/utils'

import { LeaveSection, OvertimeSection, RegularizationSection } from '@/features/approvals/AttendanceSections'
import { FilterTile } from '@/features/approvals/components'
import { APPROVAL_KINDS, INBOX_META, type InboxFilter, parseFilter, TODO_KINDS } from '@/features/approvals/meta'
import { CompOffSection, EncashmentSection } from '@/features/approvals/LeaveExtraSections'
import { AssetRequestSection, ExpenseSection, LetterRequestSection, ResignationSection } from '@/features/approvals/RequestSections'
import { InterviewTodoSection, ReviewTodoSection } from '@/features/approvals/TodoSections'

const SECTIONS: Record<InboxKind, () => React.ReactNode> = {
  leave: LeaveSection,
  compoff: CompOffSection,
  encashment: EncashmentSection,
  regularization: RegularizationSection,
  overtime: OvertimeSection,
  expense: ExpenseSection,
  resignation: ResignationSection,
  asset: AssetRequestSection,
  letter: LetterRequestSection,
  review: ReviewTodoSection,
  interview: InterviewTodoSection,
}

const sum = (rows: InboxSectionState[]) => rows.reduce((n, s) => n + s.count, 0)
/** Worth showing in the combined view: still loading, failed, or has something in it. */
const live = (s: InboxSectionState) => s.isPending || s.isError || s.count > 0

function Section({ kind }: { kind: InboxKind }) {
  const Component = SECTIONS[kind]
  return <Component />
}

/** One inbox for everything waiting on the caller: approvals first, then secondary to-dos. */
export default function ApprovalsInboxPage() {
  const sections = useInboxSections()
  const [params, setParams] = useSearchParams()
  const approvals = sections.filter((s) => s.visible && APPROVAL_KINDS.includes(s.kind))
  const todos = sections.filter((s) => s.visible && TODO_KINDS.includes(s.kind))

  // A `?type=` the caller cannot see (or a stale link) falls back to everything.
  const requested = parseFilter(params.get('type'))
  const filter: InboxFilter = requested === 'all' || (requested === 'todo' ? todos.length > 0 : approvals.some((s) => s.kind === requested)) ? requested : 'all'
  const setFilter = (f: InboxFilter) => setParams(f === 'all' ? {} : { type: f }, { replace: true })

  const loadingApprovals = approvals.some((s) => s.isPending)
  const total = sum(approvals)
  const todoTotal = sum(todos)
  const count = (s: InboxSectionState) => (s.isPending ? '…' : s.count)

  const tabs: { value: InboxFilter; label: string; count?: number }[] = [
    { value: 'all', label: 'All', count: loadingApprovals ? undefined : total },
    ...approvals.map((s) => ({ value: s.kind as InboxFilter, label: INBOX_META[s.kind].tab, count: s.isPending ? undefined : s.count })),
    ...(todos.length ? [{ value: 'todo' as const, label: 'To-do', count: todos.some((s) => s.isPending) ? undefined : todoTotal }] : []),
  ]

  if (!approvals.length && !todos.length) {
    return (
      <div>
        <PageHeader title="Approvals" description="Everything waiting for your decision, in one place." />
        <Card><EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="Nothing needs your decision" description="Requests you can approve, such as your team's expense claims, show up here." /></Card>
      </div>
    )
  }

  const emptyApprovals = approvals.filter((s) => !live(s))
  const liveApprovals = approvals.filter(live)
  const liveTodos = todos.filter(live)

  return (
    <div>
      <PageHeader title="Approvals" description="Everything waiting for your decision, in one place. Decide simple requests here; open the module for anything that needs more detail." />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
        <FilterTile label="Pending total" value={loadingApprovals ? '…' : total} icon={<Inbox className="h-5 w-5" />} active={filter === 'all'} onClick={() => setFilter('all')}
          hint={todos.length ? `+ ${todos.some((s) => s.isPending) ? '…' : todoTotal} to-do` : undefined} />
        {approvals.map((s) => {
          const Icon = INBOX_META[s.kind].icon
          return <FilterTile key={s.kind} label={INBOX_META[s.kind].tab} value={count(s)} icon={<Icon className="h-5 w-5" />} active={filter === s.kind} onClick={() => setFilter(s.kind as InboxFilter)} />
        })}
        {todos.length > 0 && (
          <FilterTile label="To-do" value={todos.some((s) => s.isPending) ? '…' : todoTotal} icon={<ListTodo className="h-5 w-5" />} active={filter === 'todo'} muted onClick={() => setFilter('todo')}
            hint={todos.map((s) => `${count(s)} ${INBOX_META[s.kind].tab.toLowerCase()}`).join(' · ')} />
        )}
      </div>

      <Tabs className="mb-5 flex-wrap" value={filter} onChange={setFilter} tabs={tabs} />

      {filter === 'all' ? (
        <>
          {liveApprovals.length ? (
            <Grid kinds={liveApprovals.map((s) => s.kind)} />
          ) : (
            <Card><EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="All caught up" description="Nothing is waiting for your decision right now." /></Card>
          )}
          {emptyApprovals.length > 0 && liveApprovals.length > 0 && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> Nothing waiting in {emptyApprovals.map((s) => INBOX_META[s.kind].tab.toLowerCase()).join(', ')}.
            </p>
          )}
          {liveTodos.length > 0 && <TodoGroup kinds={liveTodos.map((s) => s.kind)} />}
        </>
      ) : filter === 'todo' ? (
        <TodoGroup kinds={todos.map((s) => s.kind)} bare />
      ) : (
        <Section kind={filter} />
      )}
    </div>
  )
}

function Grid({ kinds }: { kinds: InboxKind[] }) {
  return (
    <div className={cn('grid items-start gap-6', kinds.length > 1 && 'xl:grid-cols-2')}>
      {kinds.map((k) => <Section key={k} kind={k} />)}
    </div>
  )
}

function TodoGroup({ kinds, bare = false }: { kinds: InboxKind[]; bare?: boolean }) {
  return (
    <section className={bare ? undefined : 'mt-8'}>
      {!bare && (
        <div className="mb-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-600"><ListTodo className="h-4 w-4" /> Your to-dos</h2>
          <p className="text-xs text-slate-500">Not approvals, but work waiting on you.</p>
        </div>
      )}
      <Grid kinds={kinds} />
    </section>
  )
}
