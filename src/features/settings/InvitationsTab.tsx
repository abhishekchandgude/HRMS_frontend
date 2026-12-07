import { zodResolver } from '@hookform/resolvers/zod'
import { Mail, RefreshCw, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { errorMessage, fieldErrors } from '@/api/client'
import { useCreateInvitation, useDeleteInvitation, useInvitations, useResendInvitation } from '@/api/settings'
import type { Invitation } from '@/api/types'
import { Alert, Badge, Button, Card, ConfirmDialog, EmptyState, FormField, Input, Modal, PageLoader, Pagination, Select, StatusBadge, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtRelative, roleLabel, STATUS_COLORS } from '@/lib/utils'

const schema = z.object({
  email: z.email('Enter a valid email'),
  role: z.enum(['admin', 'hr', 'manager', 'employee']),
})
type Form = z.infer<typeof schema>

export function InvitationsTab() {
  const [page, setPage] = React.useState(1)
  const [open, setOpen] = React.useState(false)
  const [toDelete, setToDelete] = React.useState<Invitation | null>(null)
  const { data, isPending, isError, error } = useInvitations(page)
  const resend = useResendInvitation()
  const remove = useDeleteInvitation()

  const onResend = async (inv: Invitation) => {
    try {
      await resend.mutateAsync(inv.id)
      toast.success(`Invitation re-sent to ${inv.email}`)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }
  const onDelete = async () => {
    if (!toDelete) return
    try {
      await remove.mutateAsync(toDelete.id)
      toast.success('Invitation revoked')
      setToDelete(null)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-slate-500">Invite colleagues by email. They choose a password and are linked to an employee record automatically.</p>
        <Button onClick={() => setOpen(true)}><Mail className="h-4 w-4" /> Invite user</Button>
      </div>
      {isPending ? (
        <PageLoader />
      ) : isError ? (
        <EmptyState title="Could not load invitations" description={errorMessage(error)} />
      ) : data.results.length === 0 ? (
        <Card><EmptyState icon={<Mail className="h-10 w-10" />} title="No invitations yet" description="Invite your team so they can check in, apply for leave and see their profile." action={<Button onClick={() => setOpen(true)}>Invite user</Button>} /></Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Email</th><th>Role</th><th>Status</th><th>Invited by</th><th>Expires</th><th className="text-right">Actions</th></tr></THead>
            <TBody>
              {data.results.map((inv) => (
                <tr key={inv.id}>
                  <td className="font-medium">{inv.email}</td>
                  <td><Badge color={STATUS_COLORS[inv.role]}>{roleLabel(inv.role)}</Badge></td>
                  <td><StatusBadge status={inv.status} /></td>
                  <td className="text-slate-600">{inv.invited_by_name ?? '—'}<p className="text-xs text-slate-400">{fmtRelative(inv.created_at)}</p></td>
                  <td className="text-slate-600">{inv.accepted_at ? `Accepted ${fmtDate(inv.accepted_at)}` : fmtDate(inv.expires_at)}</td>
                  <td className="text-right">
                    {inv.status !== 'accepted' && (
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" onClick={() => onResend(inv)} loading={resend.isPending && resend.variables === inv.id} aria-label="Resend"><RefreshCw className="h-4 w-4" /> Resend</Button>
                        <Button size="sm" variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setToDelete(inv)} aria-label="Revoke"><Trash2 className="h-4 w-4" /></Button>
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
      <InviteModal open={open} onClose={() => setOpen(false)} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={onDelete} loading={remove.isPending} danger title="Revoke this invitation?" description={`${toDelete?.email} will no longer be able to join using this link.`} confirmLabel="Revoke" />
    </div>
  )
}

export function InviteModal({ open, onClose, employeeId, defaultEmail }: { open: boolean; onClose: () => void; employeeId?: string; defaultEmail?: string }) {
  const create = useCreateInvitation()
  const { register, handleSubmit, reset, setError, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { email: defaultEmail ?? '', role: 'employee' },
  })
  React.useEffect(() => { if (open) reset({ email: defaultEmail ?? '', role: 'employee' }) }, [open, defaultEmail, reset])

  const onSubmit = async (v: Form) => {
    try {
      await create.mutateAsync({ ...v, employee: employeeId })
      toast.success(`Invitation sent to ${v.email}`)
      onClose()
    } catch (err) {
      const fe = fieldErrors(err)
      for (const [k, msg] of Object.entries(fe)) setError(k as keyof Form, { message: msg })
      if (!Object.keys(fe).length) toast.error(errorMessage(err))
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Invite a user" description="They will receive an email with a link to join this organisation." size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={handleSubmit(onSubmit)} loading={create.isPending}>Send invitation</Button></>}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {create.isError && !Object.keys(fieldErrors(create.error)).length && <Alert kind="error">{errorMessage(create.error)}</Alert>}
        <FormField label="Email" error={errors.email?.message} required><Input type="email" autoFocus {...register('email')} /></FormField>
        <FormField label="Role" error={errors.role?.message} required>
          <Select {...register('role')}>
            <option value="employee">Employee</option>
            <option value="manager">Manager</option>
            <option value="hr">HR</option>
            <option value="admin">Admin</option>
          </Select>
        </FormField>
      </form>
    </Modal>
  )
}
