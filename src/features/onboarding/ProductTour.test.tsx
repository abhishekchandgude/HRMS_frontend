import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { placeCard } from './placement'
import { ProductTour } from './ProductTour'
import type { TourStep } from './steps'

const ctx = { role: 'employee' as const, firstName: 'Asha', company: 'Acme' }

const STEPS: TourStep[] = [
  { title: 'Welcome', body: ({ firstName, company }) => `Hi ${firstName} at ${company}` },
  { target: 'nav:/leave', title: 'Leave', body: 'Apply for leave' },
  { target: 'nav:/settings', title: 'Settings', body: 'Admins only' },
  { title: 'Done', body: 'All set' },
]

function renderTour(onClose = vi.fn()) {
  render(
    <>
      <a data-tour="nav:/leave">Leave</a>
      <ProductTour steps={STEPS} context={ctx} onClose={onClose} />
    </>,
  )
  return onClose
}

describe('ProductTour', () => {
  it('skips steps whose element is not on the page and finishes', () => {
    const onClose = renderTour()
    expect(screen.getByText('Hi Asha at Acme')).toBeInTheDocument()
    expect(screen.getByText('Step 1 of 3')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Start tour' }))
    expect(screen.getByRole('heading', { name: 'Leave' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    // the Settings step was dropped: the member cannot see that menu
    expect(screen.getByRole('heading', { name: 'Done' })).toBeInTheDocument()
    expect(screen.queryByText('Admins only')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Finish' }))
    expect(onClose).toHaveBeenCalledExactlyOnceWith(true)
  })

  it('goes back and can be skipped with the button or Escape', () => {
    const onClose = renderTour()
    fireEvent.click(screen.getByRole('button', { name: 'Start tour' }))
    fireEvent.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByRole('heading', { name: 'Welcome' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Skip tour' }))
    expect(onClose).toHaveBeenLastCalledWith(false)

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })
})

describe('placeCard', () => {
  const card = { w: 300, h: 150 }
  it('centres the card without a target', () => {
    expect(placeCard(null, card, 1000, 800)).toEqual({ top: 325, left: 350 })
  })
  it('puts the card right of a sidebar item', () => {
    const pos = placeCard({ top: 100, left: 10, width: 200, height: 36 }, card, 1280, 800)
    expect(pos.left).toBeGreaterThan(210)
  })
  it('puts the card above an element at the bottom-right corner', () => {
    const pos = placeCard({ top: 740, left: 1220, width: 48, height: 48 }, card, 1280, 800)
    expect(pos.top + card.h).toBeLessThanOrEqual(740)
    expect(pos.left + card.w).toBeLessThanOrEqual(1280)
  })
})
