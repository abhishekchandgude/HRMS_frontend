import { Plus, Trash2 } from 'lucide-react'

import { Button, Input } from '@/components/ui'

import { cleanDecimal, fmtNumber } from '../utils'

export interface SlabRow {
  key: number
  /** '' = open-ended (no upper limit) */
  upTo: string
  value: string
}

/** Edits [{up_to, amount|rate}] slabs. Exactly one slab must be open-ended (the backend enforces it too). */
export function SlabEditor({ rows, onChange, upToLabel, valueLabel, valueSuffix, disabled, error, newKey }: {
  rows: SlabRow[]
  onChange: (rows: SlabRow[]) => void
  upToLabel: string
  valueLabel: string
  valueSuffix?: string
  disabled?: boolean
  error?: string
  newKey: () => number
}) {
  const openEnded = rows.filter((r) => r.upTo === '').length
  const sorted = [...rows].sort((a, b) => (a.upTo === '' ? 1 : b.upTo === '' ? -1 : Number(a.upTo) - Number(b.upTo)))
  const localError = !rows.length ? 'Add at least one slab.' : openEnded !== 1 ? 'Exactly one slab must have no upper limit.' : undefined
  const update = (key: number, patch: Partial<SlabRow>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  return (
    <div>
      <div className="overflow-hidden rounded-md border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-3 py-2 font-medium">From</th><th className="px-3 py-2 font-medium">{upToLabel}</th><th className="px-3 py-2 font-medium">{valueLabel}</th><th className="w-10" /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sorted.map((r, i) => {
              const prev = sorted[i - 1]
              return (
                <tr key={r.key}>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums text-slate-500">{prev && prev.upTo !== '' ? `above ${fmtNumber(prev.upTo)}` : '0'}</td>
                  <td className="px-3 py-1.5">
                    <Input value={r.upTo} onChange={(e) => update(r.key, { upTo: cleanDecimal(e.target.value) })} placeholder="No upper limit" inputMode="decimal" disabled={disabled} className="tabular-nums" aria-label={upToLabel} />
                  </td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      <Input value={r.value} onChange={(e) => update(r.key, { value: cleanDecimal(e.target.value, 3) })} inputMode="decimal" disabled={disabled} className="tabular-nums" aria-label={valueLabel} />
                      {valueSuffix && <span className="text-xs text-slate-500">{valueSuffix}</span>}
                    </div>
                  </td>
                  <td className="px-1 py-1.5 text-right">
                    <Button variant="ghost" size="icon" className="text-rose-600 hover:bg-rose-50" disabled={disabled || rows.length <= 1} onClick={() => onChange(rows.filter((x) => x.key !== r.key))} aria-label="Remove slab"><Trash2 className="h-4 w-4" /></Button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-rose-600">{error ?? (!disabled ? localError : undefined)}</p>
        <Button size="sm" variant="ghost" disabled={disabled} onClick={() => onChange([...rows, { key: newKey(), upTo: '', value: '0' }])}><Plus className="h-4 w-4" /> Add slab</Button>
      </div>
    </div>
  )
}
