import { Coins, Sunrise } from 'lucide-react'
import * as React from 'react'

import { errorMessage, fieldErrors } from '@/api/client'
import { useClaimCompOff, useCompOffClaims, useDecideCompOff, useDecideEncashment, useEncashments, useRequestEncashment } from '@/api/leave'
import type { CompOffClaim, LeaveBalance, LeaveEncashment } from '@/api/types'
import { Alert, Button, Card, CardHeader, EmptyState, FormField, Input, Modal, Select, Skeleton, StatusBadge, Table, TBody, Textarea, THead } from '@/components/ui'
import { DecisionModal } from '@/features/attendance/components/shared'
import { fmtAmount } from '@/features/expenses/utils'
import { toast } from '@/lib/toast'
import { fmtDate, todayISO } from '@/lib/utils'

/* ---------------------------------------------------------------- claim comp-off */
export function ClaimCompOffModal({ open, onClose, validityDays }: { open: boolean; onClose: () => void; validityDays: number }) {
  const claim = useClaimCompOff()
  const [workDate, setWorkDate] = React.useState('')
  const [days, setDays] = React.useState('1.0')
  const [reason, setReason] = React.useState('')
  React.useEffect(() => {
    if (open) { setWorkDate(''); setDays('1.0'); setReason(''); claim.reset() }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const errs = claim.isError ? fieldErrors(claim.error) : {}

  const submit = async () => {
    try {
      await claim.mutateAsync({ work_date: workDate, days, reason })
      toast.success('Comp-off claim sent for approval')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not submit claim', errorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Claim comp-off" footer={<>
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button onClick={submit} loading={claim.isPending} disabled={!workDate}>Submit claim</Button>
    </>}>
      <p className="mb-4 text-sm text-slate-600">
        Worked on a weekly off or a holiday? Claim it here. Once your manager approves it, the time is added to your comp-off balance.
        Use it within {validityDays} days of the day you worked.
      </p>
      {claim.isError && !Object.keys(errs).length && <Alert kind="error" className="mb-3">{errorMessage(claim.error)}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Day you worked" required error={errs.work_date}>
          <Input type="date" value={workDate} max={todayISO()} onChange={(e) => setWorkDate(e.target.value)} />
        </FormField>
        <FormField label="Credit" error={errs.days}>
          <Select value={days} onChange={(e) => setDays(e.target.value)}>
            <option value="1.0">Full day</option>
            <option value="0.5">Half day</option>
          </Select>
        </FormField>
        <FormField label="What did you work on?" className="sm:col-span-2" error={errs.reason}>
          <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Production release" />
        </FormField>
      </div>
      {errs.detail && <Alert kind="error" className="mt-3">{errs.detail}</Alert>}
    </Modal>
  )
}

/* ---------------------------------------------------------------- request encashment */
export function EncashModal({ open, onClose, balances }: { open: boolean; onClose: () => void; balances: LeaveBalance[] }) {
  const req = useRequestEncashment()
  const [typeId, setTypeId] = React.useState('')
  const [days, setDays] = React.useState('')
  const [reason, setReason] = React.useState('')
  React.useEffect(() => {
    if (open) { setTypeId(balances[0]?.leave_type ?? ''); setDays(''); setReason(''); req.reset() }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const bal = balances.find((b) => b.leave_type === typeId)
  const lt = bal?.leave_type_detail
  const minKeep = Number(lt?.encashment_min_balance ?? 0)
  const canEncash = bal ? Math.max(0, Number(bal.available) - minKeep) : 0
  const errs = req.isError ? fieldErrors(req.error) : {}

  const submit = async () => {
    try {
      await req.mutateAsync({ leave_type: typeId, days, reason })
      toast.success('Encashment request sent to HR')
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error('Could not submit request', errorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Encash leave" footer={<>
      <Button variant="secondary" onClick={onClose}>Cancel</Button>
      <Button onClick={submit} loading={req.isPending} disabled={!typeId || !days}>Send to HR</Button>
    </>}>
      <p className="mb-4 text-sm text-slate-600">Turn unused leave into pay. HR approves the request and the amount is added to your next payslip.</p>
      {req.isError && !Object.keys(errs).length && <Alert kind="error" className="mb-3">{errorMessage(req.error)}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Leave type" required error={errs.leave_type}>
          <Select value={typeId} onChange={(e) => setTypeId(e.target.value)}>
            {balances.map((b) => <option key={b.leave_type} value={b.leave_type}>{b.leave_type_detail.name}</option>)}
          </Select>
        </FormField>
        <FormField label="Days" required error={errs.days} hint={bal ? `Up to ${canEncash} day(s) now${minKeep ? `, keeping ${minKeep}` : ''}${lt?.encashment_max_days ? `. Max ${Number(lt.encashment_max_days)} a year.` : ''}` : undefined}>
          <Input inputMode="decimal" value={days} onChange={(e) => setDays(e.target.value)} placeholder="e.g. 5" />
        </FormField>
        <FormField label="Note for HR" className="sm:col-span-2"><Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
      </div>
      {errs.detail && <Alert kind="error" className="mt-3">{errs.detail}</Alert>}
    </Modal>
  )
}

/* ---------------------------------------------------------------- my lists */
export function MyCompOffCard({ employeeId }: { employeeId: string }) {
  const q = useCompOffClaims({ employee: employeeId, page_size: 10, ordering: '-work_date' })
  const decide = useDecideCompOff()
  const [target, setTarget] = React.useState<CompOffClaim | null>(null)
  const cancel = async (note: string) => {
    if (!target) return
    try { await decide.mutateAsync({ id: target.id, action: 'cancel', note }); toast.success('Claim cancelled'); setTarget(null) } catch (err) { toast.error('Could not cancel', errorMessage(err)) }
  }
  return (
    <Card>
      <CardHeader title="Comp-off claims" />
      {q.isPending ? <div className="p-5"><Skeleton className="h-20" /></div> : !q.data?.results.length ? (
        <EmptyState icon={<Sunrise className="h-7 w-7" />} title="No comp-off claims" description="Claims for weekly offs or holidays you worked appear here." className="py-8" />
      ) : (
        <Table className="rounded-none border-0 border-t">
          <THead><tr><th>Day worked</th><th className="text-right">Credit</th><th>Status</th><th>Use by</th><th /></tr></THead>
          <TBody>
            {q.data.results.map((c) => (
              <tr key={c.id}>
                <td className="whitespace-nowrap">{fmtDate(c.work_date, 'EEE, dd MMM yyyy')}</td>
                <td className="text-right tabular-nums">{c.days}</td>
                <td><StatusBadge status={c.status} />{c.decision_note && <div className="mt-0.5 text-xs italic text-slate-500">“{c.decision_note}”</div>}</td>
                <td className="whitespace-nowrap text-xs text-slate-500">{c.status === 'approved' && c.expires_on ? fmtDate(c.expires_on) : c.status === 'expired' ? `Lapsed ${c.expired_days} day(s)` : '—'}</td>
                <td className="text-right">{c.status === 'pending' && <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setTarget(c)}>Cancel</Button>}</td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      {target && <DecisionModal open onClose={() => setTarget(null)} action="cancel" title="Cancel comp-off claim" loading={decide.isPending} onConfirm={cancel}
        summary={<>{fmtDate(target.work_date, 'EEE, dd MMM yyyy')} · {target.days} day(s)</>} />}
    </Card>
  )
}

export function MyEncashmentsCard({ employeeId }: { employeeId: string }) {
  const q = useEncashments({ employee: employeeId, page_size: 10 })
  const decide = useDecideEncashment()
  const [target, setTarget] = React.useState<LeaveEncashment | null>(null)
  const cancel = async () => {
    if (!target) return
    try { await decide.mutateAsync({ id: target.id, action: 'cancel' }); toast.success('Request cancelled'); setTarget(null) } catch (err) { toast.error('Could not cancel', errorMessage(err)) }
  }
  return (
    <Card>
      <CardHeader title="Leave encashment" />
      {q.isPending ? <div className="p-5"><Skeleton className="h-20" /></div> : !q.data?.results.length ? (
        <EmptyState icon={<Coins className="h-7 w-7" />} title="No encashment requests" className="py-8" />
      ) : (
        <Table className="rounded-none border-0 border-t">
          <THead><tr><th>Leave type</th><th className="text-right">Days</th><th className="text-right">Amount</th><th>Status</th><th /></tr></THead>
          <TBody>
            {q.data.results.map((e) => (
              <tr key={e.id}>
                <td>{e.leave_type_name} <span className="text-xs text-slate-500">· {e.year}</span></td>
                <td className="text-right tabular-nums">{e.days}</td>
                <td className="text-right tabular-nums">{e.amount ? fmtAmount(e.amount) : '—'}</td>
                <td>
                  <StatusBadge status={e.status} />
                  {e.status === 'approved' && <div className="mt-0.5 text-xs text-slate-500">{e.pay_run_label ? `In ${e.pay_run_label} payroll` : 'With your next salary'}</div>}
                  {e.status === 'rejected' && e.decision_note && <div className="mt-0.5 text-xs italic text-slate-500">“{e.decision_note}”</div>}
                </td>
                <td className="text-right">{e.status === 'pending' && <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => setTarget(e)}>Cancel</Button>}</td>
              </tr>
            ))}
          </TBody>
        </Table>
      )}
      {target && <DecisionModal open onClose={() => setTarget(null)} action="cancel" title="Cancel encashment request" loading={decide.isPending} onConfirm={cancel}
        summary={<>{target.leave_type_name} · {target.days} day(s)</>} />}
    </Card>
  )
}
