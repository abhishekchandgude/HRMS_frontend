import { useMutation, useQuery } from '@tanstack/react-query'
import * as React from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'

import { errorMessage, get, post } from '@/api/client'
import { Alert, Button, FormField, Input, PageLoader, PasswordInput } from '@/components/ui'
import { roleLabel } from '@/lib/utils'
import { type AuthPayload, useAuthStore } from '@/stores/auth'

interface Info { email: string; tenant: string; role: string; existing_user: boolean }

export default function AcceptInvitePage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const navigate = useNavigate()
  const setSession = useAuthStore((s) => s.setSession)
  const logout = useAuthStore((s) => s.logout)
  const [first, setFirst] = React.useState('')
  const [last, setLast] = React.useState('')
  const [pw, setPw] = React.useState('')

  const info = useQuery({ queryKey: ['invite', token], queryFn: () => get<Info>('/auth/invitation-info/', { params: { token } }), enabled: !!token, retry: false })
  const accept = useMutation({
    mutationFn: () => post<AuthPayload>('/auth/accept-invite/', { token, first_name: first, last_name: last, password: pw || undefined }),
    onSuccess: (data) => { logout(); setSession(data); navigate('/', { replace: true }) },
    onError: () => undefined,
  })

  if (!token) return <Alert kind="error">This invitation link is incomplete.</Alert>
  if (info.isPending) return <PageLoader />
  if (info.isError) return <Alert kind="error">{errorMessage(info.error)} <Link to="/login" className="underline">Go to sign in</Link></Alert>
  const d = info.data

  return (
    <div>
      <h1>Join {d.tenant}</h1>
      <p className="text-slate-500 mt-1 mb-6">
        You have been invited as <span className="font-medium">{roleLabel(d.role)}</span>. This invitation is for <span className="font-medium">{d.email}</span>.
      </p>
      <form onSubmit={(e) => { e.preventDefault(); accept.mutate(undefined, { onError: () => undefined }) }} className="space-y-4">
        {accept.isError && <Alert kind="error">{errorMessage(accept.error)}</Alert>}
        {d.existing_user ? (
          <Alert kind="info">You already have an HRMS account with this email. Accepting adds {d.tenant} to your organisations.</Alert>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="First name" required><Input value={first} onChange={(e) => setFirst(e.target.value)} required autoFocus /></FormField>
              <FormField label="Last name"><Input value={last} onChange={(e) => setLast(e.target.value)} /></FormField>
            </div>
            <FormField label="Create a password" required hint="At least 8 characters."><PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required /></FormField>
          </>
        )}
        <Button type="submit" className="w-full" size="lg" loading={accept.isPending}>Accept invitation</Button>
      </form>
    </div>
  )
}
