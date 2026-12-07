/* Small building blocks shared by the payroll pages. Components only (see ../utils.ts for helpers). */
import type * as React from 'react'
import { useLocation, useNavigate } from 'react-router'

import type { PayRunStatus, StructureLine } from '@/api/payroll'
import { useCan } from '@/app/guards'
import { Badge, PageHeader, Tabs } from '@/components/ui'
import { cn, todayISO } from '@/lib/utils'

import { fmtMoney, RUN_STATUS, toNum } from '../utils'

const NAV = [
  { value: '', label: 'My pay' },
  { value: 'runs', label: 'Pay runs' },
  { value: 'structures', label: 'Salary structures' },
  { value: 'components', label: 'Components' },
  { value: 'settings', label: 'Statutory settings' },
]

/** Section header: the page title plus, for admin / HR, the payroll sub-navigation. */
export function PayrollHeader({ description, actions }: { description?: React.ReactNode; actions?: React.ReactNode }) {
  const { isStaff } = useCan()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const segment = pathname.replace(/^\/payroll\/?/, '').split('/')[0] ?? ''
  const active = NAV.find((n) => n.value === segment)?.value ?? ''
  return (
    <>
      <PageHeader title="Payroll" description={description} actions={actions} />
      {isStaff && <Tabs className="mb-6" value={active} onChange={(v) => navigate(v ? `/payroll/${v}` : '/payroll')} tabs={NAV} />}
    </>
  )
}

export function RunStatusBadge({ status, className }: { status: PayRunStatus; className?: string }) {
  const s = RUN_STATUS[status]
  return <Badge color={s?.color} className={className}>{s?.label ?? status}</Badge>
}

export function StructureStatusBadge({ isCurrent, effectiveFrom }: { isCurrent: boolean | null; effectiveFrom: string }) {
  if (isCurrent) return <Badge color="bg-emerald-100 text-emerald-800">Current</Badge>
  if (effectiveFrom > todayISO()) return <Badge color="bg-sky-100 text-sky-800">Upcoming</Badge>
  return <Badge>Past</Badge>
}

/** Right-aligned money figure. */
export function Amount({ value, currency, className, decimals = 2 }: { value: string | number | null | undefined; currency?: string; className?: string; decimals?: 0 | 2 }) {
  return <span className={cn('tabular-nums whitespace-nowrap', className)}>{fmtMoney(value, currency, decimals)}</span>
}

/** Monthly / annual breakdown of a salary structure. */
export function SalaryBreakdown({ lines, monthlyGross, monthlyDeductions, employerPf, annualCtc, currency }: {
  lines: StructureLine[]
  monthlyGross: string
  monthlyDeductions: string
  employerPf: string
  annualCtc: string
  currency?: string
}) {
  const earnings = lines.filter((l) => l.kind === 'earning')
  const deductions = lines.filter((l) => l.kind === 'deduction')
  const monthlyCtc = toNum(annualCtc) / 12
  const unallocated = monthlyCtc - toNum(monthlyGross) - toNum(employerPf)
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
          <tr className="border-b border-slate-200">
            <th className="py-2 pr-4 font-medium">Component</th>
            <th className="py-2 pr-4 text-right font-medium">Monthly</th>
            <th className="py-2 text-right font-medium">Annual</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {earnings.map((l) => (
            <tr key={l.component}>
              <td className="py-2 pr-4">{l.name}{!l.taxable && <span className="ml-2 text-xs text-slate-400">non-taxable</span>}</td>
              <td className="py-2 pr-4 text-right"><Amount value={l.amount} currency={currency} /></td>
              <td className="py-2 text-right text-slate-600"><Amount value={toNum(l.amount) * 12} currency={currency} /></td>
            </tr>
          ))}
          <tr className="bg-slate-50 font-medium">
            <td className="py-2 pr-4">Gross earnings</td>
            <td className="py-2 pr-4 text-right"><Amount value={monthlyGross} currency={currency} /></td>
            <td className="py-2 text-right"><Amount value={toNum(monthlyGross) * 12} currency={currency} /></td>
          </tr>
          {toNum(employerPf) > 0 && (
            <tr>
              <td className="py-2 pr-4 text-slate-600">Employer PF <span className="text-xs text-slate-400">(part of CTC)</span></td>
              <td className="py-2 pr-4 text-right text-slate-600"><Amount value={employerPf} currency={currency} /></td>
              <td className="py-2 text-right text-slate-600"><Amount value={toNum(employerPf) * 12} currency={currency} /></td>
            </tr>
          )}
          {Math.abs(unallocated) >= 0.5 && (
            <tr className={unallocated < 0 ? 'text-amber-700' : 'text-slate-500'}>
              <td className="py-2 pr-4">{unallocated > 0 ? 'Unallocated CTC' : 'Earnings + employer PF exceed CTC by'}</td>
              <td className="py-2 pr-4 text-right"><Amount value={Math.abs(unallocated)} currency={currency} /></td>
              <td className="py-2 text-right"><Amount value={Math.abs(unallocated) * 12} currency={currency} /></td>
            </tr>
          )}
          <tr className="font-semibold">
            <td className="py-2 pr-4">Cost to company</td>
            <td className="py-2 pr-4 text-right"><Amount value={monthlyCtc} currency={currency} /></td>
            <td className="py-2 text-right"><Amount value={annualCtc} currency={currency} /></td>
          </tr>
          {deductions.map((l) => (
            <tr key={l.component} className="text-rose-700">
              <td className="py-2 pr-4">{l.name} <span className="text-xs text-rose-400">(deduction)</span></td>
              <td className="py-2 pr-4 text-right"><Amount value={l.amount} currency={currency} /></td>
              <td className="py-2 text-right"><Amount value={toNum(l.amount) * 12} currency={currency} /></td>
            </tr>
          ))}
          {deductions.length > 1 && (
            <tr className="text-rose-700">
              <td className="py-2 pr-4">Fixed deductions</td>
              <td className="py-2 pr-4 text-right"><Amount value={monthlyDeductions} currency={currency} /></td>
              <td className="py-2 text-right"><Amount value={toNum(monthlyDeductions) * 12} currency={currency} /></td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500">Statutory deductions (PF, ESI, professional tax, income tax) and loss of pay are worked out each month on the payslip.</p>
    </div>
  )
}
