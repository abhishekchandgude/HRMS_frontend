import { useMutation } from '@tanstack/react-query'
import * as React from 'react'
import { Link, useSearchParams } from 'react-router'

import { errorMessage, post } from '@/api/client'
import { Alert, Button, FormField, PasswordInput } from '@/components/ui'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [pw, setPw] = React.useState('')
  const [pw2, setPw2] = React.useState('')
  const m = useMutation({ mutationFn: () => post<{ detail: string }>('/auth/reset-password/', { token, new_password: pw }) })
  const mismatch = pw2 && pw !== pw2
  return (
    <div>
      <h1>Choose a new password</h1>
      <p className="text-slate-500 mt-1 mb-6">Pick something you have not used before.</p>
      {!token && <Alert kind="error">This link is missing its token. Request a new reset email.</Alert>}
      {m.isSuccess ? (
        <Alert kind="success">{m.data.detail} <Link to="/login" className="underline font-medium">Sign in</Link></Alert>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); if (!mismatch) m.mutate() }} className="space-y-4">
          {m.isError && <Alert kind="error">{errorMessage(m.error)}</Alert>}
          <FormField label="New password" required hint="At least 8 characters.">
            <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} minLength={8} required autoFocus />
          </FormField>
          <FormField label="Confirm password" required error={mismatch ? 'Passwords do not match' : undefined}>
            <PasswordInput value={pw2} onChange={(e) => setPw2(e.target.value)} required />
          </FormField>
          <Button type="submit" className="w-full" size="lg" loading={m.isPending} disabled={!token || !!mismatch}>Reset password</Button>
        </form>
      )}
    </div>
  )
}
