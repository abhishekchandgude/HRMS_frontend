import { FileText, Wallet } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { type Resignation, type SettlementStatus, useResignations, useSettlements } from '@/api/lifecycle'
import { useTenant } from '@/api/settings'
import { Button, Card, CardHeader, EmptyState, Pagination, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { SettlementActions, SettlementModal } from './components/Settlement'
import { ResignationStatusBadge, SettlementStatusBadge } from './components/shared'
import { fmtMoney } from './lib'

const PAGE = 20
type Filter = 'all' | SettlementStatus

/** HR / admin: full and final settlements (draft → approved → paid). */
export default function SettlementsPage() {
  const tenant = useTenant()
  const currency = tenant.data?.currency
  const [filter, setFilter] = React.useState<Filter>('all')
  const [page, setPage] = React.useState(1)
  const q = useSettlements({ page, page_size: PAGE, ...(filter !== 'all' ? { status: filter } : {}) })

  return (
    <div className="space-y-6">
      <AwaitingSettlement />

      <Card>
        <CardHeader title="Settlements" description={`Final amount = per-day salary × (pending salary days + leave encashment days − notice recovery days) + other earnings − other deductions${currency ? `, in ${currency}` : ''}.`} />
        <div className="px-5 pt-2">
          <Tabs value={filter} onChange={(v) => { setFilter(v); setPage(1) }} tabs={[{ value: 'all', label: 'All' }, { value: 'draft', label: 'Draft' }, { value: 'approved', label: 'Approved' }, { value: 'paid', label: 'Paid' }]} />
        </div>
        {q.isPending ? <div className="p-5"><Skeleton className="h-48 w-full" /></div> : !q.data?.results.length ? (
          <EmptyState icon={<Wallet className="h-8 w-8" />} title={filter === 'all' ? 'No settlements yet' : `No ${filter} settlements`}
            description={filter === 'all' ? 'Prepare one from an accepted resignation above, or from the resignation page.' : undefined} />
        ) : (
          <>
            <Table className="rounded-none border-0 border-t">
              <THead><tr><th>Employee</th><th>Last working day</th><th className="text-right">Payable days</th><th className="text-right">Final amount</th><th>Status</th><th>Approved / paid</th><th /></tr></THead>
              <TBody>
                {q.data.results.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <EmployeeCell e={s.employee_detail} />
                      <Link to={`/lifecycle/exits/${s.resignation}`} className="ml-9 text-xs text-primary-600 hover:underline">Resignation</Link>
                    </td>
                    <td className="whitespace-nowrap">{fmtDate(s.last_working_day)}</td>
                    <td className="text-right tabular-nums">{(Number(s.pending_salary_days) + Number(s.leave_encashment_days) - Number(s.notice_recovery_days)).toFixed(1)}</td>
                    <td className={`whitespace-nowrap text-right font-medium tabular-nums ${Number(s.final_amount) < 0 ? 'text-rose-600' : ''}`}>{fmtMoney(s.final_amount, currency)}</td>
                    <td><SettlementStatusBadge status={s.status} /></td>
                    <td className="whitespace-nowrap text-xs text-slate-500">
                      {s.approved_at ? <div>Approved {fmtDate(s.approved_at)}{s.approved_by_name ? ` by ${s.approved_by_name}` : ''}</div> : '—'}
                      {s.paid_at && <div className="text-emerald-700">Paid {fmtDate(s.paid_at)}</div>}
                    </td>
                    <td className="whitespace-nowrap"><SettlementActions s={s} /></td>
                  </tr>
                ))}
              </TBody>
            </Table>
            <div className="px-4"><Pagination page={page} pageSize={PAGE} count={q.data.count} onPage={setPage} /></div>
          </>
        )}
      </Card>
    </div>
  )
}

/** Accepted / completed resignations that have no settlement yet. */
function AwaitingSettlement() {
  const accepted = useResignations({ status: 'accepted', page_size: 50 })
  const completed = useResignations({ status: 'completed', page_size: 50 })
  const [target, setTarget] = React.useState<Resignation | null>(null)
  const loading = accepted.isPending || completed.isPending
  const rows = [...(accepted.data?.results ?? []), ...(completed.data?.results ?? [])].filter((r) => !r.settlement)

  if (!loading && !rows.length) return null
  return (
    <Card>
      <CardHeader title="Exits awaiting settlement" description="Accepted resignations (serving notice or exited) without a settlement." />
      {loading ? <div className="p-5"><Skeleton className="h-20 w-full" /></div> : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <div className="min-w-[200px] flex-1"><EmployeeCell e={r.employee_detail} /></div>
              <div className="text-sm">
                <p className="text-xs text-slate-500">Last working day</p>
                <p className="font-medium">{fmtDate(r.last_working_day)}</p>
              </div>
              <ResignationStatusBadge status={r.status} />
              <Button size="sm" onClick={() => setTarget(r)}><FileText className="h-4 w-4" /> Prepare</Button>
            </li>
          ))}
        </ul>
      )}
      <SettlementModal open={!!target} onClose={() => setTarget(null)} resignation={target} />
    </Card>
  )
}
