/* Expense, resignation, asset-request and letter-request sections of the approvals inbox. */
import { FileText, PackageCheck } from 'lucide-react'
import * as React from 'react'

import { PENDING_ASSET_PARAMS, PENDING_LETTER_PARAMS } from '@/api/approvals'
import { type AssetRequest, useAssetCategories, useAssetRequests } from '@/api/assets'
import { usePendingClaims } from '@/api/expenses'
import { type LetterRequest, useLetterRequests } from '@/api/helpdesk'
import { usePendingResignations } from '@/api/lifecycle'
import { Badge, Button } from '@/components/ui'
import { fmtDate, fmtDateTime, fmtRelative } from '@/lib/utils'

import { FulfilModal } from '@/features/assets/components/FulfilModal'
import { RejectRequestModal as RejectAssetRequestModal } from '@/features/assets/components/RejectRequestModal'
import { EmployeeCell } from '@/features/attendance/components/shared'
import { ClaimDecisionDialog, type DecisionTarget } from '@/features/expenses/components/DecisionDialogs'
import { MoneyText } from '@/features/expenses/components/shared'
import { claimPath } from '@/features/expenses/utils'
import { IssueRequestModal, RejectRequestModal as DeclineLetterRequestModal } from '@/features/helpdesk/components/LetterModals'
import { ResignationActions } from '@/features/lifecycle/components/ResignationActions'
import { InboxRow, OpenLink, QuickDecision, SectionCard } from './components'

const clip = (s: string, n = 80) => (s.length > n ? `${s.slice(0, n)}…` : s)
/** Router state so "Back" on the claim page returns here. */
const FROM_INBOX = { from: '/approvals' }

/* ---------------------------------------------------------------- Expense claims
 * GET /expenses/claims/pending/ already returns exactly what services.decision_stage lets the caller decide:
 * submitted claims where I am the reporting manager, plus (admin/HR) manager-approved claims and claims
 * without a manager; never my own. So every row gets approve / reject. */
export function ExpenseSection() {
  const q = usePendingClaims()
  const [target, setTarget] = React.useState<DecisionTarget | null>(null)
  const rows = q.data ?? []
  return (
    <>
      <SectionCard kind="expense" count={q.data?.length} isPending={q.isPending} error={q.error}>
        {rows.map((c) => {
          const managerStage = c.status === 'submitted' && !!c.manager_user
          return (
            <InboxRow key={c.id} who={<EmployeeCell e={c.employee_detail} />}
              actions={<>
                <QuickDecision onApprove={() => setTarget({ claim: c, action: 'approve' })} onReject={() => setTarget({ claim: c, action: 'reject' })} />
                <OpenLink to={claimPath(c.id)} state={FROM_INBOX} />
              </>}>
              <p className="flex flex-wrap items-center gap-x-2">
                <span className="font-medium text-slate-800">{c.title}</span>
                <MoneyText value={c.total} currency={c.currency} className="font-medium" />
              </p>
              <p className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                {managerStage ? <Badge color="bg-amber-100 text-amber-800">Manager review</Badge> : <Badge color="bg-sky-100 text-sky-800">HR review</Badge>}
                <span>{c.item_count} item{c.item_count === 1 ? '' : 's'}</span>
                <span title={fmtDateTime(c.submitted_at)}>submitted {fmtRelative(c.submitted_at)}</span>
                {c.status === 'manager_approved' && c.manager_approved_by_name && <span>· approved by {c.manager_approved_by_name}</span>}
              </p>
            </InboxRow>
          )
        })}
      </SectionCard>
      <ClaimDecisionDialog target={target} onClose={() => setTarget(null)} />
    </>
  )
}

/* ---------------------------------------------------------------- Resignations
 * Managers approve / reject pending ones of their team; HR / admin can also accept (sets the last
 * working day) pending or manager-approved ones. ResignationActions shows only what `can_decide` allows. */
export function ResignationSection() {
  const q = usePendingResignations()
  const rows = q.data ?? []
  return (
    <SectionCard kind="resignation" count={q.data?.length} isPending={q.isPending} error={q.error}>
      {rows.map((r) => (
        <InboxRow key={r.id} who={<EmployeeCell e={r.employee_detail} />}
          actions={<>
            <ResignationActions r={r} showComplete={false} />
            <OpenLink to={`/lifecycle/exits/${r.id}`} />
          </>}>
          <p className="flex flex-wrap items-center gap-x-2">
            <span>Requested last day <b>{fmtDate(r.requested_last_day)}</b></span>
            {r.status === 'approved' && <Badge color="bg-sky-100 text-sky-800">Manager approved · needs HR acceptance</Badge>}
          </p>
          <p className="text-xs text-slate-500" title={r.reason}>
            submitted {fmtRelative(r.created_at)}{r.status === 'approved' && r.approved_by_name ? ` · approved by ${r.approved_by_name}` : ''}{r.reason ? ` · ${clip(r.reason, 60)}` : ''}
          </p>
        </InboxRow>
      ))}
    </SectionCard>
  )
}

/* ---------------------------------------------------------------- Asset requests (admin / HR) */
export function AssetRequestSection() {
  const q = useAssetRequests(PENDING_ASSET_PARAMS)
  const categories = useAssetCategories()
  const stock = React.useMemo(() => new Map((categories.data ?? []).map((c) => [c.id, c.in_stock_count])), [categories.data])
  const [fulfil, setFulfil] = React.useState<AssetRequest | null>(null)
  const [reject, setReject] = React.useState<AssetRequest | null>(null)
  const rows = q.data?.results ?? []
  return (
    <>
      <SectionCard kind="asset" count={q.data?.count} shown={rows.length} isPending={q.isPending} error={q.error}>
        {rows.map((r) => {
          const inStock = stock.get(r.category)
          return (
            <InboxRow key={r.id} who={<EmployeeCell e={r.employee_detail} />}
              actions={<>
                <Button size="sm" variant="success" onClick={() => setFulfil(r)}><PackageCheck className="h-4 w-4" /> Fulfil</Button>
                <QuickDecision onReject={() => setReject(r)} rejectLabel="Reject request" />
              </>}>
              <p>
                Wants a <b>{r.category_name}</b>
                {inStock !== undefined && <span className={inStock ? 'text-xs text-emerald-700' : 'text-xs text-rose-600'}> · {inStock ? `${inStock} in stock` : 'none in stock'}</span>}
              </p>
              <p className="text-xs text-slate-500" title={r.reason}>requested {fmtRelative(r.created_at)}{r.reason ? ` · ${clip(r.reason, 60)}` : ''}</p>
            </InboxRow>
          )
        })}
      </SectionCard>
      {fulfil && <FulfilModal req={fulfil} onClose={() => setFulfil(null)} />}
      {reject && <RejectAssetRequestModal req={reject} onClose={() => setReject(null)} />}
    </>
  )
}

/* ---------------------------------------------------------------- Letter requests (admin / HR) */
export function LetterRequestSection() {
  const q = useLetterRequests(PENDING_LETTER_PARAMS)
  const [issue, setIssue] = React.useState<LetterRequest | null>(null)
  const [decline, setDecline] = React.useState<LetterRequest | null>(null)
  // The API lists newest first; work the queue oldest first.
  const rows = React.useMemo(() => [...(q.data?.results ?? [])].sort((a, b) => a.created_at.localeCompare(b.created_at)), [q.data])
  return (
    <>
      <SectionCard kind="letter" count={q.data?.count} shown={rows.length} isPending={q.isPending} error={q.error}>
        {rows.map((r) => (
          <InboxRow key={r.id} who={<EmployeeCell e={r.employee_detail} />}
            actions={<>
              <Button size="sm" onClick={() => setIssue(r)}><FileText className="h-4 w-4" /> Review &amp; issue</Button>
              <QuickDecision onReject={() => setDecline(r)} rejectLabel="Decline request" />
            </>}>
            <p className="font-medium text-slate-800">{r.kind_display}</p>
            <p className="text-xs text-slate-500" title={r.purpose}>requested {fmtRelative(r.created_at)}{r.purpose ? ` · ${clip(r.purpose, 60)}` : ''}</p>
          </InboxRow>
        ))}
      </SectionCard>
      <IssueRequestModal request={issue} onClose={() => setIssue(null)} />
      <DeclineLetterRequestModal request={decline} onClose={() => setDecline(null)} />
    </>
  )
}
