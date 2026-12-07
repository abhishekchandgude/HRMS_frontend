import { ArrowLeft, Download, FileText, Printer, Trash2 } from 'lucide-react'
import * as React from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import { useLetter, useRevokeLetter } from '@/api/helpdesk'
import { useCan } from '@/app/guards'
import { Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, PageHeader, Skeleton } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { EmployeeCell } from './components/shared'
import { describeError, downloadLetter, HELPDESK_BASE, printLetter } from './utils'

export function LetterViewPage() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isStaff } = useCan()
  const letter = useLetter(id)
  const revoke = useRevokeLetter()
  const [confirm, setConfirm] = React.useState(false)
  const back = `${HELPDESK_BASE}/letters`

  if (letter.isPending) {
    return (
      <div>
        <Skeleton className="mb-6 h-8 w-72" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"><Skeleton className="h-[560px]" /><Skeleton className="h-56" /></div>
      </div>
    )
  }
  if (letter.isError || !letter.data) {
    return (
      <Card>
        <EmptyState icon={<FileText className="h-8 w-8" />} title="Letter not found" description="It may have been revoked, or you may not have access to it." action={<Button variant="secondary" onClick={() => navigate(back)}><ArrowLeft className="h-4 w-4" /> Back to letters</Button>} />
      </Card>
    )
  }

  const l = letter.data
  const lh = l.letterhead
  const contact = [lh?.phone, lh?.email, lh?.website].filter(Boolean).join(' · ')

  const doRevoke = async () => {
    try {
      await revoke.mutateAsync(l.id)
      toast.success('Letter revoked')
      navigate(`${back}?tab=issued`, { replace: true })
    } catch (err) {
      toast.error('Could not revoke the letter', describeError(err))
    }
  }

  return (
    <div>
      <PageHeader
        breadcrumb={<><Link to={HELPDESK_BASE} className="hover:text-slate-700 hover:underline">Helpdesk</Link> <span className="text-slate-300">/</span> <Link to={back} className="hover:text-slate-700 hover:underline">Letters</Link></>}
        title={l.title}
        description={`${l.kind_display} · issued ${fmtDate(l.issued_at)}`}
        actions={<>
          <Button variant="secondary" onClick={() => navigate(back)}><ArrowLeft className="h-4 w-4" /> Letters</Button>
          <Button variant="secondary" onClick={() => downloadLetter(l)}><Download className="h-4 w-4" /> Download</Button>
          <Button onClick={() => printLetter(l)}><Printer className="h-4 w-4" /> Print / Save PDF</Button>
        </>}
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        {/* the letter, laid out like the printed page */}
        <Card className="overflow-hidden">
          <div className="mx-auto max-w-3xl px-6 py-8 sm:px-12 sm:py-12">
            <div className="mb-8 flex items-center gap-4 border-b-2 border-slate-900 pb-4">
              {lh?.logo && <img src={lh.logo} alt="" className="max-h-14 max-w-[160px] object-contain" />}
              <div className="min-w-0">
                <p className="font-serif text-lg font-bold tracking-wide text-slate-900">{lh?.name}</p>
                {lh?.address && <p className="whitespace-pre-line text-xs text-slate-500">{lh.address}</p>}
                {contact && <p className="text-xs text-slate-500">{contact}</p>}
              </div>
            </div>
            <h2 className="mb-6 text-center font-serif text-base font-bold uppercase tracking-widest text-slate-900">{l.title}</h2>
            <div className="whitespace-pre-wrap break-words font-serif text-[15px] leading-7 text-slate-800">{l.body}</div>
          </div>
        </Card>

        <div className="space-y-4 self-start">
          <Card>
            <CardHeader title="About this letter" />
            <CardBody>
              <DL cols={1} items={[
                { label: 'Issued to', value: <EmployeeCell e={l.employee_detail} /> },
                { label: 'Type', value: l.kind_display },
                { label: 'Issued on', value: fmtDateTime(l.issued_at) },
                { label: 'Issued by', value: l.issued_by_name ?? '—' },
              ]} />
              <p className="mt-4 text-xs text-slate-500">Use <b>Print / Save PDF</b> and choose “Save as PDF” as the printer to get a PDF copy.</p>
            </CardBody>
          </Card>
          {isStaff && (
            <Card>
              <CardHeader title="Revoke" description="Remove this letter from the employee's records." />
              <CardBody>
                <Button variant="danger" size="sm" onClick={() => setConfirm(true)}><Trash2 className="h-4 w-4" /> Revoke letter</Button>
              </CardBody>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog open={confirm} onClose={() => setConfirm(false)} onConfirm={doRevoke} loading={revoke.isPending} danger confirmLabel="Revoke letter"
        title="Revoke this letter?"
        description={`“${l.title}” will be permanently deleted and ${l.employee_detail.full_name} will no longer see it. If it was issued for a request, that request goes back to pending.`} />
    </div>
  )
}
