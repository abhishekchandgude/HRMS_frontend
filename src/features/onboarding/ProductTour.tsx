import { X } from 'lucide-react'
import * as React from 'react'

import { Button } from '@/components/ui'
import { cn } from '@/lib/utils'

import { type Box, findTarget, PAD, placeCard, visibleRect } from './placement'
import type { TourContext, TourStep } from './steps'

interface Props {
  steps: TourStep[]
  context: TourContext
  /** Called once, when the user finishes or skips the tour. */
  onClose: (finished: boolean) => void
}

export function ProductTour({ steps: allSteps, context, onClose }: Props) {
  // Drop steps whose element is not on the page for this user (role-filtered menus etc.).
  // Read once the tour has mounted, so everything rendered alongside it is in the DOM.
  const [steps, setSteps] = React.useState<TourStep[]>([])
  React.useLayoutEffect(() => setSteps(allSteps.filter((s) => !s.target || findTarget(s.target))), [allSteps])
  const [index, setIndex] = React.useState(0)
  const [target, setTarget] = React.useState<Box | null>(null)
  const [card, setCard] = React.useState({ w: 340, h: 200 })
  const [viewport, setViewport] = React.useState({ w: window.innerWidth, h: window.innerHeight })
  const cardRef = React.useRef<HTMLDivElement>(null)

  const step = steps[index]
  const isLast = index === steps.length - 1

  const measure = React.useCallback(() => {
    setViewport({ w: window.innerWidth, h: window.innerHeight })
    setTarget(visibleRect(findTarget(step?.target)))
    if (cardRef.current) setCard({ w: cardRef.current.offsetWidth, h: cardRef.current.offsetHeight })
  }, [step?.target])

  // bring the target into view (a long sidebar may need scrolling), then measure
  React.useLayoutEffect(() => {
    findTarget(step?.target)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    measure()
    // the sidebar may still be sliding in on small screens: measure again once it settles
    const t = window.setTimeout(measure, 320)
    cardRef.current?.querySelector<HTMLButtonElement>('[data-tour-next]')?.focus()
    return () => window.clearTimeout(t)
  }, [measure, step?.target])

  React.useEffect(() => {
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [measure])

  const next = React.useCallback(() => (isLast ? onClose(true) : setIndex((i) => i + 1)), [isLast, onClose])
  const back = React.useCallback(() => setIndex((i) => Math.max(0, i - 1)), [])

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(false)
      else if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, back, onClose])

  if (!step) return null
  const pos = placeCard(target, card, viewport.w, viewport.h)
  const body = typeof step.body === 'function' ? step.body(context) : step.body

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body">
      {/* blocks clicks on the page while the tour is open; dims it when there is no spotlight */}
      <div className={cn('absolute inset-0', !target && 'bg-slate-900/60')} />
      {target && (
        <div
          data-testid="tour-spotlight"
          className="pointer-events-none absolute rounded-lg ring-2 ring-primary-400 transition-all duration-200"
          style={{
            top: target.top - PAD,
            left: target.left - PAD,
            width: target.width + PAD * 2,
            height: target.height + PAD * 2,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.6)',
          }}
        />
      )}
      <div
        ref={cardRef}
        className="absolute w-[min(340px,calc(100vw-16px))] rounded-xl bg-white p-5 shadow-2xl transition-all duration-200"
        style={{ top: pos.top, left: pos.left }}
      >
        <button onClick={() => onClose(false)} className="absolute right-3 top-3 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close tour">
          <X className="h-4 w-4" />
        </button>
        <p className="text-xs font-medium text-primary-600">Step {index + 1} of {steps.length}</p>
        <h3 id="tour-title" className="mt-1 pr-6 text-base font-semibold text-slate-900">{step.title}</h3>
        <p id="tour-body" className="mt-1.5 text-sm leading-relaxed text-slate-600">{body}</p>
        <div className="mt-4 flex items-center gap-1" aria-hidden>
          {steps.map((_, i) => (
            <span key={i} className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-4 bg-primary-600' : 'w-1.5 bg-slate-200')} />
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          {isLast ? <span /> : (
            <button onClick={() => onClose(false)} className="text-sm text-slate-500 hover:text-slate-700">Skip tour</button>
          )}
          <div className="flex gap-2">
            {index > 0 && <Button variant="secondary" size="sm" onClick={back}>Back</Button>}
            <Button data-tour-next size="sm" onClick={next}>{index === 0 ? 'Start tour' : isLast ? 'Finish' : 'Next'}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
