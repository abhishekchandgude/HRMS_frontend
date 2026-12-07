/* Non-component helpers for the performance pages. */
import * as React from 'react'

import {
  CYCLE_STATUSES,
  type ReviewCycle,
  type CycleStatus,
  GOAL_STATUSES,
  type GoalLite,
  type GoalStatus,
  REVIEW_STATUSES,
  type ReviewStatus,
} from '@/api/performance'
import { toast } from '@/lib/toast'
import { todayISO } from '@/lib/utils'

import type { CycleAction } from './components/CycleModals'

export const BASE = '/performance'

export const goalStatusLabel = (s: GoalStatus | '') => GOAL_STATUSES.find((x) => x.value === s)?.label ?? ''
export const cycleStatusLabel = (s: CycleStatus) => CYCLE_STATUSES.find((x) => x.value === s)?.label ?? s
export const reviewStatusLabel = (s: ReviewStatus) => REVIEW_STATUSES.find((x) => x.value === s)?.label ?? s

/** Weighted progress across goals (falls back to a plain average when no weights are set). */
export function weightedProgress(goals: Pick<GoalLite, 'progress' | 'weight'>[]): number | null {
  if (!goals.length) return null
  const totalWeight = goals.reduce((s, g) => s + g.weight, 0)
  if (totalWeight > 0) return Math.round(goals.reduce((s, g) => s + g.progress * g.weight, 0) / totalWeight)
  return Math.round(goals.reduce((s, g) => s + g.progress, 0) / goals.length)
}

export const isOverdue = (due: string | null, status: GoalStatus) => !!due && status !== 'completed' && due < todayISO()

/** Strip empty values so they are not sent as query params. */
export function cleanParams(p: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && v !== undefined && v !== null))
}

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = React.useState(value)
  React.useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** A sub-view kept in the `?view=` search param so other pages can deep-link to it. */
export function pickView<T extends string>(requested: string | null, allowed: T[]): T | undefined {
  return allowed.find((v) => v === requested) ?? allowed[0]
}

/** Pending launch/close/delete confirmation. Launching needs at least one question, so say so up front. */
export function useCycleActionState() {
  const [state, setState] = React.useState<{ cycle: ReviewCycle; action: CycleAction } | null>(null)
  const request = (cycle: ReviewCycle, action: CycleAction) => {
    if (action === 'launch' && !cycle.questions.length) {
      toast.error('Add questions first', 'A cycle needs at least one question before it can be launched.')
      return
    }
    setState({ cycle, action })
  }
  return { state, request, clear: () => setState(null) }
}

/** A page number that snaps back to 1 whenever any of `deps` change (derived, no effect). */
export function usePage(...deps: unknown[]): [number, (p: number) => void] {
  const key = JSON.stringify(deps)
  const [state, setState] = React.useState({ key, page: 1 })
  return [state.key === key ? state.page : 1, (page) => setState({ key, page })]
}

/** State that falls back to `initial` whenever `key` changes (e.g. a filter scoped to a sub-view). */
export function useKeyedState<T>(initial: T, key: string): [T, (v: T) => void] {
  const [state, setState] = React.useState({ key, value: initial })
  return [state.key === key ? state.value : initial, (value) => setState({ key, value })]
}
