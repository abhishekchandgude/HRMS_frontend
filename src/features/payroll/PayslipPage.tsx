import { ArrowLeft, FileText, Printer, SlidersHorizontal } from 'lucide-react'
import * as React from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type Payslip, type PayslipLine, usePayslip } from '@/api/payroll'
import { useCan } from '@/app/guards'
import { Alert, Badge, Button, Card, CardBody, CardHeader, DL, EmptyState, PageHeader, Skeleton } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { AdjustmentsModal } from './components/AdjustmentsModal'
import { Amount, RunStatusBadge } from './components/shared'
import { printPayslip } from './printPayslip'
import { ADJUSTMENT_CATEGORIES, fmtDays, fmtMoney, toNum } from './utils'

/** One payslip. Employees reach only their own (processed / paid); admin / HR any, and can adjust it until the run is paid. */
export default function PayslipPage() {
  const { id } = useParams()
  const { isStaff } = useCan()
  const location = useLocation()
  const navigate = useNavigate()
  const q = usePayslip(id)
  const [adjusting, setAdjusting] = React.useState(false)
  const slip = q.data

  const from = (location.state as { from?: string; label?: string } | null) ?? null
  const back = from?.from ?? (isStaff && slip ? `/payroll/runs/${slip.run}` : '/payroll')
  const backLabel = from?.label ?? (isStaff && slip ? slip.period_label + ' pay run' : 'My pay')
  const breadcrumb = <Link to={back} className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3 w-3" /> {backLabel}</Link>

  if (q.isPending) {
    return (
      <div>
        <PageHeader title="Payslip" breadcrumb={breadcrumb} />
        <div className="space-y-4"><Skeleton className="h-28 w-full" /><Skeleton className="h-64 w-full" /></div>
      </div>
    )
  }
  if (q.isError || !slip) {
    const status = (q.error as { response?: { status?: number } } | null)?.response?.status
    const notFound = status === 404 || status === 403
    return (
      <div>
        <PageHeader title="Payslip" breadcrumb={breadcrumb} />
        <Card>
          <EmptyState icon={<FileText className="h-10 w-10" />} title={notFound ? 'Payslip not available' : 'Could not load the payslip'}
            description={notFound ? 'It does not exist, belongs to someone else, or its pay run has not been processed yet.' : errorMessage(q.error)}
            action={<Button variant="secondary" onClick={() => navigate('/payroll')}>Back to payroll</Button>} />
        </Card>
      </div>
    )
  }

  const canAdjust = isStaff && slip.run_status !== 'paid'
  const onPrint = () => {
    if (!printPayslip(slip)) toast.error('Pop-up blocked', 'Allow pop-ups for this site to print or save the payslip as PDF.')
  }

  return (
    <div>
      <PageHeader
        breadcrumb={breadcrumb}
        title={<span className="flex flex-wrap items-center gap-2">Payslip · {slip.period_label} <RunStatusBadge status={slip.run_status} /></span>}
        description={isStaff ? `${slip.employee_detail.full_name} (${slip.employee_detail.employee_code})` : slip.payment_date ? `Paid on ${fmtDate(slip.payment_date)}` : 'Salary transfer pending'}
        actions={<>
          {isStaff && <Button variant="secondary" onClick={() => navigate(`/payroll/runs/${slip.run}`)}>Open pay run</Button>}
          {canAdjust && <Button variant="secondary" onClick={() => setAdjusting(true)}><SlidersHorizontal className="h-4 w-4" /> Adjust</Button>}
          <Button onClick={onPrint}><Printer className="h-4 w-4" /> Print / save PDF</Button>
        </>}
      />

      {isStaff && slip.run_status === 'draft' && <Alert kind="info" className="mb-4">Draft: the employee cannot see this payslip until the pay run is processed.</Alert>}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardBody className="space-y-5">
              <CompanyAndEmployee slip={slip} />
              <div className="grid grid-cols-2 overflow-hidden rounded-md border border-slate-200 sm:grid-cols-4">
                <DayBox label="Days in month" value={fmtDays(slip.days_in_month)} />
                <DayBox label="Days employed" value={fmtDays(slip.working_days)} />
                <DayBox label="Loss of pay" value={fmtDays(slip.lop_days)} hint={slip.meta?.lop_source === 'override' ? 'set by HR' : toNum(slip.lop_days) > 0 ? 'from attendance' : undefined} warn={toNum(slip.lop_days) > 0} />
                <DayBox label="Paid days" value={fmtDays(slip.paid_days)} />
              </div>
              <div className="grid gap-6 md:grid-cols-2">
                <LinesTable title="Earnings" lines={slip.lines.filter((l) => l.kind === 'earning')} total={slip.gross_earnings} totalLabel="Gross earnings" currency={slip.currency} />
                <LinesTable title="Deductions" lines={slip.lines.filter((l) => l.kind === 'deduction')} total={slip.total_deductions} totalLabel="Total deductions" currency={slip.currency} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-primary-50 px-4 py-3">
                <span className="text-sm font-medium text-primary-800">Net pay</span>
                <span className="text-2xl font-semibold tabular-nums text-primary-900">{fmtMoney(slip.net_pay, slip.currency)}</span>
              </div>
            </CardBody>
          </Card>

          {isStaff && slip.adjustments.length > 0 && (
            <Card>
              <CardHeader title="Adjustments" description="One-off items entered by HR for this month."
                action={canAdjust ? <Button size="sm" variant="secondary" onClick={() => setAdjusting(true)}>Edit</Button> : undefined} />
              <ul className="divide-y divide-slate-100">
                {slip.adjustments.map((a, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <div>
                      <p className="font-medium">{ADJUSTMENT_CATEGORIES[a.category]?.label ?? a.category}{a.note && <span className="font-normal text-slate-500"> · {a.note}</span>}</p>
                      <p className="text-xs text-slate-500">{a.kind === 'earning' ? (a.taxable ? 'Taxable earning' : 'Non-taxable earning') : 'Deduction'}</p>
                    </div>
                    <Amount value={a.amount} currency={slip.currency} className={a.kind === 'deduction' ? 'text-rose-700' : 'text-emerald-700'} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Cost to company" />
            <CardBody className="space-y-2 text-sm">
              <Row label="Annual CTC" value={<Amount value={slip.annual_ctc} currency={slip.currency} />} />
              {slip.employer_lines.map((l) => <Row key={l.code} label={l.name} value={<Amount value={l.amount} currency={slip.currency} />} muted />)}
              <Row label="Employer contributions" value={<Amount value={slip.employer_contributions} currency={slip.currency} />} />
              <p className="pt-1 text-xs text-slate-500">Employer contributions are paid on your behalf and are not part of take-home pay.</p>
            </CardBody>
          </Card>

          {slip.meta?.tds && (
            <Card>
              <CardHeader title="Income tax estimate" description={`${slip.meta.tds.regime === 'new' ? 'New' : slip.meta.tds.regime} tax regime, projected for the year`} />
              <CardBody className="space-y-2 text-sm">
                <Row label="Projected annual income" value={<Amount value={slip.meta.tds.projected_annual_income} currency={slip.currency} />} />
                <Row label="Standard deduction" value={<Amount value={slip.meta.tds.standard_deduction} currency={slip.currency} />} muted />
                <Row label="Taxable income" value={<Amount value={slip.meta.tds.taxable_income} currency={slip.currency} />} />
                <Row label="Estimated annual tax" value={<Amount value={slip.meta.tds.annual_tax} currency={slip.currency} />} />
                <p className="pt-1 text-xs text-slate-500">TDS each month is an estimate based on your current salary. Declarations and other income are not considered.</p>
              </CardBody>
            </Card>
          )}

          {isStaff && (
            <Card>
              <CardBody className="text-xs text-slate-500">Last computed {fmtDateTime(slip.updated_at)}{slip.has_adjustments ? ' · includes HR adjustments' : ''}</CardBody>
            </Card>
          )}
        </div>
      </div>

      {adjusting && <AdjustmentsModal payslipId={slip.id} onClose={() => setAdjusting(false)} />}
    </div>
  )
}

function CompanyAndEmployee({ slip }: { slip: Payslip }) {
  const info = slip.employee_info ?? {}
  const c = slip.company
  return (
    <>
      {c && (
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            {c.logo && <img src={c.logo} alt="" className="h-10 max-w-[140px] object-contain" />}
            <div>
              <p className="font-semibold text-slate-900">{c.name}</p>
              {c.address && <p className="whitespace-pre-line text-xs text-slate-500">{c.address}</p>}
            </div>
          </div>
          <div className="text-right text-xs text-slate-500">
            <p className="text-sm font-medium text-slate-800">Payslip for {slip.period_label}</p>
            {slip.payment_date && <p>Paid on {fmtDate(slip.payment_date)}</p>}
          </div>
        </div>
      )}
      <DL cols={3} items={[
        { label: 'Employee', value: info.full_name || slip.employee_detail.full_name },
        { label: 'Employee code', value: info.employee_code || slip.employee_detail.employee_code },
        { label: 'Designation', value: info.designation || '—' },
        { label: 'Department', value: info.department || '—' },
        { label: 'Location', value: info.location || '—' },
        { label: 'Date of joining', value: info.date_joined ? fmtDate(info.date_joined) : '—' },
        { label: 'Bank', value: info.bank_name ? `${info.bank_name}${info.account_masked ? ` · ${info.account_masked}` : ''}` : <span className="text-amber-700">Not on file</span> },
        { label: 'IFSC / SWIFT', value: info.ifsc || '—' },
        { label: 'PAN / tax id', value: info.pan || '—' },
      ]} />
    </>
  )
}

function DayBox({ label, value, hint, warn }: { label: string; value: string; hint?: string; warn?: boolean }) {
  return (
    <div className="border-b border-r border-slate-200 px-3 py-2 text-center last:border-r-0 sm:border-b-0">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-lg font-semibold tabular-nums ${warn ? 'text-amber-700' : ''}`}>{value}</p>
      {hint && <p className="text-[11px] text-slate-400">{hint}</p>}
    </div>
  )
}

function LinesTable({ title, lines, total, totalLabel, currency }: { title: string; lines: PayslipLine[]; total: string; totalLabel: string; currency: string }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <table className="w-full text-sm">
        <tbody className="divide-y divide-slate-100">
          {!lines.length && <tr><td className="py-2 text-slate-400">None</td><td /></tr>}
          {lines.map((l, i) => (
            <tr key={`${l.code}-${i}`}>
              <td className="py-2 pr-3">{l.name}{l.adjustment && <Badge className="ml-2">one-off</Badge>}</td>
              <td className="py-2 text-right"><Amount value={l.amount} currency={currency} /></td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="py-2 pr-3">{totalLabel}</td>
            <td className="py-2 text-right"><Amount value={total} currency={currency} /></td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}

function Row({ label, value, muted }: { label: string; value: React.ReactNode; muted?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-3 ${muted ? 'text-slate-500' : ''}`}>
      <span>{label}</span>
      {value}
    </div>
  )
}
