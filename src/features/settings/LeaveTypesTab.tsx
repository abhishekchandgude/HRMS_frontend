import { zodResolver } from '@hookform/resolvers/zod'
import { CalendarDays, Pencil, Plus, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'

import { errorMessage, fieldErrors } from '@/api/client'
import { type LeaveTypePayload, useDeleteLeaveType, useLeaveTypes, useSaveLeaveType } from '@/api/settings'
import type { LeaveType } from '@/api/types'
import { useCan } from '@/app/guards'
import { Alert, Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, FormField, Input, Modal, PageLoader, Select, Table, TBody, Textarea, THead } from '@/components/ui'
import { toast } from '@/lib/toast'

const EMPLOYMENT_TYPES = [['full_time', 'Full time'], ['part_time', 'Part time'], ['contract', 'Contract'], ['intern', 'Intern']] as const
const COLORS = ['#2563eb', '#dc2626', '#16a34a', '#d97706', '#7c3aed', '#0891b2', '#db2777', '#6b7280']

const num = (msg: string) => z.string().regex(/^\d+(\.\d)?$/, msg)

const schema = z.object({
  name: z.string().min(2, 'Name is required'),
  code: z.string().min(1, 'Code is required').max(10, 'Max 10 characters'),
  color: z.string(),
  description: z.string(),
  is_paid: z.boolean(),
  requires_approval: z.boolean(),
  allow_half_day: z.boolean(),
  allow_negative_balance: z.boolean(),
  allow_past_dates: z.boolean(),
  is_active: z.boolean(),
  max_days_per_request: z.union([z.literal(''), num('Whole or half days, e.g. 5 or 2.5')]),
  min_notice_days: z.number().int().min(0),
  approval_levels: z.number().int().min(1).max(2),
  is_comp_off: z.boolean(),
  comp_off_validity_days: z.number({ message: 'Enter a number of days' }).int().min(1, 'At least 1 day').max(365, 'At most 365 days'),
  allow_encashment: z.boolean(),
  encashment_max_days: z.union([z.literal(''), num('Whole or half days, e.g. 10')]),
  encashment_min_balance: num('Whole or half days'),
  policy: z.object({
    accrual: z.enum(['yearly', 'monthly', 'none']),
    days_per_year: num('Whole or half days'),
    carry_forward_max: num('Whole or half days'),
    applicable_after_days: z.number().int().min(0),
    prorate_on_joining: z.boolean(),
    employment_types: z.array(z.string()),
  }),
})
type Form = z.infer<typeof schema>

const EMPTY: Form = {
  name: '', code: '', color: COLORS[0], description: '', is_paid: true, requires_approval: true, allow_half_day: true,
  allow_negative_balance: false, allow_past_dates: true, is_active: true, max_days_per_request: '', min_notice_days: 0,
  approval_levels: 1, is_comp_off: false, comp_off_validity_days: 60, allow_encashment: false, encashment_max_days: '', encashment_min_balance: '0',
  policy: { accrual: 'yearly', days_per_year: '12', carry_forward_max: '0', applicable_after_days: 0, prorate_on_joining: true, employment_types: [] },
}

function toForm(t: LeaveType): Form {
  return {
    name: t.name, code: t.code, color: t.color, description: t.description ?? '', is_paid: t.is_paid, requires_approval: t.requires_approval,
    allow_half_day: t.allow_half_day, allow_negative_balance: t.allow_negative_balance, allow_past_dates: t.allow_past_dates, is_active: t.is_active,
    max_days_per_request: t.max_days_per_request ? String(Number(t.max_days_per_request)) : '', min_notice_days: t.min_notice_days,
    approval_levels: t.approval_levels ?? 1, is_comp_off: t.is_comp_off ?? false, comp_off_validity_days: t.comp_off_validity_days ?? 60,
    allow_encashment: t.allow_encashment ?? false,
    encashment_max_days: t.encashment_max_days ? String(Number(t.encashment_max_days)) : '',
    encashment_min_balance: String(Number(t.encashment_min_balance ?? 0)),
    policy: {
      accrual: t.policy?.accrual ?? 'yearly',
      days_per_year: String(Number(t.policy?.days_per_year ?? 0)),
      carry_forward_max: String(Number(t.policy?.carry_forward_max ?? 0)),
      applicable_after_days: t.policy?.applicable_after_days ?? 0,
      prorate_on_joining: t.policy?.prorate_on_joining ?? true,
      employment_types: t.policy?.employment_types ?? [],
    },
  }
}

export function LeaveTypesTab() {
  const { data, isPending, isError, error } = useLeaveTypes(true)
  const [editing, setEditing] = React.useState<LeaveType | 'new' | null>(null)
  const [toDelete, setToDelete] = React.useState<LeaveType | null>(null)
  const remove = useDeleteLeaveType()
  const { isAdmin } = useCan() // leave setup is admin-only; HR sees it read-only

  const onDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success('Leave type removed (deactivated if already in use)')
      setToDelete(null)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Define leave types and how balances accrue. Balances for the current year are created when first viewed.</p>
        {isAdmin && <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New leave type</Button>}
      </div>
      {!isAdmin && <Alert kind="info" className="mb-4">View only. Only the company admin can add or change leave types and policies.</Alert>}
      {isPending ? (
        <PageLoader />
      ) : isError ? (
        <EmptyState title="Could not load leave types" description={errorMessage(error)} />
      ) : data.results.length === 0 ? (
        <Card><EmptyState icon={<CalendarDays className="h-10 w-10" />} title="No leave types" description={isAdmin ? 'Create Casual, Sick or Earned leave to let employees apply.' : 'Ask your company admin to set up leave types.'} action={isAdmin ? <Button onClick={() => setEditing('new')}>New leave type</Button> : undefined} /></Card>
      ) : (
        <Table>
          <THead><tr><th>Leave type</th><th>Accrual</th><th>Days / year</th><th>Carry forward</th><th>Rules</th><th>Status</th>{isAdmin && <th className="text-right">Actions</th>}</tr></THead>
          <TBody>
            {data.results.map((t) => (
              <tr key={t.id}>
                <td>
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: t.color }} aria-hidden />
                    <div><p className="font-medium">{t.name}</p><p className="text-xs text-slate-500">{t.code}{t.description ? ` · ${t.description}` : ''}</p></div>
                  </div>
                </td>
                <td className="capitalize text-slate-600">{t.policy?.accrual ?? '—'}</td>
                <td className="tabular-nums">{t.policy ? Number(t.policy.days_per_year) : '—'}</td>
                <td className="tabular-nums">{t.policy ? Number(t.policy.carry_forward_max) : '—'}</td>
                <td>
                  <div className="flex flex-wrap gap-1">
                    <Badge>{t.is_paid ? 'Paid' : 'Unpaid'}</Badge>
                    {!t.requires_approval && <Badge>Auto-approve</Badge>}
                    {t.allow_half_day && <Badge>Half day</Badge>}
                    {t.min_notice_days > 0 && <Badge>{t.min_notice_days}d notice</Badge>}
                    {t.max_days_per_request && <Badge>Max {Number(t.max_days_per_request)}</Badge>}
                    {t.allow_negative_balance && <Badge>Negative ok</Badge>}
                    {t.approval_levels === 2 && <Badge>Manager + HR</Badge>}
                    {t.is_comp_off && <Badge>Comp-off · {t.comp_off_validity_days}d validity</Badge>}
                    {t.allow_encashment && <Badge>Encashable{t.encashment_max_days ? ` · max ${Number(t.encashment_max_days)}/yr` : ''}</Badge>}
                  </div>
                </td>
                <td><Badge color={t.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}>{t.is_active ? 'Active' : 'Inactive'}</Badge></td>
                {isAdmin && (
                  <td className="text-right">
                    <div className="inline-flex gap-1">
                      <Button size="sm" variant="ghost" onClick={() => setEditing(t)} aria-label={`Edit ${t.name}`}><Pencil className="h-4 w-4" /></Button>
                      <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setToDelete(t)} aria-label={`Delete ${t.name}`}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      {editing && <LeaveTypeModal item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={onDelete} loading={remove.isPending} danger title={`Delete ${toDelete?.name}?`} description="If any leave request uses this type it will be deactivated instead of deleted, so history stays intact." confirmLabel="Delete" />
    </div>
  )
}

function LeaveTypeModal({ item, onClose }: { item: LeaveType | null; onClose: () => void }) {
  const save = useSaveLeaveType()
  const { register, control, handleSubmit, watch, setError, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: item ? toForm(item) : EMPTY,
  })
  const isCompOff = watch('is_comp_off')
  const accrual = isCompOff ? 'none' : watch('policy.accrual')
  const allowEncash = watch('allow_encashment')

  const onSubmit = async (v: Form) => {
    const payload: Partial<LeaveTypePayload> & { id?: string } = {
      id: item?.id,
      ...v,
      code: v.code.toUpperCase(),
      max_days_per_request: v.max_days_per_request === '' ? null : v.max_days_per_request,
      approval_levels: v.approval_levels === 2 ? 2 : 1,
      allow_encashment: v.is_comp_off ? false : v.allow_encashment,
      encashment_max_days: v.encashment_max_days === '' ? null : v.encashment_max_days,
      policy: { ...v.policy, days_per_year: accrual === 'none' ? '0' : v.policy.days_per_year },
    }
    try {
      await save.mutateAsync(payload)
      toast.success(item ? 'Leave type updated' : 'Leave type created')
      onClose()
    } catch (err) {
      const fe = fieldErrors(err)
      for (const [k, msg] of Object.entries(fe)) setError(k as keyof Form, { message: msg })
      if (!Object.keys(fe).length) toast.error(errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} title={item ? `Edit ${item.name}` : 'New leave type'} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={handleSubmit(onSubmit)} loading={save.isPending}>{item ? 'Save changes' : 'Create'}</Button></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {save.isError && !Object.keys(fieldErrors(save.error)).length && <Alert kind="error">{errorMessage(save.error)}</Alert>}
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField label="Name" error={errors.name?.message} required className="sm:col-span-2"><Input autoFocus {...register('name')} placeholder="Casual Leave" /></FormField>
          <FormField label="Code" error={errors.code?.message} required><Input {...register('code')} placeholder="CL" className="uppercase" maxLength={10} /></FormField>
          <FormField label="Description" className="sm:col-span-3"><Textarea rows={2} {...register('description')} /></FormField>
          <FormField label="Colour" error={errors.color?.message}>
            <Controller control={control} name="color" render={({ field }) => (
              <div className="flex flex-wrap gap-2 pt-1">
                {COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => field.onChange(c)} aria-label={`Colour ${c}`} aria-pressed={field.value === c}
                    className="h-6 w-6 rounded-full ring-offset-2 focus:outline-none focus:ring-2 focus:ring-primary-500" style={{ background: c, boxShadow: field.value === c ? '0 0 0 2px white, 0 0 0 4px ' + c : undefined }} />
                ))}
              </div>
            )} />
          </FormField>
          <FormField label="Max days per request" error={errors.max_days_per_request?.message} hint="Leave blank for no limit"><Input {...register('max_days_per_request')} placeholder="e.g. 5" inputMode="decimal" /></FormField>
          <FormField label="Minimum notice (days)" error={errors.min_notice_days?.message}><Input type="number" min={0} {...register('min_notice_days', { valueAsNumber: true })} /></FormField>
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <Controller control={control} name="is_paid" render={({ field }) => <Checkbox label="Paid leave (deducts from balance)" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
          <Controller control={control} name="requires_approval" render={({ field }) => <Checkbox label="Requires manager approval" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
          <Controller control={control} name="allow_half_day" render={({ field }) => <Checkbox label="Allow half days" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
          <Controller control={control} name="allow_past_dates" render={({ field }) => <Checkbox label="Can be applied for past dates" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
          <Controller control={control} name="allow_negative_balance" render={({ field }) => <Checkbox label="Allow negative balance" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
          <Controller control={control} name="is_active" render={({ field }) => <Checkbox label="Active (employees can apply)" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
        </div>

        <fieldset className="rounded-md border border-slate-200 p-4">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Approval, comp-off and encashment</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Approval" error={errors.approval_levels?.message} hint="With two levels, HR approves after the manager. An HR approval is always final.">
              <Select {...register('approval_levels', { valueAsNumber: true })}>
                <option value={1}>Manager or HR</option>
                <option value={2}>Manager, then HR</option>
              </Select>
            </FormField>
            <div className="space-y-3 sm:col-span-2">
              <Controller control={control} name="is_comp_off" render={({ field }) => <Checkbox label="Comp-off: earned by working on a weekly off or holiday (no accrual, one type only)" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
              {isCompOff && (
                <FormField label="Credit expires after (days from the day worked)" error={errors.comp_off_validity_days?.message}>
                  <Input type="number" min={1} max={365} {...register('comp_off_validity_days', { valueAsNumber: true })} className="max-w-[10rem]" />
                </FormField>
              )}
              {!isCompOff && (
                <Controller control={control} name="allow_encashment" render={({ field }) => <Checkbox label="Employees can encash unused balance (paid with salary)" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
              )}
            </div>
            {!isCompOff && allowEncash && (
              <>
                <FormField label="Max days encashed per year" error={errors.encashment_max_days?.message} hint="Leave blank for no limit"><Input {...register('encashment_max_days')} inputMode="decimal" placeholder="e.g. 10" /></FormField>
                <FormField label="Balance that must remain" error={errors.encashment_min_balance?.message}><Input {...register('encashment_min_balance')} inputMode="decimal" /></FormField>
              </>
            )}
          </div>
        </fieldset>

        <fieldset className="rounded-md border border-slate-200 p-4">
          <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">Accrual policy{isCompOff ? ' (not used for comp-off)' : ''}</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Accrual" error={errors.policy?.accrual?.message}>
              <Select {...register('policy.accrual')}>
                <option value="yearly">Yearly, credited at leave year start</option>
                <option value="monthly">Monthly, credited each month</option>
                <option value="none">No accrual</option>
              </Select>
            </FormField>
            <FormField label="Days per year" error={errors.policy?.days_per_year?.message}><Input {...register('policy.days_per_year')} inputMode="decimal" disabled={accrual === 'none'} /></FormField>
            <FormField label="Carry-forward cap" error={errors.policy?.carry_forward_max?.message} hint="0 = balance lapses"><Input {...register('policy.carry_forward_max')} inputMode="decimal" /></FormField>
            <FormField label="Eligible after (days of service)" error={errors.policy?.applicable_after_days?.message}><Input type="number" min={0} {...register('policy.applicable_after_days', { valueAsNumber: true })} /></FormField>
            <div className="flex items-end pb-2 sm:col-span-2">
              <Controller control={control} name="policy.prorate_on_joining" render={({ field }) => <Checkbox label="Pro-rate yearly credit for mid-year joiners" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} />} />
            </div>
            <FormField label="Applies to employment types" hint="None selected = all types" className="sm:col-span-3">
              <Controller control={control} name="policy.employment_types" render={({ field }) => (
                <div className="flex flex-wrap gap-3 pt-1">
                  {EMPLOYMENT_TYPES.map(([v, l]) => (
                    <Checkbox key={v} label={l} checked={field.value.includes(v)} onChange={(e) => field.onChange(e.target.checked ? [...field.value, v] : field.value.filter((x) => x !== v))} />
                  ))}
                </div>
              )} />
            </FormField>
          </div>
        </fieldset>
      </form>
    </Modal>
  )
}
