import { tr } from '../../lib/i18n'
import { useEffect, useState } from 'react'
import { Ring } from '../ui/Progress'

/** Counts down the seconds left for the speed bonus. Remount (key) for each question. */
export function SpeedRing({ seconds, stopped }: { seconds: number; stopped: boolean }) {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (stopped) return
    const start = Date.now()
    const t = setInterval(() => {
      const l = Math.max(0, seconds - (Date.now() - start) / 1000)
      setLeft(l)
      if (l <= 0) clearInterval(t)
    }, 100)
    return () => clearInterval(t)
  }, [seconds, stopped])
  return (
    <div title={tr('Speed bonus timer')} aria-label={tr('{0} seconds left for speed bonus', Math.ceil(left))}>
      <Ring value={left} max={seconds} size={40} stroke={5} tone={left > 0 ? 'gold' : 'brand'}>
        <span className="text-[11px] font-extrabold tabular">{left > 0 ? `⚡${Math.ceil(left)}` : '—'}</span>
      </Ring>
    </div>
  )
}
