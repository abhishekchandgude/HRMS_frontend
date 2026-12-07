import { Package, PackagePlus } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'

import { type AssetAssignment, useAssetRequests, useMyAssignments } from '@/api/assets'
import { errorMessage } from '@/api/client'
import { Alert, Button, Card, CardHeader, DL, EmptyState, Skeleton, Table, TBody, THead } from '@/components/ui'
import { fmtDate } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { RequestAssetModal } from '../components/RequestAssetModal'
import { AssetCell, AssetsShell, CategoryIcon, ConditionText, Muted, OverdueBadge } from '../components/shared'
import { isOverdue } from '../utils'

/** Everyone: assets currently issued to me and the ones I have handed back. */
export function MyAssetsPage() {
  const employeeId = useAuthStore((s) => s.employeeId)
  const mine = useMyAssignments()
  const pending = useAssetRequests({ status: 'pending', employee: employeeId, page_size: 1 }, !!employeeId)
  const [requestOpen, setRequestOpen] = React.useState(false)

  const current = (mine.data ?? []).filter((a) => a.is_open)
  const past = (mine.data ?? []).filter((a) => !a.is_open)
  const pendingCount = pending.data?.count ?? 0
  const requestButton = <Button onClick={() => setRequestOpen(true)}><PackagePlus className="h-4 w-4" /> Request an asset</Button>

  return (
    <AssetsShell description="Equipment issued to you, and everything you have handed back." actions={employeeId ? requestButton : undefined}>
      {!employeeId ? (
        <Card><EmptyState icon={<Package className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so no assets can be issued to you." /></Card>
      ) : (
        <>
          {pendingCount > 0 && (
            <Alert kind="info" className="mb-4">
              You have {pendingCount} pending asset request{pendingCount === 1 ? '' : 's'}. <Link to="/assets/my-requests" className="font-medium underline">Track {pendingCount === 1 ? 'it' : 'them'}</Link>
            </Alert>
          )}

          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-slate-900">Currently with you{mine.data ? <span className="ml-2 text-sm font-normal text-slate-500">{current.length}</span> : null}</h2>
          </div>
          {mine.isPending ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-56" />)}</div>
          ) : mine.isError ? (
            <Alert kind="error">{errorMessage(mine.error)}</Alert>
          ) : !current.length ? (
            <Card>
              <EmptyState icon={<Package className="h-8 w-8" />} title="No assets assigned to you"
                description="When HR issues you a laptop, phone or other equipment, it shows up here. Need something? Raise a request."
                action={requestButton} />
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{current.map((a) => <HeldAssetCard key={a.id} a={a} />)}</div>
          )}

          <Card className="mt-6">
            <CardHeader title="Returned" description="Assets you have handed back." />
            {mine.isPending ? <div className="p-5"><Skeleton className="h-24 w-full" /></div> : !past.length ? (
              <EmptyState title="Nothing returned yet" description="Assets you hand back to HR will be listed here." className="py-8" />
            ) : (
              <Table className="rounded-none border-0">
                <THead><tr><th>Asset</th><th>Assigned</th><th>Returned</th><th>Condition (out → in)</th><th>Return notes</th></tr></THead>
                <TBody>
                  {past.map((a) => (
                    <tr key={a.id}>
                      <td><AssetCell a={a.asset_detail} /></td>
                      <td className="whitespace-nowrap">{fmtDate(a.assigned_at)}</td>
                      <td className="whitespace-nowrap">{fmtDate(a.returned_at)}{a.returned_by_name && <div className="text-xs text-slate-500">to {a.returned_by_name}</div>}</td>
                      <td className="whitespace-nowrap"><ConditionText condition={a.condition_out} /> <span className="text-slate-400">→</span> <ConditionText condition={a.condition_in} /></td>
                      <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={a.return_notes}>{a.return_notes || <Muted />}</p></td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </>
      )}
      {requestOpen && <RequestAssetModal onClose={() => setRequestOpen(false)} />}
    </AssetsShell>
  )
}

function HeldAssetCard({ a }: { a: AssetAssignment }) {
  const d = a.asset_detail
  const overdue = isOverdue(a)
  const brandModel = [d.brand, d.model].filter(Boolean).join(' ')
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start gap-3">
        <div className="rounded-lg bg-primary-50 p-2.5 text-primary-600"><CategoryIcon name={d.category_name} className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium text-slate-900" title={d.name}>{d.name}</p>
          <p className="truncate text-xs text-slate-500"><span className="font-mono">{d.asset_tag}</span> · {d.category_name}</p>
        </div>
        {overdue && <OverdueBadge />}
      </div>
      <div className="mt-4">
        <DL items={[
          { label: 'Brand / model', value: brandModel || <Muted /> },
          { label: 'Serial number', value: d.serial_number ? <span className="font-mono text-xs">{d.serial_number}</span> : <Muted /> },
          { label: 'With you since', value: fmtDate(a.assigned_at) },
          { label: 'Return by', value: a.expected_return ? <span className={overdue ? 'font-medium text-rose-700' : ''}>{fmtDate(a.expected_return)}</span> : <Muted>No date set</Muted> },
          { label: 'Condition at handover', value: <ConditionText condition={a.condition_out} /> },
          { label: 'Issued by', value: a.assigned_by_name ?? <Muted /> },
        ]} />
      </div>
      {a.notes && <p className="mt-3 whitespace-pre-line rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">{a.notes}</p>}
      <div className="mt-auto pt-3 text-right">
        <Link to={`/assets/items/${d.id}`} className="text-xs font-medium text-primary-600 hover:underline">View details</Link>
      </div>
    </Card>
  )
}
