/* Tab panels for EmployeeDetailPage: sub-resources, history, balances, attendance. */
import { CheckCircle2, Circle, ExternalLink, FileText, Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import * as React from 'react'

import {
  type Address,
  type BankDetail,
  type EmergencyContact,
  type EmployeeDocument,
  useEmployeeAttendance,
  useEmployeeBalances,
  useEmployeeHistory,
  useSubMutations,
  useSubResource,
} from '@/api/employees'
import { errorMessage, fieldErrors } from '@/api/client'
import { PrivateFileLink } from '@/components/PrivateFileLink'
import type { Employee, LeaveBalance } from '@/api/types'
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Modal,
  Select,
  Skeleton,
  StatusBadge,
  Table,
  TBody,
  Textarea,
  THead,
} from '@/components/ui'
import { AdjustBalanceModal } from '@/features/leave/components/AdjustBalanceModal'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime, fmtTime, minutesToHours, titleCase } from '@/lib/utils'

interface TabProps {
  employee: Employee
  canEdit: boolean
  isStaff: boolean
}

/* ------------------------------------------------------------- shared helpers */
function useModalForm<T extends Record<string, unknown>>(initial: T) {
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<string | null>(null)
  const [values, setValues] = React.useState<T>(initial)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const openNew = () => { setEditing(null); setValues(initial); setErrors({}); setOpen(true) }
  const openEdit = (id: string, v: T) => { setEditing(id); setValues(v); setErrors({}); setOpen(true) }
  const close = () => setOpen(false)
  const set = <K extends keyof T>(k: K, v: T[K]) => setValues((s) => ({ ...s, [k]: v }))
  return { open, editing, values, errors, setErrors, openNew, openEdit, close, set }
}

function RowActions({ onEdit, onDelete }: { onEdit?: () => void; onDelete?: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      {onEdit && <Button variant="ghost" size="icon" onClick={onEdit} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>}
      {onDelete && <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Delete" className="text-rose-600"><Trash2 className="h-4 w-4" /></Button>}
    </div>
  )
}

function DeleteConfirm({ id, onClose, onConfirm, loading, what }: { id: string | null; onClose: () => void; onConfirm: (id: string) => void; loading: boolean; what: string }) {
  return (
    <ConfirmDialog open={!!id} onClose={onClose} onConfirm={() => id && onConfirm(id)} title={`Delete ${what}?`} description="This cannot be undone." confirmLabel="Delete" danger loading={loading} />
  )
}

/* ------------------------------------------------------------- Addresses */
const EMPTY_ADDRESS = { kind: 'current', line1: '', line2: '', city: '', state: '', postal_code: '', country: 'IN' }

export function AddressesTab({ employee, canEdit }: TabProps) {
  const q = useSubResource<Address>(employee.id, 'addresses')
  const { save, remove } = useSubMutations(employee.id, 'addresses')
  const f = useModalForm(EMPTY_ADDRESS)
  const [del, setDel] = React.useState<string | null>(null)

  const submit = async () => {
    try {
      await save.mutateAsync({ id: f.editing ?? undefined, body: f.values })
      toast.success(f.editing ? 'Address updated' : 'Address added')
      f.close()
    } catch (err) {
      f.setErrors(fieldErrors(err))
      if (!Object.keys(fieldErrors(err)).length) toast.error(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader title="Addresses" action={canEdit && <Button size="sm" variant="secondary" onClick={f.openNew}><Plus className="h-4 w-4" /> Add</Button>} />
      <CardBody>
        {q.isPending ? <Skeleton className="h-16" /> : q.isError ? <Alert kind="error">{errorMessage(q.error)}</Alert> : q.data.length === 0 ? (
          <EmptyState title="No addresses on file" className="py-8" />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {q.data.map((a) => (
              <div key={a.id} className="rounded-md border border-slate-200 p-4">
                <div className="flex items-start justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{titleCase(a.kind)}</p>
                  {canEdit && <RowActions onEdit={() => f.openEdit(a.id, { kind: a.kind, line1: a.line1, line2: a.line2, city: a.city, state: a.state, postal_code: a.postal_code, country: a.country })} onDelete={() => setDel(a.id)} />}
                </div>
                <p className="mt-1 text-sm text-slate-800">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</p>
                <p className="text-sm text-slate-600">{[a.city, a.state, a.postal_code].filter(Boolean).join(', ')}</p>
                <p className="text-sm text-slate-600">{a.country}</p>
              </div>
            ))}
          </div>
        )}
      </CardBody>
      <Modal open={f.open} onClose={f.close} title={f.editing ? 'Edit address' : 'Add address'} footer={<><Button variant="secondary" onClick={f.close}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Type" error={f.errors.kind}>
            <Select value={f.values.kind} onChange={(e) => f.set('kind', e.target.value)}><option value="current">Current</option><option value="permanent">Permanent</option></Select>
          </FormField>
          <FormField label="Country" error={f.errors.country}><Input value={f.values.country} maxLength={2} onChange={(e) => f.set('country', e.target.value.toUpperCase())} /></FormField>
          <FormField label="Address line 1" error={f.errors.line1} required className="sm:col-span-2"><Input value={f.values.line1} onChange={(e) => f.set('line1', e.target.value)} /></FormField>
          <FormField label="Address line 2" error={f.errors.line2} className="sm:col-span-2"><Input value={f.values.line2} onChange={(e) => f.set('line2', e.target.value)} /></FormField>
          <FormField label="City" error={f.errors.city} required><Input value={f.values.city} onChange={(e) => f.set('city', e.target.value)} /></FormField>
          <FormField label="State" error={f.errors.state}><Input value={f.values.state} onChange={(e) => f.set('state', e.target.value)} /></FormField>
          <FormField label="Postal code" error={f.errors.postal_code}><Input value={f.values.postal_code} onChange={(e) => f.set('postal_code', e.target.value)} /></FormField>
        </div>
      </Modal>
      <DeleteConfirm id={del} onClose={() => setDel(null)} what="address" loading={remove.isPending} onConfirm={async (id) => { try { await remove.mutateAsync(id); toast.success('Address deleted') } catch (e) { toast.error(errorMessage(e)) } setDel(null) }} />
    </Card>
  )
}

/* ------------------------------------------------------------- Emergency contacts */
const EMPTY_CONTACT = { name: '', relationship: '', phone: '', email: '', is_primary: false }

export function EmergencyContactsTab({ employee, canEdit }: TabProps) {
  const q = useSubResource<EmergencyContact>(employee.id, 'emergency-contacts')
  const { save, remove } = useSubMutations(employee.id, 'emergency-contacts')
  const f = useModalForm(EMPTY_CONTACT)
  const [del, setDel] = React.useState<string | null>(null)

  const submit = async () => {
    try {
      await save.mutateAsync({ id: f.editing ?? undefined, body: f.values })
      toast.success(f.editing ? 'Contact updated' : 'Contact added')
      f.close()
    } catch (err) {
      f.setErrors(fieldErrors(err))
      if (!Object.keys(fieldErrors(err)).length) toast.error(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader title="Emergency contacts" action={canEdit && <Button size="sm" variant="secondary" onClick={f.openNew}><Plus className="h-4 w-4" /> Add</Button>} />
      {q.isPending ? <CardBody><Skeleton className="h-16" /></CardBody> : q.isError ? <CardBody><Alert kind="error">{errorMessage(q.error)}</Alert></CardBody> : q.data.length === 0 ? (
        <EmptyState title="No emergency contacts" className="py-8" />
      ) : (
        <Table className="border-0 rounded-none">
          <THead><tr><th>Name</th><th>Relationship</th><th>Phone</th><th>Email</th><th>Primary</th>{canEdit && <th />}</tr></THead>
          <TBody>
            {q.data.map((c) => (
              <tr key={c.id}>
                <td className="font-medium">{c.name}</td>
                <td>{c.relationship}</td>
                <td>{c.phone}</td>
                <td>{c.email || '—'}</td>
                <td>{c.is_primary ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <Circle className="h-4 w-4 text-slate-300" />}</td>
                {canEdit && <td><RowActions onEdit={() => f.openEdit(c.id, { name: c.name, relationship: c.relationship, phone: c.phone, email: c.email, is_primary: c.is_primary })} onDelete={() => setDel(c.id)} /></td>}
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <Modal open={f.open} onClose={f.close} title={f.editing ? 'Edit contact' : 'Add contact'} footer={<><Button variant="secondary" onClick={f.close}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Name" error={f.errors.name} required><Input value={f.values.name} onChange={(e) => f.set('name', e.target.value)} /></FormField>
          <FormField label="Relationship" error={f.errors.relationship} required><Input value={f.values.relationship} onChange={(e) => f.set('relationship', e.target.value)} placeholder="Spouse, parent…" /></FormField>
          <FormField label="Phone" error={f.errors.phone} required><Input value={f.values.phone} onChange={(e) => f.set('phone', e.target.value)} /></FormField>
          <FormField label="Email" error={f.errors.email}><Input type="email" value={f.values.email} onChange={(e) => f.set('email', e.target.value)} /></FormField>
          <Checkbox label="Primary contact" checked={f.values.is_primary} onChange={(e) => f.set('is_primary', e.target.checked)} className="sm:col-span-2" />
        </div>
      </Modal>
      <DeleteConfirm id={del} onClose={() => setDel(null)} what="contact" loading={remove.isPending} onConfirm={async (id) => { try { await remove.mutateAsync(id); toast.success('Contact deleted') } catch (e) { toast.error(errorMessage(e)) } setDel(null) }} />
    </Card>
  )
}

/* ------------------------------------------------------------- Bank */
const EMPTY_BANK = { account_holder: '', bank_name: '', account_number: '', ifsc_or_swift: '', branch: '', tax_id: '' }

export function BankTab({ employee, canEdit }: TabProps) {
  const q = useSubResource<BankDetail>(employee.id, 'bank')
  const { save } = useSubMutations(employee.id, 'bank')
  const f = useModalForm(EMPTY_BANK)
  const bank = q.data?.[0]

  const submit = async () => {
    try {
      // POST replaces any existing record (backend deletes the old one).
      await save.mutateAsync({ body: f.values })
      toast.success('Bank details saved')
      f.close()
    } catch (err) {
      f.setErrors(fieldErrors(err))
      if (!Object.keys(fieldErrors(err)).length) toast.error(errorMessage(err))
    }
  }

  return (
    <Card>
      <CardHeader
        title="Bank details"
        description="Account number and tax id are stored securely and shown masked."
        action={canEdit && <Button size="sm" variant="secondary" onClick={() => { f.openNew(); if (bank) f.set('account_holder', bank.account_holder); if (bank) { f.set('bank_name', bank.bank_name); f.set('ifsc_or_swift', bank.ifsc_or_swift); f.set('branch', bank.branch) } }}><Pencil className="h-4 w-4" /> {bank ? 'Update' : 'Add'}</Button>}
      />
      <CardBody>
        {q.isPending ? <Skeleton className="h-16" /> : q.isError ? <Alert kind="error">{errorMessage(q.error)}</Alert> : !bank ? (
          <EmptyState title="No bank details on file" className="py-8" />
        ) : (
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ['Account holder', bank.account_holder],
              ['Bank', bank.bank_name],
              ['Account number', bank.account_number_masked],
              ['IFSC / SWIFT', bank.ifsc_or_swift || '—'],
              ['Branch', bank.branch || '—'],
            ].map(([l, v]) => (
              <div key={l}><dt className="text-xs text-slate-500">{l}</dt><dd className="text-sm font-medium text-slate-900 mt-0.5">{v}</dd></div>
            ))}
          </dl>
        )}
      </CardBody>
      <Modal open={f.open} onClose={f.close} title="Bank details" description="Re-enter the full account number and tax id; they are never sent back to the browser." footer={<><Button variant="secondary" onClick={f.close}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Account holder" error={f.errors.account_holder} required><Input value={f.values.account_holder} onChange={(e) => f.set('account_holder', e.target.value)} /></FormField>
          <FormField label="Bank name" error={f.errors.bank_name} required><Input value={f.values.bank_name} onChange={(e) => f.set('bank_name', e.target.value)} /></FormField>
          <FormField label="Account number" error={f.errors.account_number} required><Input value={f.values.account_number} onChange={(e) => f.set('account_number', e.target.value)} autoComplete="off" /></FormField>
          <FormField label="IFSC / SWIFT" error={f.errors.ifsc_or_swift}><Input value={f.values.ifsc_or_swift} onChange={(e) => f.set('ifsc_or_swift', e.target.value.toUpperCase())} /></FormField>
          <FormField label="Branch" error={f.errors.branch}><Input value={f.values.branch} onChange={(e) => f.set('branch', e.target.value)} /></FormField>
          <FormField label="Tax id (PAN / SSN)" error={f.errors.tax_id}><Input value={f.values.tax_id} onChange={(e) => f.set('tax_id', e.target.value)} autoComplete="off" /></FormField>
        </div>
      </Modal>
    </Card>
  )
}

/* ------------------------------------------------------------- Documents */
const DOC_KINDS = [['id_proof', 'ID proof'], ['address_proof', 'Address proof'], ['education', 'Education'], ['experience', 'Experience letter'], ['contract', 'Contract / offer'], ['other', 'Other']] as const

export function DocumentsTab({ employee, canEdit, isStaff }: TabProps) {
  const q = useSubResource<EmployeeDocument>(employee.id, 'documents')
  const { save, remove } = useSubMutations(employee.id, 'documents')
  const [open, setOpen] = React.useState(false)
  const [del, setDel] = React.useState<string | null>(null)
  const [form, setForm] = React.useState({ title: '', kind: 'other', expires_at: '', notes: '' })
  const [file, setFile] = React.useState<File | null>(null)
  const [errors, setErrors] = React.useState<Record<string, string>>({})

  const upload = async () => {
    if (!file) { setErrors({ file: 'Choose a file' }); return }
    const fd = new FormData()
    fd.append('title', form.title || file.name)
    fd.append('kind', form.kind)
    if (form.expires_at) fd.append('expires_at', form.expires_at)
    if (form.notes) fd.append('notes', form.notes)
    fd.append('file', file)
    try {
      await save.mutateAsync({ body: fd, multipart: true })
      toast.success('Document uploaded')
      setOpen(false); setFile(null); setForm({ title: '', kind: 'other', expires_at: '', notes: '' }); setErrors({})
    } catch (err) {
      setErrors(fieldErrors(err))
      if (!Object.keys(fieldErrors(err)).length) toast.error(errorMessage(err))
    }
  }

  const toggleVerify = async (d: EmployeeDocument) => {
    try {
      await save.mutateAsync({ id: d.id, body: { is_verified: !d.is_verified } })
      toast.success(d.is_verified ? 'Marked unverified' : 'Document verified')
    } catch (err) { toast.error(errorMessage(err)) }
  }

  return (
    <Card>
      <CardHeader title="Documents" action={canEdit && <Button size="sm" variant="secondary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Upload</Button>} />
      {q.isPending ? <CardBody><Skeleton className="h-16" /></CardBody> : q.isError ? <CardBody><Alert kind="error">{errorMessage(q.error)}</Alert></CardBody> : q.data.length === 0 ? (
        <EmptyState icon={<FileText className="h-8 w-8" />} title="No documents uploaded" className="py-8" />
      ) : (
        <Table className="border-0 rounded-none">
          <THead><tr><th>Title</th><th>Type</th><th>Expires</th><th>Uploaded</th><th>Verified</th><th /></tr></THead>
          <TBody>
            {q.data.map((d) => {
              const expired = d.expires_at && new Date(d.expires_at) < new Date()
              return (
                <tr key={d.id}>
                  <td>
                    <PrivateFileLink url={d.file} name={d.file_name} icon={false} title={d.file_name ?? d.title} className="font-medium text-primary-700">
                      {d.title} <ExternalLink className="h-3 w-3 shrink-0" />
                    </PrivateFileLink>
                    {d.notes && <p className="text-xs text-slate-500">{d.notes}</p>}
                  </td>
                  <td>{titleCase(d.kind)}</td>
                  <td className={expired ? 'text-rose-600 font-medium' : ''}>{fmtDate(d.expires_at)}{expired ? ' (expired)' : ''}</td>
                  <td className="text-slate-600">{fmtDate(d.created_at)}{d.uploaded_by ? ` · ${d.uploaded_by}` : ''}</td>
                  <td>
                    {isStaff ? (
                      <button onClick={() => toggleVerify(d)} className="inline-flex items-center gap-1 text-xs" title="Toggle verification">
                        {d.is_verified ? <><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Verified</> : <><Circle className="h-4 w-4 text-slate-300" /> Unverified</>}
                      </button>
                    ) : d.is_verified ? <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><CheckCircle2 className="h-4 w-4" /> Verified</span> : <span className="text-xs text-slate-400">Pending</span>}
                  </td>
                  <td>{canEdit && <RowActions onDelete={() => setDel(d.id)} />}</td>
                </tr>
              )
            })}
          </TBody>
        </Table>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title="Upload document" footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={upload} loading={save.isPending}>Upload</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="File" error={errors.file} required className="sm:col-span-2">
            <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-700 hover:file:bg-primary-100" />
          </FormField>
          <FormField label="Title" error={errors.title} hint="Defaults to the file name."><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></FormField>
          <FormField label="Type" error={errors.kind}>
            <Select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>{DOC_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          </FormField>
          <FormField label="Expires on" error={errors.expires_at}><Input type="date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} /></FormField>
          <FormField label="Notes" error={errors.notes} className="sm:col-span-2"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></FormField>
        </div>
      </Modal>
      <DeleteConfirm id={del} onClose={() => setDel(null)} what="document" loading={remove.isPending} onConfirm={async (id) => { try { await remove.mutateAsync(id); toast.success('Document deleted') } catch (e) { toast.error(errorMessage(e)) } setDel(null) }} />
    </Card>
  )
}

/* ------------------------------------------------------------- History */
export function HistoryTab({ employee }: TabProps) {
  const q = useEmployeeHistory(employee.id)
  return (
    <Card>
      <CardHeader title="Employment history" description="Changes to department, designation, manager and status." />
      {q.isPending ? <CardBody><Skeleton className="h-16" /></CardBody> : q.isError ? <CardBody><Alert kind="error">{errorMessage(q.error)}</Alert></CardBody> : q.data.length === 0 ? (
        <EmptyState title="No history yet" className="py-8" />
      ) : (
        <Table className="border-0 rounded-none">
          <THead><tr><th>Effective</th><th>Department</th><th>Designation</th><th>Manager</th><th>Status</th><th>Note</th></tr></THead>
          <TBody>
            {q.data.map((h) => (
              <tr key={h.id}>
                <td className="whitespace-nowrap">{fmtDate(h.effective_date)}</td>
                <td>{h.department_name ?? '—'}</td>
                <td>{h.designation_title ?? '—'}</td>
                <td>{h.manager_name ?? '—'}</td>
                <td><StatusBadge status={h.status || null} /></td>
                <td className="text-slate-600">{h.note}</td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------- Leave balances */
export function BalancesTab({ employee, isStaff }: TabProps) {
  const q = useEmployeeBalances(employee.id)
  const [adjust, setAdjust] = React.useState<LeaveBalance | null>(null)
  return (
    <Card>
      <CardHeader title="Leave balances" description={q.data?.[0] ? `Leave year ${q.data[0].year}` : undefined} />
      {q.isPending ? <CardBody><Skeleton className="h-16" /></CardBody> : q.isError ? <CardBody><Alert kind="error">{errorMessage(q.error)}</Alert></CardBody> : q.data.length === 0 ? (
        <EmptyState title="No leave types configured" className="py-8" />
      ) : (
        <Table className="border-0 rounded-none">
          <THead><tr><th>Leave type</th><th className="text-right">Opening</th><th className="text-right">Accrued</th><th className="text-right">Adjusted</th><th className="text-right">Used</th><th className="text-right">Pending</th><th className="text-right">Available</th>{isStaff && <th />}</tr></THead>
          <TBody>
            {q.data.map((b) => (
              <tr key={b.id}>
                <td>
                  <span className="inline-flex items-center gap-2 font-medium">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: b.leave_type_detail.color }} />
                    {b.leave_type_detail.name}
                    {!b.leave_type_detail.is_paid && <span className="text-xs text-slate-400">(unpaid)</span>}
                  </span>
                </td>
                <td className="text-right tabular-nums">{b.opening}</td>
                <td className="text-right tabular-nums">{b.accrued}</td>
                <td className="text-right tabular-nums">{b.adjusted}</td>
                <td className="text-right tabular-nums">{b.used}</td>
                <td className="text-right tabular-nums text-amber-700">{b.pending}</td>
                <td className="text-right tabular-nums font-semibold">{b.available}</td>
                {isStaff && (
                  <td className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setAdjust(b)}>
                      <SlidersHorizontal className="h-4 w-4" /> Adjust
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <AdjustBalanceModal bal={adjust} onClose={() => setAdjust(null)} employeeName={employee.full_name} />
    </Card>
  )
}

/* ------------------------------------------------------------- Attendance */
export function AttendanceTab({ employee }: TabProps) {
  const now = new Date()
  const [month, setMonth] = React.useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)
  const [y, m] = month.split('-').map(Number)
  const from = `${month}-01`
  const to = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
  const q = useEmployeeAttendance(employee.id, from, to)

  const rows = q.data?.results ?? []
  const counts = rows.reduce<Record<string, number>>((acc, r) => { acc[r.status] = (acc[r.status] ?? 0) + 1; return acc }, {})
  const worked = rows.reduce((s, r) => s + r.worked_minutes, 0)

  return (
    <Card>
      <CardHeader
        title="Attendance"
        description={rows.length ? `${counts.present ?? 0} present · ${counts.half_day ?? 0} half day · ${counts.absent ?? 0} absent · ${counts.on_leave ?? 0} on leave · ${minutesToHours(worked)} worked` : undefined}
        action={<Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-44" aria-label="Month" />}
      />
      {q.isPending ? <CardBody><Skeleton className="h-16" /></CardBody> : q.isError ? <CardBody><Alert kind="error">{errorMessage(q.error)}</Alert></CardBody> : rows.length === 0 ? (
        <EmptyState title="No attendance records for this month" className="py-8" />
      ) : (
        <Table className="border-0 rounded-none">
          <THead><tr><th>Date</th><th>Status</th><th>Check-in</th><th>Check-out</th><th className="text-right">Hours</th><th className="text-right">Late</th><th>Source</th><th>Note</th></tr></THead>
          <TBody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{fmtDate(r.date, 'EEE, dd MMM')}</td>
                <td><StatusBadge status={r.status} /></td>
                <td title={r.check_in ? fmtDateTime(r.check_in) : undefined}>{fmtTime(r.check_in)}</td>
                <td title={r.check_out ? fmtDateTime(r.check_out) : undefined}>{fmtTime(r.check_out)}</td>
                <td className="text-right tabular-nums">{r.worked_minutes ? minutesToHours(r.worked_minutes) : '—'}</td>
                <td className={`text-right tabular-nums ${r.is_late ? 'text-amber-700 font-medium' : 'text-slate-400'}`}>{r.is_late ? `${r.late_minutes}m` : '—'}</td>
                <td className="text-slate-600">{titleCase(r.source)}</td>
                <td className="text-slate-600 max-w-[200px] truncate" title={r.note}>{r.note}</td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  )
}
