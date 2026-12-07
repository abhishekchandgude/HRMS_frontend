import { Building2, CalendarCheck, ShieldCheck, Users } from 'lucide-react'
import { Outlet, useLocation } from 'react-router'

import { cn } from '@/lib/utils'

const year = new Date().getFullYear()

const features = [
  { icon: Users, title: 'Employee records', text: 'Profiles, documents and the full lifecycle in one place.' },
  { icon: CalendarCheck, title: 'Attendance & leave', text: 'Requests, balances and approvals without the spreadsheets.' },
  { icon: ShieldCheck, title: 'Isolated by design', text: "Every organisation's data is kept strictly separate." },
]

function Brand({ inverted = false }: { inverted?: boolean }) {
  return (
    <div className="flex items-center gap-2.5 text-lg font-semibold tracking-tight">
      <div className="h-9 w-9 rounded-lg bg-primary-600 text-white flex items-center justify-center shadow-sm ring-1 ring-white/10">
        <Building2 className="h-5 w-5" />
      </div>
      <span className={inverted ? 'text-white' : 'text-slate-900'}>HRMS</span>
    </div>
  )
}

/** Routes whose forms are too long for the narrow card; they get a wider, tighter card so they fit without scrolling. */
const WIDE_ROUTES = ['/signup']

export function AuthLayout() {
  const wide = WIDE_ROUTES.includes(useLocation().pathname)
  return (
    <div className="min-h-screen grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      {/* Brand panel */}
      <aside className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-sidebar text-white p-12">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #fff 1px, transparent 1px), linear-gradient(to bottom, #fff 1px, transparent 1px)',
            backgroundSize: '40px 40px',
            maskImage: 'radial-gradient(ellipse at top left, #000 30%, transparent 75%)',
          }}
        />
        <div aria-hidden className="pointer-events-none absolute -top-40 -left-40 h-[28rem] w-[28rem] rounded-full bg-primary-600/30 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-48 -right-32 h-[26rem] w-[26rem] rounded-full bg-primary-500/20 blur-3xl" />

        <div className="relative"><Brand inverted /></div>

        <div className="relative max-w-md space-y-10">
          <div className="space-y-4">
            <h2 className="text-4xl font-semibold leading-tight tracking-tight">
              People operations, <span className="text-primary-300">simplified.</span>
            </h2>
            <p className="text-base text-slate-300 leading-relaxed">
              One workspace for your team's records, time off and approvals.
            </p>
          </div>
          <ul className="space-y-5">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <div className="mt-0.5 h-9 w-9 shrink-0 rounded-lg bg-white/5 ring-1 ring-white/10 flex items-center justify-center">
                  <Icon className="h-4.5 w-4.5 text-primary-300" />
                </div>
                <div>
                  <p className="font-medium text-white">{title}</p>
                  <p className="text-slate-400 mt-0.5">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">© {year} HRMS. All rights reserved.</p>
      </aside>

      {/* Form panel */}
      <main className={cn('flex items-center justify-center bg-slate-50', wide ? 'p-3 sm:p-6' : 'p-6 sm:p-12')}>
        <div className={cn('w-full animate-fade-in', wide ? 'max-w-[40rem]' : 'max-w-[26rem]')}>
          <div className={cn('lg:hidden flex justify-center', wide ? 'mb-4' : 'mb-8')}><Brand /></div>
          <div className={cn('rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_8px_24px_-8px_rgba(15,23,42,0.08)]', wide ? 'p-5 sm:p-8' : 'p-8 sm:p-10')}>
            <Outlet />
          </div>
        </div>
      </main>
    </div>
  )
}
