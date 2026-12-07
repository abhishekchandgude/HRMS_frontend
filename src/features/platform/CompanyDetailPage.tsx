import { CalendarDays, Pencil, UserCheck, UserPlus, Users } from 'lucide-react'
import * as React from 'react'
import { Link, useParams } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import {
  type Company,
  type CompanyDetail,
  type PlatformMember,
  useCompany,
  useCompanyEmployees,
  useCompanyMembers,
  useInviteToCompany,
  useUpdateCompany,
  useUpdateMember,
} from '@/api/platform'
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  DL,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  Select,
  Stat,
  StatusBadge,
  Table,
  Tabs,
  TBody,
  Textarea,
  THead,
} from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime, fmtRelative, STATUS_COLORS, titleCase } from '@/lib/utils'

import { CompanyStatusBadge, PLANS, PlanBadge, ReviewButtons } from './components'

type Tab = 'overview' | 'members' | 'employees'

export default function CompanyDetailPage() {
  const { id } = useParams()
  const { data: c, isPending, isError, error } = useCompany(id)
  const [tab, setTab] = React.useState<Tab>('overview')
  if (isPending) return <PageLoader />
  if (isError) return <EmptyState title="Could not load the company" description={errorMessage(error)} />
  const working = c.overview.employees.active + c.overview.employees.probation + c.overview.employees.notice

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb={<Link to="/platform/companies" className="hover:underline">Companies</Link>}
        title={<span className="flex flex-wrap items-center gap-3">{c.name} <CompanyStatusBadge status={c.status} /> <PlanBadge plan={c.plan} /></span>}
        description={`${c.slug} · created ${fmtDate(c.created_at)}`}
        actions={<ReviewButtons company={c} size="md" />}
      />

      {c.status === 'pending' && <Alert kind="warning">This company signed up {fmtRelative(c.created_at)} and is waiting for your approval. Its admin cannot sign in yet.</Alert>}
      {(c.status === 'rejected' || c.status === 'suspended') && (
        <Alert kind="error">
          {c.status === 'rejected' ? 'Registration rejected' : 'Suspended'}
          {c.reviewed_by_name && ` by ${c.reviewed_by_name}`}
          {c.reviewed_at && ` on ${fmtDate(c.reviewed_at)}`}. Nobody from this company can sign in.
          {c.review_note && <span className="block mt-1">Reason: {c.review_note}</span>}
        </Alert>
      )}

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'overview', label: 'Overview' },
          { value: 'members', label: 'Logins & roles', count: c.member_count },
          { value: 'employees', label: 'Employees', count: working },
        ]}
      />

      {tab === 'overview' && <Overview c={c} working={working} />}
      {tab === 'members' && <Members company={c} />}
      {tab === 'employees' && <Employees companyId={c.id} />}
    </div>
  )
}

/* ------------------------------------------------------------ overview */
function Overview({ c, working }: { c: CompanyDetail; working: number }) {
  const [editing, setEditing] = React.useState(false)
  const o = c.overview
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Employees" value={`${working} / ${c.max_employees}`} hint={`${o.employees.exited} exited · plan limit ${c.max_employees}`} icon={<Users className="h-5 w-5" />} />
        <Stat label="Logins" value={c.member_count} hint={`${o.admins} admin${o.admins === 1 ? '' : 's'}`} icon={<UserCheck className="h-5 w-5" />} />
        <Stat label="Checked in today" value={o.present_today} hint="In the company's time zone" icon={<CalendarDays className="h-5 w-5" />} />
        <Stat label="Pending leave" value={o.pending_leave} hint={`${o.departments} departments · ${o.locations} locations`} icon={<CalendarDays className="h-5 w-5" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Company details" action={<Button size="sm" variant="secondary" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> Edit</Button>} />
          <CardBody>
            <DL
              items={[
                { label: 'Name', value: c.name },
                { label: 'Plan', value: <PlanBadge plan={c.plan} /> },
                { label: 'Employee limit', value: c.max_employees },
                { label: 'Contact email', value: c.contact_email || '—' },
                { label: 'Contact phone', value: c.contact_phone || '—' },
                { label: 'Industry', value: c.industry || '—' },
                { label: 'Website', value: c.website ? <a href={c.website} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">{c.website}</a> : '—' },
                { label: 'Country · currency', value: `${c.country} · ${c.currency}` },
                { label: 'Time zone', value: c.timezone },
                { label: 'Address', value: c.address || '—' },
              ]}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Admins & review" />
          <CardBody className="space-y-4">
            <div className="space-y-2">
              {c.admins.length === 0 && <p className="text-sm text-slate-500">No active admin.</p>}
              {c.admins.map((a) => (
                <div key={a.id} className="flex items-center gap-2">
                  <Avatar name={a.full_name} size="sm" />
                  <div className="min-w-0"><p className="truncate text-sm font-medium">{a.full_name}</p><p className="truncate text-xs text-slate-500">{a.email}</p></div>
                </div>
              ))}
            </div>
            <DL
              cols={1}
              items={[
                { label: 'Status', value: <CompanyStatusBadge status={c.status} /> },
                { label: 'Last decision', value: c.reviewed_at ? `${fmtDateTime(c.reviewed_at)}${c.reviewed_by_name ? ` by ${c.reviewed_by_name}` : ''}` : 'Never reviewed' },
                ...(c.review_note ? [{ label: 'Note', value: c.review_note }] : []),
              ]}
            />
          </CardBody>
        </Card>
      </div>
      {editing && <EditCompanyModal company={c} onClose={() => setEditing(false)} />}
    </div>
  )
}

type EditForm = Pick<Company, 'name' | 'plan' | 'max_employees' | 'contact_email' | 'contact_phone' | 'industry' | 'website' | 'address' | 'timezone' | 'country' | 'currency'>

function EditCompanyModal({ company, onClose }: { company: Company; onClose: () => void }) {
  const update = useUpdateCompany()
  const [form, setForm] = React.useState<EditForm>({
    name: company.name, plan: company.plan, max_employees: company.max_employees, contact_email: company.contact_email,
    contact_phone: company.contact_phone, industry: company.industry, website: company.website, address: company.address,
    timezone: company.timezone, country: company.country, currency: company.currency,
  })
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const set = <K extends keyof EditForm>(k: K, v: EditForm[K]) => setForm((f) => ({ ...f, [k]: v }))
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrors({})
    try {
      await update.mutateAsync({ id: company.id, ...form })
      toast.success('Company updated')
      onClose()
    } catch (err) {
      const fe = fieldErrors(err)
      setErrors(Object.keys(fe).length ? fe : { form: errorMessage(err) })
    }
  }
  return (
    <Modal open onClose={onClose} title={`Edit ${company.name}`} size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="edit-company" loading={update.isPending}>Save</Button></>}>
      <form id="edit-company" onSubmit={submit} className="space-y-4" noValidate>
        {errors.form && <Alert kind="error">{errors.form}</Alert>}
        <FormField label="Name" error={errors.name} required><Input value={form.name} onChange={(e) => set('name', e.target.value)} /></FormField>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Plan" error={errors.plan}>
            <Select value={form.plan} onChange={(e) => set('plan', e.target.value as EditForm['plan'])}>{PLANS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>
          </FormField>
          <FormField label="Employee limit" error={errors.max_employees}>
            <Input type="number" min={1} value={form.max_employees} onChange={(e) => set('max_employees', Number(e.target.value))} />
          </FormField>
          <FormField label="Contact email" error={errors.contact_email}><Input type="email" value={form.contact_email} onChange={(e) => set('contact_email', e.target.value)} /></FormField>
          <FormField label="Contact phone" error={errors.contact_phone}><Input value={form.contact_phone} onChange={(e) => set('contact_phone', e.target.value)} /></FormField>
          <FormField label="Industry" error={errors.industry}><Input value={form.industry} onChange={(e) => set('industry', e.target.value)} /></FormField>
          <FormField label="Website" error={errors.website}><Input value={form.website} onChange={(e) => set('website', e.target.value)} placeholder="https://" /></FormField>
          <FormField label="Time zone" error={errors.timezone}><Input value={form.timezone} onChange={(e) => set('timezone', e.target.value)} /></FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Country" error={errors.country}><Input maxLength={2} value={form.country} onChange={(e) => set('country', e.target.value.toUpperCase())} /></FormField>
            <FormField label="Currency" error={errors.currency}><Input maxLength={3} value={form.currency} onChange={(e) => set('currency', e.target.value.toUpperCase())} /></FormField>
          </div>
        </div>
        <FormField label="Address" error={errors.address}><Textarea rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} /></FormField>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------ members */
const ROLES = ['admin', 'hr', 'manager', 'employee'] as const

function Members({ company }: { company: CompanyDetail }) {
  const { data, isPending, isError, error } = useCompanyMembers(company.id)
  const update = useUpdateMember()
  const [confirm, setConfirm] = React.useState<PlatformMember | null>(null)
  const [inviting, setInviting] = React.useState(false)
  const canInvite = company.status === 'active' || company.status === 'trial'

  const changeRole = async (m: PlatformMember, role: string) => {
    try {
      await update.mutateAsync({ id: m.id, role })
      toast.success(`${m.full_name} is now ${titleCase(role)}`)
    } catch (err) {
      toast.error('Could not change the role', errorMessage(err))
    }
  }
  const toggle = async () => {
    if (!confirm) return
    try {
      await update.mutateAsync({ id: confirm.id, is_active: !confirm.is_active })
      toast.success(confirm.is_active ? 'Access removed' : 'Access restored')
      setConfirm(null)
    } catch (err) {
      toast.error('Could not change access', errorMessage(err))
    }
  }

  if (isPending) return <PageLoader />
  if (isError) return <EmptyState title="Could not load members" description={errorMessage(error)} />
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Everyone who can sign in to {company.name}, and their role.</p>
        <Button onClick={() => setInviting(true)} disabled={!canInvite} title={canInvite ? undefined : 'Approve or reactivate the company first'}><UserPlus className="h-4 w-4" /> Invite admin</Button>
      </div>
      <Table>
        <THead><tr><th>Person</th><th>Role</th><th>Access</th><th>Last active</th><th className="text-right">Actions</th></tr></THead>
        <TBody>
          {data.map((m) => (
            <tr key={m.id}>
              <td>
                <div className="flex items-center gap-3">
                  <Avatar name={m.full_name} size="sm" />
                  <div><p className="font-medium">{m.full_name}</p><p className="text-xs text-slate-500">{m.email}</p></div>
                </div>
              </td>
              <td>
                <Select value={m.role} onChange={(e) => changeRole(m, e.target.value)} className="h-8 w-32" disabled={!m.is_active || update.isPending} aria-label={`Role for ${m.full_name}`}>
                  {ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}
                </Select>
              </td>
              <td>
                {!m.user_active ? <Badge color="bg-slate-200 text-slate-600">Account disabled</Badge>
                  : <Badge color={m.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}>{m.is_active ? 'Active' : 'Removed'}</Badge>}
              </td>
              <td className="text-slate-500">{m.last_used_at ? fmtRelative(m.last_used_at) : m.last_login ? fmtRelative(m.last_login) : 'Never'}</td>
              <td className="text-right">
                <Button size="sm" variant={m.is_active ? 'ghost' : 'secondary'} className={m.is_active ? 'text-rose-600 hover:bg-rose-50' : ''} onClick={() => setConfirm(m)}>
                  {m.is_active ? 'Remove access' : 'Restore access'}
                </Button>
              </td>
            </tr>
          ))}
        </TBody>
      </Table>
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={toggle}
        loading={update.isPending}
        danger={confirm?.is_active}
        title={confirm?.is_active ? `Remove ${confirm.full_name}'s access to ${company.name}?` : `Restore ${confirm?.full_name}'s access?`}
        description={confirm?.is_active ? 'They are signed out of this company at their next request. Their employee record and history are kept.' : 'They can sign in to this company again with their current role.'}
        confirmLabel={confirm?.is_active ? 'Remove access' : 'Restore access'}
      />
      {inviting && <InviteModal company={company} onClose={() => setInviting(false)} />}
    </div>
  )
}

function InviteModal({ company, onClose }: { company: Company; onClose: () => void }) {
  const invite = useInviteToCompany()
  const [email, setEmail] = React.useState('')
  const [role, setRole] = React.useState('admin')
  const [err, setErr] = React.useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')
    try {
      const r = await invite.mutateAsync({ id: company.id, email, role })
      toast.success('Invitation sent', `${r.email} can join ${company.name} as ${titleCase(r.role)} until ${fmtDate(r.expires_at)}.`)
      onClose()
    } catch (error) {
      setErr(fieldErrors(error).email ?? errorMessage(error))
    }
  }
  return (
    <Modal open onClose={onClose} title={`Invite to ${company.name}`} description="They get an email link to set a password and join." size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" form="invite-form" loading={invite.isPending}>Send invitation</Button></>}>
      <form id="invite-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormField label="Email" error={err} required><Input type="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></FormField>
        <FormField label="Role">
          <Select value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map((r) => <option key={r} value={r}>{titleCase(r)}</option>)}</Select>
        </FormField>
      </form>
    </Modal>
  )
}

/* ------------------------------------------------------------ employees (read-only) */
function Employees({ companyId }: { companyId: string }) {
  const [search, setSearch] = React.useState('')
  const [q, setQ] = React.useState('')
  const [status, setStatus] = React.useState('')
  const [page, setPage] = React.useState(1)
  React.useEffect(() => {
    const t = setTimeout(() => { setQ(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])
  const { data, isPending, isError, error } = useCompanyEmployees(companyId, { page, search: q || undefined, status: status || undefined })

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, email or code…" className="w-72" />
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="w-40" aria-label="Status">
          <option value="">All statuses</option>
          {['probation', 'active', 'notice', 'exited'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </Select>
        <p className="ml-auto text-xs text-slate-500">Read-only. The company's HR manages employee records.</p>
      </div>
      {isPending ? <PageLoader /> : isError ? <EmptyState title="Could not load employees" description={errorMessage(error)} /> : data.results.length === 0 ? (
        <Card><EmptyState icon={<Users className="h-10 w-10" />} title="No employees found" /></Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Code</th><th>Name</th><th>Department</th><th>Designation</th><th>Type</th><th>Status</th><th>Joined</th><th>Login</th></tr></THead>
            <TBody>
              {data.results.map((e) => (
                <tr key={e.id}>
                  <td className="font-mono text-xs">{e.employee_code}</td>
                  <td><p className="font-medium">{e.full_name}</p><p className="text-xs text-slate-500">{e.work_email}</p></td>
                  <td>{e.department ?? <span className="text-slate-400">—</span>}</td>
                  <td>{e.designation ?? <span className="text-slate-400">—</span>}</td>
                  <td className="text-slate-600">{titleCase(e.employment_type)}</td>
                  <td><StatusBadge status={e.status} /></td>
                  <td className="text-slate-500">{fmtDate(e.date_joined)}</td>
                  <td>{e.has_login ? <Badge color={STATUS_COLORS.active}>Yes</Badge> : <span className="text-slate-400">No</span>}</td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={25} count={data.count} onPage={setPage} />
        </>
      )}
    </div>
  )
}
