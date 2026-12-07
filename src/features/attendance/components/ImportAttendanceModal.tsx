/* HR: upload a biometric / time-clock CSV, preview row results, then import the valid rows. */
import { Download, FileUp } from 'lucide-react'
import * as React from 'react'

import { downloadImportTemplate, type ImportKind, type ImportResult, useImportAttendance } from '@/api/attendance'
import { errorMessage, fieldErrors } from '@/api/client'
import { Alert, Badge, Button, Checkbox, Modal } from '@/components/ui'
import { toast } from '@/lib/toast'
import { cn, fmtDate } from '@/lib/utils'

const RESULT_COLORS: Record<string, string> = {
  created: 'bg-emerald-100 text-emerald-800',
  updated: 'bg-sky-100 text-sky-800',
  error: 'bg-rose-100 text-rose-800',
}

/** Times come back in the organisation's time zone (as written in the file): show them as-is. */
const clock = (iso?: string | null) => (iso ? iso.slice(11, 16) : '—')

/** Mount only while open: every opening starts from a clean state. */
export function ImportAttendanceModal({ onClose }: { onClose: () => void }) {
  const imp = useImportAttendance()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [file, setFile] = React.useState<File | null>(null)
  const [preview, setPreview] = React.useState<ImportResult | null>(null)
  const [error, setError] = React.useState('')
  const [errorsOnly, setErrorsOnly] = React.useState(false)

  const run = async (f: File, dryRun: boolean) => {
    setError('')
    try {
      const res = await imp.mutateAsync({ file: f, dryRun })
      if (dryRun) {
        setPreview(res)
        setErrorsOnly(res.summary.error > 0 && res.summary.error < res.results.length)
        return
      }
      const saved = res.summary.created + res.summary.updated
      toast.success('Attendance imported', `${saved} day${saved === 1 ? '' : 's'} saved${res.summary.error ? `, ${res.summary.error} row${res.summary.error === 1 ? '' : 's'} skipped` : ''}.`)
      onClose()
    } catch (err) {
      setError(fieldErrors(err).file ?? errorMessage(err))
    }
  }

  const pick = (f: File | null) => {
    setFile(f)
    setPreview(null)
    setError('')
    if (f) void run(f, true)
  }

  const template = async (kind: ImportKind) => {
    try {
      await downloadImportTemplate(kind)
    } catch (err) {
      toast.error('Download failed', errorMessage(err))
    }
  }

  const valid = preview ? preview.summary.created + preview.summary.updated : 0
  const rows = (preview?.results ?? []).filter((r) => !errorsOnly || r.result === 'error')

  return (
    <Modal open onClose={onClose} size="xl" title="Import attendance"
      description="Upload a CSV exported from a biometric device or time clock. Rows are checked first; nothing is saved until you confirm."
      footer={<>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        {preview && (
          <Button onClick={() => file && run(file, false)} loading={imp.isPending} disabled={!valid}>
            Import {valid} row{valid === 1 ? '' : 's'}
          </Button>
        )}
      </>}>
      <div className="space-y-4">
        <div className="rounded-md bg-slate-50 p-3 text-xs text-slate-600">
          <p>Two layouts are accepted (header row required, extra columns ignored; times are in the organisation's time zone):</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-5">
            <li><code className="font-mono">employee_code,date,check_in,check_out</code> — one row per day (HH:MM, 24-hour)</li>
            <li><code className="font-mono">employee_code,timestamp</code> — one row per punch; the first and last punch of each shift are used (a night shift past midnight counts for the day it started)</li>
          </ul>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={() => template('daily')}><Download className="h-3.5 w-3.5" /> Daily template</Button>
            <Button variant="secondary" size="sm" onClick={() => template('punches')}><Download className="h-3.5 w-3.5" /> Punches template</Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input ref={inputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { pick(e.target.files?.[0] ?? null); e.target.value = '' }} />
          <Button variant="secondary" onClick={() => inputRef.current?.click()} loading={imp.isPending && !preview}>
            <FileUp className="h-4 w-4" /> {file ? 'Choose another file' : 'Choose CSV file'}
          </Button>
          {file && <span className="truncate text-sm text-slate-600">{file.name}</span>}
        </div>

        {error && <Alert kind="error">{error}</Alert>}

        {preview && (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge color="bg-slate-100 text-slate-700">{preview.kind === 'daily' ? 'Daily rows' : 'Punches'}</Badge>
              <Badge color={RESULT_COLORS.created}>{preview.summary.created} new</Badge>
              <Badge color={RESULT_COLORS.updated}>{preview.summary.updated} will overwrite</Badge>
              <Badge color={RESULT_COLORS.error}>{preview.summary.error} with errors</Badge>
              <div className="flex-1" />
              {preview.summary.error > 0 && <Checkbox label="Errors only" checked={errorsOnly} onChange={(e) => setErrorsOnly(e.target.checked)} />}
            </div>
            {preview.summary.error > 0 && valid > 0 && (
              <Alert kind="warning">Rows with errors will be skipped. Fix them in the file and upload again, or import the {valid} valid row{valid === 1 ? '' : 's'} now.</Alert>
            )}
            {preview.summary.updated > 0 && (
              <Alert kind="info">Existing records for the same employee and day are overwritten with the imported times.</Alert>
            )}
            <div className="max-h-80 overflow-auto rounded-md border border-slate-200">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500 [&_th]:px-3 [&_th]:py-2 [&_th]:font-medium">
                  <tr><th>Row</th><th>Employee</th><th>Date</th><th>In</th><th>Out</th><th>Result</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100 [&_td]:px-3 [&_td]:py-1.5">
                  {rows.map((r) => (
                    <tr key={`${r.row}-${r.employee_code}-${r.date ?? ''}`} className={cn(r.result === 'error' && 'bg-rose-50/40')}>
                      <td className="tabular-nums text-slate-500">{r.row}</td>
                      <td className="font-mono text-xs">{r.employee_code || '—'}</td>
                      <td className="whitespace-nowrap">{r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? fmtDate(r.date) : (r.date ?? '—')}</td>
                      <td className="tabular-nums">{clock(r.check_in)}</td>
                      <td className="tabular-nums">{clock(r.check_out)}</td>
                      <td>
                        <Badge color={RESULT_COLORS[r.result]}>{r.result === 'updated' ? 'overwrite' : r.result === 'created' ? 'new' : 'error'}</Badge>
                        {r.message && <span className="ml-2 text-xs text-rose-700">{r.message}</span>}
                      </td>
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-500">No rows in this file.</td></tr>}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
