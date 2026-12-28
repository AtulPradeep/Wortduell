import { motion } from 'framer-motion'
import { useEffect, useMemo } from 'react'
import { haptic } from '../../lib/haptics'

const COLORS = ['#7C5CFF', '#FF4F8B', '#2F8CFF', '#FFC83D', '#16B67A', '#FF6B2C']

/**
 * Lightweight DOM confetti burst with a short fanfare. Render it conditionally to replay.
 * `once`: a key for celebrations shown on every visit (a won duel), so the fanfare only plays the first time.
 */
export function Confetti({ count = 80, once }: { count?: number; once?: string }) {
  useEffect(() => {
    if (once) {
      try {
        if (localStorage.getItem('wd-cheered') === once) return
        localStorage.setItem('wd-cheered', once)
      } catch {
        /* storage unavailable: play it */
      }
    }
    haptic('win')
  }, [once])
  const pieces = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        id: i,
        x: (Math.random() - 0.5) * 2,
        delay: Math.random() * 0.25,
        rotate: Math.random() * 720 - 360,
        color: COLORS[i % COLORS.length],
        size: 6 + Math.random() * 8,
        round: Math.random() > 0.6,
        drift: (Math.random() - 0.5) * 200,
      })),
    [count],
  )
  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden>
      {pieces.map((p) => (
        <motion.span
          key={p.id}
          className="absolute left-1/2 top-1/3"
          style={{ width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color, borderRadius: p.round ? 999 : 2 }}
          initial={{ x: 0, y: 0, opacity: 1, rotate: 0 }}
          animate={{ x: [0, p.x * 220, p.x * 260 + p.drift], y: [0, -260 - Math.random() * 160, 700], opacity: [1, 1, 0], rotate: p.rotate }}
          transition={{ duration: 2.4 + Math.random(), delay: p.delay, ease: [0.2, 0.7, 0.4, 1] }}
        />
      ))}
    </div>
  )
}
