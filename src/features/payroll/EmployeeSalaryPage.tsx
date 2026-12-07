import { ArrowLeft, FileText, Pencil, Plus, Trash2, Wallet } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { useEmployeesLite } from '@/api/leave'
import { type SalaryStructure, usePayrollSettings, usePayslips, useDeleteStructure, useStructures } from '@/api/payroll'
import { Alert, Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, PageHeader, Pagination, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate } from '@/lib/utils'

import { StructureFormModal } from './components/StructureFormModal'
import { Amount, RunStatusBadge, SalaryBreakdown, StructureStatusBadge } from './components/shared'
import { fmtDays, fmtMoney, toNum } from './utils'

const SLIP_PAGE = 12

type Editing = { mode: 'new'; base: SalaryStructure | null } | { mode: 'edit'; structure: SalaryStructure } | null

/** Admin / HR: one employee's salary structures (history, revisions) and payslips. */
export default function EmployeeSalaryPage() {
  const { employeeId = '' } = useParams()
  const navigate = useNavigate()
  const structures = useStructures({ employee: employeeId, page_size: 100 }, !!employeeId)
  const lite = useEmployeesLite()
  const settings = usePayrollSettings()
  const [slipPage, setSlipPage] = React.useState(1)
  const slips = usePayslips({ employee: employeeId, page: slipPage, page_size: SLIP_PAGE }, !!employeeId)
  const remove = useDeleteStructure()
  const [editing, setEditing] = React.useState<Editing>(null)
  const [toDelete, setToDelete] = React.useState<SalaryStructure | null>(null)

  const list = structures.data?.results ?? []
  const employee = list[0]?.employee_detail ?? lite.data?.find((e) => e.id === employeeId)
  const currency = list[0]?.currency ?? settings.data?.currency
  const current = list.find((s) => s.is_current) ?? null
  const latest = list[0] ?? null
  const name = employee?.full_name ?? 'Employee'

  const onDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success('Salary structure deleted')
      setToDelete(null)
    } catch (err) {
      toast.error('Could not delete', errorMessage(err))
    }
  }

  const breadcrumb = <Link to="/payroll/structures" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3 w-3" /> Salary structures</Link>

  return (
    <div>
      <PageHeader breadcrumb={breadcrumb}
        title={employee ? `${employee.full_name} · Salary` : 'Employee salary'}
        description={employee ? [employee.employee_code, employee.designation_title, employee.department_name].filter(Boolean).join(' · ') : undefined}
        actions={list.length > 0 ? <Button onClick={() => setEditing({ mode: 'new', base: latest })}><Plus className="h-4 w-4" /> New revision</Button> : undefined} />

      {structures.isPending ? <Skeleton className="h-64 w-full" /> : structures.isError ? (
        <Alert kind="error">{errorMessage(structures.error, 'Could not load salary structures')}</Alert>
      ) : !list.length ? (
        <Card>
          <EmptyState icon={<Wallet className="h-10 w-10" />} title="No salary structure yet"
            description={`${name} is skipped in pay runs until a salary structure is set up. Enter the annual CTC and the components are split for you.`}
            action={<Button onClick={() => setEditing({ mode: 'new', base: null })}><Plus className="h-4 w-4" /> Set up salary</Button>} />
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
          <div className="space-y-6">
            <Card>
              <CardHeader title="Salary history" description="A structure applies from its effective date until the next one." />
              <Table className="rounded-none border-0 border-t">
                <THead><tr><th>Effective from</th><th className="text-right">Annual CTC</th><th className="text-right">Monthly gross</th><th className="text-right">Employer PF</th><th>Status</th><th>Notes</th><th /></tr></THead>
                <TBody>
                  {list.map((s) => (
                    <tr key={s.id}>
                      <td className="whitespace-nowrap font-medium">{fmtDate(s.effective_from)}</td>
                      <td className="text-right"><Amount value={s.annual_ctc} currency={currency} decimals={0} /></td>
                      <td className="text-right text-slate-600"><Amount value={s.monthly_gross} currency={currency} /></td>
                      <td className="text-right text-slate-600"><Amount value={s.employer_pf} currency={currency} /></td>
                      <td><StructureStatusBadge isCurrent={s.is_current} effectiveFrom={s.effective_from} /></td>
                      <td className="max-w-[200px]"><p className="truncate text-slate-600" title={s.notes}>{s.notes || <span className="text-slate-400">—</span>}</p></td>
                      <td className="whitespace-nowrap text-right">
                        <Button size="sm" variant="ghost" onClick={() => setEditing({ mode: 'edit', structure: s })} aria-label="Edit structure"><Pencil className="h-4 w-4" /></Button>
                        <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setToDelete(s)} aria-label="Delete structure"><Trash2 className="h-4 w-4" /></Button>
                      </td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            </Card>

            <Card>
              <CardHeader title="Payslips" description="Every pay run this employee was part of, including drafts." />
              {slips.isPending ? <CardBody><Skeleton className="h-32 w-full" /></CardBody> : slips.isError ? (
                <CardBody><Alert kind="error">{errorMessage(slips.error)}</Alert></CardBody>
              ) : !slips.data.results.length ? (
                <EmptyState icon={<FileText className="h-8 w-8" />} title="No payslips yet" description="Payslips appear once a pay run includes this employee." />
              ) : (
                <>
                  <Table className="rounded-none border-0 border-t">
                    <THead><tr><th>Month</th><th>Run</th><th className="text-right">Paid days</th><th className="text-right">Gross</th><th className="text-right">Deductions</th><th className="text-right">Net pay</th></tr></THead>
                    <TBody>
                      {slips.data.results.map((p) => (
                        <tr key={p.id} className="cursor-pointer" onClick={() => navigate(`/payroll/payslips/${p.id}`, { state: { from: `/payroll/structures/${employeeId}`, label: name } })}>
                          <td className="whitespace-nowrap font-medium">{p.period_label}</td>
                          <td><RunStatusBadge status={p.run_status} /></td>
                          <td className="text-right tabular-nums">{fmtDays(p.paid_days)}<span className="text-xs text-slate-400"> / {fmtDays(p.days_in_month)}</span></td>
                          <td className="text-right"><Amount value={p.gross_earnings} currency={p.currency} /></td>
                          <td className="text-right text-slate-600"><Amount value={p.total_deductions} currency={p.currency} /></td>
                          <td className="text-right font-semibold"><Amount value={p.net_pay} currency={p.currency} /></td>
                        </tr>
                      ))}
                    </TBody>
                  </Table>
                  <div className="px-4"><Pagination page={slipPage} pageSize={SLIP_PAGE} count={slips.data.count} onPage={setSlipPage} /></div>
                </>
              )}
            </Card>
          </div>

          <Card className="self-start">
            <CardHeader title={current ? 'Current salary' : 'No salary in force today'}
              description={current ? `Since ${fmtDate(current.effective_from)}${current.notes ? ` · ${current.notes}` : ''}` : latest ? `The next structure starts on ${fmtDate(list.at(-1)?.effective_from)}.` : undefined}
              action={current ? <Button size="sm" variant="secondary" onClick={() => setEditing({ mode: 'edit', structure: current })}><Pencil className="h-4 w-4" /> Edit</Button> : undefined} />
            <CardBody>
              {current ? (
                <>
                  <div className="mb-4 grid grid-cols-2 gap-3">
                    <div><p className="text-xs uppercase tracking-wide text-slate-500">Annual CTC</p><p className="text-xl font-semibold tabular-nums">{fmtMoney(current.annual_ctc, currency, 0)}</p></div>
                    <div><p className="text-xs uppercase tracking-wide text-slate-500">Monthly gross</p><p className="text-xl font-semibold tabular-nums">{fmtMoney(current.monthly_gross, currency, 0)}</p></div>
                  </div>
                  <SalaryBreakdown lines={current.lines} monthlyGross={current.monthly_gross} monthlyDeductions={current.monthly_deductions} employerPf={current.employer_pf} annualCtc={current.annual_ctc} currency={currency} />
                </>
              ) : (
                <p className="text-sm text-slate-500">Pay runs for months before the first effective date skip this employee.</p>
              )}
            </CardBody>
          </Card>
        </div>
      )}

      {editing && (
        <StructureFormModal employeeId={employeeId} employeeName={name} currency={currency}
          structure={editing.mode === 'edit' ? editing.structure : null}
          base={editing.mode === 'new' ? editing.base : null}
          onClose={() => setEditing(null)} />
      )}
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={onDelete} loading={remove.isPending} danger
        title={`Delete the structure from ${fmtDate(toDelete?.effective_from)}?`}
        description={`${toNum(toDelete?.annual_ctc) ? `${fmtMoney(toDelete?.annual_ctc, currency, 0)} CTC. ` : ''}The previous structure (if any) applies again from that date. Existing payslips keep their figures; draft runs change on their next recalculation.`}
        confirmLabel="Delete" />
    </div>
  )
}
