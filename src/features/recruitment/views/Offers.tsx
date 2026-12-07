import { FileSignature } from 'lucide-react'
import { useNavigate } from 'react-router'

import { errorMessage } from '@/api/client'
import { type OfferStatus, useOffers } from '@/api/recruitment'
import { Alert, EmptyState, Pagination, Table, Tabs, TBody, THead } from '@/components/ui'
import { fmtDate, todayISO } from '@/lib/utils'

import { ModuleHeader, Muted, OfferStatusBadge, TableSkeleton } from '../components/shared'
import { OFFER_STATUSES, fmtAmount, useUrlFilters } from '../lib'

const PAGE_SIZE = 25
type Tab = 'pending' | 'all' | OfferStatus

/** HR / admin only (the router guard in RecruitmentPage redirects others). */
export default function Offers() {
  const navigate = useNavigate()
  const f = useUrlFilters()
  const raw = f.value('status')
  const tab: Tab = raw === 'all' || OFFER_STATUSES.some(([v]) => v === raw) ? (raw as Tab) : 'pending'
  const today = todayISO()

  const q = useOffers({
    page: f.page,
    page_size: PAGE_SIZE,
    ...(tab === 'pending' ? { status__in: 'draft,sent' } : tab === 'all' ? {} : { status: tab }),
  })

  return (
    <div>
      <ModuleHeader description="Offers prepared for candidates, and how they responded. Open one to send it or record the outcome." />
      <Tabs
        value={tab}
        onChange={(v) => f.set({ status: v === 'pending' ? null : v })}
        className="mb-4 overflow-x-auto"
        tabs={[
          { value: 'pending' as Tab, label: 'Pending' },
          ...OFFER_STATUSES.map(([v, l]) => ({ value: v as Tab, label: l })),
          { value: 'all' as Tab, label: 'All' },
        ]}
      />

      {q.isPending ? (
        <TableSkeleton />
      ) : q.isError ? (
        <Alert kind="error">{errorMessage(q.error)}</Alert>
      ) : !q.data.count ? (
        <EmptyState
          icon={<FileSignature className="h-10 w-10" />}
          title={tab === 'pending' ? 'No pending offers' : tab === 'all' ? 'No offers yet' : `No ${tab} offers`}
          description="Create an offer from a candidate’s application page once they clear the interviews."
        />
      ) : (
        <>
          <Table>
            <THead>
              <tr>
                <th>Candidate</th>
                <th>Job</th>
                <th className="text-right">Offered CTC</th>
                <th>Joining</th>
                <th>Expires</th>
                <th>Status</th>
                <th>Sent</th>
                <th>Responded</th>
              </tr>
            </THead>
            <TBody>
              {q.data.results.map((o) => {
                const expired = o.status === 'sent' && !!o.expiry_date && o.expiry_date < today
                return (
                  <tr key={o.id} className="cursor-pointer" onClick={() => navigate(`/recruitment/applications/${o.application}`)}>
                    <td className="font-medium text-slate-900">{o.candidate_name}</td>
                    <td className="text-slate-700">{o.job_title}</td>
                    <td className="text-right font-medium tabular-nums">{fmtAmount(o.offered_ctc)}</td>
                    <td className="whitespace-nowrap text-slate-600">{fmtDate(o.joining_date)}</td>
                    <td className={`whitespace-nowrap ${expired ? 'font-medium text-rose-700' : 'text-slate-600'}`}>
                      {o.expiry_date ? fmtDate(o.expiry_date) : <Muted />}{expired && ' (passed)'}
                    </td>
                    <td><OfferStatusBadge status={o.status} /></td>
                    <td className="whitespace-nowrap text-slate-600">{o.sent_at ? fmtDate(o.sent_at) : <Muted />}</td>
                    <td className="whitespace-nowrap text-slate-600">{o.responded_at ? fmtDate(o.responded_at) : <Muted />}</td>
                  </tr>
                )
              })}
            </TBody>
          </Table>
          <Pagination page={f.page} pageSize={PAGE_SIZE} count={q.data.count} onPage={(p) => f.set({ page: String(p) })} />
        </>
      )}
    </div>
  )
}
