import { Layers, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type ComponentCalculation, type ComponentKind, type SalaryComponent, usePayrollSettings, useDeleteComponent, useSalaryComponents, useSaveComponent } from '@/api/payroll'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, FormField, Input, Modal, Select, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'

import { PayrollHeader } from './components/shared'
import { BASIC_CODE, CALCULATIONS, calculationText, cleanDecimal, KIND_LABEL, RESERVED_CODES } from './utils'

/** Admin / HR: the earnings and deductions that make up salary structures. */
export default function ComponentsPage() {
  const q = useSalaryComponents()
  const settings = usePayrollSettings()
  const currency = settings.data?.currency
  const remove = useDeleteComponent()
  const [editing, setEditing] = React.useState<SalaryComponent | 'new' | null>(null)
  const [toDelete, setToDelete] = React.useState<SalaryComponent | null>(null)

  const onDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success(`${toDelete.name} removed`, 'If a salary structure used it, it was deactivated instead.')
      setToDelete(null)
    } catch (err) {
      toast.error('Could not delete', errorMessage(err))
    }
  }

  return (
    <div>
      <PayrollHeader description="Earnings and deductions used to split an annual CTC into monthly pay."
        actions={<Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New component</Button>} />

      <Alert kind="info" className="mb-4">
        Components are applied in order when splitting a CTC: fixed and % of CTC first, then % of basic, and the balancing component takes whatever is left after employer PF.
        Statutory deductions (PF, ESI, professional tax, TDS) are calculated automatically from <b>Statutory settings</b> and are not components.
      </Alert>

      {q.isPending ? <Skeleton className="h-64 w-full" /> : q.isError ? (
        <Alert kind="error">{errorMessage(q.error, 'Could not load salary components')}</Alert>
      ) : !q.data.length ? (
        <Card><EmptyState icon={<Layers className="h-10 w-10" />} title="No salary components" description="Add Basic, allowances and any fixed deductions." action={<Button onClick={() => setEditing('new')}>New component</Button>} /></Card>
      ) : (
        <Table>
          <THead><tr><th className="w-12 text-right">#</th><th>Component</th><th>Type</th><th>Calculation</th><th>Tax</th><th>Status</th><th className="text-right">Actions</th></tr></THead>
          <TBody>
            {q.data.map((c) => (
              <tr key={c.id} className={c.is_active ? '' : 'text-slate-400'}>
                <td className="text-right tabular-nums text-slate-500">{c.order}</td>
                <td>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-slate-500">{c.code}{c.code === BASIC_CODE && <span className="ml-1 inline-flex items-center gap-0.5"><Lock className="h-3 w-3" /> used for PF</span>}</p>
                </td>
                <td><Badge color={c.kind === 'earning' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}>{KIND_LABEL[c.kind]}</Badge></td>
                <td className="tabular-nums">{calculationText(c, currency)}</td>
                <td>{c.kind === 'earning' ? (c.taxable ? 'Taxable' : <span className="text-slate-500">Non-taxable</span>) : <span className="text-slate-400">—</span>}</td>
                <td><Badge color={c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}>{c.is_active ? 'Active' : 'Inactive'}</Badge></td>
                <td className="text-right">
                  <div className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}><Pencil className="h-4 w-4" /></Button>
                    {c.code !== BASIC_CODE && <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setToDelete(c)} aria-label={`Delete ${c.name}`}><Trash2 className="h-4 w-4" /></Button>}
                  </div>
                </td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}

      {editing && <ComponentModal item={editing === 'new' ? null : editing} nextOrder={Math.max(0, ...(q.data ?? []).map((c) => c.order)) + 1} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={onDelete} loading={remove.isPending} danger confirmLabel="Delete"
        title={`Delete ${toDelete?.name}?`}
        description="If any salary structure uses this component it is deactivated instead, so existing salaries and payslips stay intact. Inactive components are not used when splitting new CTCs." />
    </div>
  )
}

function ComponentModal({ item, nextOrder, onClose }: { item: SalaryComponent | null; nextOrder: number; onClose: () => void }) {
  const save = useSaveComponent()
  const isBasic = item?.code === BASIC_CODE
  const [name, setName] = React.useState(item?.name ?? '')
  const [code, setCode] = React.useState(item?.code ?? '')
  const [kind, setKind] = React.useState<ComponentKind>(item?.kind ?? 'earning')
  const [calculation, setCalculation] = React.useState<ComponentCalculation>(item?.calculation ?? 'fixed')
  const [value, setValue] = React.useState(item ? String(Number(item.value)) : '')
  const [taxable, setTaxable] = React.useState(item?.taxable ?? true)
  const [active, setActive] = React.useState(item?.is_active ?? true)
  const [order, setOrder] = React.useState(String(item?.order ?? nextOrder))
  const errs = fieldErrors(save.error)

  const allowedCalcs = CALCULATIONS.filter((c) => c.kinds.includes(kind))
  const changeKind = (k: ComponentKind) => {
    setKind(k)
    if (!CALCULATIONS.find((c) => c.value === calculation)?.kinds.includes(k)) setCalculation('fixed')
  }

  const isPercent = calculation === 'percent_ctc' || calculation === 'percent_basic'
  const normCode = code.toUpperCase().trim().replace(/ /g, '_')
  const reserved = RESERVED_CODES.includes(normCode) || normCode.startsWith('ADJ')
  const valueNum = Number(value || 0)
  const valueError = calculation !== 'balancing' && (Number.isNaN(valueNum) || valueNum < 0 || (isPercent && valueNum > 100)) ? (isPercent ? 'Enter a percentage between 0 and 100' : 'Enter an amount of 0 or more') : undefined

  const submit = async () => {
    try {
      await save.mutateAsync({
        id: item?.id,
        name: name.trim(),
        code: normCode,
        kind,
        calculation,
        value: calculation === 'balancing' ? '0' : value || '0',
        taxable,
        is_active: active,
        order: Number(order) || 0,
      })
      toast.success(item ? 'Component updated' : 'Component created')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not save', errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? `Edit ${item.name}` : 'New salary component'}
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={submit} loading={save.isPending} disabled={!name.trim() || !normCode || reserved || !!valueError}>{item ? 'Save changes' : 'Create'}</Button>
      </>}>
      <div className="space-y-4">
        {save.isError && (errs.detail || errs.non_field_errors || !Object.keys(errs).length) && <Alert kind="error">{errs.detail ?? errs.non_field_errors ?? errorMessage(save.error)}</Alert>}
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Name" required error={errs.name} className="sm:col-span-2">
            <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="e.g. Conveyance Allowance" autoFocus />
          </FormField>
          <FormField label="Code" required error={errs.code ?? (reserved ? 'Reserved for statutory items' : undefined)} hint={isBasic ? 'Basic is used for PF' : undefined}>
            <Input value={code} onChange={(e) => setCode(e.target.value)} maxLength={20} placeholder="CONV" className="uppercase" disabled={isBasic} />
          </FormField>
          <FormField label="Type" error={errs.kind}>
            <Select value={kind} onChange={(e) => changeKind(e.target.value as ComponentKind)}>
              <option value="earning">Earning</option>
              <option value="deduction">Deduction</option>
            </Select>
          </FormField>
          <FormField label="Calculation" error={errs.calculation} className="sm:col-span-2">
            <Select value={calculation} onChange={(e) => setCalculation(e.target.value as ComponentCalculation)}>
              {allowedCalcs.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </FormField>
          {calculation !== 'balancing' && (
            <FormField label={isPercent ? 'Percentage' : 'Monthly amount'} required error={errs.value ?? valueError}
              hint={calculation === 'percent_ctc' ? 'Of monthly CTC' : calculation === 'percent_basic' ? 'Of basic' : 'Same every month'}>
              <Input value={value} onChange={(e) => setValue(cleanDecimal(e.target.value))} inputMode="decimal" placeholder={isPercent ? '40' : '1600'} className="tabular-nums" />
            </FormField>
          )}
          <FormField label="Order" error={errs.order} hint="Lower comes first">
            <Input type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} className="tabular-nums" />
          </FormField>
        </div>
        {calculation === 'balancing' && <p className="text-xs text-slate-500">The balancing component receives whatever remains of the monthly CTC after the other earnings and employer PF. Use only one.</p>}
        <div className="flex flex-wrap gap-x-6 gap-y-2">
          {kind === 'earning' && <Checkbox label="Taxable (counted for income tax)" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} />}
          <Checkbox label="Active (used when splitting a new CTC)" checked={active} onChange={(e) => setActive(e.target.checked)} />
        </div>
      </div>
    </Modal>
  )
}
