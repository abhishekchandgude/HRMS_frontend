import { BarChart3, Clock, Coins, Wallet } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { type ExpenseSummary, useExpenseSummary } from '@/api/expenses'
import { Alert, Card, CardBody, CardHeader, Checkbox, EmptyState, Input, Skeleton, Stat, Table, TBody, THead } from '@/components/ui'
import { fmtDate, todayISO } from '@/lib/utils'

import { ClaimStatusBadge, MoneyText } from './components/shared'
import { fmtMoney, NON_DRAFT, toNumber } from './utils'

const yearStart = () => `${new Date().getFullYear()}-01-01`

/** Admin/HR: spend summary from /expenses/claims/summary/. */
export function ReportsTab() {
  const [from, setFrom] = React.useState(yearStart())
  const [to, setTo] = React.useState(todayISO())
  const [includePending, setIncludePending] = React.useState(false)
  const q = useExpenseSummary({ from: from || undefined, to: to || undefined, ...(includePending ? { include_pending: 'true' } : {}) })
  const s = q.data

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From" className="w-40" />
            <span className="text-slate-400">–</span>
            <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To" className="w-40" />
          </div>
          <Checkbox label="Include claims still in review" checked={includePending} onChange={(e) => setIncludePending(e.target.checked)} />
          {q.isFetching && !q.isPending && <span className="text-xs text-slate-400">Updating…</span>}
        </div>
        <p className="mt-2 text-xs text-slate-500">Spend is counted by expense date for {includePending ? 'approved, reimbursed and in-review' : 'approved and reimbursed'} claims.</p>
      </Card>

      {q.isError ? <Alert kind="error">{errorMessage(q.error, 'Could not load the summary.')}</Alert> : !s ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label={includePending ? 'Spend incl. in review' : 'Approved spend'} value={fmtMoney(s.total, s.currency)} hint={`${fmtDate(s.from)} – ${fmtDate(s.to)}`} icon={<Coins className="h-5 w-5" />} />
            <Stat label="Awaiting reimbursement" value={fmtMoney(s.awaiting_reimbursement, s.currency)} hint="Approved, not yet paid (all dates)" icon={<Wallet className="h-5 w-5" />} />
            <Stat label="Awaiting approval" value={s.awaiting_approval} hint="Claims in review right now" icon={<Clock className="h-5 w-5" />} />
            <Stat label="Reimbursed claims" value={s.by_status.reimbursed?.count ?? 0} hint="Submitted in this period" icon={<BarChart3 className="h-5 w-5" />} />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader title="Spend by category" description="Largest first" />
              <CardBody>
                <BarList rows={s.by_category.map((r) => ({ key: r.category, label: r.category, total: r.total, count: r.count }))} currency={s.currency} empty="No approved spend in this period." />
              </CardBody>
            </Card>
            <Card>
              <CardHeader title="Spend by month" description="By expense date" />
              <CardBody>
                <BarList rows={s.by_month.map((r) => ({ key: r.month, label: fmtDate(`${r.month}-01`, 'MMM yyyy'), total: r.total, count: r.count }))} currency={s.currency} empty="No approved spend in this period." />
              </CardBody>
            </Card>
          </div>

          <Card>
            <CardHeader title="Claims by status" description={`Claims submitted ${fmtDate(s.from)} – ${fmtDate(s.to)}`} />
            <StatusTable summary={s} />
          </Card>
        </>
      )}
    </div>
  )
}

/** Ranked horizontal bars, one hue; figures in text ink beside each bar; hover title gives the detail. */
function BarList({ rows, currency, empty }: { rows: { key: string; label: string; total: number | string; count: number }[]; currency: string; empty: string }) {
  if (!rows.length) return <EmptyState title={empty} className="py-8" />
  const max = Math.max(...rows.map((r) => toNumber(r.total)), 0)
  const sum = rows.reduce((acc, r) => acc + toNumber(r.total), 0)
  return (
    <ul className="space-y-3">
      {rows.map((r) => {
        const value = toNumber(r.total)
        const share = sum > 0 ? Math.round((value / sum) * 100) : 0
        return (
          <li key={r.key} className="grid grid-cols-[minmax(90px,140px)_1fr_auto] items-center gap-3 text-sm"
            title={`${r.label}: ${fmtMoney(value, currency)} · ${r.count} item${r.count === 1 ? '' : 's'} · ${share}% of total`}>
            <span className="truncate text-slate-700">{r.label}</span>
            <div className="h-3 w-full">
              <div className="h-3 rounded-r bg-primary-500" style={{ width: `${max > 0 ? Math.max(1, (value / max) * 100) : 0}%` }} />
            </div>
            <span className="text-right tabular-nums text-slate-900">
              {fmtMoney(value, currency)}
              <span className="ml-2 inline-block w-10 text-xs text-slate-500">{share}%</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

function StatusTable({ summary }: { summary: ExpenseSummary }) {
  const rows = NON_DRAFT.map((st) => ({ status: st, row: summary.by_status[st] })).filter((r) => r.row)
  if (!rows.length) return <EmptyState title="No claims submitted in this period" className="py-8" />
  return (
    <Table className="rounded-none border-0">
      <THead><tr><th>Status</th><th className="text-right">Claims</th><th className="text-right">Total</th></tr></THead>
      <TBody>
        {rows.map(({ status, row }) => (
          <tr key={status}>
            <td><ClaimStatusBadge status={status} /></td>
            <td className="text-right tabular-nums">{row?.count ?? 0}</td>
            <td className="text-right font-medium"><MoneyText value={row?.total} currency={summary.currency} /></td>
          </tr>
        ))}
      </TBody>
    </Table>
  )
}
