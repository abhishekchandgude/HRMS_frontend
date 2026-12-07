import { Plus, Trash2 } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type AdjustmentCategory, type ComponentKind, type Payslip, usePayslip, useSavePayslipAdjustments } from '@/api/payroll'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select, Skeleton } from '@/components/ui'
import { toast } from '@/lib/toast'

import { ADJUSTMENT_CATEGORIES, cleanDecimal, fmtDays, fmtMoney, toNum } from '../utils'

interface Row {
  key: number
  category: AdjustmentCategory
  kind: ComponentKind
  amount: string
  note: string
  taxable: boolean
}

let seq = 1
const newRow = (category: AdjustmentCategory = 'bonus'): Row => {
  const c = ADJUSTMENT_CATEGORIES[category]
  return { key: seq++, category, kind: c.kind ?? 'earning', amount: '', note: '', taxable: c.taxable }
}

/** Admin / HR: one-off adjustments (bonus, arrears, recovery…) and a loss-of-pay override for one payslip. Mount it to open. */
export function AdjustmentsModal({ payslipId, onClose }: { payslipId: string; onClose: () => void }) {
  const q = usePayslip(payslipId)
  if (q.data) return <AdjustmentsForm slip={q.data} onClose={onClose} />
  return (
    <Modal open onClose={onClose} size="xl" title="Adjust payslip" footer={<Button variant="secondary" onClick={onClose}>Cancel</Button>}>
      {q.isError ? <Alert kind="error">{errorMessage(q.error, 'Could not load the payslip')}</Alert> : <Skeleton className="h-48 w-full" />}
    </Modal>
  )
}

function AdjustmentsForm({ slip, onClose }: { slip: Payslip; onClose: () => void }) {
  const save = useSavePayslipAdjustments()
  const [rows, setRows] = React.useState<Row[]>(() =>
    slip.adjustments.map((a) => ({ key: seq++, category: a.category, kind: a.kind, amount: String(toNum(a.amount)), note: a.note, taxable: a.taxable })))
  const [lop, setLop] = React.useState(() => (slip.lop_override !== null ? fmtDays(slip.lop_override) : ''))

  const update = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const setCategory = (key: number, category: AdjustmentCategory) => {
    const c = ADJUSTMENT_CATEGORIES[category]
    update(key, { category, kind: c.kind ?? 'earning', taxable: c.taxable })
  }

  const errs = fieldErrors(save.error)
  const list = rows
  const invalid = list.some((r) => !(toNum(r.amount) > 0))
  const maxLop = toNum(slip.working_days)
  const lopInvalid = lop !== '' && (lop === '.' || Number.isNaN(Number(lop)) || Number(lop) < 0 || Number(lop) > 999.9)
  const cur = slip.currency
  const earningsTotal = list.filter((r) => r.kind === 'earning').reduce((s, r) => s + toNum(r.amount), 0)
  const deductionsTotal = list.filter((r) => r.kind === 'deduction').reduce((s, r) => s + toNum(r.amount), 0)

  const submit = async () => {
    try {
      const res = await save.mutateAsync({
        id: slip.id,
        adjustments: list.map((r) => ({ category: r.category, kind: r.kind, amount: r.amount, note: r.note.trim(), ...(r.kind === 'earning' ? { taxable: r.taxable } : {}) })),
        lop_override: lop === '' ? null : lop,
      })
      toast.success('Payslip recalculated', `Net pay is now ${fmtMoney(res.net_pay, res.currency)}.`)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not save adjustments', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="xl" title="Adjust payslip"
      description={`${slip.employee_detail.full_name} · ${slip.period_label}`}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={invalid || lopInvalid}>Save and recalculate</Button>
      </>}>
      <div className="space-y-5">
        {save.isError && (errs.detail || errs.adjustments || errs.non_field_errors || !Object.keys(errs).length) && (
          <Alert kind="error">{errs.adjustments ?? errs.detail ?? errs.non_field_errors ?? errorMessage(save.error)}</Alert>
        )}
        {slip.run_status === 'processed' && <Alert kind="warning">This pay run is already processed, so the employee will see the updated payslip straight away.</Alert>}

        <div>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-800">One-off adjustments</h3>
            <Button size="sm" variant="secondary" onClick={() => setRows([...list, newRow()])}><Plus className="h-4 w-4" /> Add adjustment</Button>
          </div>
          {!list.length ? (
            <p className="rounded-md border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500">No adjustments. Add a bonus, arrears, reimbursement or recovery for this month only.</p>
          ) : (
            <div className="space-y-2">
              <div className="hidden grid-cols-[150px_120px_140px_1fr_110px_36px] gap-2 px-1 text-xs font-medium text-slate-500 md:grid">
                <span>Type</span><span>Earning / deduction</span><span>Amount</span><span>Note (shown on payslip)</span><span>Taxable</span><span />
              </div>
              {list.map((r) => {
                const c = ADJUSTMENT_CATEGORIES[r.category]
                return (
                  <div key={r.key} className="grid grid-cols-2 gap-2 rounded-md border border-slate-200 p-2 md:grid-cols-[150px_120px_140px_1fr_110px_36px] md:items-center md:border-0 md:p-0">
                    <Select value={r.category} onChange={(e) => setCategory(r.key, e.target.value as AdjustmentCategory)} aria-label="Adjustment type" title={c.hint}>
                      {(Object.keys(ADJUSTMENT_CATEGORIES) as AdjustmentCategory[]).map((k) => <option key={k} value={k}>{ADJUSTMENT_CATEGORIES[k].label}</option>)}
                    </Select>
                    {c.kind ? (
                      <span className={`px-1 text-sm ${r.kind === 'deduction' ? 'text-rose-700' : 'text-emerald-700'}`}>{r.kind === 'deduction' ? 'Deduction' : 'Earning'}</span>
                    ) : (
                      <Select value={r.kind} onChange={(e) => update(r.key, { kind: e.target.value as ComponentKind })} aria-label="Earning or deduction">
                        <option value="earning">Earning</option>
                        <option value="deduction">Deduction</option>
                      </Select>
                    )}
                    <Input value={r.amount} onChange={(e) => update(r.key, { amount: cleanDecimal(e.target.value) })} inputMode="decimal" placeholder="0.00" aria-label="Amount"
                      aria-invalid={r.amount !== '' && !(toNum(r.amount) > 0)} className="text-right tabular-nums" />
                    <Input value={r.note} onChange={(e) => update(r.key, { note: e.target.value })} maxLength={200} placeholder={c.hint} aria-label="Note" className="col-span-2 md:col-span-1" />
                    {r.kind === 'earning'
                      ? <Checkbox label="Taxable" checked={r.taxable} onChange={(e) => update(r.key, { taxable: e.target.checked })} />
                      : <span className="text-xs text-slate-400">Not taxable</span>}
                    <Button variant="ghost" size="icon" className="text-rose-600 hover:bg-rose-50" onClick={() => setRows(list.filter((x) => x.key !== r.key))} aria-label="Remove adjustment"><Trash2 className="h-4 w-4" /></Button>
                  </div>
                )
              })}
              <p className="px-1 text-xs text-slate-500 tabular-nums">
                Earnings {fmtMoney(earningsTotal, cur)} · Deductions {fmtMoney(deductionsTotal, cur)}. Taxable one-off earnings are taxed in full this month.
              </p>
            </div>
          )}
        </div>

        <div className="grid gap-4 rounded-md border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[220px_1fr]">
          <FormField label="Loss-of-pay days override" error={errs.lop_override ?? (lopInvalid ? 'Enter a number of days, e.g. 1 or 1.5' : undefined)}
            hint="Leave blank to use attendance and unpaid leave">
            <Input value={lop} onChange={(e) => setLop(cleanDecimal(e.target.value, 1))} inputMode="decimal" placeholder="From attendance" className="tabular-nums" />
          </FormField>
          <div className="text-sm text-slate-600">
            <p>Days employed this month: <b className="tabular-nums">{fmtDays(slip.working_days)}</b></p>
            <p>Current LOP: <b className="tabular-nums">{fmtDays(slip.lop_days)}</b> day(s) {slip.meta?.lop_source === 'override' ? '(overridden)' : '(from attendance)'}</p>
            {lop !== '' && Number(lop) > maxLop && <p className="mt-1 text-amber-700">An override above the days employed is capped at {fmtDays(maxLop)}.</p>}
          </div>
        </div>
      </div>
    </Modal>
  )
}
