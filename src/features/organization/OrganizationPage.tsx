import { Building2, ChevronDown, ChevronRight, Crosshair, List, MapPin, Network, Pencil, Plus, Star, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Link, useSearchParams } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import {
  type DepartmentNode,
  type OrgResource,
  useDepartmentTree,
  useDepartments,
  useDesignations,
  useHolidays,
  useLocations,
  useOrgMutations,
  useShifts,
} from '@/api/organization'
import type { Department, Designation, Holiday, Location, Shift } from '@/api/types'
import { useCan } from '@/app/guards'
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  FormField,
  Input,
  Modal,
  PageHeader,
  Select,
  Skeleton,
  Table,
  Tabs,
  TBody,
  Textarea,
  THead,
} from '@/components/ui'
import { getPosition, parseLatLng } from '@/lib/position'
import { toast } from '@/lib/toast'
import { cn, fmtDate } from '@/lib/utils'

import { EmployeePicker } from '../employees/components'

type Tab = 'departments' | 'designations' | 'locations' | 'shifts' | 'holidays'
const TABS: { value: Tab; label: string }[] = [
  { value: 'departments', label: 'Departments' },
  { value: 'designations', label: 'Designations' },
  { value: 'locations', label: 'Locations' },
  { value: 'shifts', label: 'Shifts' },
  { value: 'holidays', label: 'Holidays' },
]

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const TIMEZONES = ['Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Tokyo', 'Europe/London', 'Europe/Berlin', 'Europe/Paris', 'America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'America/Sao_Paulo', 'Australia/Sydney', 'UTC']

export default function OrganizationPage() {
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'departments'
  const { isAdmin } = useCan()
  return (
    <div>
      <PageHeader title="Organization" description="Structure that employees, attendance and leave are built on." />
      {!isAdmin && <Alert kind="info" className="mb-4">View only. Only the company admin can add or change departments, designations, locations, shifts and holidays.</Alert>}
      <Tabs tabs={TABS} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} className="mb-5" />
      {tab === 'departments' && <DepartmentsTab />}
      {tab === 'designations' && <DesignationsTab />}
      {tab === 'locations' && <LocationsTab />}
      {tab === 'shifts' && <ShiftsTab />}
      {tab === 'holidays' && <HolidaysTab />}
    </div>
  )
}

/* ------------------------------------------------------------ generic CRUD plumbing */
/** Setup data is admin-only (the server enforces it); other roles get a read-only view. */
function AdminOnly({ children, fallback = null }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const { isAdmin } = useCan()
  return <>{isAdmin ? children : fallback}</>
}

const ASK_ADMIN = <p className="text-sm text-slate-500">Ask your company admin to add one.</p>

function useCrud<T extends Record<string, unknown>>(resource: OrgResource, empty: T, label: string) {
  const { save, remove } = useOrgMutations(resource)
  const [open, setOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<string | null>(null)
  const [values, setValues] = React.useState<T>(empty)
  const [errors, setErrors] = React.useState<Record<string, string>>({})
  const [del, setDel] = React.useState<{ id: string; name: string } | null>(null)

  const openNew = (preset?: Partial<T>) => { setEditing(null); setValues({ ...empty, ...preset }); setErrors({}); setOpen(true) }
  const openEdit = (id: string, v: T) => { setEditing(id); setValues(v); setErrors({}); setOpen(true) }
  const set = <K extends keyof T>(k: K, v: T[K]) => setValues((s) => ({ ...s, [k]: v }))
  const submit = async (transform?: (v: T) => Record<string, unknown>) => {
    try {
      await save.mutateAsync({ id: editing ?? undefined, body: transform ? transform(values) : values })
      toast.success(`${label} ${editing ? 'updated' : 'created'}`)
      setOpen(false)
    } catch (err) {
      const fe = fieldErrors(err)
      setErrors(fe)
      if (!Object.keys(fe).length) toast.error(errorMessage(err))
    }
  }
  const confirmDelete = async () => {
    if (!del) return
    try {
      await remove.mutateAsync(del.id)
      toast.success(`${label} deleted`)
    } catch (err) { toast.error(errorMessage(err)) }
    setDel(null)
  }
  return { open, setOpen, editing, values, set, errors, openNew, openEdit, submit, saving: save.isPending, del, setDel, confirmDelete, deleting: remove.isPending }
}

function Toolbar({ children, onAdd, addLabel }: { children?: React.ReactNode; onAdd: () => void; addLabel: string }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">{children}</div>
      <AdminOnly><Button onClick={onAdd}><Plus className="h-4 w-4" /> {addLabel}</Button></AdminOnly>
    </div>
  )
}

function Actions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  const { isAdmin } = useCan()
  if (!isAdmin) return null
  return (
    <div className="flex justify-end gap-1">
      <Button variant="ghost" size="icon" onClick={onEdit} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
      <Button variant="ghost" size="icon" onClick={onDelete} aria-label="Delete" className="text-rose-600"><Trash2 className="h-4 w-4" /></Button>
    </div>
  )
}

function ActiveBadge({ active }: { active: boolean }) {
  return active ? <Badge color="bg-emerald-100 text-emerald-800">Active</Badge> : <Badge>Inactive</Badge>
}

function Loading() {
  return <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-11" />)}</div>
}

function Footer({ onClose, onSave, saving }: { onClose: () => void; onSave: () => void; saving: boolean }) {
  return (<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={onSave} loading={saving}>Save</Button></>)
}

/* ------------------------------------------------------------ Departments */
const EMPTY_DEPT = { name: '', code: '', description: '', parent: null as string | null, head: null as string | null, is_active: true }

function DepartmentsTab() {
  const [view, setView] = React.useState<'list' | 'tree'>('list')
  const q = useDepartments()
  const tree = useDepartmentTree(view === 'tree')
  const crud = useCrud('departments', EMPTY_DEPT, 'Department')

  const edit = (d: Department) => crud.openEdit(d.id, { name: d.name, code: d.code, description: d.description, parent: d.parent, head: d.head, is_active: d.is_active })

  return (
    <div>
      <Toolbar onAdd={() => crud.openNew()} addLabel="Add department">
        <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
          {(['list', 'tree'] as const).map((v) => (
            <button key={v} onClick={() => setView(v)} className={cn('inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium', view === v ? 'bg-primary-600 text-white' : 'text-slate-600 hover:bg-slate-100')}>
              {v === 'list' ? <List className="h-3.5 w-3.5" /> : <Network className="h-3.5 w-3.5" />} {v === 'list' ? 'List' : 'Tree'}
            </button>
          ))}
        </div>
      </Toolbar>

      {q.isPending ? <Loading /> : q.isError ? <Alert kind="error">{errorMessage(q.error)}</Alert> : q.data.length === 0 ? (
        <EmptyState icon={<Building2 className="h-10 w-10" />} title="No departments yet" description="Departments group employees and can be nested." action={<AdminOnly fallback={ASK_ADMIN}><Button onClick={() => crud.openNew()}><Plus className="h-4 w-4" /> Add department</Button></AdminOnly>} />
      ) : view === 'tree' ? (
        tree.isPending ? <Loading /> : tree.isError ? <Alert kind="error">{errorMessage(tree.error)}</Alert> : (
          <div className="rounded-lg border border-slate-200 bg-white p-3">
            <ul className="space-y-0.5">{tree.data.map((n) => <DeptNode key={n.id} node={n} depth={0} onEdit={edit} onDelete={(d) => crud.setDel({ id: d.id, name: d.name })} onAddChild={(d) => crud.openNew({ parent: d.id })} />)}</ul>
          </div>
        )
      ) : (
        <Table>
          <THead><tr><th>Name</th><th>Code</th><th>Parent</th><th>Head</th><th className="text-right">Employees</th><th>Status</th><th /></tr></THead>
          <TBody>
            {q.data.map((d) => (
              <tr key={d.id}>
                <td><p className="font-medium">{d.name}</p>{d.description && <p className="text-xs text-slate-500 line-clamp-1">{d.description}</p>}</td>
                <td className="text-slate-600">{d.code || '—'}</td>
                <td className="text-slate-600">{d.parent_name ?? '—'}</td>
                <td className="text-slate-600">{d.head ? <Link to={`/employees/${d.head}`} className="hover:text-primary-700 hover:underline">{d.head_name}</Link> : '—'}</td>
                <td className="text-right tabular-nums">{d.employee_count}</td>
                <td><ActiveBadge active={d.is_active} /></td>
                <td><Actions onEdit={() => edit(d)} onDelete={() => crud.setDel({ id: d.id, name: d.name })} /></td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}

      <Modal open={crud.open} onClose={() => crud.setOpen(false)} title={crud.editing ? 'Edit department' : 'Add department'} footer={<Footer onClose={() => crud.setOpen(false)} onSave={() => crud.submit()} saving={crud.saving} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Name" error={crud.errors.name} required><Input value={crud.values.name} onChange={(e) => crud.set('name', e.target.value)} autoFocus /></FormField>
          <FormField label="Code" error={crud.errors.code}><Input value={crud.values.code} onChange={(e) => crud.set('code', e.target.value.toUpperCase())} placeholder="ENG" /></FormField>
          <FormField label="Parent department" error={crud.errors.parent}>
            <Select value={crud.values.parent ?? ''} onChange={(e) => crud.set('parent', e.target.value || null)}>
              <option value="">None (top level)</option>
              {(q.data ?? []).filter((d) => d.id !== crud.editing).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Department head" error={crud.errors.head}><EmployeePicker value={crud.values.head} onChange={(v) => crud.set('head', v)} /></FormField>
          <FormField label="Description" error={crud.errors.description} className="sm:col-span-2"><Textarea rows={2} value={crud.values.description} onChange={(e) => crud.set('description', e.target.value)} /></FormField>
          <Checkbox label="Active" checked={crud.values.is_active} onChange={(e) => crud.set('is_active', e.target.checked)} />
        </div>
      </Modal>
      <ConfirmDialog open={!!crud.del} onClose={() => crud.setDel(null)} onConfirm={crud.confirmDelete} title={`Delete ${crud.del?.name}?`} description="Employees in this department will be left without a department. Child departments move to the top level." confirmLabel="Delete" danger loading={crud.deleting} />
    </div>
  )
}

function DeptNode({ node, depth, onEdit, onDelete, onAddChild }: { node: DepartmentNode; depth: number; onEdit: (d: Department) => void; onDelete: (d: Department) => void; onAddChild: (d: Department) => void }) {
  const [open, setOpen] = React.useState(true)
  const kids = node.children.length > 0
  return (
    <li>
      <div className="group flex items-center gap-2 rounded-md py-1.5 pr-2 hover:bg-slate-50" style={{ paddingLeft: depth * 24 + 4 }}>
        <button onClick={() => kids && setOpen((o) => !o)} className={cn('h-6 w-6 flex items-center justify-center rounded text-slate-500', kids ? 'hover:bg-slate-200' : 'invisible')} aria-label={open ? 'Collapse' : 'Expand'}>
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        <div className="flex-1 min-w-0">
          <span className="font-medium text-slate-900">{node.name}</span>
          {node.code && <span className="ml-2 text-xs text-slate-400">{node.code}</span>}
          <span className="ml-2 text-xs text-slate-500">{node.employee_count} {node.employee_count === 1 ? 'employee' : 'employees'}{node.head_name ? ` · Head: ${node.head_name}` : ''}</span>
          {!node.is_active && <Badge className="ml-2">Inactive</Badge>}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100">
          <AdminOnly><Button variant="ghost" size="sm" onClick={() => onAddChild(node)}><Plus className="h-3.5 w-3.5" /> Sub-department</Button></AdminOnly>
          <Actions onEdit={() => onEdit(node)} onDelete={() => onDelete(node)} />
        </div>
      </div>
      {kids && open && <ul className="space-y-0.5">{node.children.map((c) => <DeptNode key={c.id} node={c} depth={depth + 1} onEdit={onEdit} onDelete={onDelete} onAddChild={onAddChild} />)}</ul>}
    </li>
  )
}

/* ------------------------------------------------------------ Designations */
const EMPTY_DESIG = { title: '', code: '', level: 1, description: '', is_active: true }

function DesignationsTab() {
  const q = useDesignations()
  const crud = useCrud('designations', EMPTY_DESIG, 'Designation')
  const edit = (d: Designation) => crud.openEdit(d.id, { title: d.title, code: d.code, level: d.level, description: d.description, is_active: d.is_active })
  return (
    <div>
      <Toolbar onAdd={() => crud.openNew()} addLabel="Add designation"><p className="text-xs text-slate-500">Level 1 is the most junior; higher numbers are more senior.</p></Toolbar>
      {q.isPending ? <Loading /> : q.isError ? <Alert kind="error">{errorMessage(q.error)}</Alert> : q.data.length === 0 ? (
        <EmptyState title="No designations yet" description="Designations are job titles such as Software Engineer or HR Manager." action={<AdminOnly fallback={ASK_ADMIN}><Button onClick={() => crud.openNew()}><Plus className="h-4 w-4" /> Add designation</Button></AdminOnly>} />
      ) : (
        <Table>
          <THead><tr><th className="text-right w-16">Level</th><th>Title</th><th>Code</th><th className="text-right">Employees</th><th>Status</th><th /></tr></THead>
          <TBody>
            {q.data.map((d) => (
              <tr key={d.id}>
                <td className="text-right tabular-nums text-slate-600">{d.level}</td>
                <td><p className="font-medium">{d.title}</p>{d.description && <p className="text-xs text-slate-500 line-clamp-1">{d.description}</p>}</td>
                <td className="text-slate-600">{d.code || '—'}</td>
                <td className="text-right tabular-nums">{d.employee_count}</td>
                <td><ActiveBadge active={d.is_active} /></td>
                <td><Actions onEdit={() => edit(d)} onDelete={() => crud.setDel({ id: d.id, name: d.title })} /></td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <Modal open={crud.open} onClose={() => crud.setOpen(false)} title={crud.editing ? 'Edit designation' : 'Add designation'} size="sm" footer={<Footer onClose={() => crud.setOpen(false)} onSave={() => crud.submit()} saving={crud.saving} />}>
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField label="Title" error={crud.errors.title} required className="sm:col-span-2"><Input value={crud.values.title} onChange={(e) => crud.set('title', e.target.value)} autoFocus /></FormField>
          <FormField label="Level" error={crud.errors.level} required><Input type="number" min={1} max={99} value={crud.values.level} onChange={(e) => crud.set('level', Number(e.target.value))} /></FormField>
          <FormField label="Code" error={crud.errors.code}><Input value={crud.values.code} onChange={(e) => crud.set('code', e.target.value.toUpperCase())} /></FormField>
          <FormField label="Description" error={crud.errors.description} className="sm:col-span-3"><Textarea rows={2} value={crud.values.description} onChange={(e) => crud.set('description', e.target.value)} /></FormField>
          <Checkbox label="Active" checked={crud.values.is_active} onChange={(e) => crud.set('is_active', e.target.checked)} />
        </div>
      </Modal>
      <ConfirmDialog open={!!crud.del} onClose={() => crud.setDel(null)} onConfirm={crud.confirmDelete} title={`Delete ${crud.del?.name}?`} description="Employees with this designation will be left without one." confirmLabel="Delete" danger loading={crud.deleting} />
    </div>
  )
}

/* ------------------------------------------------------------ Locations */
/** Office coordinates and allowed radius for geofenced check-in. */
function CheckInArea({ values, errors, set }: {
  values: LocValues
  errors: Record<string, string>
  set: <K extends keyof LocValues>(k: K, v: LocValues[K]) => void
}) {
  const [locating, setLocating] = React.useState(false)
  const [accuracy, setAccuracy] = React.useState<number | null>(null)
  const hasCoords = values.latitude.trim() !== '' && values.longitude.trim() !== ''
  const useHere = async () => {
    setLocating(true)
    try {
      const p = await getPosition(20_000)
      set('latitude', String(p.latitude))
      set('longitude', String(p.longitude))
      setAccuracy(p.accuracy)
    } catch (err) {
      toast.error('Location', errorMessage(err))
    } finally {
      setLocating(false)
    }
  }
  // pasting "12.971599, 77.594566" (as copied from a map app) into either box fills both
  const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const both = parseLatLng(e.clipboardData.getData('text'))
    if (!both) return
    e.preventDefault()
    set('latitude', String(both.latitude))
    set('longitude', String(both.longitude))
    setAccuracy(null)
  }
  return (
    <fieldset className="sm:col-span-2 mt-1 space-y-3 rounded-lg border border-slate-200 p-3">
      <legend className="flex items-center gap-1.5 px-1 text-sm font-medium text-slate-700"><MapPin className="h-4 w-4" /> Check-in area</legend>
      <p className="text-xs text-slate-500">
        Stand inside this office and press <span className="font-medium text-slate-700">Use my current location</span>, or paste the coordinates from a map app
        (in Google Maps, right-click the building and click the numbers to copy them). Leave empty if this office does not need location checks.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label="Latitude" error={errors.latitude}><Input inputMode="decimal" placeholder="12.971599" value={values.latitude} onPaste={onPaste} onChange={(e) => { set('latitude', e.target.value); setAccuracy(null) }} /></FormField>
        <FormField label="Longitude" error={errors.longitude}><Input inputMode="decimal" placeholder="77.594566" value={values.longitude} onPaste={onPaste} onChange={(e) => { set('longitude', e.target.value); setAccuracy(null) }} /></FormField>
        <FormField label="Allowed distance (m)" error={errors.geofence_radius_m} hint="10 m to 100 km. 100–300 m suits most offices.">
          <Input type="number" min={10} max={100000} step={10} value={values.geofence_radius_m} onChange={(e) => set('geofence_radius_m', e.target.value)} />
        </FormField>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={useHere} loading={locating}><Crosshair className="h-4 w-4" /> Use my current location</Button>
        {hasCoords && (
          <>
            <a className="text-xs text-primary-600 hover:underline" target="_blank" rel="noreferrer noopener" href={`https://www.openstreetmap.org/?mlat=${encodeURIComponent(values.latitude)}&mlon=${encodeURIComponent(values.longitude)}#map=18/${encodeURIComponent(values.latitude)}/${encodeURIComponent(values.longitude)}`}>Check on map</a>
            <Button type="button" variant="link" size="sm" onClick={() => { set('latitude', ''); set('longitude', ''); setAccuracy(null) }}>Clear</Button>
          </>
        )}
        {accuracy != null && <span className={cn('text-xs', accuracy > 100 ? 'text-amber-700' : 'text-slate-500')}>Accurate to about {accuracy} m{accuracy > 100 ? '. That is rough: try on a phone with GPS, or paste coordinates from a map.' : '.'}</span>}
      </div>
    </fieldset>
  )
}

// latitude / longitude / radius are edited as text and converted on save
const EMPTY_LOC = { name: '', code: '', address: '', city: '', state: '', country: 'IN', timezone: 'Asia/Kolkata', is_head_office: false, is_active: true, latitude: '', longitude: '', geofence_radius_m: '200' }
type LocValues = typeof EMPTY_LOC

const toNum = (v: string) => (v.trim() === '' ? null : Number(v))
const locBody = (v: LocValues) => ({ ...v, latitude: toNum(v.latitude), longitude: toNum(v.longitude), geofence_radius_m: toNum(v.geofence_radius_m) ?? 200 })

function LocationsTab() {
  const q = useLocations()
  const crud = useCrud('locations', EMPTY_LOC, 'Location')
  const edit = (l: Location) => crud.openEdit(l.id, {
    name: l.name, code: l.code, address: l.address, city: l.city, state: l.state, country: l.country, timezone: l.timezone, is_head_office: l.is_head_office, is_active: l.is_active,
    latitude: l.latitude == null ? '' : String(l.latitude), longitude: l.longitude == null ? '' : String(l.longitude), geofence_radius_m: String(l.geofence_radius_m ?? 200),
  })
  return (
    <div>
      <Toolbar onAdd={() => crud.openNew()} addLabel="Add location"><p className="text-xs text-slate-500">Holidays can be scoped to a location. Office coordinates are used for the check-in location rule (Settings → Company).</p></Toolbar>
      {q.isPending ? <Loading /> : q.isError ? <Alert kind="error">{errorMessage(q.error)}</Alert> : q.data.length === 0 ? (
        <EmptyState title="No locations yet" description="Offices or sites where employees work." action={<AdminOnly fallback={ASK_ADMIN}><Button onClick={() => crud.openNew()}><Plus className="h-4 w-4" /> Add location</Button></AdminOnly>} />
      ) : (
        <Table>
          <THead><tr><th>Name</th><th>City</th><th>Country</th><th>Time zone</th><th>Check-in area</th><th className="text-right">Employees</th><th>Status</th><th /></tr></THead>
          <TBody>
            {q.data.map((l) => (
              <tr key={l.id}>
                <td>
                  <p className="font-medium inline-flex items-center gap-1.5">{l.name}{l.is_head_office && <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" aria-label="Head office" />}</p>
                  {l.address && <p className="text-xs text-slate-500 line-clamp-1">{l.address}</p>}
                </td>
                <td className="text-slate-600">{[l.city, l.state].filter(Boolean).join(', ') || '—'}</td>
                <td className="text-slate-600">{l.country}</td>
                <td className="text-slate-600">{l.timezone}</td>
                <td>
                  {l.latitude != null && l.longitude != null ? (
                    <span className="inline-flex items-center gap-1 text-slate-700" title={`${l.latitude}, ${l.longitude}`}><MapPin className="h-3.5 w-3.5 text-emerald-600" /> Within {l.geofence_radius_m} m</span>
                  ) : <span className="text-xs text-slate-400">Not set</span>}
                </td>
                <td className="text-right tabular-nums">{l.employee_count}</td>
                <td><ActiveBadge active={l.is_active} /></td>
                <td><Actions onEdit={() => edit(l)} onDelete={() => crud.setDel({ id: l.id, name: l.name })} /></td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <Modal open={crud.open} onClose={() => crud.setOpen(false)} title={crud.editing ? 'Edit location' : 'Add location'} footer={<Footer onClose={() => crud.setOpen(false)} onSave={() => crud.submit(locBody)} saving={crud.saving} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Name" error={crud.errors.name} required><Input value={crud.values.name} onChange={(e) => crud.set('name', e.target.value)} autoFocus /></FormField>
          <FormField label="Code" error={crud.errors.code}><Input value={crud.values.code} onChange={(e) => crud.set('code', e.target.value.toUpperCase())} /></FormField>
          <FormField label="Address" error={crud.errors.address} className="sm:col-span-2"><Textarea rows={2} value={crud.values.address} onChange={(e) => crud.set('address', e.target.value)} /></FormField>
          <FormField label="City" error={crud.errors.city}><Input value={crud.values.city} onChange={(e) => crud.set('city', e.target.value)} /></FormField>
          <FormField label="State" error={crud.errors.state}><Input value={crud.values.state} onChange={(e) => crud.set('state', e.target.value)} /></FormField>
          <FormField label="Country (ISO-2)" error={crud.errors.country} required><Input value={crud.values.country} maxLength={2} onChange={(e) => crud.set('country', e.target.value.toUpperCase())} /></FormField>
          <FormField label="Time zone" error={crud.errors.timezone} required>
            <Select value={crud.values.timezone} onChange={(e) => crud.set('timezone', e.target.value)}>
              {!TIMEZONES.includes(crud.values.timezone) && <option value={crud.values.timezone}>{crud.values.timezone}</option>}
              {TIMEZONES.map((t) => <option key={t}>{t}</option>)}
            </Select>
          </FormField>
          <Checkbox label="Head office" checked={crud.values.is_head_office} onChange={(e) => crud.set('is_head_office', e.target.checked)} />
          <Checkbox label="Active" checked={crud.values.is_active} onChange={(e) => crud.set('is_active', e.target.checked)} />
          <CheckInArea values={crud.values} errors={crud.errors} set={crud.set} />
        </div>
      </Modal>
      <ConfirmDialog open={!!crud.del} onClose={() => crud.setDel(null)} onConfirm={crud.confirmDelete} title={`Delete ${crud.del?.name}?`} description="Holidays scoped to this location are deleted too. Employees are left without a location." confirmLabel="Delete" danger loading={crud.deleting} />
    </div>
  )
}

/* ------------------------------------------------------------ Shifts */
const EMPTY_SHIFT = { name: '', start_time: '09:00', end_time: '18:00', is_night_shift: false, break_minutes: 60, grace_minutes: 15, half_day_minutes: 240, full_day_minutes: 480, working_days: [] as number[], is_default: false, is_active: true }

function ShiftsTab() {
  const q = useShifts()
  const crud = useCrud('shifts', EMPTY_SHIFT, 'Shift')
  const edit = (s: Shift) => crud.openEdit(s.id, { name: s.name, start_time: s.start_time.slice(0, 5), end_time: s.end_time.slice(0, 5), is_night_shift: s.is_night_shift, break_minutes: s.break_minutes, grace_minutes: s.grace_minutes, half_day_minutes: s.half_day_minutes, full_day_minutes: s.full_day_minutes, working_days: s.working_days, is_default: s.is_default, is_active: s.is_active })
  const toggleDay = (d: number) => crud.set('working_days', crud.values.working_days.includes(d) ? crud.values.working_days.filter((x) => x !== d) : [...crud.values.working_days, d].sort())
  const num = (k: 'break_minutes' | 'grace_minutes' | 'half_day_minutes' | 'full_day_minutes') => (e: React.ChangeEvent<HTMLInputElement>) => crud.set(k, Math.max(0, Number(e.target.value)))

  return (
    <div>
      <Toolbar onAdd={() => crud.openNew()} addLabel="Add shift"><p className="text-xs text-slate-500">Thresholds decide late, half-day and full-day status from check-in/out times.</p></Toolbar>
      {q.isPending ? <Loading /> : q.isError ? <Alert kind="error">{errorMessage(q.error)}</Alert> : q.data.length === 0 ? (
        <EmptyState title="No shifts yet" description="Create at least one default shift so attendance can be computed." action={<AdminOnly fallback={ASK_ADMIN}><Button onClick={() => crud.openNew({ is_default: true })}><Plus className="h-4 w-4" /> Add shift</Button></AdminOnly>} />
      ) : (
        <Table>
          <THead><tr><th>Name</th><th>Hours</th><th>Working days</th><th className="text-right">Grace</th><th className="text-right">Half / Full day</th><th className="text-right">Break</th><th>Status</th><th /></tr></THead>
          <TBody>
            {q.data.map((s) => (
              <tr key={s.id}>
                <td><p className="font-medium inline-flex items-center gap-1.5">{s.name}{s.is_default && <Badge color="bg-primary-100 text-primary-800">Default</Badge>}</p></td>
                <td className="tabular-nums text-slate-700">{s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}{s.is_night_shift && <span className="ml-1 text-xs text-slate-400">(+1 day)</span>}</td>
                <td className="text-slate-600 text-xs">{s.working_days.length ? s.working_days.map((d) => DAYS[d]).join(', ') : <span className="text-slate-400">Organisation default</span>}</td>
                <td className="text-right tabular-nums">{s.grace_minutes}m</td>
                <td className="text-right tabular-nums">{(s.half_day_minutes / 60).toFixed(1)}h / {(s.full_day_minutes / 60).toFixed(1)}h</td>
                <td className="text-right tabular-nums">{s.break_minutes}m</td>
                <td><ActiveBadge active={s.is_active} /></td>
                <td><Actions onEdit={() => edit(s)} onDelete={() => crud.setDel({ id: s.id, name: s.name })} /></td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <Modal open={crud.open} onClose={() => crud.setOpen(false)} title={crud.editing ? 'Edit shift' : 'Add shift'} footer={<Footer onClose={() => crud.setOpen(false)} onSave={() => crud.submit()} saving={crud.saving} />}>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Name" error={crud.errors.name} required className="sm:col-span-2"><Input value={crud.values.name} onChange={(e) => crud.set('name', e.target.value)} autoFocus placeholder="General (9–6)" /></FormField>
          <FormField label="Start time" error={crud.errors.start_time} required><Input type="time" value={crud.values.start_time} onChange={(e) => crud.set('start_time', e.target.value)} /></FormField>
          <FormField label="End time" error={crud.errors.end_time} required><Input type="time" value={crud.values.end_time} onChange={(e) => crud.set('end_time', e.target.value)} /></FormField>
          <FormField label="Grace minutes" error={crud.errors.grace_minutes} hint="Late if check-in is later than start + grace."><Input type="number" min={0} value={crud.values.grace_minutes} onChange={num('grace_minutes')} /></FormField>
          <FormField label="Break minutes" error={crud.errors.break_minutes} hint="Deducted from worked time."><Input type="number" min={0} value={crud.values.break_minutes} onChange={num('break_minutes')} /></FormField>
          <FormField label="Half-day minutes" error={crud.errors.half_day_minutes} hint="Below this is absent."><Input type="number" min={0} value={crud.values.half_day_minutes} onChange={num('half_day_minutes')} /></FormField>
          <FormField label="Full-day minutes" error={crud.errors.full_day_minutes} hint="At or above this is present."><Input type="number" min={0} value={crud.values.full_day_minutes} onChange={num('full_day_minutes')} /></FormField>
          <FormField label="Working days" error={crud.errors.working_days} hint="Leave all unchecked to use the organisation's work week." className="sm:col-span-2">
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <button key={d} type="button" onClick={() => toggleDay(i)} aria-pressed={crud.values.working_days.includes(i)} className={cn('rounded-md border px-2.5 py-1 text-xs font-medium', crud.values.working_days.includes(i) ? 'border-primary-600 bg-primary-600 text-white' : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50')}>
                  {d}
                </button>
              ))}
            </div>
          </FormField>
          <Checkbox label="Night shift (ends next day)" checked={crud.values.is_night_shift} onChange={(e) => crud.set('is_night_shift', e.target.checked)} />
          <Checkbox label="Default shift for new employees" checked={crud.values.is_default} onChange={(e) => crud.set('is_default', e.target.checked)} />
          <Checkbox label="Active" checked={crud.values.is_active} onChange={(e) => crud.set('is_active', e.target.checked)} />
        </div>
      </Modal>
      <ConfirmDialog open={!!crud.del} onClose={() => crud.setDel(null)} onConfirm={crud.confirmDelete} title={`Delete ${crud.del?.name}?`} description="Employees on this shift fall back to the default shift." confirmLabel="Delete" danger loading={crud.deleting} />
    </div>
  )
}

/* ------------------------------------------------------------ Holidays */
const EMPTY_HOL = { name: '', date: '', location: null as string | null, is_optional: false, description: '' }

function HolidaysTab() {
  const thisYear = new Date().getFullYear()
  const [year, setYear] = React.useState(thisYear)
  const q = useHolidays({ year })
  const locations = useLocations()
  const crud = useCrud('holidays', EMPTY_HOL, 'Holiday')
  const edit = (h: Holiday) => crud.openEdit(h.id, { name: h.name, date: h.date, location: h.location, is_optional: h.is_optional, description: h.description })
  const sorted = [...(q.data ?? [])].sort((a, b) => a.date.localeCompare(b.date))
  const today = new Date().toISOString().slice(0, 10)

  return (
    <div>
      <Toolbar onAdd={() => crud.openNew({ date: `${year}-01-01` })} addLabel="Add holiday">
        <label className="text-xs text-slate-600 inline-flex items-center gap-2">Year
          <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-28">
            {[thisYear - 1, thisYear, thisYear + 1, thisYear + 2].map((y) => <option key={y} value={y}>{y}</option>)}
          </Select>
        </label>
        <span className="text-xs text-slate-500">{sorted.length} holiday{sorted.length === 1 ? '' : 's'}</span>
      </Toolbar>
      {q.isPending ? <Loading /> : q.isError ? <Alert kind="error">{errorMessage(q.error)}</Alert> : sorted.length === 0 ? (
        <EmptyState title={`No holidays in ${year}`} description="Holidays are excluded from leave counting and attendance." action={<AdminOnly fallback={ASK_ADMIN}><Button onClick={() => crud.openNew({ date: `${year}-01-01` })}><Plus className="h-4 w-4" /> Add holiday</Button></AdminOnly>} />
      ) : (
        <Table>
          <THead><tr><th>Date</th><th>Holiday</th><th>Applies to</th><th>Type</th><th /></tr></THead>
          <TBody>
            {sorted.map((h) => (
              <tr key={h.id} className={h.date < today ? 'text-slate-500' : ''}>
                <td className="whitespace-nowrap tabular-nums">{fmtDate(h.date, 'EEE, dd MMM yyyy')}</td>
                <td><p className="font-medium text-slate-900">{h.name}</p>{h.description && <p className="text-xs text-slate-500 line-clamp-1">{h.description}</p>}</td>
                <td>{h.location_name ?? <span className="text-slate-500">All locations</span>}</td>
                <td>{h.is_optional ? <Badge color="bg-amber-100 text-amber-800">Optional</Badge> : <Badge color="bg-slate-100 text-slate-700">Public</Badge>}</td>
                <td><Actions onEdit={() => edit(h)} onDelete={() => crud.setDel({ id: h.id, name: h.name })} /></td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      <Modal open={crud.open} onClose={() => crud.setOpen(false)} title={crud.editing ? 'Edit holiday' : 'Add holiday'} size="sm" footer={<Footer onClose={() => crud.setOpen(false)} onSave={() => crud.submit()} saving={crud.saving} />}>
        <div className="grid gap-3">
          <FormField label="Name" error={crud.errors.name} required><Input value={crud.values.name} onChange={(e) => crud.set('name', e.target.value)} autoFocus /></FormField>
          <FormField label="Date" error={crud.errors.date} required><Input type="date" value={crud.values.date} onChange={(e) => crud.set('date', e.target.value)} /></FormField>
          <FormField label="Location" error={crud.errors.location} hint="Leave empty to apply to everyone.">
            <Select value={crud.values.location ?? ''} onChange={(e) => crud.set('location', e.target.value || null)}>
              <option value="">All locations</option>
              {(locations.data ?? []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </FormField>
          <FormField label="Description" error={crud.errors.description}><Textarea rows={2} value={crud.values.description} onChange={(e) => crud.set('description', e.target.value)} /></FormField>
          <Checkbox label="Optional / restricted holiday (not excluded from leave counting)" checked={crud.values.is_optional} onChange={(e) => crud.set('is_optional', e.target.checked)} />
        </div>
      </Modal>
      <ConfirmDialog open={!!crud.del} onClose={() => crud.setDel(null)} onConfirm={crud.confirmDelete} title={`Delete ${crud.del?.name}?`} confirmLabel="Delete" danger loading={crud.deleting} />
    </div>
  )
}
