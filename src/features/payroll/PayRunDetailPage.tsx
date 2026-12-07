import { ArrowLeft, Banknote, CheckCircle2, Circle, Download, Eye, FileSpreadsheet, PlayCircle, RefreshCw, SlidersHorizontal, Trash2, Users, Wallet } from 'lucide-react'
import * as React from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import {
  downloadBankSheet, downloadPayrollRegister, type PayRun, type RunSummary, useDeletePayRun, useMarkPayRunPaid, usePayRun, useProcessPayRun, useRecalculatePayRun, useRunPayslips,
} from '@/api/payroll'
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, FormField, Input, Modal, PageHeader, SearchInput, Skeleton, Stat, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate, fmtDateTime, todayISO } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { AdjustmentsModal } from './components/AdjustmentsModal'
import { Amount, RunStatusBadge } from './components/shared'
import { fmtDays, fmtMoney, RUN_STATUS, toNum, useDebounced } from './utils'

type Confirm = 'process' | 'recalculate' | 'delete' | null

/** Admin / HR: one month's pay run, its payslips and lifecycle actions. */
export default function PayRunDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const run = usePayRun(id)
  const [search, setSearch] = React.useState('')
  const debounced = useDebounced(search.trim())
  const slips = useRunPayslips(id, debounced)
  const [summary, setSummary] = React.useState<RunSummary | null>((location.state as { summary?: RunSummary } | null)?.summary ?? null)
  const [confirm, setConfirm] = React.useState<Confirm>(null)
  const [paying, setPaying] = React.useState(false)
  const [adjusting, setAdjusting] = React.useState<string | null>(null)
  const [exporting, setExporting] = React.useState<'bank' | 'register' | null>(null)

  const recalc = useRecalculatePayRun()
  const processRun = useProcessPayRun()
  const remove = useDeletePayRun()

  const breadcrumb = <Link to="/payroll/runs" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3 w-3" /> Pay runs</Link>

  if (run.isPending) {
    return <div><PageHeader title="Pay run" breadcrumb={breadcrumb} /><div className="space-y-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-64 w-full" /></div></div>
  }
  if (run.isError) {
    return (
      <div>
        <PageHeader title="Pay run" breadcrumb={breadcrumb} />
        <Card><EmptyState icon={<Wallet className="h-10 w-10" />} title="Pay run not found" description={errorMessage(run.error)} action={<Button variant="secondary" onClick={() => navigate('/payroll/runs')}>All pay runs</Button>} /></Card>
      </div>
    )
  }

  const r = run.data
  const cur = r.currency
  const locked = r.status === 'paid'

  const doConfirm = async () => {
    try {
      if (confirm === 'recalculate') {
        const res = await recalc.mutateAsync(r.id)
        setSummary(res.summary)
        toast.success('Payslips recalculated', `${res.summary.computed} computed${res.summary.removed ? `, ${res.summary.removed} removed` : ''}${res.summary.skipped.length ? `, ${res.summary.skipped.length} skipped` : ''}.`)
      } else if (confirm === 'process') {
        await processRun.mutateAsync(r.id)
        toast.success(`${r.period_label} processed`, 'Employees can now see their payslips.')
      } else if (confirm === 'delete') {
        await remove.mutateAsync(r.id)
        toast.success('Draft pay run deleted')
        navigate('/payroll/runs', { replace: true })
      }
      setConfirm(null)
    } catch (err) {
      toast.error('Action failed', errorMessage(err))
    }
  }

  const exportFile = async (kind: 'bank' | 'register') => {
    setExporting(kind)
    try {
      await (kind === 'bank' ? downloadBankSheet(r) : downloadPayrollRegister(r))
    } catch (err) {
      toast.error('Download failed', errorMessage(err))
    } finally {
      setExporting(null)
    }
  }

  const confirmCopy: Record<Exclude<Confirm, null>, { title: string; description: string; label: string; danger?: boolean }> = {
    process: {
      title: `Process ${r.period_label} payroll?`,
      description: `${r.employee_count} employee${r.employee_count === 1 ? '' : 's'} will be able to see their payslip. You can still recalculate or adjust payslips until the run is marked paid.`,
      label: 'Process payroll',
    },
    recalculate: {
      title: 'Recalculate all payslips?',
      description: `Attendance, unpaid leave and salary structures for ${r.period_label} are read again. HR adjustments and loss-of-pay overrides are kept; employees who no longer qualify are removed.${r.status === 'processed' ? ' Employees will see the updated payslips.' : ''}`,
      label: 'Recalculate',
    },
    delete: {
      title: `Delete the ${r.period_label} draft?`,
      description: `All ${r.employee_count} draft payslips and their adjustments are removed. You can create the pay run again afterwards.`,
      label: 'Delete pay run',
      danger: true,
    },
  }

  const rows = slips.data ?? []
  const pending = recalc.isPending || processRun.isPending || remove.isPending

  return (
    <div>
      <PageHeader
        breadcrumb={breadcrumb}
        title={<span className="flex flex-wrap items-center gap-2">{r.period_label} payroll <RunStatusBadge status={r.status} /></span>}
        description={RUN_STATUS[r.status].hint}
        actions={<>
          {r.status === 'draft' && <Button variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setConfirm('delete')}><Trash2 className="h-4 w-4" /> Delete</Button>}
          {!locked && <Button variant="secondary" onClick={() => setConfirm('recalculate')}><RefreshCw className="h-4 w-4" /> Recalculate</Button>}
          {r.status === 'draft' && <Button onClick={() => setConfirm('process')} disabled={!r.employee_count}><PlayCircle className="h-4 w-4" /> Process</Button>}
          {r.status === 'processed' && <Button variant="success" onClick={() => setPaying(true)}><Banknote className="h-4 w-4" /> Mark as paid</Button>}
        </>}
      />

      <Timeline run={r} />

      {summary && <SummaryAlert summary={summary} onDismiss={() => setSummary(null)} />}

      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Employees" value={<span className="tabular-nums">{r.employee_count}</span>} icon={<Users className="h-5 w-5" />} />
        <Stat label="Gross earnings" value={<span className="tabular-nums">{fmtMoney(r.total_gross, cur, 0)}</span>} />
        <Stat label="Deductions" value={<span className="tabular-nums">{fmtMoney(r.total_deductions, cur, 0)}</span>} />
        <Stat label="Net pay" value={<span className="tabular-nums">{fmtMoney(r.total_net, cur, 0)}</span>} hint="To transfer to employees" />
        <Stat label="Employer cost" value={<span className="tabular-nums">{fmtMoney(r.total_employer, cur, 0)}</span>} hint="PF / ESI contributions" />
      </div>

      <Card>
        <CardHeader title="Payslips" description={r.notes ? `Notes: ${r.notes}` : 'Click a row to open the payslip.'}
          action={<div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" loading={exporting === 'bank'} onClick={() => exportFile('bank')} disabled={!r.employee_count}><Download className="h-4 w-4" /> Bank transfer sheet</Button>
            <Button size="sm" variant="secondary" loading={exporting === 'register'} onClick={() => exportFile('register')} disabled={!r.employee_count}><FileSpreadsheet className="h-4 w-4" /> Payroll register</Button>
          </div>} />
        <div className="px-5 py-3"><SearchInput value={search} onChange={setSearch} placeholder="Search by name or employee code" className="max-w-sm" /></div>
        {slips.isPending ? <div className="p-5"><Skeleton className="h-48 w-full" /></div> : slips.isError ? (
          <div className="p-5"><Alert kind="error">{errorMessage(slips.error)}</Alert></div>
        ) : !rows.length ? (
          <EmptyState title={debounced ? 'No matching payslips' : 'No payslips in this run'}
            description={debounced ? 'Try a different name or code.' : 'Nobody had a salary structure for this month. Set up salary structures, then recalculate.'}
            action={debounced ? undefined : <Button variant="secondary" onClick={() => navigate('/payroll/structures?missing=1')}>Set up salaries</Button>} />
        ) : (
          <Table className="rounded-none border-0 border-t">
            <THead><tr><th>Employee</th><th className="text-right">Paid days</th><th className="text-right">LOP</th><th className="text-right">Gross</th><th className="text-right">Deductions</th><th className="text-right">Net pay</th><th /></tr></THead>
            <TBody>
              {rows.map((s) => (
                <tr key={s.id} className="cursor-pointer" onClick={() => navigate(`/payroll/payslips/${s.id}`, { state: { from: `/payroll/runs/${r.id}`, label: `${r.period_label} pay run` } })}>
                  <td>
                    <div className="flex items-center gap-2">
                      <EmployeeCell e={s.employee_detail} />
                      {s.has_adjustments && <Badge color="bg-violet-100 text-violet-800">Adjusted</Badge>}
                    </div>
                  </td>
                  <td className="text-right tabular-nums">{fmtDays(s.paid_days)}<span className="text-xs text-slate-400"> / {fmtDays(s.days_in_month)}</span></td>
                  <td className={cn('text-right tabular-nums', toNum(s.lop_days) > 0 && 'text-amber-700')}>
                    {fmtDays(s.lop_days)}{s.lop_override !== null && <span className="ml-1 text-[10px] uppercase text-slate-400" title="Set by HR">override</span>}
                  </td>
                  <td className="text-right"><Amount value={s.gross_earnings} currency={s.currency} /></td>
                  <td className="text-right text-slate-600"><Amount value={s.total_deductions} currency={s.currency} /></td>
                  <td className={cn('text-right font-semibold', toNum(s.net_pay) < 0 && 'text-rose-700')}><Amount value={s.net_pay} currency={s.currency} /></td>
                  <td className="whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" variant="ghost" aria-label="View payslip" onClick={() => navigate(`/payroll/payslips/${s.id}`, { state: { from: `/payroll/runs/${r.id}`, label: `${r.period_label} pay run` } })}><Eye className="h-4 w-4" /></Button>
                    {!locked && <Button size="sm" variant="ghost" onClick={() => setAdjusting(s.id)}><SlidersHorizontal className="h-4 w-4" /> Adjust</Button>}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
        )}
      </Card>

      {confirm && (
        <ConfirmDialog open onClose={() => !pending && setConfirm(null)} onConfirm={doConfirm} loading={pending}
          title={confirmCopy[confirm].title} description={confirmCopy[confirm].description} confirmLabel={confirmCopy[confirm].label} danger={confirmCopy[confirm].danger} />
      )}
      {paying && <MarkPaidModal run={r} onClose={() => setPaying(false)} />}
      {adjusting && <AdjustmentsModal payslipId={adjusting} onClose={() => setAdjusting(null)} />}
    </div>
  )
}

function Timeline({ run }: { run: PayRun }) {
  const steps = [
    { label: 'Computed', done: !!run.computed_at, at: run.computed_at ? fmtDateTime(run.computed_at) : 'Not computed yet' },
    { label: 'Processed', done: !!run.processed_at, at: run.processed_at ? fmtDateTime(run.processed_at) : 'Payslips hidden from employees' },
    { label: 'Paid', done: run.status === 'paid', at: run.payment_date ? `Paid on ${fmtDate(run.payment_date)}` : 'Awaiting salary transfer' },
  ]
  return (
    <Card className="mb-4 px-5 py-3">
      <ol className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-6">
        {steps.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2">
            {s.done ? <CheckCircle2 className="h-5 w-5 text-emerald-600" /> : <Circle className="h-5 w-5 text-slate-300" />}
            <div>
              <p className={cn('text-sm font-medium', !s.done && 'text-slate-500')}>{s.label}</p>
              <p className="text-xs text-slate-500">{s.at}</p>
            </div>
            {i < steps.length - 1 && <span className="ml-4 hidden h-px w-10 bg-slate-200 sm:block" />}
          </li>
        ))}
      </ol>
    </Card>
  )
}

function SummaryAlert({ summary, onDismiss }: { summary: RunSummary; onDismiss: () => void }) {
  const { computed, skipped, removed } = summary
  return (
    <Alert kind={skipped.length ? 'warning' : 'success'} className="mb-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4">
        <p>
          <b className="tabular-nums">{computed}</b> payslip{computed === 1 ? '' : 's'} computed
          {removed > 0 && <>, <b className="tabular-nums">{removed}</b> removed (no longer eligible)</>}
          {skipped.length > 0 && <>, <b className="tabular-nums">{skipped.length}</b> employee{skipped.length === 1 ? '' : 's'} skipped:</>}
        </p>
        <button type="button" onClick={onDismiss} className="text-xs underline">Dismiss</button>
      </div>
      {skipped.length > 0 && (
        <ul className="mt-1 list-disc space-y-0.5 pl-5">
          {skipped.slice(0, 10).map((s) => (
            <li key={s.employee}>
              <Link to={`/payroll/structures/${s.employee}`} className="font-medium underline">{s.name}</Link> · {s.reason}
            </li>
          ))}
          {skipped.length > 10 && <li>and {skipped.length - 10} more. <Link to="/payroll/structures?missing=1" className="underline">See everyone without a salary</Link></li>}
        </ul>
      )}
    </Alert>
  )
}

function MarkPaidModal({ run, onClose }: { run: PayRun; onClose: () => void }) {
  const markPaid = useMarkPayRunPaid()
  const periodStart = `${run.year}-${String(run.month).padStart(2, '0')}-01`
  const [date, setDate] = React.useState(todayISO() < periodStart ? periodStart : todayISO())
  const errs = fieldErrors(markPaid.error)

  const submit = async () => {
    try {
      await markPaid.mutateAsync({ id: run.id, payment_date: date })
      toast.success(`${run.period_label} marked as paid`, 'Employees have been notified that their payslips are ready.')
      onClose()
    } catch (err) {
      if (!fieldErrors(err).payment_date) toast.error('Could not mark as paid', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={`Mark ${run.period_label} as paid`} size="sm"
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button variant="success" onClick={submit} loading={markPaid.isPending} disabled={!date || date < periodStart}>Mark as paid</Button>
      </>}>
      <div className="space-y-4">
        <FormField label="Payment date" required error={errs.payment_date ?? (date && date < periodStart ? 'Cannot be before the pay period.' : undefined)} hint="The day salaries were credited">
          <Input type="date" value={date} min={periodStart} onChange={(e) => setDate(e.target.value)} />
        </FormField>
        <div className="rounded-md bg-slate-50 p-3 text-sm tabular-nums">
          <div className="flex justify-between"><span className="text-slate-600">Employees</span><b>{run.employee_count}</b></div>
          <div className="flex justify-between"><span className="text-slate-600">Net pay transferred</span><b>{fmtMoney(run.total_net, run.currency)}</b></div>
        </div>
        <Alert kind="warning">This cannot be undone. The pay run is locked (no more recalculation or adjustments) and every employee is notified that their payslip is ready.</Alert>
      </div>
    </Modal>
  )
}
