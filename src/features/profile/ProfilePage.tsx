import { zodResolver } from '@hookform/resolvers/zod'
import { Camera } from 'lucide-react'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import { z } from 'zod'

import { errorMessage, fieldErrors } from '@/api/client'
import { useChangePassword, useMyEmployee, useUpdateMe } from '@/api/settings'
import { Avatar, Badge, Button, Card, CardBody, CardHeader, DL, FormField, Input, PageHeader, PasswordInput, Skeleton, StatusBadge } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, roleLabel, STATUS_COLORS, titleCase } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

const profileSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string(),
  phone: z.string(),
})
type ProfileForm = z.infer<typeof profileSchema>

const pwSchema = z
  .object({
    current_password: z.string().min(1, 'Required'),
    new_password: z.string().min(8, 'At least 8 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.new_password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })
type PwForm = z.infer<typeof pwSchema>

export default function ProfilePage() {
  return (
    <div>
      <PageHeader title="My profile" description="Your account details, password and organisations." />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <AccountCard />
          <PasswordCard />
        </div>
        <div className="space-y-6">
          <JobCard />
          <OrganisationsCard />
        </div>
      </div>
    </div>
  )
}

function AccountCard() {
  const user = useAuthStore((s) => s.user)
  const update = useUpdateMe()
  const fileRef = React.useRef<HTMLInputElement>(null)
  const { register, handleSubmit, setError, formState: { errors, isDirty } } = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: { first_name: user?.first_name ?? '', last_name: user?.last_name ?? '', phone: user?.phone ?? '' },
  })

  const onSubmit = async (values: ProfileForm) => {
    try {
      await update.mutateAsync(values)
      toast.success('Profile updated')
    } catch (err) {
      const fe = fieldErrors(err)
      for (const [k, v] of Object.entries(fe)) setError(k as keyof ProfileForm, { message: v })
      if (!Object.keys(fe).length) toast.error(errorMessage(err))
    }
  }

  const onAvatar = async (file: File | undefined) => {
    if (!file) return
    const fd = new FormData()
    fd.append('avatar', file)
    try {
      await update.mutateAsync(fd)
      toast.success('Photo updated')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  if (!user) return null
  return (
    <Card>
      <CardHeader title="Account" description="How you appear across HRMS." />
      <CardBody>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="flex items-center gap-4">
            <div className="relative">
              <Avatar name={user.full_name} src={user.avatar} size="xl" />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="absolute -bottom-1 -right-1 rounded-full border border-slate-200 bg-white p-1.5 text-slate-600 shadow hover:bg-slate-50"
                aria-label="Change photo"
              >
                <Camera className="h-3.5 w-3.5" />
              </button>
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onAvatar(e.target.files?.[0])} />
            </div>
            <div>
              <p className="font-medium">{user.full_name}</p>
              <p className="text-sm text-slate-500">{user.email}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="First name" error={errors.first_name?.message} required>
              <Input {...register('first_name')} />
            </FormField>
            <FormField label="Last name" error={errors.last_name?.message}>
              <Input {...register('last_name')} />
            </FormField>
            <FormField label="Phone" error={errors.phone?.message}>
              <Input {...register('phone')} placeholder="+91 …" />
            </FormField>
            <FormField label="Email" hint="Contact your administrator to change your email.">
              <Input value={user.email} disabled />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={update.isPending} disabled={!isDirty}>Save changes</Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function PasswordCard() {
  const change = useChangePassword()
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<PwForm>({ resolver: zodResolver(pwSchema) })
  const onSubmit = async (v: PwForm) => {
    try {
      await change.mutateAsync({ current_password: v.current_password, new_password: v.new_password })
      toast.success('Password updated')
      reset()
    } catch (err) {
      const fe = fieldErrors(err)
      for (const [k, msg] of Object.entries(fe)) setError(k as keyof PwForm, { message: msg })
      if (!Object.keys(fe).length) toast.error(errorMessage(err))
    }
  }
  return (
    <Card>
      <CardHeader title="Change password" />
      <CardBody>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <FormField label="Current password" error={errors.current_password?.message} required>
            <PasswordInput autoComplete="current-password" {...register('current_password')} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="New password" error={errors.new_password?.message} required hint="At least 8 characters.">
              <PasswordInput autoComplete="new-password" {...register('new_password')} />
            </FormField>
            <FormField label="Confirm new password" error={errors.confirm?.message} required>
              <PasswordInput autoComplete="new-password" {...register('confirm')} />
            </FormField>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="secondary" loading={change.isPending}>Update password</Button>
          </div>
        </form>
      </CardBody>
    </Card>
  )
}

function JobCard() {
  const { data, isPending } = useMyEmployee()
  return (
    <Card>
      <CardHeader title="Job details" action={data ? <Link to={`/employees/${data.id}`} className="text-xs text-primary-600 hover:underline">Full profile</Link> : undefined} />
      <CardBody>
        {isPending ? (
          <div className="space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-2/3" /></div>
        ) : !data ? (
          <p className="text-sm text-slate-500">No employee profile is linked to your account.</p>
        ) : (
          <DL
            cols={1}
            items={[
              { label: 'Employee code', value: data.employee_code },
              { label: 'Status', value: <StatusBadge status={data.status} /> },
              { label: 'Department', value: data.department_name ?? '—' },
              { label: 'Designation', value: data.designation_title ?? '—' },
              { label: 'Location', value: data.location_name ?? '—' },
              { label: 'Reports to', value: data.manager_detail ? <Link to={`/employees/${data.manager_detail.id}`} className="text-primary-600 hover:underline">{data.manager_detail.full_name}</Link> : '—' },
              { label: 'Employment type', value: titleCase(data.employment_type) },
              { label: 'Joined', value: fmtDate(data.date_joined) },
            ]}
          />
        )}
      </CardBody>
    </Card>
  )
}

function OrganisationsCard() {
  const memberships = useAuthStore((s) => s.memberships)
  const current = useAuthStore((s) => s.tenant)
  return (
    <Card>
      <CardHeader title="My organisations" description="Switch using the menu in the sidebar." />
      <ul className="divide-y divide-slate-100">
        {memberships.map((m) => (
          <li key={m.tenant_id} className="flex items-center gap-3 px-5 py-2.5">
            <Avatar name={m.name} src={m.logo} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{m.name}</p>
              <p className="text-xs text-slate-500">{m.timezone}</p>
            </div>
            <Badge color={STATUS_COLORS[m.role]}>{roleLabel(m.role)}</Badge>
            {m.tenant_id === current?.tenant_id && <Badge color="bg-primary-100 text-primary-700">Current</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  )
}
