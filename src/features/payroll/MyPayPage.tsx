import { ChevronRight, FileText, History, Wallet } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type PayslipListItem, type SalaryStructure, useMyPayslips, useMyStructures } from '@/api/payroll'
import { Alert, Button, Card, CardBody, CardHeader, EmptyState, Modal, Select, Skeleton, Stat, Table, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'

import { Amount, PayrollHeader, RunStatusBadge, SalaryBreakdown, StructureStatusBadge } from './components/shared'
import { fmtDays, fmtMoney, fyLabel, fyStartYear, toNum } from './utils'

const FROM_MY_PAY = { from: '/payroll', label: 'My pay' }

/** Employee self-service: own payslips with year-to-date totals, and own salary structure. */
export default function MyPayPage() {
  const [fy, setFy] = React.useState<number | undefined>(undefined)
  const slips = useMyPayslips(fy)
  const structures = useMyStructures()
  const navigate = useNavigate()
  const [historyOpen, setHistoryOpen] = React.useState(false)

  const data = slips.data
  const currency = data?.currency
  const ytd = data?.ytd ?? null
  const noProfile = !!data && data.ytd === null

  // FY start month from the YTD window (e.g. April for India), then every FY that has a payslip.
  const fyStartMonth = ytd ? Number(ytd.from.slice(5, 7)) : 1
  const currentFy = ytd ? Number(ytd.from.slice(0, 4)) : undefined
  const fyOptions = React.useMemo(() => {
    const set = new Set<number>()
    for (const s of data?.results ?? []) set.add(fyStartYear(s.year, s.month, fyStartMonth))
    if (currentFy) set.add(currentFy)
    return [...set].sort((a, b) => b - a)
  }, [data?.results, fyStartMonth, currentFy])

  const inFy = (data?.results ?? []).filter((s) => !ytd || fyStartYear(s.year, s.month, fyStartMonth) === currentFy)
  const latest = data?.results[0]

  return (
    <div>
      <PayrollHeader description="Your payslips, year-to-date earnings and salary structure." />

      {slips.isError ? (
        <Alert kind="error" className="mb-6">{errorMessage(slips.error, 'Could not load your payslips')}</Alert>
      ) : noProfile ? (
        <Card><EmptyState icon={<Wallet className="h-10 w-10" />} title="No employee profile" description="Your account is not linked to an employee record, so there are no payslips to show. Ask HR to link your profile." /></Card>
      ) : (
        <>
          {/* Year to date */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-slate-700">Year to date {ytd && <span className="font-normal text-slate-500">· {fmtDate(ytd.from)} – {fmtDate(ytd.to)}</span>}</h2>
            {fyOptions.length > 0 && (
              <Select value={currentFy ?? ''} onChange={(e) => setFy(Number(e.target.value))} className="w-36" aria-label="Financial year">
                {fyOptions.map((y) => <option key={y} value={y}>{fyLabel(y, fyStartMonth)}</option>)}
              </Select>
            )}
          </div>
          <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {slips.isPending ? Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24" />) : ytd && (
              <>
                <Stat label="Net pay" value={<span className="tabular-nums">{fmtMoney(ytd.net, currency, 0)}</span>} hint={`${ytd.count} payslip${ytd.count === 1 ? '' : 's'} in ${ytd.label}`} icon={<Wallet className="h-5 w-5" />} />
                <Stat label="Gross earnings" value={<span className="tabular-nums">{fmtMoney(ytd.gross, currency, 0)}</span>} />
                <Stat label="Deductions" value={<span className="tabular-nums">{fmtMoney(ytd.deductions, currency, 0)}</span>} />
                <Stat label="Income tax (TDS)" value={<span className="tabular-nums">{fmtMoney(ytd.tds, currency, 0)}</span>} hint={toNum(ytd.pf) > 0 ? `PF contributed: ${fmtMoney(ytd.pf, currency, 0)}` : undefined} />
              </>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <Card className="self-start">
              <CardHeader title="Payslips" description={ytd ? `${ytd.label}. Payslips appear here once payroll is processed.` : undefined}
                action={latest ? <Button size="sm" variant="secondary" onClick={() => navigate(`/payroll/payslips/${latest.id}`, { state: FROM_MY_PAY })}><FileText className="h-4 w-4" /> Latest payslip</Button> : undefined} />
              {slips.isPending ? <CardBody><Skeleton className="h-40 w-full" /></CardBody> : !inFy.length ? (
                <EmptyState icon={<FileText className="h-9 w-9" />} title="No payslips yet"
                  description={data?.results.length ? 'No payslips in this financial year. Pick another year above.' : 'Your payslips will show here after HR processes the month\'s payroll.'} />
              ) : (
                <Table className="rounded-none border-0 border-t">
                  <THead><tr><th>Month</th><th>Status</th><th className="text-right">Paid days</th><th className="text-right">Gross</th><th className="text-right">Deductions</th><th className="text-right">Net pay</th><th /></tr></THead>
                  <TBody>
                    {inFy.map((s) => <PayslipRow key={s.id} s={s} onOpen={() => navigate(`/payroll/payslips/${s.id}`, { state: FROM_MY_PAY })} />)}
                  </TBody>
                </Table>
              )}
            </Card>

            <MySalaryCard current={structures.data?.current ?? null} history={structures.data?.history ?? []} currency={structures.data?.currency}
              loading={structures.isPending} error={structures.isError ? errorMessage(structures.error) : null} onHistory={() => setHistoryOpen(true)} />
          </div>
        </>
      )}

      <Modal open={historyOpen} onClose={() => setHistoryOpen(false)} title="Salary history" description="Every salary revision on record, newest first." size="lg">
        <StructureHistory items={structures.data?.history ?? []} currency={structures.data?.currency} />
      </Modal>
    </div>
  )
}

function PayslipRow({ s, onOpen }: { s: PayslipListItem; onOpen: () => void }) {
  return (
    <tr className="cursor-pointer" onClick={onOpen}>
      <td className="font-medium whitespace-nowrap">{s.period_label}</td>
      <td className="whitespace-nowrap">
        {s.run_status === 'paid' && s.payment_date ? <span className="text-xs text-emerald-700">Paid {fmtDate(s.payment_date)}</span> : <RunStatusBadge status={s.run_status} />}
      </td>
      <td className="text-right tabular-nums">{fmtDays(s.paid_days)}<span className="text-xs text-slate-400"> / {fmtDays(s.days_in_month)}</span></td>
      <td className="text-right"><Amount value={s.gross_earnings} currency={s.currency} /></td>
      <td className="text-right text-slate-600"><Amount value={s.total_deductions} currency={s.currency} /></td>
      <td className="text-right font-semibold"><Amount value={s.net_pay} currency={s.currency} /></td>
      <td className="text-right"><Link to={`/payroll/payslips/${s.id}`} state={FROM_MY_PAY} onClick={(e) => e.stopPropagation()} className="inline-flex items-center text-xs text-primary-600 hover:underline">View <ChevronRight className="h-3.5 w-3.5" /></Link></td>
    </tr>
  )
}

function MySalaryCard({ current, history, currency, loading, error, onHistory }: { current: SalaryStructure | null; history: SalaryStructure[]; currency?: string; loading: boolean; error: string | null; onHistory: () => void }) {
  const upcoming = history.filter((h) => !h.is_current && h.effective_from > (current?.effective_from ?? '')).at(-1)
  return (
    <Card className="self-start">
      <CardHeader title="My salary" description={current ? `In effect since ${fmtDate(current.effective_from)}` : undefined}
        action={history.length > 0 ? <Button size="sm" variant="ghost" onClick={onHistory}><History className="h-4 w-4" /> History</Button> : undefined} />
      <CardBody>
        {loading ? <Skeleton className="h-48 w-full" /> : error ? <Alert kind="error">{error}</Alert> : !current ? (
          <EmptyState className="py-8" icon={<Wallet className="h-8 w-8" />} title="No salary structure yet"
            description={upcoming ? `A salary structure starts on ${fmtDate(upcoming.effective_from)}.` : 'HR has not set up your salary structure yet.'} />
        ) : (
          <>
            <div className="mb-4">
              <p className="text-xs uppercase tracking-wide text-slate-500">Annual CTC</p>
              <p className="text-2xl font-semibold tabular-nums">{fmtMoney(current.annual_ctc, currency, 0)}</p>
              <p className="text-xs text-slate-500 tabular-nums">Monthly gross {fmtMoney(current.monthly_gross, currency)}</p>
            </div>
            {upcoming && <Alert kind="info" className="mb-4">A revised salary of {fmtMoney(upcoming.annual_ctc, currency, 0)} takes effect on {fmtDate(upcoming.effective_from)}.</Alert>}
            <SalaryBreakdown lines={current.lines} monthlyGross={current.monthly_gross} monthlyDeductions={current.monthly_deductions} employerPf={current.employer_pf} annualCtc={current.annual_ctc} currency={currency} />
          </>
        )}
      </CardBody>
    </Card>
  )
}

function StructureHistory({ items, currency }: { items: SalaryStructure[]; currency?: string }) {
  const [open, setOpen] = React.useState<string | null>(null)
  if (!items.length) return <EmptyState title="No salary history" />
  return (
    <div className="space-y-2">
      {items.map((s, i) => {
        const prev = items[i + 1]
        const change = prev && toNum(prev.annual_ctc) > 0 ? ((toNum(s.annual_ctc) - toNum(prev.annual_ctc)) / toNum(prev.annual_ctc)) * 100 : null
        return (
          <div key={s.id} className="rounded-md border border-slate-200">
            <button type="button" onClick={() => setOpen(open === s.id ? null : s.id)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-slate-50">
              <div>
                <p className="font-medium tabular-nums">{fmtMoney(s.annual_ctc, currency, 0)} <span className="text-xs font-normal text-slate-500">per year</span></p>
                <p className="text-xs text-slate-500">From {fmtDate(s.effective_from)}{s.notes ? ` · ${s.notes}` : ''}</p>
              </div>
              <div className="flex items-center gap-2">
                {change !== null && Math.abs(change) >= 0.05 && <span className={`text-xs tabular-nums ${change > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>{change > 0 ? '+' : ''}{change.toFixed(1)}%</span>}
                <StructureStatusBadge isCurrent={s.is_current} effectiveFrom={s.effective_from} />
                <ChevronRight className={`h-4 w-4 text-slate-400 transition-transform ${open === s.id ? 'rotate-90' : ''}`} />
              </div>
            </button>
            {open === s.id && (
              <div className="border-t border-slate-100 px-4 py-3">
                <SalaryBreakdown lines={s.lines} monthlyGross={s.monthly_gross} monthlyDeductions={s.monthly_deductions} employerPf={s.employer_pf} annualCtc={s.annual_ctc} currency={currency} />
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
