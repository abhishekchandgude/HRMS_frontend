import { Megaphone, Pencil, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useParams } from 'react-router'

import { useAnnouncement, useDeleteAnnouncement } from '@/api/announcements'
import { errorMessage } from '@/api/client'
import { useCan } from '@/app/guards'
import { Avatar, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, PageHeader, Skeleton } from '@/components/ui'
import { Markdown } from '@/features/assistant/Markdown'
import { toast } from '@/lib/toast'
import { fmtDateTime, fmtRelative } from '@/lib/utils'

import { AnnouncementFormModal } from './components/AnnouncementFormModal'
import { ReadReceiptsCard } from './components/ReadReceiptsCard'
import { AnnouncementCategoryBadge, AnnouncementStateBadge, BackLink, ImportantBadge, PinnedBadge } from './components/shared'
import { announcementState, audienceLabel } from './utils'

export default function AnnouncementDetail() {
  const { id } = useParams()
  const { isStaff } = useCan()
  const navigate = useNavigate()
  const q = useAnnouncement(id)
  const remove = useDeleteAnnouncement()
  const [editOpen, setEditOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const back = <BackLink to={isStaff ? '/announcements/manage' : '/announcements'} label={isStaff ? 'All announcements' : 'Announcements'} />

  if (q.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-64" />
      </div>
    )
  }
  if (q.isError) {
    return (
      <div>
        <PageHeader title="Announcement" breadcrumb={back} />
        <Card>
          <EmptyState icon={<Megaphone className="h-10 w-10" />} title="This announcement is not available"
            description={isStaff ? errorMessage(q.error) : 'It may have expired, been removed, or not be addressed to you.'}
            action={<Button variant="secondary" onClick={() => navigate('/announcements')}>Back to announcements</Button>} />
        </Card>
      </div>
    )
  }

  const a = q.data
  const state = announcementState(a)
  const onDelete = async () => {
    try {
      await remove.mutateAsync(a.id)
      toast.success('Announcement deleted')
      navigate(isStaff ? '/announcements/manage' : '/announcements', { replace: true })
    } catch (err) {
      toast.error('Could not delete announcement', errorMessage(err))
    }
  }

  return (
    <div>
      <PageHeader title={a.title} breadcrumb={back}
        actions={isStaff ? <>
          <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
          <Button variant="secondary" className="text-rose-600" onClick={() => setDeleteOpen(true)}><Trash2 className="h-4 w-4" /> Delete</Button>
        </> : undefined} />

      <div className={isStaff ? 'grid gap-6 lg:grid-cols-[1fr_320px]' : 'max-w-3xl'}>
        <Card className="min-w-0 self-start">
          <CardBody className="space-y-4 py-5">
            <div className="flex flex-wrap items-center gap-2">
              {isStaff && <AnnouncementStateBadge a={a} />}
              {a.pinned && <PinnedBadge />}
              {a.important && <ImportantBadge />}
              <AnnouncementCategoryBadge category={a.category} />
            </div>
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <Avatar name={a.author_name ?? 'HR'} />
              <div className="text-sm">
                <p className="font-medium text-slate-900">{a.author_name ?? 'HR team'}</p>
                <p className="text-xs text-slate-500">
                  <span title={fmtDateTime(a.publish_at)}>{state === 'scheduled' ? `Scheduled for ${fmtDateTime(a.publish_at)}` : `Posted ${fmtRelative(a.publish_at)}`}</span>
                  {!a.audience_all && <> · For {audienceLabel(a)}</>}
                </p>
              </div>
            </div>
            <div className="text-sm leading-relaxed text-slate-800"><Markdown text={a.body} /></div>
            {a.expires_at && state !== 'expired' && <p className="text-xs text-slate-400">This announcement expires {fmtDateTime(a.expires_at)}.</p>}
          </CardBody>
        </Card>

        {isStaff && (
          <Card className="self-start">
            <CardHeader title="Details" />
            <CardBody>
              <DL cols={1} items={[
                { label: 'Status', value: <AnnouncementStateBadge a={a} /> },
                { label: 'Audience', value: audienceLabel(a) },
                { label: 'Publish at', value: fmtDateTime(a.publish_at) },
                { label: 'Expires at', value: a.expires_at ? fmtDateTime(a.expires_at) : 'Never' },
                { label: 'Audience notified', value: a.notified_at ? `${fmtDateTime(a.notified_at)}${a.important ? ' (with email)' : ''}` : state === 'scheduled' ? 'When it goes live' : 'Not yet' },
                { label: 'Last updated', value: fmtDateTime(a.updated_at) },
              ]} />
            </CardBody>
          </Card>
        )}
      </div>

      {isStaff && (
        <div className="mt-6">
          <ReadReceiptsCard announcementId={a.id} scheduled={state === 'scheduled'} />
        </div>
      )}

      {isStaff && (
        <>
          <AnnouncementFormModal open={editOpen} onClose={() => setEditOpen(false)} announcement={a} />
          <ConfirmDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} onConfirm={onDelete} loading={remove.isPending} danger
            title="Delete announcement?" confirmLabel="Delete"
            description={`"${a.title}" and its read receipts will be permanently removed. This cannot be undone.`} />
        </>
      )}
    </div>
  )
}
