import clsx from 'clsx'
import { tr } from '../../lib/i18n'
import type { DayMark } from '../../lib/types'

/** 🔥 daily streak: days in a row with the daily words added and the duel played. */
export function StreakBadge({ days, className }: { days: number | undefined; className?: string }) {
  const n = days ?? 0
  return (
    <span
      className={clsx('inline-flex items-center gap-0.5 font-extrabold tabular', n > 0 ? 'text-flame' : 'text-ink-faint', className)}
      title={tr('{0} days in a row: words added and duel played', n)}
    >
      <span className={clsx(n === 0 && 'grayscale opacity-60')}>🔥</span>
      {n}
    </span>
  )
}

const LABEL: Record<DayMark['state'], string> = {
  done: '✓',
  missed: '✕',
  frozen: '❄',
  open: '',
  none: '',
}

/** The last 7 days, oldest first: done / missed / frozen / today still open. */
export function DayDots({ days }: { days: DayMark[] | undefined }) {
  if (!days?.length) return null
  return (
    <div className="mt-1 flex gap-1" aria-label={tr('Last 7 days')}>
      {days.map((d) => (
        <span
          key={d.day}
          title={d.day}
          className={clsx(
            'grid size-4 place-items-center rounded-[5px] text-[9px] font-black leading-none',
            d.state === 'done' && 'bg-good text-white',
            d.state === 'missed' && 'bg-bad-soft text-bad',
            d.state === 'frozen' && 'bg-p1-soft text-p1',
            d.state === 'open' && 'border-2 border-dashed border-ink-faint/50',
            d.state === 'none' && 'bg-sunken',
          )}
        >
          {LABEL[d.state]}
        </span>
      ))}
    </div>
  )
}
