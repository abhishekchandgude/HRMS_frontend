import { Users } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { errorMessage } from '@/api/client'
import { useMembers, useUpdateMember } from '@/api/settings'
import type { Member } from '@/api/types'
import { useCan } from '@/app/guards'
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, PageLoader, Pagination, SearchInput, Select, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtRelative, roleLabel, STATUS_COLORS } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

const ROLES: { value: Member['role']; label: string; hint: string }[] = [
  { value: 'admin', label: 'Admin', hint: 'Everything, including settings and billing' },
  { value: 'hr', label: 'HR', hint: 'People, attendance, leave policies, reports' },
  { value: 'manager', label: 'Manager', hint: 'Own team, approvals' },
  { value: 'employee', label: 'Employee', hint: 'Own profile, attendance and leave' },
]

export function MembersTab() {
  const { isAdmin } = useCan()
  const myId = useAuthStore((s) => s.user?.id)
  const [search, setSearch] = React.useState('')
  const [role, setRole] = React.useState('')
  const [active, setActive] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [q, setQ] = React.useState('')
  React.useEffect(() => {
    const t = setTimeout(() => { setQ(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])
  const { data, isPending, isError, error } = useMembers({ page, search: q || undefined, role: role || undefined, is_active: active || undefined })
  const update = useUpdateMember()
  const [confirm, setConfirm] = React.useState<Member | null>(null)

  const changeRole = async (m: Member, r: string) => {
    try {
      await update.mutateAsync({ id: m.id, role: r })
      toast.success(`${m.full_name} is now ${ROLES.find((x) => x.value === r)?.label}`)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }
  const toggleActive = async () => {
    if (!confirm) return
    try {
      await update.mutateAsync({ id: confirm.id, is_active: !confirm.is_active })
      toast.success(confirm.is_active ? 'Access removed' : 'Access restored')
      setConfirm(null)
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name or email…" className="w-64" />
        <Select value={role} onChange={(e) => { setRole(e.target.value); setPage(1) }} className="w-36" aria-label="Role">
          <option value="">All roles</option>
          {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </Select>
        <Select value={active} onChange={(e) => { setActive(e.target.value); setPage(1) }} className="w-36" aria-label="Status">
          <option value="">Active & inactive</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </Select>
        <Link to="/settings/invitations" className="ml-auto"><Button>Invite user</Button></Link>
      </div>
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        {ROLES.map((r) => (
          <div key={r.value} className="rounded-md border border-slate-200 bg-white px-3 py-2">
            <Badge color={STATUS_COLORS[r.value]}>{r.label}</Badge>
            <p className="mt-1 text-xs text-slate-500">{r.hint}</p>
          </div>
        ))}
      </div>
      {isPending ? (
        <PageLoader />
      ) : isError ? (
        <EmptyState title="Could not load users" description={errorMessage(error)} />
      ) : data.results.length === 0 ? (
        <Card><EmptyState icon={<Users className="h-10 w-10" />} title="No users found" /></Card>
      ) : (
        <>
          <Table>
            <THead>
              <tr><th>User</th><th>Role</th><th>Status</th><th>Last active</th><th>Employee</th>{isAdmin && <th className="text-right">Actions</th>}</tr>
            </THead>
            <TBody>
              {data.results.map((m) => {
                const self = m.user_id === myId
                return (
                  <tr key={m.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={m.full_name} size="sm" />
                        <div>
                          <p className="font-medium">{m.full_name}{self && <span className="ml-1 text-xs text-slate-400">(you)</span>}</p>
                          <p className="text-xs text-slate-500">{m.email}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      {isAdmin && !self ? (
                        <Select value={m.role} onChange={(e) => changeRole(m, e.target.value)} className="w-32 h-8" aria-label={`Role for ${m.full_name}`} disabled={!m.is_active}>
                          {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                        </Select>
                      ) : (
                        <Badge color={STATUS_COLORS[m.role]}>{roleLabel(m.role)}</Badge>
                      )}
                    </td>
                    <td><Badge color={m.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}>{m.is_active ? 'Active' : 'Inactive'}</Badge></td>
                    <td className="text-slate-500">{m.last_used_at ? fmtRelative(m.last_used_at) : 'Never'}</td>
                    <td>{m.employee_id ? <Link to={`/employees/${m.employee_id}`} className="text-primary-600 hover:underline">View profile</Link> : <span className="text-slate-400">—</span>}</td>
                    {isAdmin && (
                      <td className="text-right">
                        {!self && (
                          <Button size="sm" variant={m.is_active ? 'ghost' : 'secondary'} className={m.is_active ? 'text-rose-600 hover:bg-rose-50' : ''} onClick={() => setConfirm(m)}>
                            {m.is_active ? 'Deactivate' : 'Reactivate'}
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={25} count={data.count} onPage={setPage} />
        </>
      )}
      <ConfirmDialog
        open={!!confirm}
        onClose={() => setConfirm(null)}
        onConfirm={toggleActive}
        loading={update.isPending}
        danger={confirm?.is_active}
        title={confirm?.is_active ? `Remove ${confirm.full_name}'s access?` : `Restore ${confirm?.full_name}'s access?`}
        description={confirm?.is_active ? 'They will be signed out and can no longer open this organisation. Their employee record and history are kept.' : 'They will be able to sign in to this organisation again with their existing role.'}
        confirmLabel={confirm?.is_active ? 'Deactivate' : 'Reactivate'}
      />
    </div>
  )
}
