import { CheckCircle2, Eye, XCircle } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { useDecideLeave, useDepartmentsLite, useEmployeeBalances, useLeaveRequests, useLeaveTypes, usePendingCompOff, usePendingEncashments, usePendingLeave } from '@/api/leave'
import type { LeaveRequest } from '@/api/types'
import { useCan } from '@/app/guards'
import { Button, Card, EmptyState, Input, PageHeader, Pagination, Select, Skeleton, StatusBadge, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDateTime } from '@/lib/utils'

import { CompOffSection, EncashmentSection } from '@/features/approvals/LeaveExtraSections'
import { DecisionModal, EmployeeCell } from '@/features/attendance/components/shared'
import { dateRange, LeaveRequestDetail, LeaveTypeDot } from './components/LeaveRequestDetail'

const PAGE = 20

export function useLeaveDecision() {
  const decide = useDecideLeave()
  const [target, setTarget] = React.useState<{ req: LeaveRequest; action: 'approve' | 'reject' } | null>(null)
  const confirm = async (note: string) => {
    if (!target) return
    try {
      const res = await decide.mutateAsync({ id: target.req.id, action: target.action, note })
      toast.success(target.action === 'reject' ? 'Leave rejected' : res.status === 'pending' ? 'Approved and sent to HR for final approval' : 'Leave approved')
      setTarget(null)
    } catch (err) {
      toast.error('Could not save decision', errorMessage(err))
    }
  }
  const modal = target && (
    <DecisionModal open onClose={() => setTarget(null)} action={target.action} loading={decide.isPending} onConfirm={confirm}
      title={`${target.action === 'approve' ? 'Approve' : 'Reject'} leave request`}
      summary={<><b>{target.req.employee_detail.full_name}</b> · <LeaveTypeDot color={target.req.leave_type_color} name={target.req.leave_type_name} /> · {dateRange(target.req)} · <b>{target.req.days}</b> day(s){target.req.reason && <div className="mt-1 text-slate-500">{target.req.reason}</div>}</>} />
  )
  return { setTarget, modal }
}

export default function LeaveApprovalsPage() {
  const { isStaff } = useCan()
  const [tab, setTab] = React.useState<'pending' | 'compoff' | 'encashment' | 'history'>('pending')
  const pending = usePendingLeave()
  const compOff = usePendingCompOff()
  const encash = usePendingEncashments(isStaff)
  return (
    <div>
      <PageHeader title="Leave approvals" description="Requests from your team waiting for a decision, and everything decided so far." />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[
        { value: 'pending', label: 'Leave', count: pending.data?.length },
        { value: 'compoff', label: 'Comp-off', count: compOff.data?.length },
        ...(isStaff ? [{ value: 'encashment' as const, label: 'Encashment', count: encash.data?.length }] : []),
        { value: 'history', label: 'History' },
      ]} />
      {tab === 'pending' ? <PendingTab /> : tab === 'compoff' ? <CompOffSection /> : tab === 'encashment' ? <EncashmentSection /> : <HistoryTab />}
    </div>
  )
}

function Balance({ employeeId, leaveTypeId }: { employeeId: string; leaveTypeId: string }) {
  const q = useEmployeeBalances(employeeId)
  if (q.isPending) return <Skeleton className="h-4 w-10" />
  const b = q.data?.find((x) => x.leave_type === leaveTypeId)
  if (!b) return <span className="text-slate-400">—</span>
  const avail = Number(b.available)
  return <span className={avail < 0 ? 'text-rose-700 font-medium' : ''}>{b.available} <span className="text-xs text-slate-400">/ {b.entitled}</span></span>
}

function PendingTab() {
  const q = usePendingLeave()
  const { setTarget, modal } = useLeaveDecision()
  const [detail, setDetail] = React.useState<LeaveRequest | null>(null)
  if (q.isPending) return <Skeleton className="h-48 w-full" />
  const rows = q.data ?? []
  if (!rows.length) return <Card><EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="All caught up" description="No leave requests are waiting for you." /></Card>
  return (
    <>
      <Table>
        <THead><tr><th>Employee</th><th>Type</th><th>Dates</th><th className="text-right">Days</th><th className="text-right">Balance</th><th>Reason</th><th>Applied</th><th /></tr></THead>
        <TBody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><EmployeeCell e={r.employee_detail} /></td>
              <td><LeaveTypeDot color={r.leave_type_color} name={r.leave_type_name} /></td>
              <td className="whitespace-nowrap">{dateRange(r)}{r.approval_stage === 2 && <div className="text-xs text-sky-700">Manager approved · HR to approve</div>}</td>
              <td className="text-right tabular-nums font-medium">{r.days}</td>
              <td className="text-right tabular-nums"><Balance employeeId={r.employee} leaveTypeId={r.leave_type} /></td>
              <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={r.reason}>{r.reason || <span className="text-slate-400">—</span>}</p></td>
              <td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(r.created_at)}</td>
              <td className="whitespace-nowrap text-right">
                <Button size="sm" variant="ghost" onClick={() => setDetail(r)} aria-label="View"><Eye className="h-4 w-4" /></Button>
                <Button size="sm" variant="success" onClick={() => setTarget({ req: r, action: 'approve' })}><CheckCircle2 className="h-4 w-4" /> Approve</Button>
                <Button size="sm" variant="ghost" className="ml-1 text-rose-600" onClick={() => setTarget({ req: r, action: 'reject' })}><XCircle className="h-4 w-4" /> Reject</Button>
              </td>
            </tr>
          ))}
        </TBody>
      </Table>
      {modal}
      <LeaveRequestDetail req={detail} onClose={() => setDetail(null)} footer={detail?.status === 'pending' ? <>
        <Button variant="danger" onClick={() => { const r = detail; setDetail(null); setTarget({ req: r, action: 'reject' }) }}>Reject</Button>
        <Button variant="success" onClick={() => { const r = detail; setDetail(null); setTarget({ req: r, action: 'approve' }) }}>Approve</Button>
      </> : undefined} />
    </>
  )
}

function HistoryTab() {
  const { isStaff } = useCan()
  const [status, setStatus] = React.useState('')
  const [type, setType] = React.useState('')
  const [dept, setDept] = React.useState('')
  const [from, setFrom] = React.useState('')
  const [to, setTo] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [detail, setDetail] = React.useState<LeaveRequest | null>(null)
  const types = useLeaveTypes(false)
  const depts = useDepartmentsLite()
  React.useEffect(() => setPage(1), [status, type, dept, from, to])
  const q = useLeaveRequests({ page, page_size: PAGE, ordering: '-created_at', status__in: status || 'approved,rejected,cancelled', ...(type ? { leave_type: type } : {}), ...(dept ? { employee__department: dept } : {}), ...(from ? { end_date__gte: from } : {}), ...(to ? { start_date__lte: to } : {}) })
  return (
    <>
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Approved / rejected / cancelled</option>{['approved', 'rejected', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}</Select>
          <Select value={type} onChange={(e) => setType(e.target.value)}><option value="">All leave types</option>{(types.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select>
          {isStaff && <Select value={dept} onChange={(e) => setDept(e.target.value)}><option value="">All departments</option>{(depts.data ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</Select>}
          <div className="flex items-center gap-2 xl:col-span-2"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><span className="text-slate-400">–</span><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <span className="self-center text-sm text-slate-500">{q.data ? `${q.data.count} requests` : ''}</span>
        </div>
      </Card>
      {q.isPending ? <Skeleton className="h-64 w-full" /> : !q.data?.results.length ? <Card><EmptyState title="No decided requests" /></Card> : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Type</th><th>Dates</th><th className="text-right">Days</th><th>Status</th><th>Decided by</th><th /></tr></THead>
            <TBody>
              {q.data.results.map((r) => (
                <tr key={r.id}>
                  <td><EmployeeCell e={r.employee_detail} /></td>
                  <td><LeaveTypeDot color={r.leave_type_color} name={r.leave_type_name} /></td>
                  <td className="whitespace-nowrap">{dateRange(r)}</td>
                  <td className="text-right tabular-nums">{r.days}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td className="text-xs text-slate-500">{r.decided_at ? <>{r.approver_name ?? 'Auto'} · {fmtDateTime(r.decided_at)}{r.decision_note && <div className="italic">“{r.decision_note}”</div>}</> : '—'}</td>
                  <td className="text-right"><Button size="sm" variant="ghost" onClick={() => setDetail(r)} aria-label="View"><Eye className="h-4 w-4" /></Button></td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} />
        </>
      )}
      <LeaveRequestDetail req={detail} onClose={() => setDetail(null)} />
    </>
  )
}
