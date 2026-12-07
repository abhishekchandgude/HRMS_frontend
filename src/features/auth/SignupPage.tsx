import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { Building2, Check, Clock, Loader2, Plus, Search } from 'lucide-react'
import * as React from 'react'
import { Link } from 'react-router'
import { z } from 'zod'

import { type CompanyMatch, type SignupResult, useCompanyLookup, useSignup } from '@/api/auth'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Button, CopyButton, FormField, Input, PasswordInput, Select } from '@/components/ui'
import { browserDefaults, countryList, isKnownTimeZone, timeZoneList } from '@/lib/geo'
import { useDebounced } from '@/lib/useDebounced'
import { cn } from '@/lib/utils'

type Mode = 'join' | 'new'

const schema = z
  .object({
    mode: z.enum(['join', 'new']),
    company: z.string(),
    company_name: z.string().optional(),
    first_name: z.string().trim().min(1, 'First name is required'),
    last_name: z.string().optional(),
    email: z.email('Enter a valid email'),
    password: z.string().min(8, 'At least 8 characters'),
    timezone: z.string(),
    country: z.string(),
  })
  .superRefine((v, ctx) => {
    if (v.mode === 'join') {
      if (!v.company) ctx.addIssue({ code: 'custom', path: ['company'], message: 'Find your company with your work email or its company code' })
      return
    }
    if ((v.company_name ?? '').trim().length < 2) ctx.addIssue({ code: 'custom', path: ['company_name'], message: 'Company name is required' })
    if (!isKnownTimeZone(v.timezone)) ctx.addIssue({ code: 'custom', path: ['timezone'], message: 'Pick a time zone from the list' })
    if (!countryList().some((c) => c.code === v.country)) ctx.addIssue({ code: 'custom', path: ['country'], message: 'Pick a country' })
  })
type Form = z.infer<typeof schema>

/** Domain of a complete-looking email, or '' while it is still being typed. */
function domainOf(email: string): string {
  const m = /^[^\s@]+@([a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,})$/i.exec(email.trim())
  return m ? m[1].toLowerCase() : ''
}

export default function SignupPage() {
  const signup = useSignup()
  const [done, setDone] = React.useState<SignupResult | null>(null)
  const { register, handleSubmit, setError, clearErrors, setValue, watch, formState: { errors } } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { mode: 'join', company: '', ...browserDefaults() },
  })
  const mode = watch('mode')

  const switchMode = (next: Mode) => {
    setValue('mode', next)
    clearErrors(['company', 'company_name', 'timezone', 'country'])
  }

  const onSubmit = async ({ mode, company, company_name, timezone, country, ...person }: Form) => {
    const body = mode === 'new' ? { ...person, company_name: company_name?.trim(), timezone, country } : { ...person, tenant_id: company }
    try {
      setDone(await signup.mutateAsync(body))
    } catch (err) {
      for (const [k, v] of Object.entries(fieldErrors(err))) setError((k === 'tenant_id' ? 'company' : k) as keyof Form, { message: v })
    }
  }

  if (done) {
    const join = done.status === 'join_pending'
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700"><Clock className="h-6 w-6" /></div>
        <h1>Waiting for approval</h1>
        <p className="mt-2 text-slate-600">
          {join ? (
            <>Your request to join <b>{done.company}</b> was sent to its administrators. They will approve it and choose your role.</>
          ) : (
            <><b>{done.company}</b> has been registered. A platform administrator reviews every new organisation before it can be used.</>
          )}
        </p>
        {!join && done.company_code && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Your company code</p>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <p className="truncate font-mono text-lg font-semibold text-slate-900">{done.company_code}</p>
              <CopyButton value={done.company_code} />
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Once your company is approved, employees enter this code when they sign up to ask to join. You approve each request.
              It is also in the approval email and under Settings → Company.
            </p>
          </div>
        )}
        <p className="mt-4 text-sm text-slate-500">We will email <b>{done.email}</b> as soon as it is approved. You can then sign in with the password you just chose.</p>
        <Link to="/login" className="mt-6 inline-block text-primary-600 font-medium hover:underline">Back to sign in</Link>
      </div>
    )
  }

  const isNew = mode === 'new'
  return (
    <div>
      <h1>Create your account</h1>
      <p className="text-sm text-slate-500 mt-1 mb-4">
        {isNew ? 'Your company becomes active once a platform administrator approves it.' : 'Ask to join your company. Its administrators approve new members.'}
      </p>

      <div role="radiogroup" aria-label="Account type" className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium">
        {([['join', 'Join my company', 'Join company', Building2], ['new', 'Register a new company', 'New company', Plus]] as const).map(([value, label, short, Icon]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            aria-label={label}
            onClick={() => switchMode(value)}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
              mode === value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-700',
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate sm:hidden">{short}</span>
            <span className="truncate hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid grid-cols-2 sm:grid-cols-6 gap-x-3 sm:gap-x-4 gap-y-3" noValidate>
        {signup.isError && !Object.keys(fieldErrors(signup.error)).length && <Alert kind="error" className="col-span-2 sm:col-span-6">{errorMessage(signup.error)}</Alert>}
        {isNew && (
          <>
            <FormField className="col-span-2" label="Company name" error={errors.company_name?.message} required>
              <Input {...register('company_name')} placeholder="Acme Corp" autoComplete="organization" />
            </FormField>
            <FormField className="col-span-1 sm:col-span-2" label="Time zone" error={errors.timezone?.message}>
              <Input list="signup-timezones" {...register('timezone')} placeholder="Search…" autoComplete="off" spellCheck={false} />
              <datalist id="signup-timezones">
                {timeZoneList().map((t) => <option key={t.id} value={t.id} label={t.offset} />)}
              </datalist>
            </FormField>
            <FormField className="col-span-1 sm:col-span-2" label="Country" error={errors.country?.message}>
              <Select {...register('country')} autoComplete="country">
                {countryList().map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
              </Select>
            </FormField>
          </>
        )}
        <FormField className="col-span-1 sm:col-span-3" label="First name" error={errors.first_name?.message} required>
          <Input autoFocus autoComplete="given-name" {...register('first_name')} />
        </FormField>
        <FormField className="col-span-1 sm:col-span-3" label="Last name" error={errors.last_name?.message}>
          <Input autoComplete="family-name" {...register('last_name')} />
        </FormField>
        <FormField className="col-span-2 sm:col-span-3" label="Work email" error={errors.email?.message} required>
          <Input type="email" autoComplete="email" placeholder="name@company.com" {...register('email')} />
        </FormField>
        <FormField className="col-span-2 sm:col-span-3" label="Password" error={errors.password?.message} hint="8+ characters, not all numbers." required>
          <PasswordInput autoComplete="new-password" {...register('password')} />
        </FormField>
        {!isNew && (
          <CompanyFinder
            className="col-span-2 sm:col-span-6"
            email={watch('email') ?? ''}
            selected={watch('company')}
            error={errors.company?.message}
            onSelect={(id) => { setValue('company', id); if (id) clearErrors('company') }}
            onRegisterNew={() => switchMode('new')}
          />
        )}
        <Button type="submit" className="col-span-2 sm:col-span-6 w-full mt-1" size="lg" loading={signup.isPending}>
          {isNew ? 'Submit for approval' : 'Request to join'}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-slate-600">
        Already have an account? <Link to="/login" className="text-primary-600 font-medium hover:underline">Sign in</Link>
      </p>
    </div>
  )
}

/** Finds the company to join from the work email's domain, or from a company code the admin shared. */
function CompanyFinder({ email, selected, error, onSelect, onRegisterNew, className }: {
  email: string
  selected: string
  error?: string
  onSelect: (id: string) => void
  onRegisterNew: () => void
  className?: string
}) {
  const domain = useDebounced(domainOf(email), 500)
  const [codeOpen, setCodeOpen] = React.useState(false)
  const [codeInput, setCodeInput] = React.useState('')
  const [code, setCode] = React.useState('')
  const usingCode = codeOpen && !!code
  const lookup = useCompanyLookup(usingCode ? { code } : domain ? { domain } : null)
  const matches: CompanyMatch[] = React.useMemo(() => lookup.data?.matches ?? [], [lookup.data])

  // keep the selection valid for the current results; a single match is picked automatically
  React.useEffect(() => {
    if (lookup.isFetching) return
    const want = matches.some((m) => m.id === selected) ? selected : matches.length === 1 ? matches[0].id : ''
    if (want !== selected) onSelect(want)
  }, [matches, selected, lookup.isFetching, onSelect])

  // the code box also appears without the link (after a failed email match), so searching opens code mode
  const findByCode = () => { if (codeInput.trim()) { setCodeOpen(true); setCode(codeInput.trim()) } }
  const codeBox = (
    <div className="mt-2 flex gap-2">
      <Input
        aria-label="Company code"
        placeholder="Company code, e.g. acme"
        value={codeInput}
        onChange={(e) => setCodeInput(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); findByCode() } }}
        className="h-9"
        autoComplete="off"
        spellCheck={false}
      />
      <Button type="button" variant="secondary" onClick={findByCode} disabled={!codeInput.trim()} loading={usingCode && lookup.isFetching}>
        {!(usingCode && lookup.isFetching) && <Search />} Find
      </Button>
    </div>
  )
  const linkClass = 'font-medium text-primary-600 hover:underline focus:outline-none focus-visible:underline'

  let body: React.ReactNode
  if (lookup.isFetching && !usingCode) {
    body = <p className="flex items-center gap-2 text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Looking for your company…</p>
  } else if (matches.length) {
    body = (
      <>
        <div role="radiogroup" aria-label="Your company" className="flex flex-wrap gap-2">
          {matches.map((m) => (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={m.id === selected}
              onClick={() => onSelect(m.id)}
              className={cn(
                'inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500',
                m.id === selected ? 'border-primary-500 bg-primary-50 text-primary-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50',
              )}
            >
              {m.id === selected ? <Check className="h-4 w-4" aria-hidden /> : <Building2 className="h-4 w-4 text-slate-400" aria-hidden />}
              {m.name}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          {usingCode ? <>Found by company code.</> : <>Found from <b>@{domain}</b>.</>}{' '}
          {matches.length > 1 && 'Pick yours. '}
          {usingCode
            ? <button type="button" className={linkClass} onClick={() => { setCodeOpen(false); setCode(''); setCodeInput('') }}>Use my email instead</button>
            : <button type="button" className={linkClass} onClick={() => setCodeOpen(true)}>Not yours? Use a company code</button>}
        </p>
        {codeOpen && !usingCode && codeBox}
      </>
    )
  } else if (lookup.isError) {
    body = <><p className="text-rose-600">{errorMessage(lookup.error)}</p>{codeBox}</>
  } else if (usingCode && lookup.isSuccess) {
    body = (
      <>
        <p className="text-slate-600">No company uses the code <b>{code}</b>. Check it with your administrator, or <button type="button" className={linkClass} onClick={onRegisterNew}>register a new company</button>.</p>
        {codeBox}
      </>
    )
  } else if (domain && lookup.isSuccess) {
    body = (
      <>
        <p className="text-slate-600">
          {lookup.data.personal_email
            ? <>A personal address can’t identify your company. Use your work email, or enter the company code from your administrator.</>
            : <>No company found for <b>@{domain}</b>. Enter the company code from your administrator, or <button type="button" className={linkClass} onClick={onRegisterNew}>register a new company</button>.</>}
        </p>
        {codeBox}
      </>
    )
  } else {
    body = (
      <>
        <p className="text-slate-500">
          We’ll find your company from your work email.{' '}
          {!codeOpen && <>Or <button type="button" className={linkClass} onClick={() => setCodeOpen(true)}>enter a company code</button>.</>}
        </p>
        {codeOpen && codeBox}
      </>
    )
  }

  return (
    <div className={className}>
      <p className="mb-1.5 text-[13px] font-medium text-slate-700">Company<span className="text-rose-500 ml-0.5">*</span></p>
      <div className={cn('rounded-lg border bg-slate-50/60 px-3 py-2.5 text-sm', error ? 'border-rose-300' : 'border-slate-200')} aria-live="polite">
        {body}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  )
}
