import { Check, UserPlus, X } from 'lucide-react'
import * as React from 'react'

import { errorMessage } from '@/api/client'
import { useDecideJoinRequest, useJoinRequests } from '@/api/settings'
import type { JoinRequest } from '@/api/types'
import { useCan } from '@/app/guards'
import { Alert, Avatar, Badge, Button, Card, EmptyState, FormField, Modal, PageLoader, Pagination, Select, StatusBadge, Table, TBody, Textarea, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtRelative, roleLabel, STATUS_COLORS } from '@/lib/utils'

const ROLES = [
  { value: 'employee', label: 'Employee' },
  { value: 'manager', label: 'Manager' },
  { value: 'hr', label: 'HR' },
  { value: 'admin', label: 'Admin' },
] as const

type Decision = { request: JoinRequest; decision: 'approve' | 'reject' }

export function JoinRequestsTab() {
  const [status, setStatus] = React.useState('pending')
  const [page, setPage] = React.useState(1)
  const [deciding, setDeciding] = React.useState<Decision | null>(null)
  const { data, isPending, isError, error } = useJoinRequests({ page, status: status || undefined })

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-slate-500">People who signed up and chose this company. Approve them with a role, or reject the request. They are emailed either way.</p>
        <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1) }} className="w-40" aria-label="Status">
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="">All</option>
        </Select>
      </div>
      {isPending ? (
        <PageLoader />
      ) : isError ? (
        <EmptyState title="Could not load join requests" description={errorMessage(error)} />
      ) : data.results.length === 0 ? (
        <Card><EmptyState icon={<UserPlus className="h-10 w-10" />} title={status === 'pending' ? 'No pending requests' : 'No requests found'} description="When someone signs up and picks this company, their request appears here." /></Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Person</th><th>Requested</th><th>Status</th><th>Decision</th><th className="text-right">Actions</th></tr></THead>
            <TBody>
              {data.results.map((jr) => (
                <tr key={jr.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar name={jr.full_name} size="sm" />
                      <div><p className="font-medium">{jr.full_name}</p><p className="text-xs text-slate-500">{jr.email}</p></div>
                    </div>
                  </td>
                  <td className="text-slate-600">{fmtRelative(jr.created_at)}</td>
                  <td><StatusBadge status={jr.status} /></td>
                  <td className="text-slate-600">
                    {jr.status === 'pending' ? <span className="text-slate-400">—</span> : (
                      <>
                        {jr.role && <Badge color={STATUS_COLORS[jr.role]}>{roleLabel(jr.role)}</Badge>}
                        <p className="text-xs text-slate-400">{jr.decided_by_name ?? ''}{jr.decided_at ? ` · ${fmtRelative(jr.decided_at)}` : ''}</p>
                        {jr.note && <p className="text-xs text-slate-500">{jr.note}</p>}
                      </>
                    )}
                  </td>
                  <td className="text-right">
                    {jr.status === 'pending' && (
                      <div className="inline-flex gap-1">
                        <Button size="sm" onClick={() => setDeciding({ request: jr, decision: 'approve' })}><Check className="h-4 w-4" /> Approve</Button>
                        <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setDeciding({ request: jr, decision: 'reject' })}><X className="h-4 w-4" /> Reject</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={25} count={data.count} onPage={setPage} />
        </>
      )}
      <DecisionModal value={deciding} onClose={() => setDeciding(null)} />
    </div>
  )
}

function DecisionModal({ value, onClose }: { value: Decision | null; onClose: () => void }) {
  const { isAdmin } = useCan()
  const decide = useDecideJoinRequest()
  const [role, setRole] = React.useState('employee')
  const [note, setNote] = React.useState('')
  React.useEffect(() => { if (value) { setRole('employee'); setNote(''); decide.reset() } }, [value]) // reset only when a new request is opened

  if (!value) return null
  const { request, decision } = value
  const approving = decision === 'approve'

  const submit = async () => {
    try {
      await decide.mutateAsync({ id: request.id, decision, note, ...(approving ? { role } : {}) })
      toast.success(approving ? `${request.full_name} can now sign in` : 'Request rejected')
      onClose()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <Modal open onClose={onClose} size="sm"
      title={approving ? `Approve ${request.full_name}?` : `Reject ${request.full_name}?`}
      description={approving ? 'They get access to this company with the role you choose, and an employee record is created for them.' : 'They will not get access to this company.'}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant={approving ? undefined : 'danger'} onClick={submit} loading={decide.isPending}>{approving ? 'Approve' : 'Reject'}</Button></>}>
      <div className="space-y-4">
        {decide.isError && <Alert kind="error">{errorMessage(decide.error)}</Alert>}
        {approving && (
          <FormField label="Role" required>
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              {ROLES.filter((r) => isAdmin || r.value !== 'admin').map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </Select>
          </FormField>
        )}
        <FormField label="Note (optional)" hint="Included in the email to them.">
          <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} />
        </FormField>
      </div>
    </Modal>
  )
}
