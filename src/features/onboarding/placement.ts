export const PAD = 6 // space between the highlighted element and the spotlight edge
const GAP = 12 // space between the spotlight and the card
const EDGE = 8 // minimum distance of the card from the viewport edge

export interface Box {
  top: number
  left: number
  width: number
  height: number
}

export const findTarget = (name?: string) =>
  name ? document.querySelector<HTMLElement>(`[data-tour="${CSS.escape(name)}"]`) : null

/** Visible and at least partly inside the viewport (an off-canvas sidebar does not count). */
export function visibleRect(el: HTMLElement | null): Box | null {
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width === 0 || r.height === 0) return null
  if (r.right <= 0 || r.bottom <= 0 || r.left >= window.innerWidth || r.top >= window.innerHeight) return null
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

/** Card position: to the right of the target, else below, above, left; centred without a target. */
export function placeCard(target: Box | null, card: { w: number; h: number }, vw: number, vh: number) {
  const clampX = (x: number) => Math.max(EDGE, Math.min(x, vw - card.w - EDGE))
  const clampY = (y: number) => Math.max(EDGE, Math.min(y, vh - card.h - EDGE))
  if (!target) return { top: clampY((vh - card.h) / 2), left: clampX((vw - card.w) / 2) }
  const t = { top: target.top - PAD, left: target.left - PAD, right: target.left + target.width + PAD, bottom: target.top + target.height + PAD }
  const midY = (t.top + t.bottom) / 2 - card.h / 2
  const midX = (t.left + t.right) / 2 - card.w / 2
  if (t.right + GAP + card.w <= vw - EDGE) return { top: clampY(midY), left: t.right + GAP }
  if (t.bottom + GAP + card.h <= vh - EDGE) return { top: t.bottom + GAP, left: clampX(midX) }
  if (t.top - GAP - card.h >= EDGE) return { top: t.top - GAP - card.h, left: clampX(midX) }
  if (t.left - GAP - card.w >= EDGE) return { top: clampY(midY), left: t.left - GAP - card.w }
  return { top: clampY(midY), left: clampX(midX) }
}
