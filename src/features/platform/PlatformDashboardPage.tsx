import { Building2, Clock, ShieldCheck, UserCheck, Users } from 'lucide-react'
import { Link, useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type Company, type CompanyStatus, usePlatformStats } from '@/api/platform'
import { Card, CardBody, CardHeader, EmptyState, PageHeader, PageLoader, Stat, Table, TBody, THead } from '@/components/ui'
import { fmtDate, fmtRelative } from '@/lib/utils'

import { COMPANY_STATUS, CompanyStatusBadge, PlanBadge, ReviewButtons } from './components'

export default function PlatformDashboardPage() {
  const { data, isPending, isError, error } = usePlatformStats()
  const navigate = useNavigate()
  if (isPending) return <PageLoader />
  if (isError) return <EmptyState title="Could not load the platform overview" description={errorMessage(error)} />
  const c = data.companies

  return (
    <div className="space-y-6">
      <PageHeader title="Platform overview" description="Every company on this HRMS, and the ones waiting for your approval." />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/platform/approvals">
          <Stat label="Waiting for approval" value={c.pending} hint={c.pending ? 'Review new signups' : 'Nothing to review'} icon={<Clock className="h-5 w-5" />} className={c.pending ? 'h-full border-amber-300 hover:border-amber-400' : 'h-full hover:border-primary-300'} />
        </Link>
        <Link to="/platform/companies">
          <Stat label="Companies" value={c.total} hint={`${c.active + c.trial} can sign in · ${data.signups_30d} new in 30 days`} icon={<Building2 className="h-5 w-5" />} className="h-full hover:border-primary-300" />
        </Link>
        <Link to="/platform/users">
          <Stat label="Users" value={data.users.total} hint={`${data.users.active} active · ${data.users.super_admins} super-admin${data.users.super_admins === 1 ? '' : 's'}`} icon={<Users className="h-5 w-5" />} className="h-full hover:border-primary-300" />
        </Link>
        <Stat label="Employees" value={data.employees} hint="Across all companies, excluding exited" icon={<UserCheck className="h-5 w-5" />} />
      </div>

      <Card>
        <CardHeader
          title="Waiting for approval"
          description="Self-service signups cannot sign in until you approve them."
          action={c.pending > data.pending.length ? <Link to="/platform/approvals" className="text-sm text-primary-600 hover:underline">View all {c.pending}</Link> : undefined}
        />
        {data.pending.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="h-10 w-10" />} title="All caught up" description="New company signups will appear here." />
        ) : (
          <div className="divide-y divide-slate-100">
            {data.pending.map((co) => <PendingRow key={co.id} company={co} onOpen={() => navigate(`/platform/companies/${co.id}`)} />)}
          </div>
        )}
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Newest companies" action={<Link to="/platform/companies" className="text-sm text-primary-600 hover:underline">All companies</Link>} />
          <Table className="rounded-none border-0">
            <THead><tr><th>Company</th><th>Status</th><th>Plan</th><th className="text-right">Employees</th><th>Created</th></tr></THead>
            <TBody>
              {data.recent.map((co) => (
                <tr key={co.id} className="cursor-pointer" onClick={() => navigate(`/platform/companies/${co.id}`)}>
                  <td><p className="font-medium">{co.name}</p><p className="text-xs text-slate-500">{co.admins[0]?.email ?? co.contact_email}</p></td>
                  <td><CompanyStatusBadge status={co.status} /></td>
                  <td><PlanBadge plan={co.plan} /></td>
                  <td className="text-right tabular-nums">{co.employee_count}</td>
                  <td className="text-slate-500">{fmtDate(co.created_at)}</td>
                </tr>
              ))}
            </TBody>
          </Table>
        </Card>

        <Card>
          <CardHeader title="Companies by status" />
          <CardBody className="space-y-2">
            {(Object.keys(COMPANY_STATUS) as CompanyStatus[]).map((s) => (
              <Link key={s} to={`/platform/companies?status=${s}`} className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-slate-50">
                <CompanyStatusBadge status={s} />
                <span className="text-sm font-semibold tabular-nums">{c[s]}</span>
              </Link>
            ))}
          </CardBody>
        </Card>
      </div>
    </div>
  )
}

function PendingRow({ company, onOpen }: { company: Company; onOpen: () => void }) {
  const admin = company.admins[0]
  return (
    <div className="flex flex-wrap items-center gap-4 px-5 py-3">
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <p className="font-medium text-slate-900 hover:text-primary-700">{company.name}</p>
        <p className="text-xs text-slate-500">
          {admin ? `${admin.full_name} · ${admin.email}` : company.contact_email} · {company.country} · signed up {fmtRelative(company.created_at)}
        </p>
      </button>
      <ReviewButtons company={company} />
    </div>
  )
}
