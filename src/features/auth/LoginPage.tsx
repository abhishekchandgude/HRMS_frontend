import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Lock, Mail } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'

import { useLogin } from '@/api/auth'
import { errorMessage } from '@/api/client'
import { Alert, Button, Input, Label, PasswordInput } from '@/components/ui'

const schema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
type Form = z.infer<typeof schema>

const iconClass = 'pointer-events-none absolute z-10 left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400'
const fieldClass = 'h-11 pl-10 text-sm'

export default function LoginPage() {
  const login = useLogin()
  const navigate = useNavigate()
  const location = useLocation()
  const { register, handleSubmit, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: Form) => {
    try {
      await login.mutateAsync(values)
    } catch {
      return // error is rendered from login.error
    }
    const from = (location.state as { from?: string } | null)?.from
    navigate(from && from !== '/login' ? from : '/', { replace: true })
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-[1.65rem]">Sign in to your account</h1>
        <p className="mt-2 text-slate-500">Welcome back. Please enter your details.</p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {login.isError && <Alert kind="error">{errorMessage(login.error)}</Alert>}

        <div>
          <Label htmlFor="login-email" className="text-sm text-slate-700 mb-1.5">Work email</Label>
          <div className="relative">
            <Mail className={iconClass} aria-hidden />
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              placeholder="name@company.com"
              autoFocus
              className={fieldClass}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              {...register('email')}
            />
          </div>
          {errors.email && <p id="login-email-error" className="mt-1.5 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <Label htmlFor="login-password" className="mb-0 text-sm text-slate-700">Password</Label>
            <Link to="/forgot-password" className="text-xs font-medium text-primary-600 hover:text-primary-700 hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <Lock className={iconClass} aria-hidden />
            <PasswordInput
              id="login-password"
              autoComplete="current-password"
              placeholder="Enter your password"
              className={fieldClass}
              aria-invalid={!!errors.password}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              {...register('password')}
            />
          </div>
          {errors.password && <p id="login-password-error" className="mt-1.5 text-xs text-rose-600">{errors.password.message}</p>}
        </div>

        <Button type="submit" className="group w-full h-11 text-sm font-semibold" size="lg" loading={login.isPending}>
          {login.isPending ? 'Signing in…' : 'Sign in'}
          {!login.isPending && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
        </Button>
      </form>

      <div className="relative my-8">
        <div className="absolute inset-0 flex items-center" aria-hidden><div className="w-full border-t border-slate-200" /></div>
        <p className="relative mx-auto w-fit bg-white px-3 text-xs uppercase tracking-wider text-slate-400">New to HRMS?</p>
      </div>

      <Link
        to="/signup"
        className="flex h-11 w-full items-center justify-center rounded-md border border-slate-300 bg-white text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        Create an account
      </Link>
    </div>
  )
}
