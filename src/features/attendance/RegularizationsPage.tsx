import { CheckCircle2, XCircle } from 'lucide-react'
import * as React from 'react'

import { useDecideRegularization, usePendingRegularizations, useRegularizations } from '@/api/attendance'
import { errorMessage } from '@/api/client'
import type { Regularization } from '@/api/types'
import { useCan } from '@/app/guards'
import { Button, Card, EmptyState, PageHeader, Pagination, Select, Skeleton, StatusBadge, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime, fmtTime } from '@/lib/utils'

import { DecisionModal, EmployeeCell } from './components/shared'

const PAGE = 25

export default function RegularizationsPage() {
  const { isApprover } = useCan()
  const [tab, setTab] = React.useState<'pending' | 'all'>(isApprover ? 'pending' : 'all')
  const pending = usePendingRegularizations(isApprover)
  return (
    <div>
      <PageHeader title="Attendance regularizations" description="Corrections to attendance records that need a manager's approval." />
      {isApprover && (
        <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'pending', label: 'Pending for me', count: pending.data?.length }, { value: 'all', label: 'All requests' }]} />
      )}
      {tab === 'pending' && isApprover ? <PendingList /> : <AllList />}
    </div>
  )
}

export function useDecision() {
  const decide = useDecideRegularization()
  const [target, setTarget] = React.useState<{ req: Regularization; action: 'approve' | 'reject' } | null>(null)
  const confirm = async (note: string) => {
    if (!target) return
    try {
      await decide.mutateAsync({ id: target.req.id, action: target.action, note })
      toast.success(target.action === 'approve' ? 'Regularization approved' : 'Regularization rejected')
      setTarget(null)
    } catch (err) {
      toast.error('Could not save decision', errorMessage(err))
    }
  }
  const modal = target && (
    <DecisionModal open onClose={() => setTarget(null)} action={target.action} loading={decide.isPending} onConfirm={confirm}
      title={`${target.action === 'approve' ? 'Approve' : 'Reject'} regularization`}
      summary={<><b>{target.req.employee_detail.full_name}</b> · {fmtDate(target.req.date)} · {fmtTime(target.req.requested_check_in)} – {fmtTime(target.req.requested_check_out)}<div className="mt-1 text-slate-500">{target.req.reason}</div></>} />
  )
  return { setTarget, modal }
}

function PendingList() {
  const q = usePendingRegularizations()
  const { setTarget, modal } = useDecision()
  if (q.isPending) return <Skeleton className="h-48 w-full" />
  const rows = q.data ?? []
  if (!rows.length) return <Card><EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="Nothing to approve" description="New requests from your team will show up here." /></Card>
  return (
    <>
      <Table>
        <THead><tr><th>Employee</th><th>Date</th><th>Requested times</th><th>Reason</th><th>Submitted</th><th /></tr></THead>
        <TBody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><EmployeeCell e={r.employee_detail} /></td>
              <td className="whitespace-nowrap">{fmtDate(r.date, 'EEE, dd MMM')}</td>
              <td className="whitespace-nowrap">{fmtTime(r.requested_check_in)} – {fmtTime(r.requested_check_out)}</td>
              <td className="max-w-sm"><p className="line-clamp-2" title={r.reason}>{r.reason}</p></td>
              <td className="text-xs text-slate-500 whitespace-nowrap">{fmtDateTime(r.created_at)}</td>
              <td className="whitespace-nowrap text-right">
                <Button size="sm" variant="success" onClick={() => setTarget({ req: r, action: 'approve' })}><CheckCircle2 className="h-4 w-4" /> Approve</Button>
                <Button size="sm" variant="ghost" className="ml-1 text-rose-600" onClick={() => setTarget({ req: r, action: 'reject' })}><XCircle className="h-4 w-4" /> Reject</Button>
              </td>
            </tr>
          ))}
        </TBody>
      </Table>
      {modal}
    </>
  )
}

function AllList() {
  const [status, setStatus] = React.useState('')
  const [page, setPage] = React.useState(1)
  const q = useRegularizations({ page, page_size: PAGE, ordering: '-created_at', ...(status ? { status } : {}) })
  const { setTarget, modal } = useDecision()
  const { isApprover } = useCan()
  React.useEffect(() => setPage(1), [status])
  return (
    <>
      <div className="mb-4 flex items-center gap-3">
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44">
          <option value="">All statuses</option>
          {['pending', 'approved', 'rejected', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
        </Select>
        <span className="text-sm text-slate-500">{q.data ? `${q.data.count} requests` : ''}</span>
      </div>
      {q.isPending ? <Skeleton className="h-64 w-full" /> : !q.data?.results.length ? <Card><EmptyState title="No requests" /></Card> : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Date</th><th>Requested times</th><th>Reason</th><th>Status</th><th>Decision</th>{isApprover && <th />}</tr></THead>
            <TBody>
              {q.data.results.map((r) => (
                <tr key={r.id}>
                  <td><EmployeeCell e={r.employee_detail} /></td>
                  <td className="whitespace-nowrap">{fmtDate(r.date)}</td>
                  <td className="whitespace-nowrap">{fmtTime(r.requested_check_in)} – {fmtTime(r.requested_check_out)}</td>
                  <td className="max-w-xs truncate" title={r.reason}>{r.reason}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="text-xs text-slate-500">{r.decided_at ? <>{r.approver_name} · {fmtDateTime(r.decided_at)}{r.decision_note && <div className="italic">“{r.decision_note}”</div>}</> : '—'}</td>
                  {isApprover && <td className="text-right whitespace-nowrap">{r.status === 'pending' && <>
                    <Button size="sm" variant="ghost" className="text-emerald-700" onClick={() => setTarget({ req: r, action: 'approve' })}>Approve</Button>
                    <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setTarget({ req: r, action: 'reject' })}>Reject</Button>
                  </>}</td>}
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}
      {modal}
    </>
  )
}
