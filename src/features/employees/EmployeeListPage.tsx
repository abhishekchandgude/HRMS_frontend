import { Download, KeyRound, Network, Plus, Upload, UserCog, Users, X } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { useBulkSetManager, useEmployees, useImportEmployees, type ImportResult } from '@/api/employees'
import type { EmployeeRow } from '@/api/types'
import { download, errorMessage } from '@/api/client'
import { useDepartments, useDesignations, useLocations } from '@/api/organization'
import { useCan } from '@/app/guards'
import {
  Alert,
  Button,
  Checkbox,
  EmptyState,
  FormField,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  StatusBadge,
  Table,
  TBody,
  THead,
} from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, titleCase } from '@/lib/utils'

import { EMPLOYEE_STATUSES, EMPLOYMENT_TYPES, EmployeeCell, EmployeePicker, OptionSelect, useDebounced } from './components'

const PAGE_SIZE = 25

export default function EmployeeListPage() {
  const navigate = useNavigate()
  const { isStaff } = useCan()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = React.useState(params.get('search') ?? '')
  const debounced = useDebounced(search)
  const [importOpen, setImportOpen] = React.useState(false)
  // selected rows (kept across pages) for bulk actions, keyed by id so names show in the dialog
  const [selected, setSelected] = React.useState<Map<string, EmployeeRow>>(new Map())
  const [managerOpen, setManagerOpen] = React.useState(false)

  const page = Number(params.get('page') ?? 1)
  const filters = {
    department: params.get('department') ?? '',
    designation: params.get('designation') ?? '',
    location: params.get('location') ?? '',
    status: params.get('status') ?? '',
    employment_type: params.get('employment_type') ?? '',
  }
  const includeExited = params.get('exited') === '1'

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  React.useEffect(() => {
    if ((params.get('search') ?? '') !== debounced) setParam('search', debounced || null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced])

  const departments = useDepartments()
  const designations = useDesignations()
  const locations = useLocations()

  const query = useEmployees({
    page,
    page_size: PAGE_SIZE,
    search: debounced,
    ...filters,
    exclude_exited: includeExited || filters.status === 'exited' ? '0' : '1',
    ordering: 'first_name',
  })

  const activeFilters = Object.values(filters).filter(Boolean).length + (includeExited ? 1 : 0)

  const rows = query.data?.results ?? []
  const allOnPage = rows.length > 0 && rows.every((r) => selected.has(r.id))
  const someOnPage = rows.some((r) => selected.has(r.id))
  const toggle = (row: EmployeeRow) =>
    setSelected((prev) => {
      const next = new Map(prev)
      if (next.has(row.id)) next.delete(row.id)
      else next.set(row.id, row)
      return next
    })
  const togglePage = () =>
    setSelected((prev) => {
      const next = new Map(prev)
      for (const r of rows) {
        if (allOnPage) next.delete(r.id)
        else next.set(r.id, r)
      }
      return next
    })

  return (
    <div>
      <PageHeader
        title="People"
        description="Everyone in your organisation."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/org-chart')}>
              <Network className="h-4 w-4" /> Org chart
            </Button>
            {isStaff && (
              <>
                <Button variant="secondary" onClick={() => setImportOpen(true)}>
                  <Upload className="h-4 w-4" /> Import CSV
                </Button>
                <Button onClick={() => navigate('/employees/new')}>
                  <Plus className="h-4 w-4" /> Add employee
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, code, email…" className="sm:col-span-2 md:col-span-3 xl:col-span-2" />
        <OptionSelect items={departments.data} loading={departments.isPending} label={(d) => d.name} value={filters.department} onChange={(v) => setParam('department', v)} placeholder="All departments" />
        <OptionSelect items={designations.data} loading={designations.isPending} label={(d) => d.title} value={filters.designation} onChange={(v) => setParam('designation', v)} placeholder="All designations" />
        <OptionSelect items={locations.data} loading={locations.isPending} label={(l) => l.name} value={filters.location} onChange={(v) => setParam('location', v)} placeholder="All locations" />
        <Select value={filters.status} onChange={(e) => setParam('status', e.target.value || null)} aria-label="Status">
          <option value="">All statuses</option>
          {EMPLOYEE_STATUSES.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
        <Select value={filters.employment_type} onChange={(e) => setParam('employment_type', e.target.value || null)} aria-label="Employment type">
          <option value="">All types</option>
          {EMPLOYMENT_TYPES.map(([v, l]) => (
            <option key={v} value={v}>{l}</option>
          ))}
        </Select>
        <div className="flex items-center gap-3 sm:col-span-2 md:col-span-3 xl:col-span-7 text-xs">
          <Checkbox label="Include exited employees" checked={includeExited} onChange={(e) => setParam('exited', e.target.checked ? '1' : null)} />
          {activeFilters > 0 && (
            <button className="text-primary-600 hover:underline" onClick={() => { setSearch(''); setParams({}, { replace: true }) }}>
              Clear filters
            </button>
          )}
        </div>
      </div>

      {isStaff && selected.size > 0 && (
        <div className="sticky top-[4.5rem] z-10 mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-primary-200 bg-primary-50/95 px-4 py-2.5 shadow-sm backdrop-blur">
          <span className="text-sm font-medium text-primary-900">
            {selected.size} selected
          </span>
          <Button size="sm" onClick={() => setManagerOpen(true)}>
            <UserCog /> Change manager
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Map())} className="ml-auto">
            <X /> Clear
          </Button>
        </div>
      )}

      {query.isPending ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </div>
      ) : query.isError ? (
        <Alert kind="error">{errorMessage(query.error)}</Alert>
      ) : query.data.count === 0 ? (
        <EmptyState
          icon={<Users className="h-10 w-10" />}
          title={activeFilters || debounced ? 'No employees match these filters' : 'No employees yet'}
          description={isStaff ? 'Add employees one at a time or import a CSV.' : undefined}
          action={isStaff && !activeFilters && !debounced ? <Button onClick={() => navigate('/employees/new')}><Plus className="h-4 w-4" /> Add employee</Button> : undefined}
        />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                {isStaff && (
                  <th className="w-10 !pr-0">
                    <input
                      type="checkbox"
                      aria-label="Select everyone on this page"
                      className="h-4 w-4 cursor-pointer rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                      checked={allOnPage}
                      ref={(el) => { if (el) el.indeterminate = someOnPage && !allOnPage }}
                      onChange={togglePage}
                    />
                  </th>
                )}
                <th>Employee</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Location</th>
                <th>Manager</th>
                <th>Type</th>
                <th>Joined</th>
                <th>Status</th>
                <th className="text-center"><span title="Has login">Login</span></th>
              </tr>
            </THead>
            <TBody>
              {query.data.results.map((e) => (
                <tr key={e.id} className={selected.has(e.id) ? 'cursor-pointer !bg-primary-50/60' : 'cursor-pointer'} onClick={() => navigate(`/employees/${e.id}`)}>
                  {isStaff && (
                    <td className="w-10 !pr-0" onClick={(ev) => ev.stopPropagation()}>
                      <input
                        type="checkbox"
                        aria-label={`Select ${e.full_name}`}
                        className="h-4 w-4 cursor-pointer rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                        checked={selected.has(e.id)}
                        onChange={() => toggle(e)}
                      />
                    </td>
                  )}
                  <td><EmployeeCell emp={e} link={false} /></td>
                  <td className="text-slate-700">{e.department_name ?? <span className="text-slate-400">—</span>}</td>
                  <td className="text-slate-700">{e.designation_title ?? <span className="text-slate-400">—</span>}</td>
                  <td className="text-slate-700">{e.location_name ?? <span className="text-slate-400">—</span>}</td>
                  <td className="text-slate-700">{e.manager_name ?? <span className="text-slate-400">—</span>}</td>
                  <td className="text-slate-600">{titleCase(e.employment_type)}</td>
                  <td className="text-slate-600 whitespace-nowrap">{fmtDate(e.date_joined)}</td>
                  <td><StatusBadge status={e.status} /></td>
                  <td className="text-center">
                    {e.has_login ? <KeyRound className="inline h-4 w-4 text-emerald-600" aria-label="Has login" /> : <span className="text-slate-300" aria-label="No login">—</span>}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={PAGE_SIZE} count={query.data.count} onPage={(p) => setParam('page', String(p))} />
        </>
      )}

      <ImportModal open={importOpen} onClose={() => setImportOpen(false)} />
      {managerOpen && (
        <ChangeManagerModal
          open
          employees={[...selected.values()]}
          onClose={() => setManagerOpen(false)}
          onDone={() => { setManagerOpen(false); setSelected(new Map()) }}
        />
      )}
    </div>
  )
}

/** Mounted only while open, so every opening starts with a clean form. */
function ChangeManagerModal({ open, employees, onClose, onDone }: { open: boolean; employees: EmployeeRow[]; onClose: () => void; onDone: () => void }) {
  const [manager, setManager] = React.useState<string | null>(null)
  const [problems, setProblems] = React.useState<string[]>([])
  const bulk = useBulkSetManager()

  const save = async () => {
    setProblems([])
    try {
      const res = await bulk.mutateAsync({ employee_ids: employees.map((e) => e.id), manager })
      const who = res.manager_name ?? 'no manager'
      toast.success(
        res.updated ? `${res.updated} employee${res.updated === 1 ? '' : 's'} now report to ${who}` : 'Nothing to change',
        res.manager_promoted ? `${res.manager_name} can now approve their team's requests (role set to Manager).` : undefined,
      )
      onDone()
    } catch (err) {
      const data = (err as { response?: { data?: { employee_ids?: string[] } } }).response?.data
      if (data?.employee_ids?.length) setProblems(data.employee_ids)
      else toast.error('Could not change manager', errorMessage(err))
    }
  }

  const shown = employees.slice(0, 8)
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Change reporting manager"
      description={`For ${employees.length} employee${employees.length === 1 ? '' : 's'}. Their leave, attendance and expense requests will go to this manager.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={save} loading={bulk.isPending} disabled={!manager && employees.every((e) => !e.manager)}>{manager ? 'Assign manager' : 'Remove manager'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormField label="New reporting manager" hint="Leave empty to remove the current manager.">
          <EmployeePicker value={manager} onChange={setManager} exclude={employees.map((e) => e.id)} placeholder="No manager" />
        </FormField>
        <div>
          <p className="mb-1.5 text-[13px] font-medium text-slate-700">Employees</p>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 text-sm">
            {shown.map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="truncate font-medium text-slate-800">{e.full_name}</span>
                <span className="truncate text-xs text-slate-500">now: {e.manager_name ?? 'no manager'}</span>
              </li>
            ))}
            {employees.length > shown.length && (
              <li className="px-3 py-2 text-xs text-slate-500">and {employees.length - shown.length} more</li>
            )}
          </ul>
        </div>
        {problems.length > 0 && (
          <Alert kind="error">
            <p className="font-medium">Nothing was changed:</p>
            <ul className="mt-1 list-disc pl-4">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </Alert>
        )}
      </div>
    </Modal>
  )
}

function ImportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [file, setFile] = React.useState<File | null>(null)
  const [result, setResult] = React.useState<ImportResult | null>(null)
  const importM = useImportEmployees()

  const close = () => {
    setFile(null)
    setResult(null)
    importM.reset()
    onClose()
  }

  const run = async () => {
    if (!file) return
    try {
      const res = await importM.mutateAsync(file)
      setResult(res)
      if (res.created) toast.success(`Imported ${res.created} employee${res.created === 1 ? '' : 's'}`)
    } catch (err) {
      // 400 with created=0 and errors in body
      const data = (err as { response?: { data?: ImportResult } }).response?.data
      if (data && Array.isArray(data.errors)) setResult(data)
      else toast.error('Import failed', errorMessage(err))
    }
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title="Import employees from CSV"
      description="Download the template, fill one row per employee, then upload it. Department, designation and location are matched by name; manager by employee code."
      footer={
        <>
          <Button variant="secondary" onClick={close}>Close</Button>
          <Button onClick={run} disabled={!file} loading={importM.isPending}>
            <Upload className="h-4 w-4" /> Import
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Button variant="link" onClick={() => download('/employees/import-template/', 'employee_import_template.csv')}>
          <Download className="h-4 w-4" /> Download CSV template
        </Button>
        <FormField label="CSV file" required>
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null) }}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-700 hover:file:bg-primary-100"
          />
        </FormField>
        {result && (
          <div className="space-y-2">
            <Alert kind={result.created ? 'success' : 'error'}>
              {result.created} row{result.created === 1 ? '' : 's'} imported
              {result.errors.length ? `, ${result.errors.length} row${result.errors.length === 1 ? '' : 's'} skipped.` : '.'}
              {!result.created && result.errors.length ? ' Nothing was saved because every row had errors.' : ''}
            </Alert>
            {result.errors.length > 0 && (
              <div className="max-h-48 overflow-y-auto rounded-md border border-slate-200 text-xs">
                <table className="w-full">
                  <thead className="bg-slate-50 text-left text-slate-500">
                    <tr><th className="px-2 py-1">Row</th><th className="px-2 py-1">Problem</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {result.errors.map((e) => (
                      <tr key={e.row}>
                        <td className="px-2 py-1 font-mono">{e.row}</td>
                        <td className="px-2 py-1 text-rose-700">
                          {Object.entries(e.errors).map(([f, msgs]) => `${f}: ${msgs.join(', ')}`).join('; ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </Modal>
  )
}
