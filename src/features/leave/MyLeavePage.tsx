import { CalendarDays, CalendarPlus, Coins, Eye, PartyPopper, Sunrise } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { errorMessage } from '@/api/client'
import { useDecideLeave, useHolidays, useLeaveRequests, useMyBalances } from '@/api/leave'
import type { LeaveBalance, LeaveRequest } from '@/api/types'
import { useCan } from '@/app/guards'
import { Button, Card, CardBody, CardHeader, EmptyState, PageHeader, Pagination, Skeleton, StatusBadge, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime, todayISO } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { DecisionModal } from '@/features/attendance/components/shared'
import { ApplyLeaveModal } from './components/ApplyLeaveModal'
import { ClaimCompOffModal, EncashModal, MyCompOffCard, MyEncashmentsCard } from './components/CompOffEncash'
import { dateRange, LeaveRequestDetail, LeaveTypeDot } from './components/LeaveRequestDetail'

const PAGE = 10
type Tab = 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled'

export default function MyLeavePage() {
  const { isApprover, isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const balances = useMyBalances()
  const [applyOpen, setApplyOpen] = React.useState(false)
  const [tab, setTab] = React.useState<Tab>('all')
  const [page, setPage] = React.useState(1)
  const [detail, setDetail] = React.useState<LeaveRequest | null>(null)
  const [cancelTarget, setCancelTarget] = React.useState<LeaveRequest | null>(null)
  const [compOffOpen, setCompOffOpen] = React.useState(false)
  const [encashOpen, setEncashOpen] = React.useState(false)
  const compOffType = balances.data?.find((b) => b.leave_type_detail.is_comp_off)?.leave_type_detail
  const encashable = (balances.data ?? []).filter((b) => b.leave_type_detail.allow_encashment)
  const decide = useDecideLeave()
  React.useEffect(() => setPage(1), [tab])

  const reqs = useLeaveRequests({ page, page_size: PAGE, ordering: '-created_at', ...(employeeId ? { employee: employeeId } : {}), ...(tab !== 'all' ? { status: tab } : {}) }, !!employeeId)
  const holidays = useHolidays(new Date().getFullYear())
  const upcoming = (holidays.data ?? []).filter((h) => h.date >= todayISO()).slice(0, 6)

  const cancel = async (note: string) => {
    if (!cancelTarget) return
    try { await decide.mutateAsync({ id: cancelTarget.id, action: 'cancel', note }); toast.success('Leave cancelled'); setCancelTarget(null) } catch (err) { toast.error('Could not cancel', errorMessage(err)) }
  }
  const canCancel = (r: LeaveRequest) => r.status === 'pending' || (r.status === 'approved' && r.end_date >= todayISO())

  return (
    <div>
      <PageHeader title="Leave" description="Your balances, requests and upcoming holidays."
        actions={<>
          <Button variant="secondary"><Link to="/leave/calendar" className="flex items-center gap-2"><CalendarDays className="h-4 w-4" /> Team calendar</Link></Button>
          {isApprover && <Button variant="secondary"><Link to="/leave/approvals">Approvals</Link></Button>}
          {isStaff && <Button variant="secondary"><Link to="/leave/balances">All balances</Link></Button>}
          {employeeId && compOffType && <Button variant="secondary" onClick={() => setCompOffOpen(true)}><Sunrise className="h-4 w-4" /> Claim comp-off</Button>}
          {employeeId && encashable.length > 0 && <Button variant="secondary" onClick={() => setEncashOpen(true)}><Coins className="h-4 w-4" /> Encash leave</Button>}
          <Button onClick={() => setApplyOpen(true)}><CalendarPlus className="h-4 w-4" /> Apply for leave</Button>
        </>} />

      {/* Balances */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {balances.isPending ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28" />) : !balances.data?.length ? (
          <Card className="sm:col-span-2 lg:col-span-4"><EmptyState title="No leave types configured" description="Ask HR to set up leave types and policies." /></Card>
        ) : balances.data.map((b) => <BalanceCard key={b.id} b={b} />)}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <Card>
          <CardHeader title="My requests" />
          <div className="px-5"><Tabs value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All' }, { value: 'pending', label: 'Pending' }, { value: 'approved', label: 'Approved' }, { value: 'rejected', label: 'Rejected' }, { value: 'cancelled', label: 'Cancelled' }]} /></div>
          {!employeeId ? <EmptyState title="No employee profile" description="Your account is not linked to an employee record yet." /> : reqs.isPending ? <CardBody><Skeleton className="h-40 w-full" /></CardBody> : !reqs.data?.results.length ? (
            <EmptyState title="No leave requests" description={tab === 'all' ? 'Apply for leave to see it listed here.' : `No ${tab} requests.`} action={tab === 'all' ? <Button onClick={() => setApplyOpen(true)}>Apply for leave</Button> : undefined} />
          ) : (
            <>
              <Table className="rounded-none border-0 border-t">
                <THead><tr><th>Type</th><th>Dates</th><th className="text-right">Days</th><th>Status</th><th>Decision</th><th /></tr></THead>
                <TBody>
                  {reqs.data.results.map((r) => (
                    <tr key={r.id}>
                      <td><LeaveTypeDot color={r.leave_type_color} name={r.leave_type_name} /></td>
                      <td className="whitespace-nowrap">{dateRange(r)}</td>
                      <td className="text-right tabular-nums">{r.days}</td>
                      <td><StatusBadge status={r.status} /></td>
                      <td className="text-xs text-slate-500">{r.decided_at ? <>{r.approver_name ?? 'Auto'} · {fmtDateTime(r.decided_at)}</> : r.approval_stage === 2 ? <>Manager approved · <span className="text-amber-700">awaiting HR</span></> : 'Awaiting approval'}</td>
                      <td className="whitespace-nowrap text-right">
                        <Button variant="ghost" size="sm" onClick={() => setDetail(r)} aria-label="View"><Eye className="h-4 w-4" /></Button>
                        {canCancel(r) && <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setCancelTarget(r)}>Cancel</Button>}
                      </td>
                    </tr>
                  ))}
                </TBody>
              </Table>
              <div className="px-4"><Pagination page={page} pageSize={PAGE} count={reqs.data.count} onPage={setPage} /></div>
            </>
          )}
        </Card>

        <Card className="self-start">
          <CardHeader title="Upcoming holidays" />
          <CardBody className="p-0">
            {holidays.isPending ? <div className="p-5"><Skeleton className="h-24" /></div> : !upcoming.length ? <EmptyState icon={<PartyPopper className="h-7 w-7" />} title="No upcoming holidays" className="py-8" /> : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((h) => (
                  <li key={h.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="w-11 shrink-0 rounded-md bg-violet-50 py-1 text-center text-violet-800">
                      <div className="text-[10px] uppercase leading-none">{fmtDate(h.date, 'MMM')}</div>
                      <div className="text-lg font-semibold leading-tight">{fmtDate(h.date, 'd')}</div>
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{h.name}</p>
                      <p className="text-xs text-slate-500">{fmtDate(h.date, 'EEEE')}{h.is_optional ? ' · optional' : ''}{h.location_name ? ` · ${h.location_name}` : ''}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {employeeId && (compOffType || encashable.length > 0) && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {compOffType && <MyCompOffCard employeeId={employeeId} />}
          {encashable.length > 0 && <MyEncashmentsCard employeeId={employeeId} />}
        </div>
      )}

      <ApplyLeaveModal open={applyOpen} onClose={() => setApplyOpen(false)} />
      {compOffType && <ClaimCompOffModal open={compOffOpen} onClose={() => setCompOffOpen(false)} validityDays={compOffType.comp_off_validity_days} />}
      <EncashModal open={encashOpen} onClose={() => setEncashOpen(false)} balances={encashable} />
      <LeaveRequestDetail req={detail} onClose={() => setDetail(null)} />
      {cancelTarget && <DecisionModal open onClose={() => setCancelTarget(null)} action="cancel" title="Cancel leave request" loading={decide.isPending} onConfirm={cancel}
        summary={<><LeaveTypeDot color={cancelTarget.leave_type_color} name={cancelTarget.leave_type_name} /> · {dateRange(cancelTarget)} · {cancelTarget.days} day(s){cancelTarget.status === 'approved' && <div className="mt-1 text-slate-500">This leave was approved. Cancelling restores your balance.</div>}</>} />}
    </div>
  )
}

function BalanceCard({ b }: { b: LeaveBalance }) {
  const lt = b.leave_type_detail
  const entitled = Number(b.entitled)
  const available = Number(b.available)
  const pct = entitled > 0 ? Math.max(0, Math.min(100, (available / entitled) * 100)) : 0
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium"><LeaveTypeDot color={lt.color} name={lt.name} /></p>
          <p className="text-xs text-slate-500">{lt.is_paid ? 'Paid' : 'Unpaid'} · {b.year}</p>
        </div>
        <span className="text-xs text-slate-500">{lt.code}</span>
      </div>
      <div className="mt-3 flex items-end gap-1">
        <span className="text-3xl font-semibold tabular-nums">{available}</span>
        <span className="pb-1 text-sm text-slate-500">/ {entitled} days</span>
      </div>
      <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100"><div className="h-1.5 rounded-full" style={{ width: `${pct}%`, backgroundColor: lt.color }} /></div>
      <div className="mt-2 flex gap-3 text-xs text-slate-500">
        <span>Used {b.used}</span>
        {Number(b.pending) > 0 && <span className="text-amber-700">Pending {b.pending}</span>}
        {Number(b.opening) > 0 && <span>Carried {b.opening}</span>}
        {Number(b.encashed) > 0 && <span>Encashed {b.encashed}</span>}
      </div>
    </Card>
  )
}
