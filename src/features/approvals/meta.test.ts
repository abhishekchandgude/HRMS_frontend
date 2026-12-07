import { describe, expect, it } from 'vitest'

import { APPROVAL_KINDS, cappedNote, INBOX_META, parseFilter, TODO_KINDS } from './meta'

describe('approvals inbox metadata', () => {
  it('parses the ?type= filter safely', () => {
    expect(parseFilter('compoff')).toBe('compoff')
    expect(parseFilter('encashment')).toBe('encashment')
    expect(parseFilter('todo')).toBe('todo')
    expect(parseFilter('review')).toBe('all') // to-dos are grouped, not separate filters
    expect(parseFilter('bogus')).toBe('all')
    expect(parseFilter(null)).toBe('all')
  })

  it('describes every section', () => {
    for (const k of [...APPROVAL_KINDS, ...TODO_KINDS]) expect(INBOX_META[k].title).toBeTruthy()
  })

  it('notes capped lists', () => {
    expect(cappedNote(50, 50)).toBeNull()
    expect(cappedNote(50, 72)).toBe('Showing 50 of 72.')
  })
})
