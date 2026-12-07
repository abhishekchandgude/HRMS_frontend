import { Archive, ArrowLeft, PackageCheck, PackageX, Pencil, SearchX, Trash2, Undo2, UserPlus, Wrench } from 'lucide-react'
import * as React from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'

import { type AssetStatus, useAsset, useAssetHistory, useDeleteAsset, useSaveAsset } from '@/api/assets'
import { errorMessage } from '@/api/client'
import { useCan } from '@/app/guards'
import { Alert, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, PageHeader, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime, todayISO } from '@/lib/utils'

import { EmployeeCell } from '@/features/attendance/components/shared'
import { AssetFormModal } from '../components/AssetFormModal'
import { AssignModal } from '../components/AssignModal'
import { ReturnModal } from '../components/ReturnModal'
import { AssetStatusBadge, CategoryIcon, ConditionText, Muted, OverdueBadge } from '../components/shared'
import { assetStatusLabel, fmtMoney, isOverdue } from '../utils'

type Confirmable = 'retired' | 'lost'

/**
 * One asset: details, current holder, assignment history.
 * Admin/HR can edit, assign, return, change status and delete. Others can open assets that are
 * currently with them (or their team, for managers): the backend 404s anything else.
 */
export function AssetDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isStaff } = useCan()
  const q = useAsset(id)
  const history = useAssetHistory(id)
  const save = useSaveAsset()
  const remove = useDeleteAsset()
  const [editOpen, setEditOpen] = React.useState(false)
  const [assignOpen, setAssignOpen] = React.useState(false)
  const [returnOpen, setReturnOpen] = React.useState(false)
  const [confirmStatus, setConfirmStatus] = React.useState<Confirmable | null>(null)
  const [deleteOpen, setDeleteOpen] = React.useState(false)

  const fallback = isStaff ? '/assets/inventory' : '/assets'
  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate(fallback))
  const back = <button type="button" onClick={goBack} className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3 w-3" /> Back</button>

  if (q.isPending) {
    return (
      <div>
        <Skeleton className="mb-6 h-12 w-72" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]"><Skeleton className="h-72" /><Skeleton className="h-72" /></div>
      </div>
    )
  }
  if (q.isError) {
    return (
      <div>
        <PageHeader title="Asset" breadcrumb={back} />
        <Card>
          <EmptyState icon={<SearchX className="h-8 w-8" />} title="Asset not available"
            description={isStaff ? errorMessage(q.error, 'It may have been deleted.') : 'It may have been returned or reassigned. You can only open assets that are currently with you or your team.'}
            action={<Button variant="secondary" onClick={() => navigate(fallback)}>Go to {isStaff ? 'inventory' : 'my assets'}</Button>} />
        </Card>
      </div>
    )
  }

  const a = q.data
  const ca = a.current_assignment
  const rows = history.data ?? []
  const hasHistory = rows.length > 0
  const today = todayISO()

  const changeStatus = async (status: AssetStatus) => {
    try {
      await save.mutateAsync({ id: a.id, status })
      toast.success('Status updated', `${a.asset_tag} is now ${assetStatusLabel(status).toLowerCase()}.`)
      setConfirmStatus(null)
    } catch (err) {
      toast.error('Could not change status', errorMessage(err))
    }
  }
  const requestStatus = (s: AssetStatus) => (s === 'retired' || s === 'lost' ? setConfirmStatus(s) : changeStatus(s))

  const doDelete = async () => {
    try {
      await remove.mutateAsync(a.id)
      toast.success('Asset deleted', `${a.asset_tag} · ${a.name}`)
      navigate('/assets/inventory', { replace: true })
    } catch (err) {
      toast.error('Could not delete asset', errorMessage(err))
      setDeleteOpen(false)
    }
  }

  const statusActions: { to: AssetStatus; label: string; icon: React.ReactNode; danger?: boolean }[] = [
    { to: 'in_stock' as const, label: 'Back in stock', icon: <PackageCheck className="h-4 w-4" /> },
    { to: 'in_repair' as const, label: 'Send to repair', icon: <Wrench className="h-4 w-4" /> },
    { to: 'retired' as const, label: 'Retire', icon: <Archive className="h-4 w-4" />, danger: true },
    { to: 'lost' as const, label: 'Mark as lost', icon: <PackageX className="h-4 w-4" />, danger: true },
  ].filter((x) => x.to !== a.status)

  return (
    <div>
      <PageHeader breadcrumb={back}
        title={<span className="inline-flex flex-wrap items-center gap-3"><CategoryIcon name={a.category_name} className="h-6 w-6 text-slate-400" />{a.name}<AssetStatusBadge status={a.status} /></span>}
        description={<><span className="font-mono">{a.asset_tag}</span> · {a.category_name}</>}
        actions={isStaff ? <>
          <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
          {a.status === 'in_stock' && <Button onClick={() => setAssignOpen(true)}><UserPlus className="h-4 w-4" /> Assign</Button>}
          {a.status === 'assigned' && ca && <Button onClick={() => setReturnOpen(true)}><Undo2 className="h-4 w-4" /> Return</Button>}
        </> : undefined} />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <DL cols={3} items={[
                { label: 'Asset tag', value: <span className="font-mono">{a.asset_tag}</span> },
                { label: 'Category', value: a.category_name },
                { label: 'Status', value: <AssetStatusBadge status={a.status} /> },
                { label: 'Brand', value: a.brand || <Muted /> },
                { label: 'Model', value: a.model || <Muted /> },
                { label: 'Serial number', value: a.serial_number ? <span className="font-mono">{a.serial_number}</span> : <Muted /> },
                { label: 'Location', value: a.location || <Muted /> },
                { label: 'Purchase date', value: a.purchase_date ? fmtDate(a.purchase_date) : <Muted /> },
                { label: 'Cost', value: fmtMoney(a.cost) ?? <Muted /> },
                { label: 'Warranty until', value: a.warranty_end ? <>{fmtDate(a.warranty_end)}{a.warranty_end < today && <span className="ml-1 text-xs text-slate-500">(expired)</span>}</> : <Muted /> },
                { label: 'Added', value: fmtDateTime(a.created_at) },
                { label: 'Last updated', value: fmtDateTime(a.updated_at) },
              ]} />
              {a.notes && (
                <div className="mt-4 border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-500">Notes</p>
                  <p className="mt-0.5 whitespace-pre-line text-sm text-slate-800">{a.notes}</p>
                </div>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Assignment history" description={isStaff ? 'Everyone who has had this asset.' : 'Assignments of this asset you are allowed to see.'} />
            {history.isPending ? <CardBody><Skeleton className="h-24 w-full" /></CardBody> : history.isError ? (
              <CardBody><Alert kind="error">{errorMessage(history.error)}</Alert></CardBody>
            ) : !hasHistory ? (
              <EmptyState title="Never assigned" description="This asset has not been issued to anyone yet." className="py-8" />
            ) : (
              <Table className="rounded-none border-0">
                <THead><tr><th>Employee</th><th>Assigned</th><th>Return by</th><th>Returned</th><th>Condition (out → in)</th><th>Notes</th></tr></THead>
                <TBody>
                  {rows.map((h) => (
                    <tr key={h.id}>
                      <td><EmployeeCell e={h.employee_detail} /></td>
                      <td className="whitespace-nowrap">{fmtDate(h.assigned_at)}{h.assigned_by_name && <div className="text-xs text-slate-500">by {h.assigned_by_name}</div>}</td>
                      <td className="whitespace-nowrap">{h.expected_return ? <>{fmtDate(h.expected_return)} {isOverdue(h) && <OverdueBadge />}</> : <Muted />}</td>
                      <td className="whitespace-nowrap">{h.returned_at ? <>{fmtDate(h.returned_at)}{h.returned_by_name && <div className="text-xs text-slate-500">by {h.returned_by_name}</div>}</> : <span className="text-xs font-medium text-sky-700">Current</span>}</td>
                      <td className="whitespace-nowrap"><ConditionText condition={h.condition_out} /> <span className="text-slate-400">→</span> <ConditionText condition={h.condition_in} /></td>
                      <td className="max-w-xs text-xs text-slate-600">
                        {h.notes && <p className="line-clamp-2" title={h.notes}>{h.notes}</p>}
                        {h.return_notes && <p className="line-clamp-2 italic" title={h.return_notes}>Return: {h.return_notes}</p>}
                        {!h.notes && !h.return_notes && <Muted />}
                      </td>
                    </tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Current holder" />
            <CardBody>
              {ca ? (
                <div className="space-y-3">
                  <EmployeeCell e={ca.employee_detail} />
                  <DL cols={1} items={[
                    { label: 'Assigned on', value: fmtDate(ca.assigned_at) },
                    { label: 'Expected return', value: ca.expected_return ? <span className={isOverdue(ca) ? 'font-medium text-rose-700' : ''}>{fmtDate(ca.expected_return)} {isOverdue(ca) && <OverdueBadge />}</span> : <Muted>Open-ended</Muted> },
                    { label: 'Condition at handover', value: <ConditionText condition={ca.condition_out} /> },
                  ]} />
                  {isStaff && <Button variant="secondary" className="w-full" onClick={() => setReturnOpen(true)}><Undo2 className="h-4 w-4" /> Record return</Button>}
                </div>
              ) : (
                <div className="space-y-3 text-sm text-slate-500">
                  <p>Not assigned to anyone.</p>
                  {isStaff && (a.status === 'in_stock'
                    ? <Button className="w-full" onClick={() => setAssignOpen(true)}><UserPlus className="h-4 w-4" /> Assign to an employee</Button>
                    : <p className="text-xs">Only in-stock assets can be assigned. Move it back in stock first.</p>)}
                </div>
              )}
            </CardBody>
          </Card>

          {isStaff && (
            <Card>
              <CardHeader title="Status" description="Track repairs, retirement and losses." />
              <CardBody className="space-y-2">
                {a.status === 'assigned' ? (
                  <p className="text-sm text-slate-500">Return the asset before changing its status.</p>
                ) : statusActions.map((s) => (
                  <Button key={s.to} variant="secondary" className={s.danger ? 'w-full justify-start text-rose-700' : 'w-full justify-start'}
                    onClick={() => requestStatus(s.to)} loading={save.isPending && save.variables?.status === s.to && !confirmStatus}>
                    {s.icon} {s.label}
                  </Button>
                ))}
              </CardBody>
            </Card>
          )}

          {isStaff && (
            <Card>
              <CardHeader title="Delete asset" />
              <CardBody className="space-y-3">
                <p className="text-xs text-slate-500">{hasHistory ? 'This asset has assignment history, so it can’t be deleted. Retire it instead.' : 'Remove an asset added by mistake. This can’t be undone.'}</p>
                <Button variant="danger" size="sm" disabled={hasHistory || history.isPending} onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      {editOpen && <AssetFormModal asset={a} onClose={() => setEditOpen(false)} />}
      {assignOpen && <AssignModal asset={a} onClose={() => setAssignOpen(false)} />}
      {returnOpen && ca && <ReturnModal asset={a} holder={ca.employee_detail.full_name} assignedAt={ca.assigned_at} onClose={() => setReturnOpen(false)} />}
      <ConfirmDialog open={!!confirmStatus} onClose={() => setConfirmStatus(null)} danger loading={save.isPending}
        onConfirm={() => confirmStatus && changeStatus(confirmStatus)}
        title={confirmStatus === 'lost' ? 'Mark asset as lost' : 'Retire asset'}
        confirmLabel={confirmStatus === 'lost' ? 'Mark as lost' : 'Retire'}
        description={`${a.asset_tag} · ${a.name} will be ${confirmStatus === 'lost' ? 'marked as lost' : 'retired'} and can't be assigned until it is moved back in stock.`} />
      <ConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={doDelete} danger loading={remove.isPending}
        title="Delete asset" confirmLabel="Delete"
        description={`Permanently delete ${a.asset_tag} · ${a.name}? This can't be undone.`} />
    </div>
  )
}
