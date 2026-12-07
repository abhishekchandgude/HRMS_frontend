import { describe, expect, it } from 'vitest'

import { fmtDate, initials, minutesToHours, STATUS_COLORS, titleCase, todayISO } from './utils'

describe('formatting helpers', () => {
  it('formats dates and tolerates empty or invalid input', () => {
    expect(fmtDate('2026-12-05')).toBe('05 Dec 2026')
    expect(fmtDate('2026-12-05', 'EEE')).toBe('Sat')
    expect(fmtDate(null)).toBe('—')
    expect(fmtDate('not a date')).toBe('—')
  })

  it('renders minutes as hours', () => {
    expect(minutesToHours(0)).toBe('0h')
    expect(minutesToHours(null)).toBe('0h')
    expect(minutesToHours(480)).toBe('8h')
    expect(minutesToHours(545)).toBe('9h 5m')
  })

  it('builds initials and title case', () => {
    expect(initials('Eve  Adams Lee')).toBe('EA')
    expect(initials('')).toBe('?')
    expect(titleCase('missing_checkout')).toBe('Missing Checkout')
    expect(titleCase(undefined)).toBe('')
  })

  it('gives today as an ISO date', () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('has a colour for every status the leave features use', () => {
    for (const s of ['pending', 'approved', 'rejected', 'cancelled', 'expired', 'paid']) expect(STATUS_COLORS[s]).toBeTruthy()
  })
})
