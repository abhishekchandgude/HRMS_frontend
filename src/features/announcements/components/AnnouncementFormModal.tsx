import { Building2, Globe2, MapPin } from 'lucide-react'
import * as React from 'react'

import { ANNOUNCEMENT_CATEGORIES, type Announcement, type AnnouncementCategory, type AnnouncementPayload, useSaveAnnouncement } from '@/api/announcements'
import { errorMessage, fieldErrors } from '@/api/client'
import { useDepartmentsLite } from '@/api/leave'
import { useLocations } from '@/api/organization'
import { Alert, Button, Checkbox, FormField, Input, Modal, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDateTime } from '@/lib/utils'

import { fromLocalInput, toLocalInput } from '../utils'

interface Option { id: string; name: string }

interface Props {
  open: boolean
  onClose: () => void
  /** Edit this announcement; omit to create a new one. */
  announcement?: Announcement | null
  onSaved?: (a: Announcement) => void
}

/* The form mounts only while open (keyed by record), so every opening starts from fresh state. */
export function AnnouncementFormModal(props: Props) {
  if (!props.open) return null
  return <AnnouncementForm key={props.announcement?.id ?? 'new'} {...props} />
}

function AnnouncementForm({ onClose, announcement, onSaved }: Props) {
  const isEdit = !!announcement
  const save = useSaveAnnouncement()
  const depts = useDepartmentsLite()
  const locs = useLocations()

  const [title, setTitle] = React.useState(announcement?.title ?? '')
  const [body, setBody] = React.useState(announcement?.body ?? '')
  const [category, setCategory] = React.useState<AnnouncementCategory>(announcement?.category ?? 'general')
  const [audienceAll, setAudienceAll] = React.useState(announcement?.audience_all ?? true)
  const [departments, setDepartments] = React.useState<string[]>(announcement?.departments ?? [])
  const [locations, setLocations] = React.useState<string[]>(announcement?.locations ?? [])
  const [pinned, setPinned] = React.useState(announcement?.pinned ?? false)
  const [important, setImportant] = React.useState(announcement?.important ?? false)
  const [publishNow, setPublishNow] = React.useState(!announcement)
  const [publishAt, setPublishAt] = React.useState(() => toLocalInput(announcement?.publish_at))
  const [expiresAt, setExpiresAt] = React.useState(() => toLocalInput(announcement?.expires_at))
  const [localErrs, setLocalErrs] = React.useState<Record<string, string>>({})

  // Active departments / locations, plus any already-targeted ones that are no longer active.
  const deptOptions = React.useMemo(() => mergeOptions(
    (depts.data ?? []).map((d) => ({ id: d.id, name: d.name })),
    announcement ? announcement.departments.map((id, i) => ({ id, name: announcement.department_names[i] ?? 'Unknown department' })) : [],
  ), [depts.data, announcement])
  const locOptions = React.useMemo(() => mergeOptions(
    (locs.data ?? []).filter((l) => l.is_active).map((l) => ({ id: l.id, name: l.city ? `${l.name} (${l.city})` : l.name })),
    announcement ? announcement.locations.map((id, i) => ({ id, name: announcement.location_names[i] ?? 'Unknown location' })) : [],
  ), [locs.data, announcement])

  const errs = { ...fieldErrors(save.error), ...localErrs }
  const showGeneralError = save.isError && !Object.keys(fieldErrors(save.error)).length

  const submit = async () => {
    const local: Record<string, string> = {}
    if (!title.trim()) local.title = 'Title is required.'
    if (!body.trim()) local.body = 'Write the announcement text.'
    if (!audienceAll && !departments.length && !locations.length) local.audience_all = 'Pick at least one department or location, or send to everyone.'
    const schedule = isEdit || !publishNow
    if (schedule && !publishAt) local.publish_at = 'Pick when this should go live.'
    setLocalErrs(local)
    if (Object.keys(local).length) return

    const payload: AnnouncementPayload = {
      title: title.trim(),
      body,
      category,
      audience_all: audienceAll,
      departments: audienceAll ? [] : departments,
      locations: audienceAll ? [] : locations,
      pinned,
      important,
      expires_at: fromLocalInput(expiresAt),
    }
    if (schedule) payload.publish_at = fromLocalInput(publishAt) ?? undefined
    try {
      const saved = await save.mutateAsync({ id: announcement?.id, body: payload })
      if (isEdit) toast.success('Announcement updated')
      else if (saved.is_published) toast.success('Announcement published', important ? 'The audience has been notified and emailed.' : 'The audience has been notified.')
      else toast.success('Announcement scheduled', `It goes live ${fmtDateTime(saved.publish_at)}.`)
      onSaved?.(saved)
      onClose()
    } catch (err) {
      if (!Object.keys(fieldErrors(err)).length) toast.error(isEdit ? 'Could not update announcement' : 'Could not publish announcement', errorMessage(err))
    }
  }

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id])

  return (
    <Modal open onClose={onClose} size="lg" title={isEdit ? 'Edit announcement' : 'New announcement'}
      description={isEdit ? undefined : 'Post news to everyone or to specific departments and locations.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={save.isPending}>{isEdit ? 'Save changes' : publishNow ? 'Publish' : 'Schedule'}</Button>
        </>
      }>
      <div className="space-y-4">
        {showGeneralError && <Alert kind="error">{errorMessage(save.error)}</Alert>}
        {isEdit && announcement?.notified_at && (
          <Alert kind="info">The audience was notified {fmtDateTime(announcement.notified_at)}. Saving changes will not notify them again.</Alert>
        )}

        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <FormField label="Title" required error={errs.title}>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="e.g. Office closed on Friday" autoFocus />
          </FormField>
          <FormField label="Category" error={errs.category}>
            <Select value={category} onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}>
              {ANNOUNCEMENT_CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </Select>
          </FormField>
        </div>

        <FormField label="Message" required error={errs.body} hint="Supports **bold**, _italic_, `code`, bullet lists and links.">
          <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} placeholder="What do people need to know?" />
        </FormField>

        <div className="space-y-2">
          <p className="text-xs font-medium text-slate-600">Audience</p>
          <div className="inline-flex rounded-md border border-slate-300 p-0.5 text-sm">
            <SegmentButton active={audienceAll} onClick={() => setAudienceAll(true)}><Globe2 className="h-4 w-4" /> Everyone</SegmentButton>
            <SegmentButton active={!audienceAll} onClick={() => setAudienceAll(false)}><Building2 className="h-4 w-4" /> Specific teams</SegmentButton>
          </div>
          {!audienceAll && (
            <div className="space-y-2">
              <div className="grid gap-3 sm:grid-cols-2">
                <OptionList label="Departments" icon={<Building2 className="h-3.5 w-3.5" />} loading={depts.isPending} options={deptOptions} selected={departments}
                  onToggle={(id) => toggle(departments, setDepartments, id)} onClear={() => setDepartments([])} error={errs.departments} empty="No departments set up yet." />
                <OptionList label="Locations" icon={<MapPin className="h-3.5 w-3.5" />} loading={locs.isPending} options={locOptions} selected={locations}
                  onToggle={(id) => toggle(locations, setLocations, id)} onClear={() => setLocations([])} error={errs.locations} empty="No locations set up yet." />
              </div>
              <p className="text-xs text-slate-500">
                {departments.length && locations.length
                  ? 'Reaches people in one of the selected departments AND at one of the selected locations.'
                  : 'Reaches people in any of the selected departments or locations.'}
              </p>
            </div>
          )}
          {errs.audience_all && <p className="text-xs text-rose-600">{errs.audience_all}</p>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <p className="text-xs font-medium text-slate-600">Publish{isEdit ? ' at' : ''}<span className="ml-0.5 text-rose-500">*</span></p>
            {!isEdit && (
              <div className="inline-flex rounded-md border border-slate-300 p-0.5 text-sm">
                <SegmentButton active={publishNow} onClick={() => setPublishNow(true)}>Now</SegmentButton>
                <SegmentButton active={!publishNow} onClick={() => setPublishNow(false)}>Schedule</SegmentButton>
              </div>
            )}
            {(isEdit || !publishNow) && (
              <FormField error={errs.publish_at} hint={isEdit ? undefined : 'The audience is notified when it goes live.'}>
                <Input type="datetime-local" value={publishAt} onChange={(e) => setPublishAt(e.target.value)} aria-invalid={!!errs.publish_at} />
              </FormField>
            )}
          </div>
          <FormField label="Expires at" error={errs.expires_at} hint="Optional. Hidden from the feed after this time.">
            <Input type="datetime-local" value={expiresAt} min={publishAt || undefined} onChange={(e) => setExpiresAt(e.target.value)} aria-invalid={!!errs.expires_at} />
          </FormField>
        </div>

        <div className="flex flex-col gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
          <Checkbox label="Pin to the top of the feed" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          <Checkbox label="Important: also email the audience" checked={important} onChange={(e) => setImportant(e.target.checked)} />
          {isEdit && important && !announcement?.important && announcement?.notified_at && (
            <p className="text-xs text-amber-700">The audience was already notified, so no email will be sent for this change.</p>
          )}
        </div>
      </div>
    </Modal>
  )
}

function mergeOptions(base: Option[], extra: Option[]): Option[] {
  const seen = new Set(base.map((o) => o.id))
  return [...base, ...extra.filter((o) => !seen.has(o.id))].sort((a, b) => a.name.localeCompare(b.name))
}

function SegmentButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active}
      className={cn('inline-flex items-center gap-1.5 rounded px-3 py-1 font-medium transition-colors', active ? 'bg-primary-600 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100')}>
      {children}
    </button>
  )
}

function OptionList({ label, icon, options, selected, onToggle, onClear, loading, error, empty }: {
  label: string
  icon: React.ReactNode
  options: Option[]
  selected: string[]
  onToggle: (id: string) => void
  onClear: () => void
  loading: boolean
  error?: string
  empty: string
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-600">{icon} {label}</span>
        {selected.length > 0 && (
          <button type="button" onClick={onClear} className="text-xs text-slate-500 hover:text-primary-700">{selected.length} selected · clear</button>
        )}
      </div>
      <div className={cn('max-h-44 overflow-y-auto rounded-md border bg-white p-2', error ? 'border-rose-500' : 'border-slate-300')}>
        {loading ? (
          <div className="space-y-2"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-4 w-2/3" /></div>
        ) : !options.length ? (
          <p className="px-1 py-2 text-xs text-slate-500">{empty}</p>
        ) : (
          <div className="flex flex-col gap-1.5">
            {options.map((o) => <Checkbox key={o.id} label={o.name} checked={selected.includes(o.id)} onChange={() => onToggle(o.id)} />)}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-rose-600">{error}</p>}
    </div>
  )
}
