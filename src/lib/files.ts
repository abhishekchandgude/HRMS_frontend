/* Private files (documents, receipts, attachments, resumes) are not public URLs: the API
 * returns the path of an authenticated download action, e.g. "/api/v1/expenses/items/<id>/receipt/".
 * They are fetched through the API client (auth + end-to-end encryption) and opened from a
 * blob URL. */
import { api, API_BASE, errorMessage } from '@/api/client'
import { toast } from '@/lib/toast'

const PREVIEWABLE = new Set(['pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp'])

/** "/api/v1/x/y/" (or a full URL) → "/x/y/", relative to the API client's base URL. */
function toApiPath(url: string) {
  const path = url.replace(/^https?:\/\/[^/]+/, '')
  const base = API_BASE.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, '')
  return base && path.startsWith(`${base}/`) ? path.slice(base.length) : path
}

function extension(name?: string | null) {
  const m = /\.([a-z0-9]+)$/i.exec(name ?? '')
  return m ? m[1].toLowerCase() : ''
}

/** Open a private file in a new tab (PDF / images) or download it (anything else). */
export async function openPrivateFile(url: string, name?: string | null, opts: { download?: boolean } = {}) {
  const preview = !opts.download && PREVIEWABLE.has(extension(name))
  // open the tab now, inside the click, so pop-up blockers allow it; point it at the file once loaded
  const tab = preview ? window.open('', '_blank') : null
  try {
    const res = await api.get(toApiPath(url), { responseType: 'blob' })
    const href = URL.createObjectURL(res.data as Blob)
    if (tab) {
      tab.location.href = href
    } else {
      const a = document.createElement('a')
      a.href = href
      a.download = name || 'file'
      a.click()
    }
    window.setTimeout(() => URL.revokeObjectURL(href), 60_000)
  } catch (err) {
    tab?.close()
    toast.error('Could not open the file', errorMessage(err))
  }
}
