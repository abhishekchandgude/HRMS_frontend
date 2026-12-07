
import type { LeaveRequest } from '@/api/types'
import { PrivateFileLink } from '@/components/PrivateFileLink'
import { Avatar, Badge, DL, Modal, StatusBadge } from '@/components/ui'
import { fmtDate, fmtDateTime, titleCase } from '@/lib/utils'

export function LeaveTypeDot({ color, name }: { color: string; name: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
      {name}
    </span>
  )
}

export function dateRange(r: LeaveRequest) {
  const s = fmtDate(r.start_date, 'dd MMM')
  const e = fmtDate(r.end_date, 'dd MMM yyyy')
  const half = (h: string) => (h === 'first' ? ' (1st half)' : h === 'second' ? ' (2nd half)' : '')
  if (r.start_date === r.end_date) return `${e}${half(r.start_half)}`
  return `${s}${half(r.start_half)} – ${e}${half(r.end_half)}`
}

export function LeaveRequestDetail({ req, onClose, footer }: { req: LeaveRequest | null; onClose: () => void; footer?: React.ReactNode }) {
  if (!req) return null
  return (
    <Modal open onClose={onClose} title="Leave request" footer={footer}>
      <div className="mb-4 flex items-center gap-3">
        <Avatar name={req.employee_detail.full_name} src={req.employee_detail.avatar} size="lg" />
        <div>
          <p className="font-medium">{req.employee_detail.full_name}</p>
          <p className="text-xs text-slate-500">{req.employee_detail.designation_title ?? req.employee_detail.employee_code}{req.employee_detail.department_name ? ` · ${req.employee_detail.department_name}` : ''}</p>
        </div>
        <div className="ml-auto"><StatusBadge status={req.status} /></div>
      </div>
      <DL items={[
        { label: 'Leave type', value: <LeaveTypeDot color={req.leave_type_color} name={req.leave_type_name} /> },
        { label: 'Days', value: <b>{req.days}</b> },
        { label: 'Dates', value: dateRange(req) },
        { label: 'Applied on', value: fmtDateTime(req.created_at) },
        { label: 'Reason', value: req.reason || <span className="text-slate-400">None given</span> },
        { label: 'Contact during leave', value: req.contact_during_leave || '—' },
        ...(req.attachment ? [{ label: 'Attachment', value: <PrivateFileLink url={req.attachment} name={req.attachment_name} /> }] : []),
        ...(req.manager_approved_at ? [{ label: 'Manager approved', value: <>{req.manager_approver_name ?? '—'} · {fmtDateTime(req.manager_approved_at)}{req.manager_note && <div className="mt-0.5 text-slate-500 italic">“{req.manager_note}”</div>}</> }] : []),
        ...(req.decided_at ? [{ label: titleCase(req.status) + ' by', value: <>{req.approver_name ?? 'System'} · {fmtDateTime(req.decided_at)}{req.decision_note && <div className="mt-0.5 text-slate-500 italic">“{req.decision_note}”</div>}</> }] : []),
      ]} />
      {req.status === 'pending' && <Badge className="mt-4" color="bg-amber-100 text-amber-800">{req.approval_stage === 2 ? 'Awaiting HR approval' : req.approval_levels === 2 ? 'Awaiting manager, then HR' : 'Awaiting approval'}</Badge>}
    </Modal>
  )
}
