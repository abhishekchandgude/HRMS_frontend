import { ArrowLeft, Banknote, CheckCircle2, FileX2, Pencil, Plus, Receipt, Send, Trash2, XCircle } from 'lucide-react'
import * as React from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { type ExpenseItem, useCategoryOptions, useClaim, useClaimAction, useDeleteClaim, useDeleteItem } from '@/api/expenses'
import { Alert, Avatar, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, PageHeader, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { ClaimFormModal } from './components/ClaimFormModal'
import { ClaimDecisionDialog, type DecisionTarget, ReimburseDialog } from './components/DecisionDialogs'
import { ItemFormModal } from './components/ItemFormModal'
import { CategoryLimits, ClaimProgress, ClaimStatusBadge, EventTimeline, MoneyText, ReceiptLink } from './components/shared'
import { BASE, canReimburse, categoryUsage, decisionStage, fmtMoney, type FromState, isEditable, isOwnClaim, useViewer } from './utils'

export function ClaimDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const back = (location.state as FromState | null)?.from ?? BASE
  const viewer = useViewer()
  const q = useClaim(id)
  const categories = useCategoryOptions()

  const submitAction = useClaimAction()
  const deleteClaim = useDeleteClaim()
  const deleteItem = useDeleteItem()
  const [editOpen, setEditOpen] = React.useState(false)
  const [itemModal, setItemModal] = React.useState<{ item: ExpenseItem | null } | null>(null)
  const [itemToDelete, setItemToDelete] = React.useState<ExpenseItem | null>(null)
  const [confirmSubmit, setConfirmSubmit] = React.useState(false)
  const [confirmDelete, setConfirmDelete] = React.useState(false)
  const [decision, setDecision] = React.useState<DecisionTarget | null>(null)
  const [reimburseOpen, setReimburseOpen] = React.useState(false)

  if (q.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-20 w-full" />
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]"><Skeleton className="h-64" /><Skeleton className="h-64" /></div>
      </div>
    )
  }
  if (q.isError) {
    const status = (q.error as { response?: { status?: number } }).response?.status
    return (
      <Card>
        <EmptyState icon={<FileX2 className="h-8 w-8" />} title={status === 404 ? 'Claim not found' : 'Could not load this claim'}
          description={status === 404 ? 'It may have been deleted, or it is a draft that only its owner can see.' : errorMessage(q.error)}
          action={<Button variant="secondary" onClick={() => navigate(back)}><ArrowLeft className="h-4 w-4" /> Back to expenses</Button>} />
      </Card>
    )
  }

  const claim = q.data
  const own = isOwnClaim(claim, viewer)
  const canEdit = own && isEditable(claim)
  const stage = decisionStage(claim, viewer)
  const reimbursable = canReimburse(claim, viewer)
  const cats = categories.data ?? []
  const catById = new Map(cats.map((c) => [c.id, c]))
  const usage = categoryUsage(claim.items, cats)
  const missingReceipts = claim.items.filter((i) => catById.get(i.category)?.receipt_required && !i.receipt)
  const inactiveItems = claim.items.filter((i) => catById.get(i.category) && !catById.get(i.category)?.is_active)
  const overLimit = usage.filter((u) => u.used > u.limit)
  const blockers = [
    ...(claim.items.length ? [] : ['Add at least one expense item.']),
    ...missingReceipts.map((i) => `Attach a receipt for ${i.category_name} (${fmtDate(i.date)}).`),
    ...inactiveItems.map((i) => `${i.category_name} is no longer available; change the category of the ${fmtDate(i.date)} item.`),
    ...overLimit.map((u) => `${u.category.name} is over its per-claim limit.`),
  ]
  const e = claim.employee_detail

  const submit = async () => {
    try {
      const res = await submitAction.mutateAsync({ id: claim.id, action: 'submit' })
      toast.success(claim.status === 'rejected' ? 'Claim resubmitted' : 'Claim submitted', res.manager_name ? `${res.manager_name} has been notified.` : 'HR has been notified.')
      setConfirmSubmit(false)
    } catch (err) {
      toast.error('Could not submit claim', errorMessage(err))
    }
  }
  const removeClaim = async () => {
    try {
      await deleteClaim.mutateAsync(claim.id)
      toast.success('Draft deleted')
      navigate(BASE, { replace: true })
    } catch (err) {
      toast.error('Could not delete claim', errorMessage(err))
    }
  }
  const removeItem = async () => {
    if (!itemToDelete) return
    try {
      await deleteItem.mutateAsync(itemToDelete.id)
      toast.success('Item removed')
      setItemToDelete(null)
    } catch (err) {
      toast.error('Could not remove item', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader
        breadcrumb={<Link to={back} className="inline-flex items-center gap-1 hover:text-slate-800 hover:underline"><ArrowLeft className="h-3 w-3" /> Expenses</Link>}
        title={<span className="inline-flex flex-wrap items-center gap-3">{claim.title} <ClaimStatusBadge status={claim.status} className="text-sm" /></span>}
        description={own ? `Your claim · created ${fmtDate(claim.created_at)}` : `${e.full_name} · created ${fmtDate(claim.created_at)}`}
        actions={
          <>
            {canEdit && <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit details</Button>}
            {own && claim.status === 'draft' && <Button variant="ghost" className="text-rose-600" onClick={() => setConfirmDelete(true)}><Trash2 className="h-4 w-4" /> Delete</Button>}
            {canEdit && <Button onClick={() => setConfirmSubmit(true)} disabled={!claim.items.length} title={claim.items.length ? undefined : 'Add at least one item first'}><Send className="h-4 w-4" /> {claim.status === 'rejected' ? 'Resubmit' : 'Submit for approval'}</Button>}
            {stage && <Button variant="danger" onClick={() => setDecision({ claim, action: 'reject' })}><XCircle className="h-4 w-4" /> Reject</Button>}
            {stage && <Button variant="success" onClick={() => setDecision({ claim, action: 'approve' })}><CheckCircle2 className="h-4 w-4" /> {stage === 'manager' ? 'Approve (manager)' : 'Approve'}</Button>}
            {reimbursable && <Button variant="success" onClick={() => setReimburseOpen(true)}><Banknote className="h-4 w-4" /> Mark reimbursed</Button>}
          </>
        } />

      <div className="mb-4 space-y-3">
        {claim.status === 'rejected' && (
          <Alert kind="error">
            <b>Rejected</b>{claim.rejected_by_name ? ` by ${claim.rejected_by_name}` : ''}{claim.rejected_at ? ` on ${fmtDateTime(claim.rejected_at)}` : ''}
            {claim.rejection_reason && <span className="mt-0.5 block italic">“{claim.rejection_reason}”</span>}
            {own && <span className="mt-1 block">Fix the items below, then resubmit. The claim goes through approval again.</span>}
          </Alert>
        )}
        {claim.status === 'draft' && own && (
          <Alert kind="info">This claim is a draft and only you can see it. Add every expense with its receipt, then submit it for approval.</Alert>
        )}
        {claim.status === 'submitted' && claim.manager_user && !stage && !own && viewer.isStaff && (
          <Alert kind="warning">Waiting for {claim.manager_name ?? 'the reporting manager'} to approve before HR can decide.</Alert>
        )}
        {own && (claim.status === 'submitted' || claim.status === 'manager_approved') && (
          <Alert kind="info">Under review. You can change it again only if it is rejected.</Alert>
        )}
        {claim.status === 'reimbursed' && (
          <Alert kind="success">Paid on {fmtDate(claim.reimbursed_on)}{claim.payment_reference ? <> · reference <b>{claim.payment_reference}</b></> : null}.</Alert>
        )}
        {canEdit && claim.items.length > 0 && blockers.length > 0 && (
          <Alert kind="warning">
            Fix these before submitting:
            <ul className="mt-1 list-disc pl-5">{blockers.map((b) => <li key={b}>{b}</li>)}</ul>
          </Alert>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          {claim.status !== 'draft' && (
            <Card><CardBody><ClaimProgress claim={claim} /></CardBody></Card>
          )}

          <Card>
            <CardHeader title="Expense items" description={`${claim.items.length} item${claim.items.length === 1 ? '' : 's'}`}
              action={canEdit ? <Button size="sm" onClick={() => setItemModal({ item: null })} disabled={categories.isPending}><Plus className="h-4 w-4" /> Add item</Button> : undefined} />
            {!claim.items.length ? (
              <EmptyState icon={<Receipt className="h-8 w-8" />} title="No items yet"
                description={canEdit ? 'Add each expense with its date, amount and receipt. The claim total updates automatically.' : 'This claim has no items.'}
                action={canEdit ? <Button onClick={() => setItemModal({ item: null })} disabled={categories.isPending}><Plus className="h-4 w-4" /> Add first item</Button> : undefined} />
            ) : (
              <Table className="rounded-none border-0">
                <THead><tr><th>Date</th><th>Category</th><th>Description</th><th>Receipt</th><th className="text-right">Amount</th>{canEdit && <th />}</tr></THead>
                <TBody>
                  {claim.items.map((it) => {
                    const cat = catById.get(it.category)
                    return (
                      <tr key={it.id}>
                        <td className="whitespace-nowrap">{fmtDate(it.date)}</td>
                        <td className="whitespace-nowrap">
                          {it.category_name}
                          {cat && !cat.is_active && <Badge className="ml-1.5" color="bg-slate-100 text-slate-500">inactive</Badge>}
                        </td>
                        <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={it.description}>{it.description || <span className="text-slate-400">—</span>}</p></td>
                        <td className="whitespace-nowrap">
                          {it.receipt ? <ReceiptLink url={it.receipt} name={it.receipt_name} compact /> : cat?.receipt_required ? <Badge color="bg-rose-100 text-rose-700">Missing</Badge> : <span className="text-xs text-slate-400">Not needed</span>}
                        </td>
                        <td className="whitespace-nowrap text-right font-medium"><MoneyText value={it.amount} currency={claim.currency} /></td>
                        {canEdit && (
                          <td className="whitespace-nowrap text-right">
                            <Button size="sm" variant="ghost" onClick={() => setItemModal({ item: it })} aria-label="Edit item"><Pencil className="h-4 w-4" /></Button>
                            <Button size="sm" variant="ghost" className="text-rose-600" onClick={() => setItemToDelete(it)} aria-label="Remove item"><Trash2 className="h-4 w-4" /></Button>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                  <tr className="bg-slate-50/70 hover:bg-slate-50/70">
                    <td colSpan={4} className="text-right text-xs font-medium uppercase tracking-wide text-slate-500">Total</td>
                    <td className="whitespace-nowrap text-right text-base font-semibold"><MoneyText value={claim.total} currency={claim.currency} /></td>
                    {canEdit && <td />}
                  </tr>
                </TBody>
              </Table>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Summary" />
            <CardBody className="space-y-4">
              <div className="flex items-center gap-3">
                <Avatar name={e.full_name} src={e.avatar} />
                <div className="min-w-0">
                  <p className="truncate font-medium">{e.full_name}</p>
                  <p className="truncate text-xs text-slate-500">{e.designation_title ?? e.employee_code}{e.department_name ? ` · ${e.department_name}` : ''}</p>
                </div>
              </div>
              <DL cols={1} items={[
                { label: 'Total', value: <span className="text-lg font-semibold"><MoneyText value={claim.total} currency={claim.currency} /></span> },
                { label: 'Description', value: claim.description ? <span className="whitespace-pre-line">{claim.description}</span> : <span className="text-slate-400">None</span> },
                { label: 'Submitted', value: claim.submitted_at ? fmtDateTime(claim.submitted_at) : 'Not yet' },
                { label: 'Approval route', value: claim.status === 'draft' ? 'Set when submitted (reporting manager, then HR)' : claim.manager_user || claim.manager_approved_by_name ? `${claim.manager_name ?? claim.manager_approved_by_name ?? 'Reporting manager'}, then HR` : 'HR (no reporting manager)' },
                ...(claim.manager_approved_at ? [{ label: 'Manager approval', value: `${claim.manager_approved_by_name ?? '—'} · ${fmtDateTime(claim.manager_approved_at)}` }] : []),
                ...(claim.approved_at ? [{ label: 'Approved', value: `${claim.approved_by_name ?? '—'} · ${fmtDateTime(claim.approved_at)}` }] : []),
                ...(claim.reimbursed_at ? [{ label: 'Reimbursed', value: <>{claim.reimbursed_by_name ?? '—'} · {fmtDate(claim.reimbursed_on)}{claim.payment_reference && <div className="text-xs text-slate-500">Ref {claim.payment_reference}</div>}</> }] : []),
              ]} />
            </CardBody>
          </Card>

          {usage.length > 0 && (
            <Card>
              <CardHeader title="Category limits" description="Per-claim limits used by this claim" />
              <CardBody><CategoryLimits usage={usage} /></CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="History" />
            <CardBody><EventTimeline events={claim.events} /></CardBody>
          </Card>
        </div>
      </div>

      <ClaimFormModal open={editOpen} onClose={() => setEditOpen(false)} claim={claim} />
      <ItemFormModal open={!!itemModal} onClose={() => setItemModal(null)} claim={claim} item={itemModal?.item} categories={cats} />
      <ClaimDecisionDialog target={decision} onClose={() => setDecision(null)} />
      <ReimburseDialog claim={reimburseOpen ? claim : null} onClose={() => setReimburseOpen(false)} />
      <ConfirmDialog open={confirmSubmit} onClose={() => setConfirmSubmit(false)} onConfirm={submit} loading={submitAction.isPending}
        title={claim.status === 'rejected' ? 'Resubmit this claim?' : 'Submit this claim for approval?'} confirmLabel={claim.status === 'rejected' ? 'Resubmit' : 'Submit'}
        description={`${claim.items.length} item(s) totalling ${fmtMoney(claim.total, claim.currency)}. It goes to your reporting manager first (or straight to HR if you have none), and you cannot change it while it is under review.${blockers.length ? ' Some items still need attention, so the submission may be refused.' : ''}`} />
      <ConfirmDialog open={confirmDelete} onClose={() => setConfirmDelete(false)} onConfirm={removeClaim} danger loading={deleteClaim.isPending}
        title="Delete this draft?" confirmLabel="Delete draft" description={`“${claim.title}” and its ${claim.items.length} item(s) will be permanently deleted.`} />
      <ConfirmDialog open={!!itemToDelete} onClose={() => setItemToDelete(null)} onConfirm={removeItem} danger loading={deleteItem.isPending}
        title="Remove this item?" confirmLabel="Remove item"
        description={itemToDelete ? `${itemToDelete.category_name} on ${fmtDate(itemToDelete.date)}${itemToDelete.description ? ` (${itemToDelete.description})` : ''} will be removed from the claim.` : undefined} />
    </div>
  )
}
