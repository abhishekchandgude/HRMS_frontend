import { ChevronDown, ChevronRight, ShieldCheck } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { useAuditLogs } from '@/api/settings'
import type { AuditLog } from '@/api/types'
import { Badge, Card, EmptyState, PageHeader, PageLoader, Pagination, SearchInput, Select, Table, TBody, THead } from '@/components/ui'
import { fmtDateTime } from '@/lib/utils'

const ACTIONS = ['create', 'update', 'delete', 'approve', 'reject', 'login', 'other']
const MODELS: [string, string][] = [
  ['employees.employee', 'Employee'],
  ['employees.document', 'Document'],
  ['employees.bankdetail', 'Bank detail'],
  ['organization.department', 'Department'],
  ['organization.designation', 'Designation'],
  ['organization.location', 'Location'],
  ['organization.shift', 'Shift'],
  ['organization.holiday', 'Holiday'],
  ['attendance.attendancerecord', 'Attendance record'],
  ['attendance.regularizationrequest', 'Regularization'],
  ['leave.leavetype', 'Leave type'],
  ['leave.leaverequest', 'Leave request'],
  ['leave.leavebalance', 'Leave balance'],
]
const ACTION_COLOR: Record<string, string> = {
  create: 'bg-emerald-100 text-emerald-800',
  update: 'bg-sky-100 text-sky-800',
  delete: 'bg-rose-100 text-rose-800',
  approve: 'bg-emerald-100 text-emerald-800',
  reject: 'bg-amber-100 text-amber-800',
  login: 'bg-slate-100 text-slate-700',
  other: 'bg-slate-100 text-slate-700',
}

function useDebounced<T>(value: T, ms = 350) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

export default function AuditLogPage() {
  const [search, setSearch] = React.useState('')
  const [action, setAction] = React.useState('')
  const [model, setModel] = React.useState('')
  const [page, setPage] = React.useState(1)
  const q = useDebounced(search)
  const { data, isPending, isError, error } = useAuditLogs({ page, search: q || undefined, action: action || undefined, model: model || undefined })

  React.useEffect(() => setPage(1), [q, action, model])

  return (
    <div>
      <PageHeader title="Audit log" description="Who changed what, and when. Retained for compliance." />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search object or model…" className="w-64" />
        <Select value={action} onChange={(e) => setAction(e.target.value)} className="w-40" aria-label="Action">
          <option value="">All actions</option>
          {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
        </Select>
        <Select value={model} onChange={(e) => setModel(e.target.value)} className="w-48" aria-label="Record type">
          <option value="">All record types</option>
          {MODELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>
      {isPending ? (
        <PageLoader />
      ) : isError ? (
        <EmptyState title="Could not load audit log" description={errorMessage(error)} />
      ) : data.results.length === 0 ? (
        <Card><EmptyState icon={<ShieldCheck className="h-10 w-10" />} title="No entries" description="Nothing matches these filters." /></Card>
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th className="w-8" />
                <th>When</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Record</th>
                <th>Object</th>
                <th>IP</th>
              </tr>
            </THead>
            <TBody>{data.results.map((row) => <AuditRow key={row.id} row={row} />)}</TBody>
          </Table>
          <Pagination page={page} pageSize={25} count={data.count} onPage={setPage} />
        </>
      )}
    </div>
  )
}

function AuditRow({ row }: { row: AuditLog }) {
  const [open, setOpen] = React.useState(false)
  const hasChanges = row.changes && Object.keys(row.changes).length > 0
  const label = MODELS.find(([v]) => v === row.model)?.[1] ?? row.model
  return (
    <>
      <tr className="cursor-pointer" onClick={() => hasChanges && setOpen((o) => !o)}>
        <td className="text-slate-400">{hasChanges ? (open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />) : null}</td>
        <td className="whitespace-nowrap text-slate-600">{fmtDateTime(row.created_at)}</td>
        <td>
          <p className="font-medium">{row.actor ?? 'System'}</p>
          {row.actor_email && <p className="text-xs text-slate-500">{row.actor_email}</p>}
        </td>
        <td><Badge color={ACTION_COLOR[row.action] ?? ACTION_COLOR.other} className="capitalize">{row.action}</Badge></td>
        <td className="text-slate-600">{label}</td>
        <td className="max-w-xs truncate" title={row.object_repr}>{row.object_repr || row.object_id}</td>
        <td className="text-xs text-slate-500">{row.ip_address ?? '—'}</td>
      </tr>
      {open && (
        <tr>
          <td colSpan={7} className="bg-slate-50">
            <Changes changes={row.changes} />
          </td>
        </tr>
      )}
    </>
  )
}

function fmtVal(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function Changes({ changes }: { changes: Record<string, unknown> }) {
  const entries = Object.entries(changes)
  const isDiff = entries.every(([, v]) => v && typeof v === 'object' && 'from' in (v as object) && 'to' in (v as object))
  if (isDiff && entries.length) {
    return (
      <table className="w-full text-xs">
        <thead className="text-left text-slate-500"><tr><th className="py-1 pr-4 font-medium">Field</th><th className="py-1 pr-4 font-medium">From</th><th className="py-1 font-medium">To</th></tr></thead>
        <tbody>
          {entries.map(([k, v]) => {
            const d = v as { from: unknown; to: unknown }
            return (
              <tr key={k} className="border-t border-slate-200">
                <td className="py-1 pr-4 font-medium">{k}</td>
                <td className="py-1 pr-4 text-rose-700 line-through decoration-rose-300">{fmtVal(d.from)}</td>
                <td className="py-1 text-emerald-700">{fmtVal(d.to)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    )
  }
  // snapshot style ({after: {...}} / {before: {...}}) or arbitrary payload
  return (
    <div className="space-y-2 text-xs">
      {entries.map(([k, v]) => (
        <div key={k}>
          <p className="font-medium capitalize text-slate-600">{k}</p>
          {v && typeof v === 'object' ? (
            <dl className="mt-1 grid grid-cols-2 gap-x-4 gap-y-0.5 sm:grid-cols-3">
              {Object.entries(v as Record<string, unknown>).map(([f, val]) => (
                <div key={f} className="flex gap-1 truncate"><dt className="text-slate-500">{f}:</dt><dd className="truncate">{fmtVal(val)}</dd></div>
              ))}
            </dl>
          ) : (
            <p>{fmtVal(v)}</p>
          )}
        </div>
      ))}
    </div>
  )
}
