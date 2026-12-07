import { describe, expect, it } from 'vitest'

import type { ExpenseCategory, ExpenseClaim } from '@/api/expenses'

import { canReimburse, categoryUsage, compact, decisionStage, isEditable, receiptProblem, waitingOn } from './utils'

const claim = (over: Partial<ExpenseClaim> = {}) => ({ id: 'c1', employee: 'emp-owner', status: 'submitted', manager_user: 'mgr-user', manager_name: 'Max', ...over }) as ExpenseClaim
const viewer = (over = {}) => ({ userId: 'u', employeeId: 'emp-x', isStaff: false, isApprover: false, ...over }) as never

describe('expense workflow rules (mirror apps/expenses/services.py)', () => {
  it('lets only the reporting manager decide the first stage', () => {
    expect(decisionStage(claim(), viewer({ userId: 'mgr-user' }))).toBe('manager')
    expect(decisionStage(claim(), viewer({ userId: 'someone', isStaff: true }))).toBeNull()
  })

  it('sends claims without a manager, and manager-approved ones, to HR', () => {
    expect(decisionStage(claim({ manager_user: null }), viewer({ isStaff: true }))).toBe('hr')
    expect(decisionStage(claim({ status: 'manager_approved' }), viewer({ isStaff: true }))).toBe('hr')
    expect(decisionStage(claim({ status: 'manager_approved' }), viewer())).toBeNull()
  })

  it('never lets anyone decide or pay their own claim', () => {
    const me = viewer({ employeeId: 'emp-owner', userId: 'mgr-user', isStaff: true })
    expect(decisionStage(claim(), me)).toBeNull()
    expect(canReimburse(claim({ status: 'approved' }), me)).toBe(false)
    expect(canReimburse(claim({ status: 'approved' }), viewer({ isStaff: true }))).toBe(true)
  })

  it('describes where a claim is waiting', () => {
    expect(waitingOn(claim())).toBe('Waiting for Max')
    expect(waitingOn(claim({ manager_user: null }))).toBe('Waiting for HR')
    expect(isEditable(claim({ status: 'rejected' }))).toBe(true)
    expect(isEditable(claim({ status: 'approved' }))).toBe(false)
  })

  it('checks receipt files', () => {
    expect(receiptProblem(new File(['x'], 'r.PDF'))).toBeNull()
    expect(receiptProblem(new File(['x'], 'r.exe'))).toMatch(/Only PDF/)
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png')
    expect(receiptProblem(big)).toMatch(/5 MB/)
  })

  it('totals items against per-claim category limits', () => {
    const cats = [{ id: 'food', max_per_claim: '1000' }, { id: 'cab', max_per_claim: null }] as ExpenseCategory[]
    const usage = categoryUsage([{ category: 'food', amount: '400.50' }, { category: 'food', amount: '700' }, { category: 'cab', amount: '50' }], cats)
    expect(usage).toHaveLength(1)
    expect(usage[0].used).toBeCloseTo(1100.5)
    expect(usage[0].limit).toBe(1000)
  })

  it('drops empty query params', () => {
    expect(compact({ a: '', b: null, c: undefined, d: 0, e: 'x' })).toEqual({ d: 0, e: 'x' })
  })
})
