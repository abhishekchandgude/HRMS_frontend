import { useMutation } from '@tanstack/react-query'
import * as React from 'react'
import { Link } from 'react-router'

import { errorMessage, post } from '@/api/client'
import { Alert, Button, FormField, Input } from '@/components/ui'

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState('')
  const m = useMutation({ mutationFn: () => post<{ detail: string }>('/auth/forgot-password/', { email }) })
  return (
    <div>
      <h1>Reset your password</h1>
      <p className="text-slate-500 mt-1 mb-6">Enter your email and we will send you a reset link.</p>
      {m.isSuccess ? (
        <Alert kind="success">{m.data.detail}</Alert>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); m.mutate() }} className="space-y-4">
          {m.isError && <Alert kind="error">{errorMessage(m.error)}</Alert>}
          <FormField label="Email" required>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </FormField>
          <Button type="submit" className="w-full" size="lg" loading={m.isPending}>Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-primary-600 hover:underline">Back to sign in</Link></p>
    </div>
  )
}
