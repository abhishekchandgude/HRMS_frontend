import { zodResolver } from '@hookform/resolvers/zod'
import { Camera, MapPin } from 'lucide-react'
import * as React from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'

import axios from 'axios'

import { errorMessage, fieldErrors } from '@/api/client'
import { useLocations } from '@/api/organization'
import { useTenant, useUpdateTenant } from '@/api/settings'
import type { Tenant } from '@/api/types'
import { Alert, Avatar, Badge, Button, Card, CardBody, CardHeader, Checkbox, CopyButton, FormField, Input, PageLoader, Select, Textarea } from '@/components/ui'
import { useCan } from '@/app/guards'
import { toast } from '@/lib/toast'
import { titleCase } from '@/lib/utils'

const TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Australia/Sydney', 'UTC']
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD', 'DD MMM YYYY']

const schema = z.object({
  name: z.string().min(2, 'Company name is required'),
  timezone: z.string().min(1),
  country: z.string().length(2, 'Two-letter code'),
  currency: z.string().length(3, 'Three-letter code'),
  industry: z.string(),
  website: z.union([z.literal(''), z.url('Enter a valid URL')]),
  contact_email: z.union([z.literal(''), z.email('Enter a valid email')]),
  contact_phone: z.string(),
  address: z.string(),
  settings: z.object({
    work_week: z.array(z.number()).min(1, 'Select at least one working day'),
    leave_year_start_month: z.number().min(1).max(12),
    date_format: z.string(),
    allow_web_checkin: z.boolean(),
    attendance_geofence: z.enum(['off', 'warn', 'enforce']),
    employee_code_prefix: z.string().min(1).max(8),
  }),
})
type Form = z.infer<typeof schema>

function toForm(t: Tenant): Form {
  return {
    name: t.name,
    timezone: t.timezone,
    country: t.country,
    currency: t.currency,
    industry: t.industry ?? '',
    website: t.website ?? '',
    contact_email: t.contact_email ?? '',
    contact_phone: t.contact_phone ?? '',
    address: t.address ?? '',
    settings: {
      work_week: t.settings?.work_week ?? [0, 1, 2, 3, 4],
      leave_year_start_month: t.settings?.leave_year_start_month ?? 1,
      date_format: t.settings?.date_format ?? 'DD/MM/YYYY',
      allow_web_checkin: t.settings?.allow_web_checkin ?? true,
      attendance_geofence: t.settings?.attendance_geofence ?? 'off',
      employee_code_prefix: t.settings?.employee_code_prefix ?? 'EMP',
    },
  }
}

const GEOFENCE_OPTIONS = [
  { value: 'off', label: 'Off', text: 'Employees can check in from anywhere. Location is not asked for.' },
  { value: 'warn', label: 'Record and flag', text: 'Check-in is always allowed. The location is saved, and a check-in outside the office is flagged for managers.' },
  { value: 'enforce', label: 'Office only', text: 'Check-in is refused unless the employee shares a location within the allowed distance of their office.' },
] as const

function CheckInLocationCard({ control, disabled, error }: { control: ReturnType<typeof useForm<Form>>['control']; disabled: boolean; error?: string }) {
  const locations = useLocations()
  const active = (locations.data ?? []).filter((l) => l.is_active)
  const mapped = active.filter((l) => l.latitude != null && l.longitude != null)
  const ready = mapped.length > 0
  return (
    <Card>
      <CardHeader title="Check-in location rule" description="Compare where employees check in with your office locations." />
      <CardBody className="space-y-4">
        <Controller
          control={control}
          name="settings.attendance_geofence"
          render={({ field }) => (
            <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Check-in location rule">
              {GEOFENCE_OPTIONS.map((o) => {
                const on = field.value === o.value
                const blocked = disabled || (o.value !== 'off' && !ready && !on)
                return (
                  <button
                    key={o.value}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={blocked}
                    onClick={() => field.onChange(o.value)}
                    className={on
                      ? 'rounded-lg border-2 border-primary-600 bg-primary-50/60 p-3 text-left'
                      : 'rounded-lg border border-slate-200 bg-white p-3 text-left hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-white'}
                  >
                    <p className="text-sm font-medium text-slate-900">{o.label}</p>
                    <p className="mt-1 text-xs leading-5 text-slate-500">{o.text}</p>
                  </button>
                )
              })}
            </div>
          )}
        />
        {error && <p className="text-xs text-rose-600">{error}</p>}
        {locations.isSuccess && (
          ready ? (
            <p className="flex items-start gap-1.5 text-xs text-slate-500">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
              <span>
                Offices with a check-in area: {mapped.map((l) => `${l.name} (${l.geofence_radius_m} m)`).join(', ')}.
                {mapped.length < active.length && ` ${active.length - mapped.length} other active office${active.length - mapped.length > 1 ? 's have' : ' has'} no coordinates; employees assigned there are compared with the nearest office that has them.`}
                {' '}<Link to="/organization?tab=locations" className="text-primary-600 hover:underline">Manage locations</Link>
              </span>
            </p>
          ) : (
            <Alert kind="info">
              Add the latitude and longitude of at least one office before turning this on.{' '}
              <Link to="/organization?tab=locations" className="font-medium underline">Go to Organization → Locations</Link>
            </Alert>
          )
        )}
        <p className="text-xs text-slate-400">Location is read from the employee's phone or browser at the moment they press Check in. It needs an https address, and laptops without GPS can be off by a few hundred metres.</p>
      </CardBody>
    </Card>
  )
}

export function CompanyTab() {
  const { data, isPending, isError, error } = useTenant()
  if (isPending) return <PageLoader />
  if (isError) return <Alert kind="error">{errorMessage(error)}</Alert>
  return <CompanyForm tenant={data} />
}

function CompanyForm({ tenant }: { tenant: Tenant }) {
  const { isAdmin } = useCan()
  const update = useUpdateTenant()
  const fileRef = React.useRef<HTMLInputElement>(null)
  const { register, control, handleSubmit, setError, reset, formState: { errors, isDirty } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: toForm(tenant),
    disabled: !isAdmin,
  })
  React.useEffect(() => reset(toForm(tenant)), [tenant, reset])

  const onSubmit = async (values: Form) => {
    try {
      await update.mutateAsync(values)
      toast.success('Company settings saved')
    } catch (err) {
      // errors inside `settings` come back nested: { settings: { attendance_geofence: "…" } }
      const nested = axios.isAxiosError(err) ? (err.response?.data as { errors?: { settings?: unknown } } | undefined)?.errors?.settings : undefined
      if (nested && typeof nested === 'object' && !Array.isArray(nested)) {
        const entries = Object.entries(nested as Record<string, string | string[]>)
        for (const [k, v] of entries) setError(`settings.${k}` as never, { message: Array.isArray(v) ? v[0] : v })
        toast.error(entries.map(([, v]) => (Array.isArray(v) ? v[0] : v)).join(' '))
        return
      }
      const fe = fieldErrors(err)
      for (const [k, v] of Object.entries(fe)) setError(k as keyof Form, { message: v })
      if (!Object.keys(fe).length) toast.error(errorMessage(err))
    }
  }

  const onLogo = async (file: File | undefined) => {
    if (!file) return
    const fd = new FormData()
    fd.append('logo', file)
    try {
      await update.mutateAsync(fd)
      toast.success('Logo updated')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6 lg:grid-cols-3" noValidate>
      <div className="space-y-6 lg:col-span-2">
        {!isAdmin && <Alert kind="info">Only administrators can change company settings. You have read-only access.</Alert>}
        <Card>
          <CardHeader title="Company profile" />
          <CardBody className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar name={tenant.name} src={tenant.logo} size="xl" className="rounded-lg bg-primary-600 text-white" />
                {isAdmin && (
                  <>
                    <button type="button" onClick={() => fileRef.current?.click()} className="absolute -bottom-1 -right-1 rounded-full border border-slate-200 bg-white p-1.5 text-slate-600 shadow hover:bg-slate-50" aria-label="Change logo"><Camera className="h-3.5 w-3.5" /></button>
                    <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onLogo(e.target.files?.[0])} />
                  </>
                )}
              </div>
              <div>
                <p className="font-medium">{tenant.name}</p>
                <p className="text-xs text-slate-500">{isAdmin ? 'Use the camera button to upload a square logo.' : 'Company profile'}</p>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Company name" error={errors.name?.message} required className="sm:col-span-2"><Input {...register('name')} /></FormField>
              <FormField label="Industry" error={errors.industry?.message}><Input {...register('industry')} placeholder="Software, Retail…" /></FormField>
              <FormField label="Website" error={errors.website?.message}><Input {...register('website')} placeholder="https://" /></FormField>
              <FormField label="Contact email" error={errors.contact_email?.message}><Input type="email" {...register('contact_email')} /></FormField>
              <FormField label="Contact phone" error={errors.contact_phone?.message}><Input {...register('contact_phone')} /></FormField>
              <FormField label="Address" error={errors.address?.message} className="sm:col-span-2"><Textarea {...register('address')} rows={2} /></FormField>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Regional settings" />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <FormField label="Time zone" error={errors.timezone?.message} required>
              <Select {...register('timezone')}>
                {!TIMEZONES.includes(tenant.timezone) && <option value={tenant.timezone}>{tenant.timezone}</option>}
                {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
              </Select>
            </FormField>
            <FormField label="Country code" error={errors.country?.message} required><Input {...register('country')} maxLength={2} className="uppercase" /></FormField>
            <FormField label="Currency" error={errors.currency?.message} required><Input {...register('currency')} maxLength={3} className="uppercase" /></FormField>
            <FormField label="Date format" error={errors.settings?.date_format?.message}>
              <Select {...register('settings.date_format')}>{DATE_FORMATS.map((f) => <option key={f}>{f}</option>)}</Select>
            </FormField>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Work & leave rules" description="Used to compute working days, attendance and leave balances." />
          <CardBody className="space-y-4">
            <FormField label="Working days" error={errors.settings?.work_week?.message} required>
              <Controller
                control={control}
                name="settings.work_week"
                render={({ field }) => (
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((d, i) => {
                      const on = field.value.includes(i)
                      return (
                        <button
                          key={d}
                          type="button"
                          disabled={!isAdmin}
                          aria-pressed={on}
                          onClick={() => field.onChange(on ? field.value.filter((x) => x !== i) : [...field.value, i].sort())}
                          className={on ? 'rounded-md bg-primary-600 px-3 py-1.5 text-sm font-medium text-white' : 'rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50'}
                        >
                          {d}
                        </button>
                      )
                    })}
                  </div>
                )}
              />
            </FormField>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Leave year starts in" error={errors.settings?.leave_year_start_month?.message}>
                <Select {...register('settings.leave_year_start_month', { valueAsNumber: true })}>
                  {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
                </Select>
              </FormField>
              <FormField label="Employee code prefix" error={errors.settings?.employee_code_prefix?.message} hint={`Next: ${tenant.settings?.employee_code_prefix ?? 'EMP'}${String(tenant.settings?.employee_code_next ?? 1).padStart(4, '0')}`}>
                <Input {...register('settings.employee_code_prefix')} maxLength={8} />
              </FormField>
              <div className="flex items-end pb-2">
                <Controller control={control} name="settings.allow_web_checkin" render={({ field }) => <Checkbox label="Allow web check-in" checked={field.value} onChange={(e) => field.onChange(e.target.checked)} disabled={!isAdmin} />} />
              </div>
            </div>
          </CardBody>
        </Card>

        <CheckInLocationCard control={control} disabled={!isAdmin} error={errors.settings?.attendance_geofence?.message} />

        {isAdmin && (
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => reset(toForm(tenant))} disabled={!isDirty}>Discard</Button>
            <Button type="submit" loading={update.isPending} disabled={!isDirty}>Save settings</Button>
          </div>
        )}
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Company code" description="Employees use it to find your company when they sign up." />
          <CardBody className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-primary-200 bg-primary-50/50 px-3.5 py-3">
              <span className="truncate font-mono text-base font-semibold text-slate-900" title={tenant.slug}>{tenant.slug}</span>
              <CopyButton value={tenant.slug} />
            </div>
            <ol className="list-decimal space-y-1 pl-4 text-xs leading-5 text-slate-500">
              <li>Share this code with your employees.</li>
              <li>They choose <span className="font-medium text-slate-700">Enter a company code</span> on the sign-up page.</li>
              <li>You approve each request under Settings → Join requests and choose their role.</li>
            </ol>
            <p className="border-t border-slate-100 pt-3 text-xs text-slate-400">People whose work email matches your website or contact email domain can also find you without the code.</p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Plan" />
          <CardBody className="space-y-3 text-sm">
            <div className="flex items-center justify-between"><span className="text-slate-500">Plan</span><Badge color="bg-primary-100 text-primary-700">{titleCase(tenant.plan)}</Badge></div>
            <div className="flex items-center justify-between"><span className="text-slate-500">Status</span><Badge color={tenant.status === 'suspended' ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'}>{titleCase(tenant.status)}</Badge></div>
            <div className="flex items-center justify-between"><span className="text-slate-500">Employee limit</span><span className="font-medium">{tenant.max_employees}</span></div>
            <p className="text-xs text-slate-500">Contact support to change your plan or raise limits.</p>
          </CardBody>
        </Card>
      </div>
    </form>
  )
}
