import axios from 'axios'
import { ArrowLeft, KeyRound, LogOut, Mail, Pencil, Phone, Users } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'

import { useEmployee, useExitEmployee, useInviteEmployee, useSaveEmployee } from '@/api/employees'
import { errorMessage, fieldErrors } from '@/api/client'
import type { Employee } from '@/api/types'
import { useCan } from '@/app/guards'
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
  FormField,
  Input,
  Modal,
  PageLoader,
  Select,
  StatusBadge,
  Tabs,
} from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, titleCase } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { GENDERS, ROLES } from './components'
import { AddressesTab, AttendanceTab, BalancesTab, BankTab, DocumentsTab, EmergencyContactsTab, HistoryTab } from './detailTabs'

type Tab = 'overview' | 'addresses' | 'contacts' | 'bank' | 'documents' | 'history' | 'leave' | 'attendance'
const TABS: { value: Tab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'addresses', label: 'Addresses' },
  { value: 'contacts', label: 'Emergency contacts' },
  { value: 'bank', label: 'Bank details' },
  { value: 'documents', label: 'Documents' },
  { value: 'history', label: 'History' },
  { value: 'leave', label: 'Leave balances' },
  { value: 'attendance', label: 'Attendance' },
]

export default function EmployeeDetailPage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isStaff } = useCan()
  const myEmployeeId = useAuthStore((s) => s.employeeId)
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'overview'
  const setTab = (t: Tab) => setParams(t === 'overview' ? {} : { tab: t }, { replace: true })

  const q = useEmployee(id)
  const [inviteOpen, setInviteOpen] = React.useState(false)
  const [exitOpen, setExitOpen] = React.useState(false)
  const [editPersonal, setEditPersonal] = React.useState(false)
  const exitM = useExitEmployee()

  if (q.isPending) return <PageLoader />
  if (q.isError) {
    const status = axios.isAxiosError(q.error) ? q.error.response?.status : undefined
    return (
      <div className="max-w-xl">
        <Link to="/employees" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-4"><ArrowLeft className="h-3 w-3" /> Back to people</Link>
        <Alert kind={status === 403 ? 'warning' : 'error'}>
          {status === 403 ? 'You can only view your own profile or your team.' : status === 404 ? 'This employee does not exist in your organisation.' : errorMessage(q.error)}
        </Alert>
      </div>
    )
  }

  const emp = q.data
  const isSelf = emp.id === myEmployeeId
  const canEditSub = isStaff || isSelf

  const doExit = async () => {
    try {
      await exitM.mutateAsync(emp.id)
      toast.success(`${emp.full_name} marked as exited`)
      setExitOpen(false)
    } catch (err) { toast.error(errorMessage(err)) }
  }

  return (
    <div>
      <Link to="/employees" className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 mb-3"><ArrowLeft className="h-3 w-3" /> People</Link>

      <Card className="mb-6">
        <CardBody className="flex flex-wrap items-start gap-5">
          <Avatar name={emp.full_name} src={emp.avatar} size="xl" />
          <div className="flex-1 min-w-[220px]">
            <div className="flex flex-wrap items-center gap-2">
              <h1>{emp.full_name}</h1>
              <StatusBadge status={emp.status} />
              {isSelf && <Badge color="bg-primary-50 text-primary-700">You</Badge>}
            </div>
            <p className="text-slate-600 mt-0.5">
              {[emp.designation_title, emp.department_name].filter(Boolean).join(' · ') || 'No designation'}
              <span className="text-slate-400"> · {emp.employee_code}</span>
            </p>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
              {emp.work_email && <a href={`mailto:${emp.work_email}`} className="inline-flex items-center gap-1 hover:text-primary-700"><Mail className="h-4 w-4" /> {emp.work_email}</a>}
              {emp.phone && <span className="inline-flex items-center gap-1"><Phone className="h-4 w-4" /> {emp.phone}</span>}
              {emp.reports_count > 0 && <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" /> {emp.reports_count} direct report{emp.reports_count === 1 ? '' : 's'}</span>}
              {emp.user_email ? <span className="inline-flex items-center gap-1 text-emerald-700"><KeyRound className="h-4 w-4" /> Has login</span> : <span className="inline-flex items-center gap-1 text-slate-400"><KeyRound className="h-4 w-4" /> No login</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isSelf && !isStaff && <Button variant="secondary" onClick={() => setEditPersonal(true)}><Pencil className="h-4 w-4" /> Edit my details</Button>}
            {isStaff && (
              <>
                <Button variant="secondary" onClick={() => navigate(`/employees/${emp.id}/edit`)}><Pencil className="h-4 w-4" /> Edit</Button>
                {!emp.user && emp.status !== 'exited' && <Button variant="secondary" onClick={() => setInviteOpen(true)}><KeyRound className="h-4 w-4" /> Invite to login</Button>}
                {emp.status !== 'exited' && !isSelf && <Button variant="danger" onClick={() => setExitOpen(true)}><LogOut className="h-4 w-4" /> Mark exited</Button>}
              </>
            )}
          </div>
        </CardBody>
      </Card>

      <Tabs tabs={TABS} value={tab} onChange={setTab} className="mb-5 overflow-x-auto" />

      {tab === 'overview' && <Overview emp={emp} />}
      {tab === 'addresses' && <AddressesTab employee={emp} canEdit={canEditSub} isStaff={isStaff} />}
      {tab === 'contacts' && <EmergencyContactsTab employee={emp} canEdit={canEditSub} isStaff={isStaff} />}
      {tab === 'bank' && <BankTab employee={emp} canEdit={canEditSub} isStaff={isStaff} />}
      {tab === 'documents' && <DocumentsTab employee={emp} canEdit={canEditSub} isStaff={isStaff} />}
      {tab === 'history' && <HistoryTab employee={emp} canEdit={false} isStaff={isStaff} />}
      {tab === 'leave' && <BalancesTab employee={emp} canEdit={false} isStaff={isStaff} />}
      {tab === 'attendance' && <AttendanceTab employee={emp} canEdit={false} isStaff={isStaff} />}

      <InviteModal emp={emp} open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <PersonalEditModal emp={emp} open={editPersonal} onClose={() => setEditPersonal(false)} />
      <ConfirmDialog
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        onConfirm={doExit}
        title={`Mark ${emp.full_name} as exited?`}
        description="The employee is kept for records but removed from active lists, and their login to this organisation is deactivated."
        confirmLabel="Mark exited"
        danger
        loading={exitM.isPending}
      />
    </div>
  )
}

function Overview({ emp }: { emp: Employee }) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Job" />
        <CardBody>
          <DL items={[
            { label: 'Employee code', value: emp.employee_code },
            { label: 'Status', value: <StatusBadge status={emp.status} /> },
            { label: 'Department', value: emp.department_name },
            { label: 'Designation', value: emp.designation_title },
            { label: 'Location', value: emp.location_name },
            { label: 'Shift', value: emp.shift_name ?? 'Default' },
            { label: 'Employment type', value: titleCase(emp.employment_type) },
            { label: 'Reporting manager', value: emp.manager_detail ? <Link to={`/employees/${emp.manager_detail.id}`} className="text-primary-700 hover:underline">{emp.manager_detail.full_name}</Link> : '—' },
            { label: 'Date joined', value: fmtDate(emp.date_joined) },
            { label: 'Probation ends', value: fmtDate(emp.probation_end_date) },
            ...(emp.status === 'exited' ? [{ label: 'Date exited', value: fmtDate(emp.date_exited) }, { label: 'Exit reason', value: emp.exit_reason || '—' }] : []),
          ]} />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Personal" />
        <CardBody>
          <DL items={[
            { label: 'Work email', value: emp.work_email || '—' },
            { label: 'Personal email', value: emp.personal_email || '—' },
            { label: 'Phone', value: emp.phone || '—' },
            { label: 'Date of birth', value: fmtDate(emp.date_of_birth) },
            { label: 'Gender', value: emp.gender ? titleCase(emp.gender) : '—' },
            { label: 'Marital status', value: emp.marital_status ? titleCase(emp.marital_status) : '—' },
            { label: 'Blood group', value: emp.blood_group || '—' },
            { label: 'Nationality', value: emp.nationality || '—' },
            { label: 'Login email', value: emp.user_email ?? 'No login yet' },
          ]} />
        </CardBody>
      </Card>
      {emp.notes && (
        <Card className="lg:col-span-2">
          <CardHeader title="HR notes" />
          <CardBody><p className="whitespace-pre-wrap text-slate-700">{emp.notes}</p></CardBody>
        </Card>
      )}
    </div>
  )
}

function InviteModal({ emp, open, onClose }: { emp: Employee; open: boolean; onClose: () => void }) {
  const [email, setEmail] = React.useState(emp.work_email ?? '')
  const [role, setRole] = React.useState('employee')
  const invite = useInviteEmployee(emp.id)
  React.useEffect(() => { if (open) setEmail(emp.work_email ?? '') }, [open, emp.work_email])
  const submit = async () => {
    try {
      await invite.mutateAsync({ email, role })
      toast.success('Invitation sent', `An email was sent to ${email}.`)
      onClose()
    } catch (err) { toast.error('Could not send invitation', errorMessage(err)) }
  }
  return (
    <Modal open={open} onClose={onClose} title="Invite to log in" description={`${emp.full_name} will receive an email with a link to create their account.`} size="sm" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={invite.isPending} disabled={!email}>Send invitation</Button></>}>
      <div className="space-y-3">
        <FormField label="Email" required><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></FormField>
        <FormField label="Role" required hint="Managers can approve their team's leave and attendance; HR can manage everyone.">
          <Select value={role} onChange={(e) => setRole(e.target.value)}>{ROLES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        </FormField>
      </div>
    </Modal>
  )
}

/** Self-service edit of personal fields (the only fields non-HR may change). */
function PersonalEditModal({ emp, open, onClose }: { emp: Employee; open: boolean; onClose: () => void }) {
  const save = useSaveEmployee(emp.id)
  const [v, setV] = React.useState({ personal_email: '', phone: '', date_of_birth: '', gender: '', marital_status: '', blood_group: '', nationality: '' })
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  React.useEffect(() => {
    if (open) setV({ personal_email: emp.personal_email ?? '', phone: emp.phone ?? '', date_of_birth: emp.date_of_birth ?? '', gender: emp.gender ?? '', marital_status: emp.marital_status ?? '', blood_group: emp.blood_group ?? '', nationality: emp.nationality ?? '' })
  }, [open, emp])
  const submit = async () => {
    try {
      await save.mutateAsync({ ...v, date_of_birth: v.date_of_birth || null })
      toast.success('Details updated')
      onClose()
    } catch (err) {
      setErrors(fieldErrors(err))
      if (!Object.keys(fieldErrors(err)).length) toast.error(errorMessage(err))
    }
  }
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value })
  return (
    <Modal open={open} onClose={onClose} title="Edit my details" description="Job details are managed by HR." footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save</Button></>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Personal email" error={errors.personal_email}><Input type="email" value={v.personal_email} onChange={set('personal_email')} /></FormField>
        <FormField label="Phone" error={errors.phone}><Input value={v.phone} onChange={set('phone')} /></FormField>
        <FormField label="Date of birth" error={errors.date_of_birth}><Input type="date" value={v.date_of_birth} onChange={set('date_of_birth')} /></FormField>
        <FormField label="Gender" error={errors.gender}><Select value={v.gender} onChange={set('gender')}>{GENDERS.map(([a, b]) => <option key={a} value={a}>{b}</option>)}</Select></FormField>
        <FormField label="Marital status" error={errors.marital_status}>
          <Select value={v.marital_status} onChange={set('marital_status')}><option value="">—</option>{['Single', 'Married', 'Divorced', 'Widowed'].map((m) => <option key={m} value={m.toLowerCase()}>{m}</option>)}</Select>
        </FormField>
        <FormField label="Blood group" error={errors.blood_group}>
          <Select value={v.blood_group} onChange={set('blood_group')}><option value="">—</option>{['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((b) => <option key={b}>{b}</option>)}</Select>
        </FormField>
        <FormField label="Nationality" error={errors.nationality}><Input value={v.nationality} onChange={set('nationality')} /></FormField>
      </div>
    </Modal>
  )
}
