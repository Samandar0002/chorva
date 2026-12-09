import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PERIOD_LABEL, periodRange, shiftAnchor, type Period } from '../lib/calc'
import { MONTHS, parseISO, todayISO, fmtDate } from '../lib/format'
import { Segmented, cx } from './ui'

export function rangeTitle(period: Period, anchor: string): string {
  const r = periodRange(period, anchor)
  const a = parseISO(anchor)
  if (period === 'day') return anchor === todayISO() ? `Bugun, ${fmtDate(anchor)}` : fmtDate(anchor)
  if (period === 'week') {
    const f = parseISO(r.from)
    const t = parseISO(r.to)
    return f.getMonth() === t.getMonth() ? `${f.getDate()}–${t.getDate()} ${MONTHS[t.getMonth()]}` : `${f.getDate()} ${MONTHS[f.getMonth()]} – ${t.getDate()} ${MONTHS[t.getMonth()]}`
  }
  if (period === 'month') return `${MONTHS[a.getMonth()][0].toUpperCase()}${MONTHS[a.getMonth()].slice(1)} ${a.getFullYear()}`
  return `${a.getFullYear()}-yil`
}

export function PeriodBar({ period, anchor, onPeriod, onAnchor, className }: { period: Period; anchor: string; onPeriod: (p: Period) => void; onAnchor: (a: string) => void; className?: string }) {
  const isCurrent = periodRange(period, anchor).to >= todayISO() && periodRange(period, anchor).from <= todayISO()
  return (
    <div className={cx('flex flex-wrap items-center gap-2', className)}>
      <Segmented value={period} onChange={onPeriod} options={(['day', 'week', 'month', 'year'] as Period[]).map((p) => ({ value: p, label: PERIOD_LABEL[p] }))} />
      <div className="flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
        <button className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-3 hover:text-ink" onClick={() => onAnchor(shiftAnchor(period, anchor, -1))} aria-label="Oldingi">
          <ChevronLeft size={17} />
        </button>
        <span className="min-w-[130px] px-1 text-center text-[13px] font-semibold text-ink">{rangeTitle(period, anchor)}</span>
        <button
          className="grid h-8 w-8 place-items-center rounded-lg text-muted hover:bg-surface-3 hover:text-ink disabled:opacity-30"
          disabled={isCurrent}
          onClick={() => onAnchor(shiftAnchor(period, anchor, 1))}
          aria-label="Keyingi"
        >
          <ChevronRight size={17} />
        </button>
      </div>
      {!isCurrent && (
        <button onClick={() => onAnchor(todayISO())} className="rounded-lg px-2.5 py-1.5 text-[12.5px] font-semibold text-primary hover:bg-primary-soft">
          Bugunga qaytish
        </button>
      )}
    </div>
  )
}
