/* Non-component helpers for the helpdesk pages. */
import { errorMessage } from '@/api/client'
import {
  ATTACHMENT_EXTENSIONS,
  ATTACHMENT_MAX_BYTES,
  LETTER_KINDS,
  type Letter,
  type LetterKind,
  type LetterRequestStatus,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
  type TicketPriority,
  type TicketStatus,
} from '@/api/helpdesk'
import { fmtDate, titleCase } from '@/lib/utils'

export const HELPDESK_BASE = '/helpdesk'

export const TICKET_STATUS_COLORS: Record<TicketStatus, string> = {
  open: 'bg-sky-100 text-sky-800',
  in_progress: 'bg-indigo-100 text-indigo-800',
  waiting_on_employee: 'bg-amber-100 text-amber-800',
  resolved: 'bg-emerald-100 text-emerald-800',
  closed: 'bg-slate-100 text-slate-600',
}

export const PRIORITY_COLORS: Record<TicketPriority, string> = {
  low: 'bg-slate-100 text-slate-600',
  normal: 'bg-sky-50 text-sky-700',
  high: 'bg-orange-100 text-orange-800',
  urgent: 'bg-rose-100 text-rose-800',
}

export const REQUEST_STATUS_COLORS: Record<LetterRequestStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  issued: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-rose-100 text-rose-800',
}

export const ticketStatusLabel = (s: TicketStatus) => TICKET_STATUSES.find((x) => x.value === s)?.label ?? titleCase(s)
export const priorityLabel = (p: TicketPriority) => TICKET_PRIORITIES.find((x) => x.value === p)?.label ?? titleCase(p)
export const letterKindLabel = (k: LetterKind) => LETTER_KINDS.find((x) => x.value === k)?.label ?? titleCase(k)

/* ------------------------------------------------------------------ errors */
function firstMessage(v: unknown): string | undefined {
  if (typeof v === 'string') return v
  if (Array.isArray(v)) {
    for (const x of v) {
      const m = firstMessage(x)
      if (m) return m
    }
    return undefined
  }
  if (v && typeof v === 'object') {
    for (const x of Object.values(v)) {
      const m = firstMessage(x)
      if (m) return m
    }
  }
  return undefined
}

/**
 * Field errors from the API's `{errors: {field: [msg]}}` envelope. Unlike `fieldErrors()` this also
 * copes with nested messages: the backend's upload validator raises `{attachment: {attachment: [...]}}`.
 */
export function formErrors(err: unknown): Record<string, string> {
  const raw = (err as { response?: { data?: { errors?: unknown } } } | null | undefined)?.response?.data?.errors
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(raw)) {
    const m = firstMessage(v)
    if (m) out[k] = m
  }
  return out
}

const isGeneralKey = (k: string) => k === 'detail' || k === 'non_field_errors'

/** A single human message for a toast. */
export function describeError(err: unknown): string {
  const first = Object.entries(formErrors(err))[0]
  if (first) return isGeneralKey(first[0]) ? first[1] : `${titleCase(first[0])}: ${first[1]}`
  return errorMessage(err)
}

/** The error to show at the top of a form: anything not attached to one of the visible `fields`. */
export function formLevelError(err: unknown, fields: readonly string[]): string | null {
  if (!err) return null
  const errs = formErrors(err)
  const keys = Object.keys(errs)
  if (!keys.length) return errorMessage(err)
  const other = keys.find((k) => !fields.includes(k))
  if (!other) return null
  return isGeneralKey(other) ? errs[other] : `${titleCase(other)}: ${errs[other]}`
}

/* ------------------------------------------------------------------ uploads */
export function validateAttachment(file: File | null): string | null {
  if (!file) return null
  const name = file.name.toLowerCase()
  if (!ATTACHMENT_EXTENSIONS.some((ext) => name.endsWith(ext))) return 'Only PDF, JPG and PNG files are allowed.'
  if (file.size > ATTACHMENT_MAX_BYTES) return 'The file must be 5 MB or smaller.'
  return null
}

/* ------------------------------------------------------------------ letters: print / download */
const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESCAPES[c] ?? c)

function safeLogo(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const u = new URL(url, window.location.origin)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null
  } catch {
    return null
  }
}

/** A standalone, print-ready HTML document for an issued letter (all values escaped). */
export function letterDocument(letter: Letter): string {
  const lh = letter.letterhead
  const logo = safeLogo(lh?.logo)
  const contact = [lh?.phone, lh?.email, lh?.website].filter((x): x is string => !!x).map(esc).join(' &middot; ')
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>${esc(letter.title)}</title>
<style>
  @page { size: A4; margin: 22mm 20mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 32px; font-family: Georgia, 'Times New Roman', serif; color: #0f172a; font-size: 12pt; line-height: 1.6; }
  @media print { body { padding: 0; } }
  .head { display: flex; align-items: center; gap: 16px; padding-bottom: 14px; border-bottom: 2px solid #0f172a; margin-bottom: 28px; }
  .head img { max-height: 56px; max-width: 160px; object-fit: contain; }
  .org { font-size: 16pt; font-weight: bold; letter-spacing: .02em; }
  .addr { white-space: pre-line; font-size: 9.5pt; color: #475569; font-family: Arial, Helvetica, sans-serif; line-height: 1.4; }
  h1 { font-size: 13pt; text-align: center; text-transform: uppercase; letter-spacing: .08em; margin: 0 0 24px; }
  .body { white-space: pre-wrap; word-wrap: break-word; }
  .foot { margin-top: 40px; padding-top: 8px; border-top: 1px solid #cbd5e1; font-size: 8.5pt; color: #64748b; font-family: Arial, Helvetica, sans-serif; }
</style>
</head>
<body>
  <div class="head">
    ${logo ? `<img src="${esc(logo)}" alt="">` : ''}
    <div>
      <div class="org">${esc(lh?.name ?? '')}</div>
      ${lh?.address ? `<div class="addr">${esc(lh.address)}</div>` : ''}
      ${contact ? `<div class="addr">${contact}</div>` : ''}
    </div>
  </div>
  <h1>${esc(letter.title)}</h1>
  <div class="body">${esc(letter.body)}</div>
  <div class="foot">Issued ${esc(fmtDate(letter.issued_at))} to ${esc(letter.employee_detail.full_name)} (${esc(letter.employee_detail.employee_code)})</div>
</body>
</html>`
}

function letterFileName(letter: Letter) {
  const slug = `${letter.title}-${letter.employee_detail.employee_code}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${slug || 'letter'}.html`
}

/** Open the browser's print dialog for a letter (users can "Save as PDF" from there). */
export function printLetter(letter: Letter) {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;'
  const cleanup = () => frame.remove()
  frame.onload = () => {
    const w = frame.contentWindow
    if (!w) return cleanup()
    w.onafterprint = cleanup
    w.focus()
    w.print()
    window.setTimeout(cleanup, 60_000)
  }
  frame.srcdoc = letterDocument(letter)
  document.body.appendChild(frame)
}

/** Save the letter as a standalone HTML file (letterhead included). */
export function downloadLetter(letter: Letter) {
  const blob = new Blob([letterDocument(letter)], { type: 'text/html;charset=utf-8' })
  const href = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = href
  a.download = letterFileName(letter)
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(href), 1000)
}
