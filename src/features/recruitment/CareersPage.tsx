import axios from 'axios'
import { ArrowLeft, ArrowRight, Briefcase, Building2, CheckCircle2, Clock, ExternalLink, Info, MapPin, Search, Users, Wallet } from 'lucide-react'
import * as React from 'react'
import { Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router'

import { errorMessage, fieldErrors } from '@/api/client'
import { type PublicApplyResult, type PublicCompany, type PublicJob, usePublicApply, usePublicJob, usePublicJobs } from '@/api/recruitment'
import { Alert, Button, Card, CardBody, EmptyState, FormField, Input, Select, Skeleton, Textarea } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, initials } from '@/lib/utils'

import { FormattedText } from './components/shared'
import { EMPLOYMENT_TYPES, RESUME_ACCEPT, experienceRange, postedLabel, resumeProblem } from './lib'

/**
 * Public careers page of a company: /careers/:slug/*.
 * No login: it only uses the AllowAny endpoints under /recruitment/public/<slug>/.
 */
export default function CareersPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const list = usePublicJobs(slug)
  const company = list.data?.company

  React.useEffect(() => {
    const previous = document.title
    if (company) document.title = `Careers at ${company.name}`
    return () => { document.title = previous }
  }, [company])

  const notFound = list.isError && axios.isAxiosError(list.error) && list.error.response?.status === 404

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <CareersHeader company={company} loading={list.isPending} slug={slug} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {notFound ? (
          <EmptyState
            icon={<Building2 className="h-12 w-12" />}
            title="We couldn’t find this careers page"
            description="The company may have changed its link, or the page is no longer available. Check the address and try again."
            className="py-24"
          />
        ) : list.isError ? (
          <Alert kind="error">{errorMessage(list.error, 'Could not load open positions. Please try again later.')}</Alert>
        ) : (
          <Routes>
            <Route index element={<JobBoard slug={slug} loading={list.isPending} company={company} jobs={list.data?.jobs ?? []} />} />
            <Route path="jobs/:jobId" element={<JobPage slug={slug} />} />
            <Route path="*" element={<Navigate to={`/careers/${slug}`} replace />} />
          </Routes>
        )}
      </main>
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:px-6">
          <span>© {company?.name ?? 'Careers'}</span>
          <span>Powered by HRMS</span>
        </div>
      </footer>
    </div>
  )
}

/* ------------------------------------------------------------------ header */
function CompanyLogo({ company, className }: { company?: PublicCompany; className?: string }) {
  if (company?.logo) return <img src={company.logo} alt="" className={cn('rounded-lg bg-white object-contain', className)} />
  return (
    <div className={cn('flex items-center justify-center rounded-lg bg-primary-600 font-semibold text-white', className)}>
      {company ? initials(company.name) : <Building2 className="h-5 w-5" />}
    </div>
  )
}

function CareersHeader({ company, loading, slug }: { company?: PublicCompany; loading: boolean; slug: string }) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link to={`/careers/${slug}`} className="flex min-w-0 items-center gap-3">
          <CompanyLogo company={company} className="h-10 w-10 shrink-0 text-sm" />
          <div className="min-w-0">
            {loading ? <Skeleton className="h-5 w-40" /> : <p className="truncate text-base font-semibold text-slate-900">{company?.name ?? 'Careers'}</p>}
            <p className="text-xs text-slate-500">Careers</p>
          </div>
        </Link>
        {company?.website && (
          <a href={company.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-primary-700">
            <span className="hidden sm:inline">Company website</span> <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
    </header>
  )
}

/* ------------------------------------------------------------------ job board */
function JobBoard({ slug, loading, company, jobs }: { slug: string; loading: boolean; company?: PublicCompany; jobs: PublicJob[] }) {
  const [search, setSearch] = React.useState('')
  const [department, setDepartment] = React.useState('')
  const [location, setLocation] = React.useState('')
  const [type, setType] = React.useState('')

  const departments = React.useMemo(() => [...new Set(jobs.map((j) => j.department).filter((v): v is string => !!v))].sort(), [jobs])
  const locations = React.useMemo(() => [...new Set(jobs.map((j) => j.location).filter((v): v is string => !!v))].sort(), [jobs])
  const types = EMPLOYMENT_TYPES.filter(([v]) => jobs.some((j) => j.employment_type === v))
  const needle = search.trim().toLowerCase()
  const visible = jobs.filter(
    (j) =>
      (!department || j.department === department) &&
      (!location || j.location === location) &&
      (!type || j.employment_type === type) &&
      (!needle || [j.title, j.department, j.location].some((v) => v?.toLowerCase().includes(needle))),
  )
  const filtered = !!(needle || department || location || type)
  const clear = () => { setSearch(''); setDepartment(''); setLocation(''); setType('') }

  return (
    <div>
      <section className="mb-8">
        {loading ? (
          <>
            <Skeleton className="mb-2 h-9 w-72" />
            <Skeleton className="h-5 w-48" />
          </>
        ) : (
          <>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Join {company?.name ?? 'us'}</h1>
            <p className="mt-2 text-base text-slate-600">
              {jobs.length ? `${jobs.length} open position${jobs.length === 1 ? '' : 's'}. Find the role that fits you and apply in a couple of minutes.` : 'Explore opportunities to work with us.'}
            </p>
          </>
        )}
      </section>

      {!loading && jobs.length > 1 && (
        <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative lg:col-span-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search roles…" className="pl-8" aria-label="Search roles" />
          </div>
          {departments.length > 1 && (
            <Select value={department} onChange={(e) => setDepartment(e.target.value)} aria-label="Department">
              <option value="">All departments</option>
              {departments.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
          )}
          {locations.length > 1 && (
            <Select value={location} onChange={(e) => setLocation(e.target.value)} aria-label="Location">
              <option value="">All locations</option>
              {locations.map((l) => <option key={l} value={l}>{l}</option>)}
            </Select>
          )}
          {types.length > 1 && (
            <Select value={type} onChange={(e) => setType(e.target.value)} aria-label="Employment type">
              <option value="">All job types</option>
              {types.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}</div>
      ) : !jobs.length ? (
        <Card>
          <EmptyState
            icon={<Briefcase className="h-10 w-10" />}
            title="No open positions right now"
            description="We are not hiring for any role at the moment. Please check back soon."
            action={company?.website ? <a href={company.website} target="_blank" rel="noreferrer" className="text-sm font-medium text-primary-700 hover:underline">Visit our website</a> : undefined}
          />
        </Card>
      ) : !visible.length ? (
        <Card>
          <EmptyState title="No roles match your search" description="Try a different keyword or clear the filters." action={<Button variant="secondary" onClick={clear}>Clear filters</Button>} />
        </Card>
      ) : (
        <>
          {filtered && <p className="mb-3 text-sm text-slate-500">{visible.length} of {jobs.length} positions</p>}
          <ul className="space-y-3">
            {visible.map((j) => (
              <li key={j.id}>
                <Link to={`/careers/${slug}/jobs/${j.id}`} className="group block rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-primary-300 hover:shadow-md">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-semibold text-slate-900 group-hover:text-primary-700">{j.title}</h2>
                      <JobMeta job={j} className="mt-2" />
                    </div>
                    <span className="inline-flex items-center gap-1 text-sm font-medium text-primary-700">
                      View & apply <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}

function JobMeta({ job, className }: { job: PublicJob; className?: string }) {
  const exp = experienceRange(job.experience_min, job.experience_max)
  const posted = postedLabel(job.posted_on)
  const items: [React.ElementType, string][] = []
  if (job.department) items.push([Users, job.department])
  if (job.location) items.push([MapPin, job.location])
  items.push([Briefcase, job.employment_type_display])
  if (exp) items.push([Clock, exp])
  if (job.salary_range) items.push([Wallet, job.salary_range])
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-600', className)}>
      {items.map(([Icon, label], i) => (
        <span key={i} className="inline-flex items-center gap-1.5"><Icon className="h-4 w-4 text-slate-400" />{label}</span>
      ))}
      {job.openings > 1 && <span className="text-slate-500">{job.openings} openings</span>}
      {posted && <span className="text-xs text-slate-400">{posted}</span>}
    </div>
  )
}

/* ------------------------------------------------------------------ job page */
function JobPage({ slug }: { slug: string }) {
  const { jobId = '' } = useParams<{ jobId: string }>()
  const q = usePublicJob(slug, jobId)
  const navigate = useNavigate()
  const formRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => { window.scrollTo({ top: 0 }) }, [jobId])

  const back = (
    <Link to={`/careers/${slug}`} className="mb-5 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
      <ArrowLeft className="h-4 w-4" /> All open positions
    </Link>
  )

  if (q.isPending) {
    return (
      <div>
        {back}
        <Skeleton className="mb-3 h-9 w-2/3" />
        <Skeleton className="mb-8 h-5 w-1/2" />
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <Skeleton className="h-80" />
          <Skeleton className="h-96" />
        </div>
      </div>
    )
  }
  if (q.isError) {
    const status = axios.isAxiosError(q.error) ? q.error.response?.status : undefined
    return (
      <div>
        {back}
        <Card>
          <EmptyState
            icon={<Briefcase className="h-10 w-10" />}
            title={status === 404 ? 'This position is no longer open' : 'Could not load this position'}
            description={status === 404 ? 'It may have been filled or closed. Have a look at the other open roles.' : errorMessage(q.error)}
            action={<Button onClick={() => navigate(`/careers/${slug}`)}>See open positions</Button>}
          />
        </Card>
      </div>
    )
  }

  const job = q.data.job
  return (
    <div>
      {back}
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900">{job.title}</h1>
          <JobMeta job={job} className="mt-3" />
        </div>
        <Button size="lg" className="lg:hidden" onClick={() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>Apply now</Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 text-lg font-semibold text-slate-900">About the role</h2>
            {job.description ? <FormattedText text={job.description} className="text-[15px]" /> : <p className="text-slate-500">Details will be shared during the process.</p>}
          </section>
          {job.requirements && (
            <section>
              <h2 className="mb-3 text-lg font-semibold text-slate-900">What we’re looking for</h2>
              <FormattedText text={job.requirements} className="text-[15px]" />
            </section>
          )}
        </div>
        <div ref={formRef} className="scroll-mt-6 lg:sticky lg:top-6 lg:self-start">
          <ApplyCard slug={slug} jobId={job.id} jobTitle={job.title} />
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ apply form */
const APPLY_FIELDS = ['name', 'email', 'phone', 'resume', 'cover_letter', 'linkedin_url']

function ApplyCard({ slug, jobId, jobTitle }: { slug: string; jobId: string; jobTitle: string }) {
  const apply = usePublicApply(slug, jobId)
  const [name, setName] = React.useState('')
  const [email, setEmail] = React.useState('')
  const [phone, setPhone] = React.useState('')
  const [linkedin, setLinkedin] = React.useState('')
  const [cover, setCover] = React.useState('')
  const [resume, setResume] = React.useState<File | null>(null)
  const [website, setWebsite] = React.useState('') // honeypot: real people never see or fill it
  const [result, setResult] = React.useState<PublicApplyResult | null>(null)
  const [touched, setTouched] = React.useState(false)
  const errs = fieldErrors(apply.error)
  const resumeError = resumeProblem(resume)
  const general = apply.isError && !APPLY_FIELDS.some((k) => errs[k]) ? errorMessage(apply.error, 'Could not send your application. Please try again.') : null

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!name.trim() || !email.trim() || !resume || resumeError) return
    const fd = new FormData()
    fd.append('name', name.trim())
    fd.append('email', email.trim())
    fd.append('phone', phone.trim())
    fd.append('linkedin_url', linkedin.trim())
    fd.append('cover_letter', cover)
    fd.append('website', website)
    fd.append('resume', resume)
    try {
      setResult(await apply.mutateAsync(fd))
    } catch (err) {
      if (!APPLY_FIELDS.some((k) => fieldErrors(err)[k])) toast.error('Application not sent', errorMessage(err))
    }
  }

  if (result) {
    return (
      <Card>
        <CardBody className="flex flex-col items-center py-8 text-center">
          {result.already_applied ? <Info className="mb-3 h-12 w-12 text-sky-600" /> : <CheckCircle2 className="mb-3 h-12 w-12 text-emerald-600" />}
          <h2 className="text-lg font-semibold text-slate-900">{result.already_applied ? 'You’ve already applied' : 'Application sent'}</h2>
          <p className="mt-2 text-sm text-slate-600">{result.detail}</p>
          <Link to={`/careers/${slug}`} className="mt-5 text-sm font-medium text-primary-700 hover:underline">See other open positions</Link>
        </CardBody>
      </Card>
    )
  }

  return (
    <Card id="apply">
      <div className="border-b border-slate-100 px-5 py-4">
        <h2 className="text-base font-semibold text-slate-900">Apply for this role</h2>
        <p className="mt-0.5 text-xs text-slate-500">{jobTitle}</p>
      </div>
      <form className="space-y-4 px-5 py-4" onSubmit={submit} noValidate>
        {general && <Alert kind="error">{general}</Alert>}
        <FormField label="Full name" required error={errs.name ?? (touched && !name.trim() ? 'Enter your full name.' : undefined)}>
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={160} aria-invalid={!!errs.name || (touched && !name.trim())} />
        </FormField>
        <FormField label="Email" required error={errs.email ?? (touched && !email.trim() ? 'Enter your email address.' : undefined)}>
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" aria-invalid={!!errs.email || (touched && !email.trim())} />
        </FormField>
        <FormField label="Phone" error={errs.phone}>
          <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" maxLength={32} />
        </FormField>
        <FormField label="LinkedIn profile" error={errs.linkedin_url}>
          <Input type="url" value={linkedin} onChange={(e) => setLinkedin(e.target.value)} placeholder="https://linkedin.com/in/…" />
        </FormField>
        <FormField label="Resume" required error={resumeError ?? errs.resume ?? (touched && !resume ? 'Attach your resume.' : undefined)} hint="PDF, DOC or DOCX, up to 5 MB.">
          <input
            type="file"
            accept={RESUME_ACCEPT}
            onChange={(e) => setResume(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-primary-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-700 hover:file:bg-primary-100"
          />
        </FormField>
        <FormField label="Cover letter" error={errs.cover_letter} hint={cover.length > 4500 ? `${5000 - cover.length} characters left` : 'Optional'}>
          <Textarea rows={5} value={cover} onChange={(e) => setCover(e.target.value)} maxLength={5000} placeholder="Tell us why you’re a good fit." />
        </FormField>
        {/* honeypot (spam trap): hidden from people and assistive tech */}
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label>
            Website
            <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </label>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={apply.isPending}>Submit application</Button>
        <p className="text-center text-xs text-slate-400">Your details are shared only with the hiring team.</p>
      </form>
    </Card>
  )
}
