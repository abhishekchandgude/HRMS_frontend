import type { AttendanceRecord } from '@/api/types'
import { cn, fmtTime, STATUS_COLORS, titleCase } from '@/lib/utils'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

export function AttendanceCalendar({ year, month, records, onSelect, selected }: { year: number; month: number; records: AttendanceRecord[]; onSelect?: (date: string, rec?: AttendanceRecord) => void; selected?: string }) {
  const byDate = new Map(records.map((r) => [r.date, r]))
  const first = new Date(year, month - 1, 1)
  const days = new Date(year, month, 0).getDate()
  const lead = (first.getDay() + 6) % 7 // Monday-first
  const pad = (n: number) => String(n).padStart(2, '0')
  const todayStr = new Date().toISOString().slice(0, 10)
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)

  return (
    <div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase tracking-wide text-slate-500 mb-1">
        {DOW.map((d) => <div key={d}>{d}</div>)}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {cells.map((d, i) => {
          if (!d) return <div key={i} />
          const date = `${year}-${pad(month)}-${pad(d)}`
          const rec = byDate.get(date)
          const color = rec ? STATUS_COLORS[rec.status] : date > todayStr ? 'bg-white text-slate-400' : 'bg-slate-50 text-slate-500'
          return (
            <button
              key={i}
              type="button"
              onClick={() => onSelect?.(date, rec)}
              title={rec ? `${titleCase(rec.status)}${rec.check_in ? ` · ${fmtTime(rec.check_in)} – ${fmtTime(rec.check_out)}` : ''}` : date}
              className={cn('flex min-h-[52px] flex-col items-start rounded-md border border-transparent p-1.5 text-left text-xs transition hover:border-primary-300', color, date === todayStr && 'ring-2 ring-primary-500 ring-offset-1', selected === date && 'border-primary-600')}
            >
              <span className="font-semibold">{d}</span>
              {rec && <span className="mt-auto truncate w-full text-[10px] leading-tight opacity-80">{rec.check_in ? `${fmtTime(rec.check_in)}${rec.check_out ? `–${fmtTime(rec.check_out)}` : ''}` : titleCase(rec.status)}</span>}
            </button>
          )
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-600">
        {(['present', 'half_day', 'absent', 'on_leave', 'holiday', 'weekend', 'missing_checkout'] as const).map((s) => (
          <span key={s} className="inline-flex items-center gap-1"><span className={cn('h-2.5 w-2.5 rounded-sm', STATUS_COLORS[s].split(' ')[0])} />{titleCase(s)}</span>
        ))}
      </div>
    </div>
  )
}
