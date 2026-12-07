import { CheckCircle2, Download, Eye, FilePlus, FileText, Inbox, Printer, Trash2, XCircle } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import {
  type Letter,
  LETTER_KINDS,
  LETTER_REQUEST_STATUSES,
  type LetterRequest,
  type LetterRequestStatus,
  useLetterRequests,
  useLetters,
  useRevokeLetter,
} from '@/api/helpdesk'
import { useCan } from '@/app/guards'
import { Button, Card, CardBody, CardHeader, ConfirmDialog, EmptyState, Pagination, SearchInput, Select, Skeleton, Table, Tabs, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'

import { IssueLetterModal, IssueRequestModal, RejectRequestModal, RequestLetterModal } from './components/LetterModals'
import { EmployeeCell, EmployeeSelect, HelpdeskHeader, RequestStatusBadge } from './components/shared'
import { describeError, downloadLetter, HELPDESK_BASE, printLetter } from './utils'

const PAGE = 10
const STAFF_PAGE = 20
type StaffTab = 'requests' | 'issued' | 'mine'

const letterUrl = (id: string) => `${HELPDESK_BASE}/letters/${id}`

export function LettersPage() {
  const { isStaff } = useCan()
  const employeeId = useAuthStore((s) => s.employeeId)
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab')
  const tab: StaffTab = raw === 'issued' || raw === 'mine' ? raw : 'requests'
  const setTab = (t: StaffTab) => setParams(t === 'requests' ? {} : { tab: t }, { replace: true })
  const [requestOpen, setRequestOpen] = React.useState(false)
  const [issueOpen, setIssueOpen] = React.useState(false)
  const pending = useLetterRequests({ status: 'pending', page_size: 1 }, isStaff)

  return (
    <div>
      <HelpdeskHeader
        description={isStaff ? 'Review letter requests, issue letters to employees and manage everything issued so far.' : 'Request HR letters such as experience or salary certificates, and download the ones issued to you.'}
        actions={<>
          {employeeId && <Button variant={isStaff ? 'secondary' : 'primary'} onClick={() => setRequestOpen(true)}><FilePlus className="h-4 w-4" /> Request a letter</Button>}
          {isStaff && <Button onClick={() => setIssueOpen(true)}><FileText className="h-4 w-4" /> Issue letter</Button>}
        </>}
      />

      {isStaff ? (
        <>
          <Tabs className="mb-4" value={tab} onChange={setTab} tabs={[
            { value: 'requests', label: 'Requests', count: pending.data?.count || undefined },
            { value: 'issued', label: 'Issued letters' },
            ...(employeeId ? [{ value: 'mine' as const, label: 'My letters' }] : []),
          ]} />
          {tab === 'requests' && <RequestQueue />}
          {tab === 'issued' && <IssuedLetters />}
          {tab === 'mine' && <MyLetters onRequest={() => setRequestOpen(true)} />}
        </>
      ) : (
        <MyLetters onRequest={() => setRequestOpen(true)} />
      )}

      <RequestLetterModal open={requestOpen} onClose={() => setRequestOpen(false)} />
      {isStaff && <IssueLetterModal open={issueOpen} onClose={() => setIssueOpen(false)} onIssued={(l) => navigate(letterUrl(l.id))} />}
    </div>
  )
}

/* ====================================================================== shared bits */
function LetterActions({ letter, onRevoke }: { letter: Letter; onRevoke?: (l: Letter) => void }) {
  return (
    <div className="flex items-center justify-end gap-0.5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
      <Link to={letterUrl(letter.id)} className="rounded-md p-2 text-slate-600 hover:bg-slate-100" aria-label="View letter" title="View"><Eye className="h-4 w-4" /></Link>
      <Button variant="ghost" size="sm" onClick={() => printLetter(letter)} aria-label="Print or save as PDF" title="Print / save as PDF"><Printer className="h-4 w-4" /></Button>
      <Button variant="ghost" size="sm" onClick={() => downloadLetter(letter)} aria-label="Download" title="Download"><Download className="h-4 w-4" /></Button>
      {onRevoke && <Button variant="ghost" size="sm" className="text-rose-600" onClick={() => onRevoke(letter)} aria-label="Revoke letter" title="Revoke"><Trash2 className="h-4 w-4" /></Button>}
    </div>
  )
}

function RequestOutcome({ r }: { r: LetterRequest }) {
  if (r.status === 'issued') {
    return (
      <div className="text-xs text-slate-500">
        {r.letter ? <Link to={letterUrl(r.letter)} className="font-medium text-primary-600 hover:underline">View letter</Link> : <span>Issued</span>}
        {r.decided_at && <div>{r.decided_by_name ?? 'HR'} · {fmtDateTime(r.decided_at)}</div>}
      </div>
    )
  }
  if (r.status === 'rejected') {
    return (
      <div className="max-w-xs text-xs text-slate-500">
        {r.rejection_reason && <p className="line-clamp-2 italic text-slate-700" title={r.rejection_reason}>“{r.rejection_reason}”</p>}
        {r.decided_at && <div>{r.decided_by_name ?? 'HR'} · {fmtDateTime(r.decided_at)}</div>}
      </div>
    )
  }
  return <span className="text-xs text-slate-500">Waiting for HR</span>
}

/* ====================================================================== employee: my letters + my requests */
function MyLetters({ onRequest }: { onRequest: () => void }) {
  const employeeId = useAuthStore((s) => s.employeeId)
  const navigate = useNavigate()
  const [lettersPage, setLettersPage] = React.useState(1)
  const [reqPage, setReqPage] = React.useState(1)
  const letters = useLetters({ mine: 1, page: lettersPage, page_size: PAGE }, !!employeeId)
  const requests = useLetterRequests({ mine: 1, page: reqPage, page_size: PAGE }, !!employeeId)

  if (!employeeId) {
    return <Card><EmptyState icon={<FileText className="h-8 w-8" />} title="No employee profile" description="Your account is not linked to an employee record, so there are no letters to show." /></Card>
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="My letters" description="Letters HR has issued to you. Open one to read, print or save it as a PDF." />
        {letters.isPending ? <CardBody><Skeleton className="h-32 w-full" /></CardBody> : !letters.data?.results.length ? (
          <EmptyState icon={<FileText className="h-8 w-8" />} title="No letters yet" description="Request a letter and it will appear here once HR issues it." action={<Button variant="secondary" onClick={onRequest}><FilePlus className="h-4 w-4" /> Request a letter</Button>} />
        ) : (
          <>
            <Table className="rounded-none border-0 border-t">
              <THead><tr><th>Letter</th><th>Type</th><th>Issued on</th><th>Issued by</th><th /></tr></THead>
              <TBody>
                {letters.data.results.map((l) => (
                  <tr key={l.id} className="cursor-pointer" onClick={() => navigate(letterUrl(l.id))}>
                    <td className="font-medium text-slate-800">{l.title}</td>
                    <td className="whitespace-nowrap text-slate-600">{l.kind_display}</td>
                    <td className="whitespace-nowrap">{fmtDate(l.issued_at)}</td>
                    <td className="whitespace-nowrap text-slate-600">{l.issued_by_name ?? 'HR'}</td>
                    <td><LetterActions letter={l} /></td>
                  </tr>
                ))}
              </TBody>
            </Table>
            <div className="px-4"><Pagination page={lettersPage} pageSize={PAGE} count={letters.data.count} onPage={setLettersPage} /></div>
          </>
        )}
      </Card>

      <Card>
        <CardHeader title="My requests" description="Letters you have asked HR for." action={<Button variant="secondary" size="sm" onClick={onRequest}><FilePlus className="h-4 w-4" /> New request</Button>} />
        {requests.isPending ? <CardBody><Skeleton className="h-32 w-full" /></CardBody> : !requests.data?.results.length ? (
          <EmptyState title="No requests" description="Need an experience letter, salary certificate or address proof? Request one and HR will be notified." />
        ) : (
          <>
            <Table className="rounded-none border-0 border-t">
              <THead><tr><th>Letter type</th><th>Purpose</th><th>Requested</th><th>Status</th><th>Outcome</th></tr></THead>
              <TBody>
                {requests.data.results.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap font-medium text-slate-800">{r.kind_display}</td>
                    <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={r.purpose}>{r.purpose || <span className="text-slate-400">—</span>}</p></td>
                    <td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(r.created_at)}</td>
                    <td><RequestStatusBadge status={r.status} /></td>
                    <td><RequestOutcome r={r} /></td>
                  </tr>
                ))}
              </TBody>
            </Table>
            <div className="px-4"><Pagination page={reqPage} pageSize={PAGE} count={requests.data.count} onPage={setReqPage} /></div>
          </>
        )}
      </Card>
    </div>
  )
}

/* ====================================================================== HR: request queue */
function RequestQueue() {
  const [status, setStatus] = React.useState<LetterRequestStatus | ''>('pending')
  const [kind, setKind] = React.useState('')
  const [employee, setEmployee] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [issueFor, setIssueFor] = React.useState<LetterRequest | null>(null)
  const [rejectFor, setRejectFor] = React.useState<LetterRequest | null>(null)
  const q = useLetterRequests({ page, page_size: STAFF_PAGE, ...(status ? { status } : {}), ...(kind ? { kind } : {}), ...(employee ? { employee } : {}) })
  const rows = q.data?.results ?? []

  return (
    <>
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Select value={status} onChange={(e) => { setStatus(e.target.value as LetterRequestStatus | ''); setPage(1) }} aria-label="Status">
            {LETTER_REQUEST_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            <option value="">All statuses</option>
          </Select>
          <Select value={kind} onChange={(e) => { setKind(e.target.value); setPage(1) }} aria-label="Letter type">
            <option value="">All letter types</option>
            {LETTER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </Select>
          <EmployeeSelect value={employee} onChange={(v) => { setEmployee(v); setPage(1) }} />
          <span className="self-center text-sm text-slate-500">{q.data ? `${q.data.count} request${q.data.count === 1 ? '' : 's'}` : ''}</span>
        </div>
      </Card>

      {q.isPending ? <Skeleton className="h-64 w-full" /> : !rows.length ? (
        <Card>
          {status === 'pending' && !kind && !employee
            ? <EmptyState icon={<CheckCircle2 className="h-8 w-8" />} title="All caught up" description="No letter requests are waiting. New requests from employees will appear here." />
            : <EmptyState icon={<Inbox className="h-8 w-8" />} title="No requests match these filters" />}
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Employee</th><th>Letter type</th><th>Purpose</th><th>Requested</th><th>Status</th><th>{status === 'pending' ? '' : 'Outcome'}</th></tr></THead>
            <TBody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="max-w-[220px]"><EmployeeCell e={r.employee_detail} /></td>
                  <td className="whitespace-nowrap font-medium text-slate-800">{r.kind_display}</td>
                  <td className="max-w-xs"><p className="line-clamp-2 text-slate-600" title={r.purpose}>{r.purpose || <span className="text-slate-400">—</span>}</p></td>
                  <td className="whitespace-nowrap text-xs text-slate-500">{fmtDateTime(r.created_at)}</td>
                  <td><RequestStatusBadge status={r.status} /></td>
                  <td className="whitespace-nowrap text-right">
                    {r.status === 'pending' ? (
                      <>
                        <Button size="sm" onClick={() => setIssueFor(r)}><FileText className="h-4 w-4" /> Issue</Button>
                        <Button size="sm" variant="ghost" className="ml-1 text-rose-600" onClick={() => setRejectFor(r)}><XCircle className="h-4 w-4" /> Decline</Button>
                      </>
                    ) : <div className="text-left"><RequestOutcome r={r} /></div>}
                  </td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={STAFF_PAGE} count={q.data?.count ?? 0} onPage={setPage} />
        </>
      )}

      <IssueRequestModal request={issueFor} onClose={() => setIssueFor(null)} />
      <RejectRequestModal request={rejectFor} onClose={() => setRejectFor(null)} />
    </>
  )
}

/* ====================================================================== HR: everything issued */
function IssuedLetters() {
  const navigate = useNavigate()
  const [search, setSearch] = React.useState('')
  const [q, setQ] = React.useState('')
  const [kind, setKind] = React.useState('')
  const [employee, setEmployee] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [revoke, setRevoke] = React.useState<Letter | null>(null)
  const del = useRevokeLetter()
  React.useEffect(() => {
    const t = window.setTimeout(() => setQ(search.trim()), 300)
    return () => window.clearTimeout(t)
  }, [search])
  const letters = useLetters({ page, page_size: STAFF_PAGE, ...(q ? { search: q } : {}), ...(kind ? { kind } : {}), ...(employee ? { employee } : {}) })
  const rows = letters.data?.results ?? []

  const doRevoke = async () => {
    if (!revoke) return
    try {
      await del.mutateAsync(revoke.id)
      toast.success('Letter revoked', `${revoke.title} was removed from ${revoke.employee_detail.full_name}'s letters.`)
      setRevoke(null)
    } catch (err) {
      toast.error('Could not revoke the letter', describeError(err))
    }
  }

  return (
    <>
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-4">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1) }} placeholder="Title, employee name or code…" />
          <Select value={kind} onChange={(e) => { setKind(e.target.value); setPage(1) }} aria-label="Letter type">
            <option value="">All letter types</option>
            {LETTER_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
          </Select>
          <EmployeeSelect value={employee} onChange={(v) => { setEmployee(v); setPage(1) }} />
          <span className="self-center text-sm text-slate-500">{letters.data ? `${letters.data.count} letter${letters.data.count === 1 ? '' : 's'}` : ''}</span>
        </div>
      </Card>

      {letters.isPending ? <Skeleton className="h-64 w-full" /> : !rows.length ? (
        <Card>
          {q || kind || employee
            ? <EmptyState icon={<Inbox className="h-8 w-8" />} title="No letters match these filters" />
            : <EmptyState icon={<FileText className="h-8 w-8" />} title="No letters issued yet" description="Issue a letter directly, or from an employee's request on the Requests tab." />}
        </Card>
      ) : (
        <>
          <Table>
            <THead><tr><th>Letter</th><th>Employee</th><th>Type</th><th>Issued on</th><th>Issued by</th><th /></tr></THead>
            <TBody>
              {rows.map((l) => (
                <tr key={l.id} className="cursor-pointer" onClick={() => navigate(letterUrl(l.id))}>
                  <td className="font-medium text-slate-800">{l.title}</td>
                  <td className="max-w-[220px]"><EmployeeCell e={l.employee_detail} /></td>
                  <td className="whitespace-nowrap text-slate-600">{l.kind_display}</td>
                  <td className="whitespace-nowrap">{fmtDate(l.issued_at)}</td>
                  <td className="whitespace-nowrap text-slate-600">{l.issued_by_name ?? '—'}</td>
                  <td><LetterActions letter={l} onRevoke={setRevoke} /></td>
                </tr>
              ))}
            </TBody>
          </Table>
          <Pagination page={page} pageSize={STAFF_PAGE} count={letters.data?.count ?? 0} onPage={setPage} />
        </>
      )}

      <ConfirmDialog open={!!revoke} onClose={() => setRevoke(null)} onConfirm={doRevoke} loading={del.isPending} danger confirmLabel="Revoke letter"
        title="Revoke this letter?"
        description={revoke ? `“${revoke.title}” will be permanently deleted and ${revoke.employee_detail.full_name} will no longer see it. If it was issued for a request, that request goes back to pending.` : ''} />
    </>
  )
}
