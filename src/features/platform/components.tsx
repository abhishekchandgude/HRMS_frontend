import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { type Company, type CompanyStatus, type CreateCompanyBody, type Plan, type ReviewAction, useCreateCompany, useReviewCompany } from '@/api/platform'
import { Alert, Badge, Button, FormField, Input, Modal, Select, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'

export const COMPANY_STATUS: Record<CompanyStatus, { label: string; color: string }> = {
  pending: { label: 'Pending approval', color: 'bg-amber-100 text-amber-800' },
  active: { label: 'Active', color: 'bg-emerald-100 text-emerald-800' },
  trial: { label: 'Trial', color: 'bg-sky-100 text-sky-800' },
  suspended: { label: 'Suspended', color: 'bg-rose-100 text-rose-800' },
  rejected: { label: 'Rejected', color: 'bg-slate-200 text-slate-600' },
}

export const PLANS: { value: Plan; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: 'pro', label: 'Pro' },
  { value: 'enterprise', label: 'Enterprise' },
]

export function CompanyStatusBadge({ status }: { status: CompanyStatus }) {
  const s = COMPANY_STATUS[status] ?? { label: status, color: undefined }
  return <Badge color={s.color}>{s.label}</Badge>
}

export function PlanBadge({ plan }: { plan: Plan }) {
  const color = plan === 'enterprise' ? 'bg-violet-100 text-violet-800' : plan === 'pro' ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-100 text-slate-700'
  return <Badge color={color} className="capitalize">{plan}</Badge>
}

/* Which decisions make sense from each status (mirrors the backend rules). */
export function actionsFor(status: CompanyStatus): ReviewAction[] {
  switch (status) {
    case 'pending':
      return ['approve', 'reject']
    case 'rejected':
      return ['approve']
    case 'active':
    case 'trial':
      return ['suspend']
    case 'suspended':
      return ['activate']
  }
}

const ACTION_TEXT: Record<ReviewAction, { button: string; title: (n: string) => string; body: string; done: string; danger?: boolean; note: string }> = {
  approve: {
    button: 'Approve',
    title: (n) => `Approve ${n}?`,
    body: 'The company admin can sign in straight away and gets an email saying the organisation is approved.',
    done: 'Company approved',
    note: 'Note to the company admin (optional)',
  },
  reject: {
    button: 'Reject',
    title: (n) => `Reject ${n}?`,
    body: 'Nobody from this company can sign in. The admin is emailed with your reason. You can still approve it later.',
    done: 'Company rejected',
    danger: true,
    note: 'Reason (sent to the company admin)',
  },
  suspend: {
    button: 'Suspend',
    title: (n) => `Suspend ${n}?`,
    body: 'Everyone in this company is signed out at their next request and cannot sign in until you reactivate it. No data is deleted.',
    done: 'Company suspended',
    danger: true,
    note: 'Reason (sent to the company admin)',
  },
  activate: {
    button: 'Reactivate',
    title: (n) => `Reactivate ${n}?`,
    body: 'Members can sign in again with their existing roles.',
    done: 'Company reactivated',
    note: 'Note to the company admin (optional)',
  },
}

export function ReviewButtons({ company, size = 'sm' }: { company: Pick<Company, 'id' | 'name' | 'status'>; size?: 'sm' | 'md' }) {
  const [action, setAction] = React.useState<ReviewAction | null>(null)
  return (
    <>
      <div className="flex justify-end gap-2">
        {actionsFor(company.status).map((a) => (
          <Button
            key={a}
            size={size}
            variant={a === 'approve' || a === 'activate' ? 'success' : a === 'reject' ? 'secondary' : 'danger'}
            className={a === 'reject' ? 'text-rose-600' : ''}
            onClick={(e) => { e.stopPropagation(); setAction(a) }}
          >
            {ACTION_TEXT[a].button}
          </Button>
        ))}
      </div>
      {action && <ReviewDialog company={company} action={action} onClose={() => setAction(null)} />}
    </>
  )
}

function ReviewDialog({ company, action, onClose }: { company: Pick<Company, 'id' | 'name'>; action: ReviewAction; onClose: () => void }) {
  const review = useReviewCompany()
  const [note, setNote] = React.useState('')
  const [status, setStatus] = React.useState<'active' | 'trial'>('active')
  const t = ACTION_TEXT[action]
  const submit = async () => {
    try {
      await review.mutateAsync({ id: company.id, action, note: note.trim() || undefined, status: action === 'approve' || action === 'activate' ? status : undefined })
      toast.success(t.done, company.name)
      onClose()
    } catch (err) {
      toast.error('Could not update the company', errorMessage(err))
    }
  }
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <Modal
        open
        onClose={onClose}
        title={t.title(company.name)}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>Cancel</Button>
            <Button variant={t.danger ? 'danger' : 'success'} onClick={submit} loading={review.isPending}>{t.button}</Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">{t.body}</p>
        {(action === 'approve' || action === 'activate') && (
          <FormField label="Start as" className="mt-4">
            <Select value={status} onChange={(e) => setStatus(e.target.value as 'active' | 'trial')}>
              <option value="active">Active</option>
              <option value="trial">Trial</option>
            </Select>
          </FormField>
        )}
        <FormField label={t.note} className="mt-4">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={1000} />
        </FormField>
      </Modal>
    </div>
  )
}

const TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Australia/Sydney', 'UTC']
const COUNTRIES = [['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['AE', 'UAE'], ['SG', 'Singapore'], ['DE', 'Germany'], ['AU', 'Australia']]

export function CreateCompanyModal({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (c: Company) => void }) {
  const create = useCreateCompany()
  const empty: CreateCompanyBody = { company_name: '', first_name: '', last_name: '', email: '', password: '', timezone: 'Asia/Kolkata', country: 'IN', plan: 'free', status: 'active' }
  const [form, setForm] = React.useState<CreateCompanyBody & { max_employees?: number }>(empty)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const set = <K extends keyof CreateCompanyBody>(k: K, v: CreateCompanyBody[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    try {
      const c = await create.mutateAsync({ ...form, max_employees: form.max_employees || undefined })
      toast.success('Company created', `${c.name} is ${c.status}. Share the password with ${form.email}; they must change it at first sign-in.`)
      setForm(empty)
      onCreated(c)
    } catch (err) {
      const fe = fieldErrors(err)
      setErrors(Object.keys(fe).length ? fe : { form: errorMessage(err) })
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New company"
      description="Created already approved. You set the first admin's password; they are asked to change it when they sign in."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="create-company" loading={create.isPending}>Create company</Button>
        </>
      }
    >
      <form id="create-company" onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && <Alert kind="error">{errors.form}</Alert>}
        <FormField label="Company name" error={errors.company_name} required>
          <Input autoFocus value={form.company_name} onChange={(e) => set('company_name', e.target.value)} />
        </FormField>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Plan" error={errors.plan}>
            <Select value={form.plan} onChange={(e) => set('plan', e.target.value as Plan)}>
              {PLANS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
            </Select>
          </FormField>
          <FormField label="Employee limit" error={errors.max_employees} hint="Default 50">
            <Input type="number" min={1} value={form.max_employees ?? ''} onChange={(e) => setForm((f) => ({ ...f, max_employees: e.target.value ? Number(e.target.value) : undefined }))} />
          </FormField>
          <FormField label="Status" error={errors.status}>
            <Select value={form.status} onChange={(e) => set('status', e.target.value as 'active' | 'trial')}>
              <option value="active">Active</option>
              <option value="trial">Trial</option>
            </Select>
          </FormField>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Time zone" error={errors.timezone}>
            <Select value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>{TIMEZONES.map((t) => <option key={t}>{t}</option>)}</Select>
          </FormField>
          <FormField label="Country" error={errors.country}>
            <Select value={form.country} onChange={(e) => set('country', e.target.value)}>{COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</Select>
          </FormField>
        </div>
        <p className="pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">First admin</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="First name" error={errors.first_name} required>
            <Input value={form.first_name} onChange={(e) => set('first_name', e.target.value)} />
          </FormField>
          <FormField label="Last name" error={errors.last_name}>
            <Input value={form.last_name} onChange={(e) => set('last_name', e.target.value)} />
          </FormField>
          <FormField label="Email" error={errors.email} required>
            <Input type="email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </FormField>
          <FormField label="Temporary password" error={errors.password} hint="At least 8 characters" required>
            <Input type="text" autoComplete="off" value={form.password} onChange={(e) => set('password', e.target.value)} />
          </FormField>
        </div>
      </form>
    </Modal>
  )
}
