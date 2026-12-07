import { BookOpen, CircleCheck, Download, EyeOff, FilePlus2, FileText, Pencil, Send, ShieldCheck, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useParams } from 'react-router'

import { type PolicyAction, useDeletePolicy, usePolicy, usePolicyAction } from '@/api/announcements'
import { errorMessage } from '@/api/client'
import { useCan } from '@/app/guards'
import { PrivateFileLink } from '@/components/PrivateFileLink'
import { Alert, Badge, Button, Card, CardBody, CardHeader, Checkbox, ConfirmDialog, DL, EmptyState, PageHeader, Skeleton } from '@/components/ui'
import { Markdown } from '@/features/assistant/Markdown'
import { toast } from '@/lib/toast'
import { fmtDate, fmtDateTime } from '@/lib/utils'

import { NewVersionModal } from './components/NewVersionModal'
import { PolicyFormModal } from './components/PolicyFormModal'
import { PolicyStatusCard } from './components/PolicyStatusCard'
import { BackLink, PolicyCategoryBadge } from './components/shared'

type Confirm = 'publish' | 'unpublish' | 'delete' | null

export default function PolicyDetail() {
  const { id } = useParams()
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const q = usePolicy(id)
  const action = usePolicyAction()
  const remove = useDeletePolicy()
  const [editOpen, setEditOpen] = React.useState(false)
  const [versionOpen, setVersionOpen] = React.useState(false)
  const [confirm, setConfirm] = React.useState<Confirm>(null)
  // The box is ticked for one version only: a new version needs a fresh confirmation.
  const [agreedVersion, setAgreedVersion] = React.useState<string | null>(null)
  const back = <BackLink to="/policies" label="Policies" />

  if (q.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-1/2" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]"><Skeleton className="h-80" /><Skeleton className="h-48" /></div>
      </div>
    )
  }
  if (q.isError) {
    return (
      <div>
        <PageHeader title="Policy" breadcrumb={back} />
        <Card>
          <EmptyState icon={<BookOpen className="h-10 w-10" />} title="This policy is not available"
            description={isStaff ? errorMessage(q.error) : 'It may have been withdrawn or removed.'}
            action={<Button variant="secondary" onClick={() => navigate('/policies')}>Back to policies</Button>} />
        </Card>
      </div>
    )
  }

  const p = q.data
  const needsAck = p.is_published && p.requires_acknowledgement
  const agreed = agreedVersion === p.version

  const run = async (a: PolicyAction) => {
    try {
      await action.mutateAsync({ id: p.id, action: a })
      if (a === 'publish') toast.success('Policy published', p.requires_acknowledgement ? 'Everyone has been notified and asked to acknowledge it.' : 'Everyone has been notified.')
      else if (a === 'unpublish') toast.success('Policy unpublished', 'Employees can no longer see it.')
      else toast.success('Policy acknowledged', `Thanks for confirming you have read v${p.version}.`)
      setConfirm(null)
    } catch (err) {
      toast.error(a === 'acknowledge' ? 'Could not acknowledge' : `Could not ${a}`, errorMessage(err))
    }
  }
  const onDelete = async () => {
    try {
      await remove.mutateAsync(p.id)
      toast.success('Policy deleted')
      navigate('/policies', { replace: true })
    } catch (err) {
      toast.error('Could not delete policy', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader title={p.title} breadcrumb={back}
        actions={isStaff ? <>
          <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
          <Button variant="secondary" onClick={() => setVersionOpen(true)}><FilePlus2 className="h-4 w-4" /> New version</Button>
          {p.is_published
            ? <Button variant="secondary" onClick={() => setConfirm('unpublish')}><EyeOff className="h-4 w-4" /> Unpublish</Button>
            : <Button onClick={() => setConfirm('publish')}><Send className="h-4 w-4" /> Publish</Button>}
          <Button variant="ghost" className="text-rose-600" onClick={() => setConfirm('delete')} aria-label="Delete policy" title="Delete policy"><Trash2 className="h-4 w-4" /></Button>
        </> : undefined} />

      {isStaff && !p.is_published && (
        <Alert kind="info" className="mb-4">This policy is a draft and is not visible to employees. Publish it to notify everyone{p.requires_acknowledgement ? ' and start collecting acknowledgements' : ''}.</Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card className="min-w-0 self-start">
          <CardBody className="space-y-4 py-5">
            <div className="flex flex-wrap items-center gap-2">
              <PolicyCategoryBadge category={p.category} />
              <Badge>v{p.version}</Badge>
              {isStaff && (p.is_published ? <Badge color="bg-emerald-100 text-emerald-800">Published</Badge> : <Badge color="bg-slate-200 text-slate-700">Draft</Badge>)}
              {p.requires_acknowledgement && <Badge color="bg-amber-50 text-amber-800"><ShieldCheck className="mr-1 h-3 w-3" />Acknowledgement required</Badge>}
            </div>
            {p.summary && <p className="text-sm text-slate-600">{p.summary}</p>}
            {p.file && (
              <PrivateFileLink url={p.file} name={p.file_name} icon={false}
                className="flex w-full items-center gap-3 rounded-md border border-slate-200 px-4 py-3 text-sm text-inherit hover:border-primary-300 hover:bg-primary-50/40 hover:no-underline">
                <FileText className="h-6 w-6 shrink-0 text-primary-600" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-slate-900">{p.file_name ?? 'Policy document'}</span>
                  <span className="block text-xs text-slate-500">Open the full policy document</span>
                </span>
                <Download className="h-4 w-4 shrink-0 text-slate-400" />
              </PrivateFileLink>
            )}
            {p.body.trim() ? (
              <div className="border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-800"><Markdown text={p.body} /></div>
            ) : !p.file ? (
              <p className="text-sm text-slate-400">No policy text yet.</p>
            ) : null}
          </CardBody>
        </Card>

        <div className="space-y-6 self-start">
          {needsAck && (
            <Card className={p.acknowledged ? 'border-emerald-200' : 'border-amber-300'}>
              <CardHeader title="Your acknowledgement" />
              <CardBody>
                {p.acknowledged ? (
                  <div className="flex items-start gap-3">
                    <CircleCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                    <div className="text-sm">
                      <p className="font-medium text-slate-900">You acknowledged v{p.version}</p>
                      <p className="text-xs text-slate-500">{fmtDateTime(p.acknowledged_at)}</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-slate-600">Please read this policy{p.file ? ' and its document' : ''}, then confirm below.</p>
                    <Checkbox label={`I have read and understood v${p.version} of this policy.`} checked={agreed} onChange={(e) => setAgreedVersion(e.target.checked ? p.version : null)} />
                    <Button className="w-full" disabled={!agreed} loading={action.isPending && action.variables?.action === 'acknowledge'} onClick={() => run('acknowledge')}>
                      <ShieldCheck className="h-4 w-4" /> Acknowledge
                    </Button>
                  </div>
                )}
              </CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <DL cols={1} items={[
                { label: 'Version', value: `v${p.version}` },
                { label: 'Effective date', value: p.effective_date ? fmtDate(p.effective_date) : 'Not set' },
                { label: 'Published', value: p.is_published ? fmtDateTime(p.published_at) : 'Not published' },
                { label: 'Acknowledgement', value: p.requires_acknowledgement ? 'Required from every employee' : 'Not required (for information)' },
                ...(isStaff && needsAck && p.ack_count !== null ? [{ label: 'Acknowledged so far', value: `${p.ack_count} employee${p.ack_count === 1 ? '' : 's'}` }] : []),
                { label: 'Last updated', value: fmtDateTime(p.updated_at) },
              ]} />
            </CardBody>
          </Card>
        </div>
      </div>

      {isStaff && needsAck && (
        <div className="mt-6"><PolicyStatusCard policy={p} /></div>
      )}

      {isStaff && (
        <>
          <PolicyFormModal open={editOpen} onClose={() => setEditOpen(false)} policy={p} />
          <NewVersionModal open={versionOpen} onClose={() => setVersionOpen(false)} policy={p} />
          <ConfirmDialog open={confirm === 'publish'} onClose={() => setConfirm(null)} onConfirm={() => run('publish')} loading={action.isPending}
            title="Publish policy?" confirmLabel="Publish"
            description={p.requires_acknowledgement ? `Every employee will be notified and asked to acknowledge v${p.version}.` : 'Every employee will be notified that this policy is available.'} />
          <ConfirmDialog open={confirm === 'unpublish'} onClose={() => setConfirm(null)} onConfirm={() => run('unpublish')} loading={action.isPending}
            title="Unpublish policy?" confirmLabel="Unpublish"
            description="Employees will no longer see this policy. Existing acknowledgements are kept, and you can publish it again later." />
          <ConfirmDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} onConfirm={onDelete} loading={remove.isPending} danger
            title="Delete policy?" confirmLabel="Delete"
            description={`"${p.title}" and all of its acknowledgements will be permanently deleted. This cannot be undone.`} />
        </>
      )}
    </div>
  )
}
