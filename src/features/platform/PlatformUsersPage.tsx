import { Users } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { errorMessage } from '@/api/client'
import { type PlatformUser, usePlatformUsers, useUpdatePlatformUser } from '@/api/platform'
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, PageHeader, PageLoader, Pagination, SearchInput, Select, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate, fmtRelative, roleLabel, STATUS_COLORS } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

export default function PlatformUsersPage() {
  const myId = useAuthStore((s) => s.user?.id)
  const [search, setSearch] = React.useState('')
  const [q, setQ] = React.useState('')
  const [active, setActive] = React.useState('')
  const [superOnly, setSuperOnly] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [confirm, setConfirm] = React.useState<PlatformUser | null>(null)
  React.useEffect(() => {
    const t = setTimeout(() => { setQ(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])
  const { data, isPending, isError, error } = usePlatformUsers({ page, search: q || undefined, is_active: active || undefined, is_superuser: superOnly || undefined })
  const update = useUpdatePlatformUser()

  const toggle = async () => {
    if (!confirm) return
    try {
      await update.mutateAsync({ id: confirm.id, is_active: !confirm.is_active })
      toast.success(confirm.is_active ? 'Account disabled' : 'Account enabled', confirm.email)
      setConfirm(null)
    } catch (err) {
      toast.error('Could not update the account', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader title="Users" description="Every login on the platform and the companies it belongs to." />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name or email…" className="w-72" />
        <Select value={active} onChange={(e) => { setActive(e.target.value); setPage(1) }} className="w-40" aria-label="Account status">
          <option value="">Enabled & disabled</option>
          <option value="true">Enabled</option>
          <option value="false">Disabled</option>
        </Select>
        <Select value={superOnly} onChange={(e) => { setSuperOnly(e.target.value); setPage(1) }} className="w-40" aria-label="Type">
          <option value="">All users</option>
          <option value="true">Super-admins</option>
        </Select>
      </div>

      {isPending ? <PageLoader /> : isError ? <EmptyState title="Could not load users" description={errorMessage(error)} /> : data.results.length === 0 ? (
        <Card><EmptyState icon={<Users className="h-10 w-10" />} title="No users found" /></Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>User</th><th>Companies</th><th>Account</th><th>Last sign-in</th><th>Joined</th><th className="text-right">Actions</th></tr></THead>
            <TBody>
              {data.results.map((u) => {
                const self = u.id === myId
                return (
                  <tr key={u.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Avatar name={u.full_name} size="sm" />
                        <div>
                          <p className="font-medium">
                            {u.full_name}
                            {self && <span className="ml-1 text-xs text-slate-400">(you)</span>}
                            {u.is_superuser && <Badge color="bg-violet-100 text-violet-800" className="ml-2">Super-admin</Badge>}
                          </p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td>
                      {u.companies.length === 0 ? <span className="text-slate-400">—</span> : (
                        <div className="flex flex-wrap gap-1">
                          {u.companies.map((c) => (
                            <Link key={c.tenant_id} to={`/platform/companies/${c.tenant_id}`} title={c.is_active ? undefined : 'Access removed'}>
                              <Badge color={c.is_active ? STATUS_COLORS[c.role] : 'bg-slate-100 text-slate-400 line-through'} className="hover:ring-1 hover:ring-primary-300">
                                {c.name} · <span className="ml-0.5">{roleLabel(c.role)}</span>
                              </Badge>
                            </Link>
                          ))}
                        </div>
                      )}
                    </td>
                    <td><Badge color={u.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}>{u.is_active ? 'Enabled' : 'Disabled'}</Badge></td>
                    <td className="text-slate-500">{u.last_login ? fmtRelative(u.last_login) : 'Never'}</td>
                    <td className="text-slate-500">{fmtDate(u.date_joined)}</td>
                    <td className="text-right">
                      {!self && (
                        <Button size="sm" variant={u.is_active ? 'ghost' : 'secondary'} className={cn(u.is_active && 'text-rose-600 hover:bg-rose-50')} onClick={() => setConfirm(u)}>
                          {u.is_active ? 'Disable' : 'Enable'}
                        </Button>
                      )}
                    </td>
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
        onConfirm={toggle}
        loading={update.isPending}
        danger={confirm?.is_active}
        title={confirm?.is_active ? `Disable ${confirm.email}?` : `Enable ${confirm?.email}?`}
        description={confirm?.is_active ? 'They are signed out everywhere and cannot sign in to any company until enabled again.' : 'They can sign in again to the companies where they still have access.'}
        confirmLabel={confirm?.is_active ? 'Disable' : 'Enable'}
      />
    </div>
  )
}
