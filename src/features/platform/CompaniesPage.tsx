import { Building2, Plus } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useSearchParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type CompanyStatus, useCompanies } from '@/api/platform'
import { Button, Card, EmptyState, PageHeader, PageLoader, Pagination, SearchInput, Select, Table, TBody, THead } from '@/components/ui'
import { fmtDate, fmtRelative } from '@/lib/utils'

import { COMPANY_STATUS, CompanyStatusBadge, CreateCompanyModal, PLANS, PlanBadge, ReviewButtons } from './components'

/* `approvals` shows only companies waiting for a decision, oldest first. */
export default function CompaniesPage({ approvals = false }: { approvals?: boolean }) {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = approvals ? 'pending' : params.get('status') ?? ''
  const [plan, setPlan] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [q, setQ] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [creating, setCreating] = React.useState(false)
  React.useEffect(() => {
    const t = setTimeout(() => { setQ(search); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [search])

  const { data, isPending, isError, error } = useCompanies({
    page,
    search: q || undefined,
    status: status || undefined,
    plan: plan || undefined,
    ordering: approvals ? 'created_at' : '-created_at',
  })

  const setStatus = (s: string) => {
    setPage(1)
    setParams(s ? { status: s } : {}, { replace: true })
  }

  return (
    <div>
      <PageHeader
        title={approvals ? 'Approvals' : 'Companies'}
        description={approvals ? 'New companies that signed up and are waiting for you. They cannot sign in until approved.' : 'Every organisation on the platform.'}
        actions={!approvals && <Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New company</Button>}
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={search} onChange={setSearch} placeholder="Search name, slug or email…" className="w-72" />
        {!approvals && (
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-44" aria-label="Status">
            <option value="">All statuses</option>
            {(Object.keys(COMPANY_STATUS) as CompanyStatus[]).map((s) => <option key={s} value={s}>{COMPANY_STATUS[s].label}</option>)}
          </Select>
        )}
        <Select value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1) }} className="w-36" aria-label="Plan">
          <option value="">All plans</option>
          {PLANS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
        </Select>
      </div>

      {isPending ? (
        <PageLoader />
      ) : isError ? (
        <EmptyState title="Could not load companies" description={errorMessage(error)} />
      ) : data.results.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Building2 className="h-10 w-10" />}
            title={approvals ? 'Nothing waiting for approval' : 'No companies found'}
            description={approvals ? 'New signups will appear here.' : 'Try another search or filter.'}
          />
        </Card>
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th>Company</th>
                <th>Admin</th>
                <th>Status</th>
                <th>Plan</th>
                <th className="text-right">Employees</th>
                <th className="text-right">Logins</th>
                <th>{approvals ? 'Signed up' : 'Created'}</th>
                <th className="text-right">Actions</th>
              </tr>
            </THead>
            <TBody>
              {data.results.map((c) => (
                <tr key={c.id} className="cursor-pointer" onClick={() => navigate(`/platform/companies/${c.id}`)}>
                  <td>
                    <p className="font-medium text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.slug} · {c.country}</p>
                  </td>
                  <td>
                    {c.admins.length ? (
                      <>
                        <p>{c.admins[0].full_name}</p>
                        <p className="text-xs text-slate-500">{c.admins[0].email}{c.admins.length > 1 && ` +${c.admins.length - 1}`}</p>
                      </>
                    ) : <span className="text-slate-400">No active admin</span>}
                  </td>
                  <td><CompanyStatusBadge status={c.status} /></td>
                  <td><PlanBadge plan={c.plan} /></td>
                  <td className="text-right tabular-nums">
                    {c.employee_count}<span className="text-slate-400"> / {c.max_employees}</span>
                  </td>
                  <td className="text-right tabular-nums">{c.member_count}</td>
                  <td className="text-slate-500" title={fmtDate(c.created_at)}>{approvals ? fmtRelative(c.created_at) : fmtDate(c.created_at)}</td>
                  <td><ReviewButtons company={c} /></td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={25} count={data.count} onPage={setPage} />
        </>
      )}

      <CreateCompanyModal open={creating} onClose={() => setCreating(false)} onCreated={(c) => { setCreating(false); navigate(`/platform/companies/${c.id}`) }} />
    </div>
  )
}
