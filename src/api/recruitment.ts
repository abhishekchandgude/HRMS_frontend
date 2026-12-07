import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { del, get, type Paginated, patch, post } from '@/api/client'

/* ==========================================================================
 * Types (mirror apps/recruitment/serializers.py)
 * ======================================================================== */
export type JobStatus = 'draft' | 'open' | 'on_hold' | 'closed'
export type EmploymentType = 'full_time' | 'part_time' | 'contract' | 'intern'
export type Stage = 'applied' | 'screening' | 'interview' | 'offer' | 'hired' | 'rejected' | 'withdrawn'
export type CandidateSource = 'careers_page' | 'referral' | 'job_board' | 'agency' | 'linkedin' | 'other'
export type InterviewMode = 'onsite' | 'video' | 'phone'
export type InterviewStatus = 'scheduled' | 'completed' | 'cancelled' | 'no_show'
export type Recommendation = 'strong_yes' | 'yes' | 'no' | 'strong_no'
export type OfferStatus = 'draft' | 'sent' | 'accepted' | 'declined' | 'withdrawn'

export interface UserBrief {
  id: string
  full_name: string
  email: string
}

export interface JobOpening {
  id: string
  title: string
  code: string
  department: string | null
  department_name: string | null
  designation: string | null
  designation_title: string | null
  location: string | null
  location_name: string | null
  employment_type: EmploymentType
  openings: number
  description: string
  requirements: string
  experience_min: number | null
  experience_max: number | null
  salary_range: string
  show_salary: boolean
  status: JobStatus
  hiring_manager: string | null
  hiring_manager_name: string | null
  is_public: boolean
  posted_on: string | null
  closed_on: string | null
  applications_count: number
  active_count: number
  hired_count: number
  created_at: string
  updated_at: string
}

export type JobInput = Partial<
  Pick<
    JobOpening,
    | 'title'
    | 'code'
    | 'department'
    | 'designation'
    | 'location'
    | 'employment_type'
    | 'openings'
    | 'description'
    | 'requirements'
    | 'experience_min'
    | 'experience_max'
    | 'salary_range'
    | 'show_salary'
    | 'status'
    | 'hiring_manager'
    | 'is_public'
  >
>

export interface Candidate {
  id: string
  full_name: string
  email: string
  phone: string
  current_company: string
  current_title: string
  total_experience: string | null
  resume: string | null
  resume_name: string | null
  linkedin_url: string
  source: CandidateSource
  referred_by: string | null
  referred_by_name: string | null
  tags: string[]
  notes: string
  applications_count: number
  created_at: string
  updated_at: string
}

export interface StageEvent {
  id: string
  from_stage: Stage | ''
  to_stage: Stage
  by: string | null
  by_name: string | null
  note: string
  created_at: string
}

export interface InterviewFeedback {
  id: string
  interview: string
  interviewer: string
  interviewer_detail: UserBrief | null
  rating: number
  recommendation: Recommendation
  strengths: string
  concerns: string
  created_at: string
  updated_at: string
}

export interface Interview {
  id: string
  application: string
  candidate_id: string
  candidate_name: string
  job_id: string
  job_title: string
  round_name: string
  scheduled_at: string
  duration_minutes: number
  mode: InterviewMode
  location: string
  meeting_link: string
  interviewers: string[]
  interviewers_detail: UserBrief[]
  status: InterviewStatus
  notes: string
  feedback: InterviewFeedback[]
  my_feedback_pending: boolean
  is_interviewer: boolean
  created_at: string
}

export interface InterviewInput {
  application?: string
  round_name?: string
  scheduled_at?: string
  duration_minutes?: number
  mode?: InterviewMode
  location?: string
  meeting_link?: string
  interviewers?: string[]
  status?: InterviewStatus
  notes?: string
}

export interface FeedbackInput {
  rating: number
  recommendation: Recommendation
  strengths: string
  concerns: string
}

export interface Offer {
  id: string
  application: string
  candidate_name: string
  job_title: string
  offered_ctc: string
  joining_date: string
  expiry_date: string | null
  status: OfferStatus
  offer_letter: string
  notes: string
  sent_at: string | null
  responded_at: string | null
  created_at: string
  updated_at: string
}

export interface OfferInput {
  application?: string
  offered_ctc?: string
  joining_date?: string
  expiry_date?: string | null
  status?: OfferStatus
  offer_letter?: string
  notes?: string
}

export interface ApplicationListItem {
  id: string
  candidate: string
  candidate_name: string
  candidate_email: string
  candidate_title: string
  candidate_company: string
  total_experience: string | null
  source: CandidateSource
  job: string
  job_title: string
  stage: Stage
  rating: number | null
  applied_at: string
  stage_changed_at: string
  offer_status: OfferStatus | null
  hired_employee: string | null
}

export interface ApplicationJobDetail {
  id: string
  title: string
  code: string
  status: JobStatus
  department_name: string | null
  designation_title: string | null
  location_name: string | null
  employment_type: EmploymentType
  hiring_manager: string | null
  hiring_manager_name: string | null
}

export interface ApplicationDetail extends ApplicationListItem {
  candidate_detail: Candidate
  job_detail: ApplicationJobDetail
  rejection_reason: string
  cover_letter: string
  history: StageEvent[]
  interviews: Interview[]
  offer: Offer | null
  hired_employee_code: string | null
  can_manage: boolean
  is_staff: boolean
}

export interface JobPipeline {
  job: JobOpening
  counts: Record<Stage, number>
  applications: ApplicationListItem[]
  can_manage: boolean
}

export interface RecruitmentDashboard {
  open_jobs: number
  active_candidates: number
  interviews_this_week: number
  offers_pending: number
  hires_this_month: number
  stage_counts: Record<Stage, number>
  upcoming_interviews: Interview[]
}

export interface Interviewer {
  id: string
  full_name: string
  email: string
  role: 'admin' | 'hr' | 'manager'
}

export interface HireInput {
  send_invite: boolean
  override: boolean
  date_joined?: string | null
}

export interface HireResult {
  employee_id: string
  employee_code: string
  invitation_sent: boolean
  job_closed: boolean
  application: ApplicationDetail
}

/* ---- public careers ---- */
export interface PublicCompany {
  name: string
  slug: string
  logo: string | null
  website: string | null
}

export interface PublicJob {
  id: string
  title: string
  department: string | null
  location: string | null
  employment_type: EmploymentType
  employment_type_display: string
  openings: number
  experience_min: number | null
  experience_max: number | null
  salary_range: string | null
  posted_on: string | null
}

export interface PublicJobDetail extends PublicJob {
  description: string
  requirements: string
}

export interface PublicApplyResult {
  detail: string
  already_applied: boolean
}

/* ==========================================================================
 * Query keys & helpers
 * ======================================================================== */
type Params = Record<string, unknown>

const clean = (p: Params) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== '' && v !== null))

const multipart = (body: unknown) =>
  body instanceof FormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined

export const recruitmentKeys = {
  all: ['recruitment'] as const,
  dashboard: ['recruitment', 'dashboard'] as const,
  interviewers: ['recruitment', 'interviewers'] as const,
  jobs: (params: Params) => ['recruitment', 'jobs', 'list', params] as const,
  job: (id: string) => ['recruitment', 'jobs', 'detail', id] as const,
  pipeline: (id: string) => ['recruitment', 'jobs', 'pipeline', id] as const,
  candidates: (params: Params) => ['recruitment', 'candidates', 'list', params] as const,
  candidate: (id: string) => ['recruitment', 'candidates', 'detail', id] as const,
  candidateApplications: (id: string) => ['recruitment', 'candidates', 'applications', id] as const,
  applications: (params: Params) => ['recruitment', 'applications', 'list', params] as const,
  application: (id: string) => ['recruitment', 'applications', 'detail', id] as const,
  interviews: (params: Params) => ['recruitment', 'interviews', 'list', params] as const,
  myInterviews: ['recruitment', 'interviews', 'mine'] as const,
  offers: (params: Params) => ['recruitment', 'offers', 'list', params] as const,
  publicJobs: (slug: string) => ['careers', slug, 'jobs'] as const,
  publicJob: (slug: string, id: string) => ['careers', slug, 'job', id] as const,
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>) {
  qc.invalidateQueries({ queryKey: recruitmentKeys.all })
  qc.invalidateQueries({ queryKey: ['notifications'] })
}

/** Mutations that return the full application: seed the detail cache, then refresh the rest. */
function onApplication(qc: ReturnType<typeof useQueryClient>, app: ApplicationDetail) {
  qc.setQueryData(recruitmentKeys.application(app.id), app)
  invalidateAll(qc)
}

/* ==========================================================================
 * Dashboard & lookups
 * ======================================================================== */
export function useRecruitmentDashboard() {
  return useQuery({
    queryKey: recruitmentKeys.dashboard,
    queryFn: () => get<RecruitmentDashboard>('/recruitment/dashboard/'),
  })
}

export function useInterviewers(enabled = true) {
  return useQuery({
    queryKey: recruitmentKeys.interviewers,
    queryFn: () => get<Interviewer[]>('/recruitment/interviewers/'),
    staleTime: 5 * 60_000,
    enabled,
  })
}

/* ==========================================================================
 * Jobs
 * ======================================================================== */
export function useJobs(params: Params, enabled = true) {
  return useQuery({
    queryKey: recruitmentKeys.jobs(params),
    queryFn: () => get<Paginated<JobOpening>>('/recruitment/jobs/', { params: clean(params) }),
    placeholderData: (prev) => prev,
    enabled,
  })
}

export function useJob(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.job(id),
    queryFn: () => get<JobOpening>(`/recruitment/jobs/${id}/`),
    enabled: !!id,
  })
}

export function useJobPipeline(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.pipeline(id),
    queryFn: () => get<JobPipeline>(`/recruitment/jobs/${id}/pipeline/`),
    enabled: !!id,
  })
}

export function useSaveJob() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: JobInput }) =>
      id ? patch<JobOpening>(`/recruitment/jobs/${id}/`, body) : post<JobOpening>('/recruitment/jobs/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteJob() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/recruitment/jobs/${id}/`),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ==========================================================================
 * Candidates
 * ======================================================================== */
export function useCandidates(params: Params, enabled = true) {
  return useQuery({
    queryKey: recruitmentKeys.candidates(params),
    queryFn: () => get<Paginated<Candidate>>('/recruitment/candidates/', { params: clean(params) }),
    placeholderData: (prev) => prev,
    enabled,
  })
}

export function useCandidate(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.candidate(id),
    queryFn: () => get<Candidate>(`/recruitment/candidates/${id}/`),
    enabled: !!id,
  })
}

export function useCandidateApplications(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.candidateApplications(id),
    queryFn: () => get<ApplicationListItem[]>(`/recruitment/candidates/${id}/applications/`),
    enabled: !!id,
  })
}

/** Create or update a candidate. Send FormData when a resume file is attached. */
export function useSaveCandidate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: FormData | Params }) =>
      id
        ? patch<Candidate>(`/recruitment/candidates/${id}/`, body, multipart(body))
        : post<Candidate>('/recruitment/candidates/', body, multipart(body)),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteCandidate() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/recruitment/candidates/${id}/`),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ==========================================================================
 * Applications (pipeline)
 * ======================================================================== */
export function useApplications(params: Params, enabled = true) {
  return useQuery({
    queryKey: recruitmentKeys.applications(params),
    queryFn: () => get<Paginated<ApplicationListItem>>('/recruitment/applications/', { params: clean(params) }),
    placeholderData: (prev) => prev,
    enabled,
  })
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: recruitmentKeys.application(id),
    queryFn: () => get<ApplicationDetail>(`/recruitment/applications/${id}/`),
    enabled: !!id,
  })
}

export function useCreateApplication() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (body: { candidate: string; job: string; cover_letter?: string }) =>
      post<ApplicationDetail>('/recruitment/applications/', body),
    onSuccess: (app) => onApplication(qc, app),
  })
}

export function useMoveStage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; stage: Exclude<Stage, 'hired'>; note?: string; rejection_reason?: string }) =>
      post<ApplicationDetail>(`/recruitment/applications/${id}/move/`, body),
    onSuccess: (app) => onApplication(qc, app),
  })
}

export function useRateApplication() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: number | null }) =>
      patch<ApplicationDetail>(`/recruitment/applications/${id}/`, { rating }),
    onSuccess: (app) => onApplication(qc, app),
  })
}

export function useHire() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: HireInput }) =>
      post<HireResult>(`/recruitment/applications/${id}/hire/`, body),
    onSuccess: (res) => {
      onApplication(qc, res.application)
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })
}

/* ==========================================================================
 * Interviews & feedback
 * ======================================================================== */
export function useInterviews(params: Params, enabled = true) {
  return useQuery({
    queryKey: recruitmentKeys.interviews(params),
    queryFn: () => get<Paginated<Interview>>('/recruitment/interviews/', { params: clean(params) }),
    placeholderData: (prev) => prev,
    enabled,
  })
}

/** Interviews I sit on: upcoming ones plus past ones still waiting for my feedback (max 50). */
export function useMyInterviews() {
  return useQuery({
    queryKey: recruitmentKeys.myInterviews,
    queryFn: () => get<Interview[]>('/recruitment/interviews/mine/'),
  })
}

export function useSaveInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: InterviewInput }) =>
      id ? patch<Interview>(`/recruitment/interviews/${id}/`, body) : post<Interview>('/recruitment/interviews/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteInterview() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/recruitment/interviews/${id}/`),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useSubmitFeedback() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: FeedbackInput }) =>
      post<Interview>(`/recruitment/interviews/${id}/feedback/`, body),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ==========================================================================
 * Offers (HR / admin only)
 * ======================================================================== */
export function useOffers(params: Params, enabled = true) {
  return useQuery({
    queryKey: recruitmentKeys.offers(params),
    queryFn: () => get<Paginated<Offer>>('/recruitment/offers/', { params: clean(params) }),
    placeholderData: (prev) => prev,
    enabled,
  })
}

export function useSaveOffer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: OfferInput }) =>
      id ? patch<Offer>(`/recruitment/offers/${id}/`, body) : post<Offer>('/recruitment/offers/', body),
    onSuccess: () => invalidateAll(qc),
  })
}

export function useDeleteOffer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => del(`/recruitment/offers/${id}/`),
    onSuccess: () => invalidateAll(qc),
  })
}

/* ==========================================================================
 * Public careers page (AllowAny, no auth needed)
 * ======================================================================== */
export function usePublicJobs(slug: string) {
  return useQuery({
    queryKey: recruitmentKeys.publicJobs(slug),
    queryFn: () => get<{ company: PublicCompany; jobs: PublicJob[] }>(`/recruitment/public/${slug}/jobs/`),
    enabled: !!slug,
    staleTime: 60_000,
  })
}

export function usePublicJob(slug: string, id: string) {
  return useQuery({
    queryKey: recruitmentKeys.publicJob(slug, id),
    queryFn: () => get<{ company: PublicCompany; job: PublicJobDetail }>(`/recruitment/public/${slug}/jobs/${id}/`),
    enabled: !!slug && !!id,
    staleTime: 60_000,
  })
}

export function usePublicApply(slug: string, id: string) {
  return useMutation({
    mutationFn: (body: FormData) =>
      post<PublicApplyResult>(`/recruitment/public/${slug}/jobs/${id}/apply/`, body, multipart(body)),
  })
}
