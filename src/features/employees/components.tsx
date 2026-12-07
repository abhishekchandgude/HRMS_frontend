import * as React from 'react'
import { Link } from 'react-router'

import { useEmployeesLite } from '@/api/employees'
import type { EmployeeLite } from '@/api/types'
import { Avatar, Select, Skeleton, StatusBadge } from '@/components/ui'
import { cn } from '@/lib/utils'

export const EMPLOYMENT_TYPES = [
  ['full_time', 'Full time'],
  ['part_time', 'Part time'],
  ['contract', 'Contract'],
  ['intern', 'Intern'],
] as const

export const EMPLOYEE_STATUSES = [
  ['probation', 'Probation'],
  ['active', 'Active'],
  ['notice', 'On notice'],
  ['exited', 'Exited'],
] as const

export const GENDERS = [
  ['', 'Prefer not to say'],
  ['male', 'Male'],
  ['female', 'Female'],
  ['other', 'Other'],
] as const

export const ROLES = [
  ['employee', 'Employee'],
  ['manager', 'Manager'],
  ['hr', 'HR'],
  ['admin', 'Admin'],
] as const

/** Name + avatar cell, optionally linking to the detail page. */
export function EmployeeCell({ emp, link = true, size = 'md' }: { emp: EmployeeLite; link?: boolean; size?: 'sm' | 'md' }) {
  const inner = (
    <div className="flex items-center gap-3 min-w-0">
      <Avatar name={emp.full_name} src={emp.avatar} size={size} />
      <div className="min-w-0">
        <p className={cn('font-medium text-slate-900 truncate', link && 'group-hover:text-primary-700')}>{emp.full_name}</p>
        <p className="text-xs text-slate-500 truncate">
          {emp.employee_code}
          {emp.designation_title ? ` · ${emp.designation_title}` : ''}
        </p>
      </div>
    </div>
  )
  if (!link) return inner
  return (
    <Link to={`/employees/${emp.id}`} className="group" onClick={(e) => e.stopPropagation()}>
      {inner}
    </Link>
  )
}

/** Select-based employee picker fed by /employees/lite/. */
export function EmployeePicker({
  value,
  onChange,
  exclude,
  placeholder = 'None',
  disabled,
  id,
}: {
  value: string | null | undefined
  onChange: (id: string | null) => void
  exclude?: string | string[]
  placeholder?: string
  disabled?: boolean
  id?: string
}) {
  const { data, isPending } = useEmployeesLite()
  if (isPending) return <Skeleton className="h-9 w-full" />
  const skip = new Set(Array.isArray(exclude) ? exclude : exclude ? [exclude] : [])
  const list = (data ?? []).filter((e) => !skip.has(e.id))
  return (
    <Select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} disabled={disabled}>
      <option value="">{placeholder}</option>
      {list.map((e) => (
        <option key={e.id} value={e.id}>
          {e.full_name} ({e.employee_code}){e.designation_title ? ` · ${e.designation_title}` : ''}
        </option>
      ))}
    </Select>
  )
}

/** Generic option select for org lists (departments, designations, ...). */
export function OptionSelect<T extends { id: string }>({
  items,
  label,
  value,
  onChange,
  placeholder = 'All',
  loading,
  className,
  id,
  disabled,
}: {
  items: T[] | undefined
  label: (t: T) => string
  value: string | null | undefined
  onChange: (id: string | null) => void
  placeholder?: string
  loading?: boolean
  className?: string
  id?: string
  disabled?: boolean
}) {
  if (loading) return <Skeleton className={cn('h-9 w-full', className)} />
  return (
    <Select id={id} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} className={className} disabled={disabled}>
      <option value="">{placeholder}</option>
      {(items ?? []).map((it) => (
        <option key={it.id} value={it.id}>
          {label(it)}
        </option>
      ))}
    </Select>
  )
}

export function EmployeeStatus({ status }: { status: string }) {
  return <StatusBadge status={status} />
}

/** Debounce a value for search inputs. */
export function useDebounced<T>(value: T, delay = 300) {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return v
}
