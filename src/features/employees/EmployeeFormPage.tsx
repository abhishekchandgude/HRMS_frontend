import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft } from 'lucide-react'
import * as React from 'react'
import { Controller, useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { z } from 'zod'

import { useEmployee, useSaveEmployee } from '@/api/employees'
import { errorMessage, fieldErrors } from '@/api/client'
import { useDepartments, useDesignations, useLocations, useShifts } from '@/api/organization'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, CardBody, CardHeader, FormField, Input, PageHeader, PageLoader, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES, EmployeePicker, GENDERS, OptionSelect } from './components'

const opt = z.string().optional().or(z.literal(''))
const nullable = z.string().nullable().optional()

const schema = z
  .object({
    employee_code: opt,
    first_name: z.string().min(1, 'First name is required'),
    last_name: opt,
    work_email: z.email('Enter a valid email').or(z.literal('')),
    personal_email: z.email('Enter a valid email').or(z.literal('')),
    phone: opt,
    date_of_birth: opt,
    gender: opt,
    marital_status: opt,
    blood_group: opt,
    nationality: opt,
    department: nullable,
    designation: nullable,
    location: nullable,
    shift: nullable,
    manager: nullable,
    employment_type: z.enum(['full_time', 'part_time', 'contract', 'intern']),
    status: z.enum(['probation', 'active', 'notice', 'exited']),
    date_joined: opt,
    probation_end_date: opt,
    date_exited: opt,
    exit_reason: opt,
    notes: opt,
  })
  .refine((v) => v.status !== 'exited' || !!v.date_exited, { path: ['date_exited'], message: 'Required when status is exited' })

type Form = z.infer<typeof schema>

const EMPTY: Form = {
  employee_code: '',
  first_name: '',
  last_name: '',
  work_email: '',
  personal_email: '',
  phone: '',
  date_of_birth: '',
  gender: '',
  marital_status: '',
  blood_group: '',
  nationality: '',
  department: null,
  designation: null,
  location: null,
  shift: null,
  manager: null,
  employment_type: 'full_time',
  status: 'active',
  date_joined: '',
  probation_end_date: '',
  date_exited: '',
  exit_reason: '',
  notes: '',
}

export default function EmployeeFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const existing = useEmployee(id)
  const save = useSaveEmployee(id)

  const departments = useDepartments()
  const designations = useDesignations()
  const locations = useLocations()
  const shifts = useShifts()

  const { register, control, handleSubmit, reset, watch, setError, formState: { errors, isSubmitting } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  })

  React.useEffect(() => {
    if (existing.data) {
      const e = existing.data
      reset({
        employee_code: e.employee_code,
        first_name: e.first_name,
        last_name: e.last_name ?? '',
        work_email: e.work_email ?? '',
        personal_email: e.personal_email ?? '',
        phone: e.phone ?? '',
        date_of_birth: e.date_of_birth ?? '',
        gender: e.gender ?? '',
        marital_status: e.marital_status ?? '',
        blood_group: e.blood_group ?? '',
        nationality: e.nationality ?? '',
        department: e.department,
        designation: e.designation,
        location: e.location,
        shift: e.shift,
        manager: e.manager,
        employment_type: e.employment_type,
        status: e.status,
        date_joined: e.date_joined ?? '',
        probation_end_date: e.probation_end_date ?? '',
        date_exited: e.date_exited ?? '',
        exit_reason: e.exit_reason ?? '',
        notes: e.notes ?? '',
      })
    }
  }, [existing.data, reset])

  if (!isStaff) return <Navigate to={isEdit ? `/employees/${id}` : '/employees'} replace />
  if (isEdit && existing.isPending) return <PageLoader />
  if (isEdit && existing.isError) return <Alert kind="error">{errorMessage(existing.error)}</Alert>

  const status = watch('status')

  const onSubmit = async (values: Form) => {
    // Empty strings -> null for dates and FKs so the API accepts them.
    const body: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(values)) {
      if (k === 'employee_code' && !v) continue
      body[k] = v === '' && ['date_of_birth', 'date_joined', 'probation_end_date', 'date_exited'].includes(k) ? null : v
    }
    try {
      const emp = await save.mutateAsync(body)
      toast.success(isEdit ? 'Employee updated' : 'Employee added')
      navigate(`/employees/${emp.id}`)
    } catch (err) {
      const fe = fieldErrors(err)
      for (const [k, v] of Object.entries(fe)) setError(k as keyof Form, { message: v })
      if (!Object.keys(fe).length) toast.error('Could not save', errorMessage(err))
    }
  }

  const back = isEdit ? `/employees/${id}` : '/employees'

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={isEdit ? `Edit ${existing.data?.full_name ?? 'employee'}` : 'Add employee'}
        breadcrumb={<Link to={back} className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3 w-3" /> Back</Link>}
      />
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6" noValidate>
        {save.isError && !Object.keys(fieldErrors(save.error)).length && <Alert kind="error">{errorMessage(save.error)}</Alert>}

        <Card>
          <CardHeader title="Basic details" description="Identity and contact information." />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="First name" error={errors.first_name?.message} required>
              <Input {...register('first_name')} autoFocus aria-invalid={!!errors.first_name} />
            </FormField>
            <FormField label="Last name" error={errors.last_name?.message}>
              <Input {...register('last_name')} />
            </FormField>
            <FormField label="Work email" error={errors.work_email?.message} hint="Used to invite the employee to log in.">
              <Input type="email" {...register('work_email')} aria-invalid={!!errors.work_email} />
            </FormField>
            <FormField label="Personal email" error={errors.personal_email?.message}>
              <Input type="email" {...register('personal_email')} />
            </FormField>
            <FormField label="Phone" error={errors.phone?.message}>
              <Input {...register('phone')} />
            </FormField>
            <FormField label="Date of birth" error={errors.date_of_birth?.message}>
              <Input type="date" {...register('date_of_birth')} />
            </FormField>
            <FormField label="Gender" error={errors.gender?.message}>
              <Select {...register('gender')}>
                {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </FormField>
            <FormField label="Marital status" error={errors.marital_status?.message}>
              <Select {...register('marital_status')}>
                <option value="">—</option>
                {['Single', 'Married', 'Divorced', 'Widowed'].map((m) => <option key={m} value={m.toLowerCase()}>{m}</option>)}
              </Select>
            </FormField>
            <FormField label="Blood group" error={errors.blood_group?.message}>
              <Select {...register('blood_group')}>
                <option value="">—</option>
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => <option key={b}>{b}</option>)}
              </Select>
            </FormField>
            <FormField label="Nationality" error={errors.nationality?.message}>
              <Input {...register('nationality')} />
            </FormField>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Job details" description="Where the employee sits in the organisation." />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <FormField label="Employee code" error={errors.employee_code?.message} hint={isEdit ? undefined : 'Leave blank to auto-generate.'}>
              <Input {...register('employee_code')} placeholder={isEdit ? undefined : 'Auto'} />
            </FormField>
            <FormField label="Employment type" error={errors.employment_type?.message} required>
              <Select {...register('employment_type')}>
                {EMPLOYMENT_TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </FormField>
            <FormField label="Department" error={errors.department?.message}>
              <Controller control={control} name="department" render={({ field }) => (
                <OptionSelect items={departments.data} loading={departments.isPending} label={(d) => d.name} value={field.value} onChange={field.onChange} placeholder="None" />
              )} />
            </FormField>
            <FormField label="Designation" error={errors.designation?.message}>
              <Controller control={control} name="designation" render={({ field }) => (
                <OptionSelect items={designations.data} loading={designations.isPending} label={(d) => d.title} value={field.value} onChange={field.onChange} placeholder="None" />
              )} />
            </FormField>
            <FormField label="Location" error={errors.location?.message}>
              <Controller control={control} name="location" render={({ field }) => (
                <OptionSelect items={locations.data} loading={locations.isPending} label={(l) => l.name} value={field.value} onChange={field.onChange} placeholder="None" />
              )} />
            </FormField>
            <FormField label="Shift" error={errors.shift?.message} hint="Blank uses the organisation's default shift.">
              <Controller control={control} name="shift" render={({ field }) => (
                <OptionSelect items={shifts.data} loading={shifts.isPending} label={(s) => `${s.name} (${s.start_time.slice(0, 5)}–${s.end_time.slice(0, 5)})`} value={field.value} onChange={field.onChange} placeholder="Default" />
              )} />
            </FormField>
            <FormField label="Reporting manager" error={errors.manager?.message} hint="Their leave, attendance and expense requests go to this person for approval.">
              <Controller control={control} name="manager" render={({ field }) => (
                <EmployeePicker value={field.value} onChange={field.onChange} exclude={id} />
              )} />
            </FormField>
            <FormField label="Status" error={errors.status?.message} required>
              <Select {...register('status')}>
                {EMPLOYEE_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </Select>
            </FormField>
            <FormField label="Date joined" error={errors.date_joined?.message}>
              <Input type="date" {...register('date_joined')} />
            </FormField>
            <FormField label="Probation end date" error={errors.probation_end_date?.message}>
              <Input type="date" {...register('probation_end_date')} />
            </FormField>
            {status === 'exited' && (
              <>
                <FormField label="Date exited" error={errors.date_exited?.message} required>
                  <Input type="date" {...register('date_exited')} aria-invalid={!!errors.date_exited} />
                </FormField>
                <FormField label="Exit reason" error={errors.exit_reason?.message} className="sm:col-span-2">
                  <Textarea {...register('exit_reason')} />
                </FormField>
              </>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Notes" description="Internal notes visible to HR only." />
          <CardBody>
            <Textarea {...register('notes')} rows={3} />
          </CardBody>
        </Card>

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => navigate(back)}>Cancel</Button>
          <Button type="submit" loading={isSubmitting || save.isPending}>{isEdit ? 'Save changes' : 'Add employee'}</Button>
        </div>
      </form>
    </div>
  )
}
