import { Save } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type PayrollConfig, type PayrollConfigPayload, usePayrollSettings, useUpdatePayrollSettings } from '@/api/payroll'
import { Alert, Button, Card, CardBody, CardHeader, Checkbox, FormField, Input, Select, Skeleton } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDateTime } from '@/lib/utils'

import { PayrollHeader } from './components/shared'
import { SlabEditor, type SlabRow } from './components/SlabEditor'
import { cleanDecimal, fmtRate } from './utils'

/** Admin / HR: statutory deductions (PF, ESI, professional tax, income tax) and LOP basis. */
export default function PayrollSettingsPage() {
  const q = usePayrollSettings()
  return (
    <div>
      <PayrollHeader description="Statutory deductions applied to every payslip." />
      {q.isPending ? <div className="space-y-4"><Skeleton className="h-40 w-full" /><Skeleton className="h-40 w-full" /></div> : q.isError ? (
        <Alert kind="error">{errorMessage(q.error, 'Could not load payroll settings')}</Alert>
      ) : (
        <SettingsForm key={q.data.updated_at} initial={q.data} />
      )}
    </div>
  )
}

let slabSeq = 1
const nextKey = () => slabSeq++

interface Form {
  pf_enabled: boolean
  pf_employee_rate: string
  pf_employer_rate: string
  pf_wage_ceiling: string
  esi_enabled: boolean
  esi_employee_rate: string
  esi_employer_rate: string
  esi_gross_limit: string
  pt_enabled: boolean
  pt_slabs: SlabRow[]
  tds_enabled: boolean
  tds_slabs: SlabRow[]
  tds_standard_deduction: string
  tds_rebate_limit: string
  tds_cess_rate: string
  lop_basis: PayrollConfig['lop_basis']
}

type DecimalKey =
  | 'pf_employee_rate' | 'pf_employer_rate' | 'pf_wage_ceiling' | 'esi_employee_rate' | 'esi_employer_rate' | 'esi_gross_limit'
  | 'tds_standard_deduction' | 'tds_rebate_limit' | 'tds_cess_rate'

const num = (v: string | null | undefined) => (v === null || v === undefined || v === '' ? '' : fmtRate(v))

function toForm(c: PayrollConfig): Form {
  return {
    pf_enabled: c.pf_enabled,
    pf_employee_rate: num(c.pf_employee_rate),
    pf_employer_rate: num(c.pf_employer_rate),
    pf_wage_ceiling: num(c.pf_wage_ceiling),
    esi_enabled: c.esi_enabled,
    esi_employee_rate: num(c.esi_employee_rate),
    esi_employer_rate: num(c.esi_employer_rate),
    esi_gross_limit: num(c.esi_gross_limit),
    pt_enabled: c.pt_enabled,
    pt_slabs: c.pt_slabs.map((s) => ({ key: nextKey(), upTo: s.up_to === null ? '' : String(s.up_to), value: String(s.amount) })),
    tds_enabled: c.tds_enabled,
    tds_slabs: c.tds_slabs.map((s) => ({ key: nextKey(), upTo: s.up_to === null ? '' : String(s.up_to), value: String(s.rate) })),
    tds_standard_deduction: num(c.tds_standard_deduction),
    tds_rebate_limit: num(c.tds_rebate_limit),
    tds_cess_rate: num(c.tds_cess_rate),
    lop_basis: c.lop_basis,
  }
}

const slabsKey = (rows: SlabRow[]) => JSON.stringify(rows.map((r) => [r.upTo, r.value]))
const formKey = (f: Form) => JSON.stringify({ ...f, pt_slabs: slabsKey(f.pt_slabs), tds_slabs: slabsKey(f.tds_slabs) })

function SettingsForm({ initial }: { initial: PayrollConfig }) {
  const save = useUpdatePayrollSettings()
  const [form, setForm] = React.useState<Form>(() => toForm(initial))
  const [baseline] = React.useState(() => formKey(toForm(initial)))
  const dirty = formKey(form) !== baseline
  const errs = fieldErrors(save.error)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))
  const dec = (k: DecimalKey, decimals = 2) => (e: React.ChangeEvent<HTMLInputElement>) => set(k, cleanDecimal(e.target.value, decimals))

  const submit = async () => {
    const body: PayrollConfigPayload = {
      pf_enabled: form.pf_enabled,
      pf_employee_rate: form.pf_employee_rate || '0',
      pf_employer_rate: form.pf_employer_rate || '0',
      pf_wage_ceiling: form.pf_wage_ceiling === '' ? null : form.pf_wage_ceiling,
      esi_enabled: form.esi_enabled,
      esi_employee_rate: form.esi_employee_rate || '0',
      esi_employer_rate: form.esi_employer_rate || '0',
      esi_gross_limit: form.esi_gross_limit || '0',
      pt_enabled: form.pt_enabled,
      pt_slabs: form.pt_slabs.map((s) => ({ up_to: s.upTo === '' ? null : s.upTo, amount: s.value || '0' })),
      tds_enabled: form.tds_enabled,
      tds_slabs: form.tds_slabs.map((s) => ({ up_to: s.upTo === '' ? null : s.upTo, rate: s.value || '0' })),
      tds_standard_deduction: form.tds_standard_deduction || '0',
      tds_rebate_limit: form.tds_rebate_limit || '0',
      tds_cess_rate: form.tds_cess_rate || '0',
      lop_basis: form.lop_basis,
    }
    try {
      await save.mutateAsync(body)
      toast.success('Payroll settings saved', 'They apply to pay runs computed or recalculated from now on.')
    } catch (err) {
      const fe = fieldErrors(err)
      toast.error('Could not save settings', Object.keys(fe).length ? 'Check the highlighted fields.' : errorMessage(err))
    }
  }

  const otherErrors = Object.entries(errs).filter(([k]) => !(k in form))
  const cur = initial.currency

  return (
    <div className="space-y-6">
      <Alert kind="info">
        Company currency <b>{initial.currency}</b>, country <b>{initial.country}</b> (change them in Settings → Company). Changes here apply to pay runs computed or
        recalculated afterwards; paid pay runs are never changed.
      </Alert>
      {otherErrors.length > 0 && <Alert kind="error">{otherErrors.map(([, v]) => v).join(' ')}</Alert>}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Provident Fund (PF)" description="Percent of basic, deducted from the employee and matched by the employer."
            action={<Checkbox label="Enabled" checked={form.pf_enabled} onChange={(e) => set('pf_enabled', e.target.checked)} />} />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <FormField label="Employee rate (%)" error={errs.pf_employee_rate}><Input value={form.pf_employee_rate} onChange={dec('pf_employee_rate', 3)} disabled={!form.pf_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
            <FormField label="Employer rate (%)" error={errs.pf_employer_rate}><Input value={form.pf_employer_rate} onChange={dec('pf_employer_rate', 3)} disabled={!form.pf_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
            <FormField label={`Wage ceiling (${cur})`} error={errs.pf_wage_ceiling} hint="Blank = no ceiling"><Input value={form.pf_wage_ceiling} onChange={dec('pf_wage_ceiling')} disabled={!form.pf_enabled} inputMode="decimal" placeholder="No ceiling" className="tabular-nums" /></FormField>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Employee State Insurance (ESI)" description="Percent of gross, for employees whose monthly gross is at or below the limit."
            action={<Checkbox label="Enabled" checked={form.esi_enabled} onChange={(e) => set('esi_enabled', e.target.checked)} />} />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <FormField label="Employee rate (%)" error={errs.esi_employee_rate}><Input value={form.esi_employee_rate} onChange={dec('esi_employee_rate', 3)} disabled={!form.esi_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
            <FormField label="Employer rate (%)" error={errs.esi_employer_rate}><Input value={form.esi_employer_rate} onChange={dec('esi_employer_rate', 3)} disabled={!form.esi_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
            <FormField label={`Gross limit (${cur}/month)`} error={errs.esi_gross_limit}><Input value={form.esi_gross_limit} onChange={dec('esi_gross_limit')} disabled={!form.esi_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Professional tax (PT)" description="Fixed monthly amount by gross earnings slab (state rules)."
            action={<Checkbox label="Enabled" checked={form.pt_enabled} onChange={(e) => set('pt_enabled', e.target.checked)} />} />
          <CardBody>
            <SlabEditor rows={form.pt_slabs} onChange={(rows) => set('pt_slabs', rows)} newKey={nextKey} disabled={!form.pt_enabled} error={errs.pt_slabs}
              upToLabel={`Monthly gross up to (${cur})`} valueLabel={`Tax per month (${cur})`} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Loss of pay" description="How a day's pay is worked out when an employee is absent or on unpaid leave." />
          <CardBody>
            <FormField label="Basis" error={errs.lop_basis} hint="Monthly pay × paid days ÷ calendar days in the month">
              <Select value={form.lop_basis} onChange={(e) => set('lop_basis', e.target.value as Form['lop_basis'])}>
                <option value="calendar">Calendar days of the month</option>
              </Select>
            </FormField>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Income tax (TDS)" description={`Estimated monthly withholding under the ${initial.tds_regime === 'new' ? 'new' : initial.tds_regime} tax regime, on projected annual taxable income.`}
          action={<Checkbox label="Enabled" checked={form.tds_enabled} onChange={(e) => set('tds_enabled', e.target.checked)} />} />
        <CardBody className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <SlabEditor rows={form.tds_slabs} onChange={(rows) => set('tds_slabs', rows)} newKey={nextKey} disabled={!form.tds_enabled} error={errs.tds_slabs}
            upToLabel={`Annual income up to (${cur})`} valueLabel="Rate" valueSuffix="%" />
          <div className="space-y-4">
            <FormField label={`Standard deduction (${cur}/year)`} error={errs.tds_standard_deduction}><Input value={form.tds_standard_deduction} onChange={dec('tds_standard_deduction')} disabled={!form.tds_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
            <FormField label={`Rebate limit (${cur}/year)`} error={errs.tds_rebate_limit} hint="No tax at or below this taxable income (section 87A)"><Input value={form.tds_rebate_limit} onChange={dec('tds_rebate_limit')} disabled={!form.tds_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
            <FormField label="Health & education cess (%)" error={errs.tds_cess_rate}><Input value={form.tds_cess_rate} onChange={dec('tds_cess_rate', 3)} disabled={!form.tds_enabled} inputMode="decimal" className="tabular-nums" /></FormField>
          </div>
        </CardBody>
      </Card>

      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white/95 px-4 py-3 shadow-sm backdrop-blur">
        <span className="text-xs text-slate-500">{dirty ? 'You have unsaved changes.' : `Last updated ${fmtDateTime(initial.updated_at)}`}</span>
        <div className="flex gap-2">
          <Button variant="secondary" disabled={!dirty || save.isPending} onClick={() => { setForm(toForm(initial)); save.reset() }}>Discard</Button>
          <Button onClick={submit} loading={save.isPending} disabled={!dirty}><Save className="h-4 w-4" /> Save settings</Button>
        </div>
      </div>
    </div>
  )
}
