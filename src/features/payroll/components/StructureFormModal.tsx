import { Sparkles, Trash2 } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type ComponentKind, type SalaryStructure, type StructureLine, useSalaryComponents, useSaveStructure, useSuggestStructure } from '@/api/payroll'
import { Alert, Badge, Button, FormField, Input, Modal, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, todayISO } from '@/lib/utils'

import { calculationText, cleanDecimal, fmtMoney, toNum } from '../utils'

interface LineRow {
  key: number
  component: string
  amount: string
  /** snapshot from an existing structure / suggestion, used if the component is no longer listed */
  name?: string
  kind?: ComponentKind
}

let seq = 1
const toRows = (lines: StructureLine[]): LineRow[] =>
  lines.map((l) => ({ key: seq++, component: l.component, amount: String(toNum(l.amount)), name: l.name, kind: l.kind }))

function firstOfNextMonth() {
  const d = new Date()
  const n = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-01`
}

/**
 * Admin / HR: create a salary structure (or a revision) for one employee, or edit an existing one.
 * `structure` = edit it; `base` = prefill a new revision from it.
 */
export function StructureFormModal({ employeeId, employeeName, structure, base, currency, onClose }: {
  employeeId: string
  employeeName: string
  structure?: SalaryStructure | null
  base?: SalaryStructure | null
  currency?: string
  onClose: () => void
}) {
  const components = useSalaryComponents()
  const suggest = useSuggestStructure()
  const save = useSaveStructure()
  const seed = structure ?? base ?? null
  const [ctc, setCtc] = React.useState(seed ? String(toNum(seed.annual_ctc)) : '')
  const [effectiveFrom, setEffectiveFrom] = React.useState(structure?.effective_from ?? (base ? firstOfNextMonth() : todayISO()))
  const [notes, setNotes] = React.useState(structure?.notes ?? '')
  const [rows, setRows] = React.useState<LineRow[]>(seed ? toRows(seed.lines) : [])
  const [warnings, setWarnings] = React.useState<string[]>([])
  const [employerPf, setEmployerPf] = React.useState<string | null>(structure ? structure.employer_pf : null)
  const errs = fieldErrors(save.error)

  const byId = React.useMemo(() => new Map((components.data ?? []).map((c) => [c.id, c])), [components.data])
  const used = new Set(rows.map((r) => r.component))
  const addable = (components.data ?? []).filter((c) => c.is_active && !used.has(c.id))

  const kindOf = (r: LineRow): ComponentKind => byId.get(r.component)?.kind ?? r.kind ?? 'earning'
  const gross = rows.filter((r) => kindOf(r) === 'earning').reduce((s, r) => s + toNum(r.amount), 0)
  const deductions = rows.filter((r) => kindOf(r) === 'deduction').reduce((s, r) => s + toNum(r.amount), 0)
  const annual = toNum(ctc)
  const monthlyCtc = annual / 12
  const overCtc = annual > 0 && gross * 12 > annual * 1.0001
  const ctcValid = annual > 0

  const runSuggest = async () => {
    if (!ctcValid) return
    try {
      const res = await suggest.mutateAsync(ctc)
      setRows(toRows(res.lines))
      setWarnings(res.warnings)
      setEmployerPf(res.employer_pf)
    } catch (err) {
      toast.error('Could not split the CTC', errorMessage(err))
    }
  }

  const submit = async () => {
    try {
      await save.mutateAsync({
        id: structure?.id,
        ...(structure ? {} : { employee: employeeId }),
        annual_ctc: ctc,
        effective_from: effectiveFrom,
        lines: rows.map((r) => ({ component: r.component, amount: r.amount || '0' })),
        notes: notes.trim(),
      })
      toast.success(structure ? 'Salary structure updated' : 'Salary structure saved', `${employeeName} · effective ${effectiveFrom}`)
      onClose()
    } catch (err) {
      const fe = fieldErrors(err)
      if (!Object.keys(fe).length || fe.detail || fe.non_field_errors) toast.error('Could not save', errorMessage(err))
    }
  }

  const otherErrors = Object.entries(errs).filter(([k]) => !['annual_ctc', 'effective_from', 'notes', 'lines'].includes(k))

  return (
    <Modal open onClose={onClose} size="xl" title={structure ? 'Edit salary structure' : base ? 'New salary revision' : 'Set up salary'} description={employeeName}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={!ctcValid || !effectiveFrom || !rows.length || overCtc}>{structure ? 'Save changes' : 'Save structure'}</Button>
      </>}>
      <div className="space-y-5">
        {otherErrors.length > 0 && <Alert kind="error">{otherErrors.map(([, v]) => v).join(' ')}</Alert>}
        {structure && <Alert kind="info">Editing a structure changes future pay runs and draft runs on their next recalculation. Paid payslips keep their original figures. For a raise, add a new revision instead.</Alert>}

        <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <FormField label="Annual CTC" required error={errs.annual_ctc} hint={ctcValid ? `${fmtMoney(monthlyCtc, currency)} per month` : 'Total yearly cost to company'}>
            <Input value={ctc} onChange={(e) => setCtc(cleanDecimal(e.target.value))} inputMode="decimal" placeholder="e.g. 1200000" className="tabular-nums" autoFocus />
          </FormField>
          <FormField label="Effective from" required error={errs.effective_from} hint="Applies to pay runs from this date">
            <Input type="date" value={effectiveFrom} onChange={(e) => setEffectiveFrom(e.target.value)} />
          </FormField>
          <div className="space-y-1 sm:pb-5">
            <Button variant="secondary" onClick={runSuggest} loading={suggest.isPending} disabled={!ctcValid} title="Split the CTC using the salary component rules"><Sparkles className="h-4 w-4" /> Split CTC</Button>
          </div>
        </div>

        {warnings.length > 0 && <Alert kind="warning">{warnings.join(' ')}</Alert>}

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-800">Monthly components</h3>
            {addable.length > 0 && (
              <Select value="" onChange={(e) => {
                const c = byId.get(e.target.value)
                if (c) setRows([...rows, { key: seq++, component: c.id, amount: '', name: c.name, kind: c.kind }])
              }} className="w-56" aria-label="Add component">
                <option value="">+ Add component…</option>
                {addable.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.kind})</option>)}
              </Select>
            )}
          </div>
          {components.isPending ? <Skeleton className="h-32 w-full" /> : !rows.length ? (
            <div className="rounded-md border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
              <p>Enter the annual CTC and click <b>Split CTC</b> to fill in the components automatically,</p>
              <p>or add components one by one.</p>
              {!components.data?.length && <p className="mt-2 text-amber-700">No salary components exist yet. Create them under Components.</p>}
            </div>
          ) : (
            <div className="overflow-hidden rounded-md border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-3 py-2 font-medium">Component</th><th className="px-3 py-2 font-medium">Rule</th><th className="w-44 px-3 py-2 text-right font-medium">Monthly amount</th><th className="w-32 px-3 py-2 text-right font-medium">Annual</th><th className="w-10" /></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => {
                    const c = byId.get(r.component)
                    const kind = kindOf(r)
                    return (
                      <tr key={r.key}>
                        <td className="px-3 py-2">
                          <span className="font-medium">{c?.name ?? r.name ?? 'Unknown component'}</span>
                          {kind === 'deduction' && <Badge color="bg-rose-100 text-rose-800" className="ml-2">Deduction</Badge>}
                          {c && !c.is_active && <Badge className="ml-2">Inactive</Badge>}
                        </td>
                        <td className="px-3 py-2 text-xs text-slate-500">{c ? calculationText(c, currency) : '—'}</td>
                        <td className="px-3 py-2">
                          <Input value={r.amount} onChange={(e) => setRows(rows.map((x) => (x.key === r.key ? { ...x, amount: cleanDecimal(e.target.value) } : x)))}
                            inputMode="decimal" placeholder="0.00" className="text-right tabular-nums" aria-label={`${c?.name ?? r.name} monthly amount`} />
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-slate-500">{fmtMoney(toNum(r.amount) * 12, currency, 0)}</td>
                        <td className="px-1 py-2 text-right">
                          <Button variant="ghost" size="icon" className="text-rose-600 hover:bg-rose-50" onClick={() => setRows(rows.filter((x) => x.key !== r.key))} aria-label="Remove component"><Trash2 className="h-4 w-4" /></Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                <tfoot className="border-t border-slate-200 bg-slate-50 text-sm">
                  <tr>
                    <td className="px-3 py-2 font-medium" colSpan={2}>Gross monthly earnings</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">{fmtMoney(gross, currency)}</td>
                    <td className={cn('px-3 py-2 text-right tabular-nums', overCtc ? 'font-semibold text-rose-700' : 'text-slate-600')}>{fmtMoney(gross * 12, currency, 0)}</td>
                    <td />
                  </tr>
                  {deductions > 0 && (
                    <tr className="text-rose-700">
                      <td className="px-3 py-2" colSpan={2}>Fixed monthly deductions</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(deductions, currency)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(deductions * 12, currency, 0)}</td>
                      <td />
                    </tr>
                  )}
                  {employerPf !== null && toNum(employerPf) > 0 && (
                    <tr className="text-slate-600">
                      <td className="px-3 py-2" colSpan={2}>Employer PF (part of CTC, recalculated on save)</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(employerPf, currency)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{fmtMoney(toNum(employerPf) * 12, currency, 0)}</td>
                      <td />
                    </tr>
                  )}
                </tfoot>
              </table>
            </div>
          )}
          {(errs.lines || overCtc) && <p className="mt-1 text-xs text-rose-600">{errs.lines ?? 'Monthly earnings × 12 exceed the annual CTC.'}</p>}
          {!overCtc && ctcValid && rows.length > 0 && (
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              Earnings use {((gross * 12 * 100) / annual).toFixed(1)}% of the CTC. PF, ESI, professional tax and income tax are calculated on each payslip.
            </p>
          )}
        </div>

        <FormField label="Notes" error={errs.notes} hint="Optional, e.g. Annual appraisal 2026">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={255} />
        </FormField>
      </div>
    </Modal>
  )
}
