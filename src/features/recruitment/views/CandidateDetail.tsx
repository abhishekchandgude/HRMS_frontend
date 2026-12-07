import axios from 'axios'
import { Briefcase, ExternalLink, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react'
import * as React from 'react'
import { useNavigate, useParams } from 'react-router'

import { errorMessage } from '@/api/client'
import { useCandidate, useCandidateApplications, useDeleteCandidate } from '@/api/recruitment'
import { useCan } from '@/app/guards'
import { Alert, Avatar, Badge, Button, Card, CardBody, CardHeader, ConfirmDialog, DL, EmptyState, PageLoader, Skeleton, Table, TBody, THead } from '@/components/ui'
import { toast } from '@/lib/toast'
import { fmtDate } from '@/lib/utils'

import { CandidateFormModal } from '../components/CandidateFormModal'
import { BackLink, Muted, OfferStatusBadge, RatingStars, ResumeLink, StageBadge } from '../components/shared'
import { AddApplicationModal } from '../components/StageModals'
import { SOURCE_LABEL, fmtYears } from '../lib'

export default function CandidateDetail() {
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isStaff } = useCan()
  const q = useCandidate(id)
  const apps = useCandidateApplications(id)
  const remove = useDeleteCandidate()
  const [editOpen, setEditOpen] = React.useState(false)
  const [addOpen, setAddOpen] = React.useState(false)
  const [deleteOpen, setDeleteOpen] = React.useState(false)

  if (q.isPending) return <PageLoader />
  if (q.isError) {
    const status = axios.isAxiosError(q.error) ? q.error.response?.status : undefined
    return (
      <div className="max-w-xl">
        <BackLink to="/recruitment/candidates">Candidates</BackLink>
        <Alert kind={status === 404 ? 'warning' : 'error'}>
          {status === 404 ? 'This candidate does not exist, or is not linked to a job you manage or interview for.' : errorMessage(q.error)}
        </Alert>
      </div>
    )
  }

  const c = q.data
  const hired = (apps.data ?? []).some((a) => a.stage === 'hired')

  const doDelete = async () => {
    try {
      await remove.mutateAsync(c.id)
      toast.success('Candidate deleted', c.full_name)
      setDeleteOpen(false)
      navigate('/recruitment/candidates')
    } catch (err) {
      toast.error('Could not delete candidate', errorMessage(err))
      setDeleteOpen(false)
    }
  }

  return (
    <div>
      <BackLink to="/recruitment/candidates">Candidates</BackLink>

      <Card className="mb-6">
        <CardBody className="flex flex-wrap items-start gap-5">
          <Avatar name={c.full_name} size="xl" />
          <div className="min-w-[220px] flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1>{c.full_name}</h1>
              <Badge>{SOURCE_LABEL[c.source]}</Badge>
            </div>
            <p className="mt-0.5 text-slate-600">{[c.current_title, c.current_company].filter(Boolean).join(' @ ') || 'No current role on file'}{fmtYears(c.total_experience) ? <span className="text-slate-400"> · {fmtYears(c.total_experience)} experience</span> : null}</p>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600">
              <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 hover:text-primary-700"><Mail className="h-4 w-4" /> {c.email}</a>
              {c.phone && <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:text-primary-700"><Phone className="h-4 w-4" /> {c.phone}</a>}
              {c.linkedin_url && <a href={c.linkedin_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-primary-700"><ExternalLink className="h-4 w-4" /> LinkedIn</a>}
              <ResumeLink url={c.resume} name={c.resume_name} />
            </div>
            {c.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1">
                {c.tags.map((t) => <button key={t} onClick={() => navigate(`/recruitment/candidates?tag=${encodeURIComponent(t)}`)} title={`Candidates tagged ${t}`}><Badge className="hover:bg-slate-200">{t}</Badge></button>)}
              </div>
            )}
          </div>
          {isStaff && (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => setEditOpen(true)}><Pencil className="h-4 w-4" /> Edit</Button>
              <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add to job</Button>
              {!hired && <Button variant="ghost" className="text-rose-700" onClick={() => setDeleteOpen(true)} aria-label="Delete candidate"><Trash2 className="h-4 w-4" /></Button>}
            </div>
          )}
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card className="self-start">
          <CardHeader title="Applications" description="Every job this candidate is or was in the pipeline for." />
          {apps.isPending ? (
            <CardBody><Skeleton className="h-24" /></CardBody>
          ) : apps.isError ? (
            <CardBody><Alert kind="error">{errorMessage(apps.error)}</Alert></CardBody>
          ) : !apps.data.length ? (
            <EmptyState
              icon={<Briefcase className="h-8 w-8" />}
              title="Not in any pipeline"
              description={isStaff ? 'Add this candidate to a job to start tracking them.' : undefined}
              action={isStaff ? <Button size="sm" onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add to job</Button> : undefined}
              className="py-10"
            />
          ) : (
            <Table className="rounded-none border-0 border-t">
              <THead><tr><th>Job</th><th>Stage</th><th>Rating</th><th>Offer</th><th>Applied</th><th>Last change</th></tr></THead>
              <TBody>
                {apps.data.map((a) => (
                  <tr key={a.id} className="cursor-pointer" onClick={() => navigate(`/recruitment/applications/${a.id}`)}>
                    <td className="font-medium text-slate-900">{a.job_title}</td>
                    <td><StageBadge stage={a.stage} /></td>
                    <td><RatingStars value={a.rating} size="sm" /></td>
                    <td>{a.offer_status ? <OfferStatusBadge status={a.offer_status} /> : <Muted />}</td>
                    <td className="whitespace-nowrap text-slate-600">{fmtDate(a.applied_at)}</td>
                    <td className="whitespace-nowrap text-slate-600">{fmtDate(a.stage_changed_at)}</td>
                  </tr>
                ))}
              </TBody>
            </Table>
          )}
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Profile" />
            <CardBody>
              <DL
                cols={1}
                items={[
                  { label: 'Email', value: c.email },
                  { label: 'Phone', value: c.phone || <Muted /> },
                  { label: 'Current company', value: c.current_company || <Muted /> },
                  { label: 'Current title', value: c.current_title || <Muted /> },
                  { label: 'Total experience', value: fmtYears(c.total_experience) ?? <Muted /> },
                  { label: 'Source', value: SOURCE_LABEL[c.source] },
                  ...(c.referred_by_name ? [{ label: 'Referred by', value: c.referred_by_name }] : []),
                  { label: 'Resume', value: <ResumeLink url={c.resume} name={c.resume_name} /> },
                  { label: 'Added', value: fmtDate(c.created_at) },
                ]}
              />
            </CardBody>
          </Card>
          {c.notes && (
            <Card>
              <CardHeader title="Notes" />
              <CardBody><p className="whitespace-pre-wrap text-sm text-slate-700">{c.notes}</p></CardBody>
            </Card>
          )}
        </div>
      </div>

      <CandidateFormModal open={editOpen} candidate={c} onClose={() => setEditOpen(false)} />
      <AddApplicationModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        candidate={{ id: c.id, full_name: c.full_name }}
        excludeIds={(apps.data ?? []).map((a) => a.job)}
        onCreated={(app) => navigate(`/recruitment/applications/${app.id}`)}
      />
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={doDelete}
        title={`Delete ${c.full_name}?`}
        description="The candidate, their resume and all their applications, interviews and offers are removed permanently."
        confirmLabel="Delete candidate"
        danger
        loading={remove.isPending}
      />
    </div>
  )
}
