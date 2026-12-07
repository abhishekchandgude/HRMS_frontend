/* Overtime decisions: everything in my approval scope, by status (managers: everyone below
 * them; HR/admin: everyone but themselves). Pending rows can be approved or rejected here. */
import { CheckCircle2, Timer, XCircle } from 'lucide-react'
import * as React from 'react'
import { useSearchParams } from 'react-router'

import { type OvertimeRecord, useDecideOvertime, useOvertime } from '@/api/approvals'
import { errorMessage } from '@/api/client'
import { Button, Card, EmptyState, PageHeader, Skeleton, StatusBadge, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime, fmtTime, minutesToHours } from '@/lib/utils'

import { DecisionModal, EmployeeCell } from './components/shared'

type Status = 'pending' | 'approved' | 'rejected' | 'all'
const STATUSES: { value: Status; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
]

export default function OvertimePage() {
  const [params, setParams] = useSearchParams()
  const status = (STATUSES.find((s) => s.value === params.get('status'))?.value ?? 'pending') as Status
  const q = useOvertime(status)
  const pending = useOvertime('pending')
  const decide = useDecideOvertime()
  const [target, setTarget] = React.useState<{ rec: OvertimeRecord; action: 'approve' | 'reject' } | null>(null)
  const rows = q.data ?? []

  const confirm = async (note: string) => {
    if (!target) return
    try {
      await decide.mutateAsync({ id: target.rec.id, action: target.action, note: note.trim() })
      toast.success(target.action === 'approve' ? 'Overtime approved' : 'Overtime rejected', `${target.rec.employee_detail.full_name} has been notified.`)
      setTarget(null)
    } catch (err) {
      toast.error('Could not save decision', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader title="Overtime" description="Extra hours beyond the shift, waiting for or already given a decision. Only approved overtime counts in reports and payroll." />
      <Tabs className="mb-5" value={status} onChange={(v: Status) => setParams(v === 'pending' ? {} : { status: v }, { replace: true })}
        tabs={STATUSES.map((s) => (s.value === 'pending' ? { ...s, count: pending.data?.length } : s))} />
      {q.isPending ? <Skeleton className="h-64 w-full" /> : q.error ? (
        <Card><EmptyState title="Could not load overtime" description={errorMessage(q.error)} /></Card>
      ) : !rows.length ? (
        <Card><EmptyState icon={<Timer className="h-8 w-8" />} title={status === 'pending' ? 'Nothing to approve' : 'No overtime'} description={status === 'pending' ? 'Overtime from your team shows up here once they check out.' : undefined} /></Card>
      ) : (
        <Table>
          <THead><tr><th>Employee</th><th>Date</th><th>Check-in / out</th><th>Worked</th><th>Overtime</th><th>Status</th><th>Decision</th><th /></tr></THead>
          <TBody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><EmployeeCell e={r.employee_detail} /></td>
                <td className="whitespace-nowrap">{fmtDate(r.date, 'EEE, dd MMM yyyy')}{r.shift_name && <div className="text-xs text-slate-500">{r.shift_name}</div>}</td>
                <td className="whitespace-nowrap">{fmtTime(r.check_in)} – {fmtTime(r.check_out)}</td>
                <td className="whitespace-nowrap">{minutesToHours(r.worked_minutes)}</td>
                <td className="whitespace-nowrap font-semibold">{minutesToHours(r.overtime_minutes)}</td>
                <td><StatusBadge status={r.overtime_status} /></td>
                <td className="text-xs text-slate-500">
                  {r.overtime_decided_at ? <>{r.overtime_approver_name} · {fmtDateTime(r.overtime_decided_at)}{r.overtime_note && <div className="italic">“{r.overtime_note}”</div>}</> : '—'}
                </td>
                <td className="whitespace-nowrap text-right">
                  {r.overtime_status === 'pending' && <>
                    <Button size="sm" variant="success" onClick={() => setTarget({ rec: r, action: 'approve' })}><CheckCircle2 className="h-4 w-4" /> Approve</Button>
                    <Button size="sm" variant="ghost" className="ml-1 text-rose-600" onClick={() => setTarget({ rec: r, action: 'reject' })}><XCircle className="h-4 w-4" /> Reject</Button>
                  </>}
                </td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      {rows.length >= 500 && <p className="mt-2 text-xs text-slate-500">Showing the latest 500 entries.</p>}
      {target && (
        <DecisionModal open onClose={() => setTarget(null)} action={target.action} loading={decide.isPending} onConfirm={confirm}
          title={`${target.action === 'approve' ? 'Approve' : 'Reject'} overtime`}
          summary={<><b>{target.rec.employee_detail.full_name}</b> · {fmtDate(target.rec.date)} · <b>{minutesToHours(target.rec.overtime_minutes)}</b> overtime<div className="mt-1 text-slate-500">{fmtTime(target.rec.check_in)} – {fmtTime(target.rec.check_out)} · worked {minutesToHours(target.rec.worked_minutes)}</div></>} />
      )}
    </div>
  )
}
