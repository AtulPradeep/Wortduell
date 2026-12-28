import { useEffect, useState } from 'react'
import { useSeason } from '../../lib/season'

const SHOW_MS = 10_000
const FADE_MS = 1_500
const COLORS = ['#ffd34d', '#ff6fb1', '#9b7bff', '#5fd8ff', '#ffffff', '#ff9a3d', '#7dffb2']
const SPARKS = 16

// Random once per page load, outside render: where each rocket bursts, when, and in which colours.
const BURSTS = Array.from({ length: 8 }, (_, i) => {
  const color = COLORS[i % COLORS.length]
  const second = COLORS[(i + 3) % COLORS.length]
  return {
    id: i,
    left: 8 + Math.random() * 84,
    top: 8 + Math.random() * 42,
    delay: (i * 1.15 + Math.random() * 0.6).toFixed(2),
    duration: (2.4 + Math.random() * 0.8).toFixed(2),
    radius: 55 + Math.random() * 55,
    sparks: Array.from({ length: SPARKS }, (_, k) => ({ angle: (360 / SPARKS) * k + Math.random() * 8, color: k % 3 === 0 ? second : color })),
    color,
  }
})

/** Fireworks for the first 10 seconds after opening the app in the New Year season (clicks pass through). */
export function Fireworks() {
  const { season, effects } = useSeason()
  const [phase, setPhase] = useState<'on' | 'fading' | 'off'>('on')

  useEffect(() => {
    const fade = setTimeout(() => setPhase('fading'), SHOW_MS)
    const off = setTimeout(() => setPhase('off'), SHOW_MS + FADE_MS)
    return () => {
      clearTimeout(fade)
      clearTimeout(off)
    }
  }, [])

  if (season !== 'newyear' || !effects || phase === 'off') return null
  return (
    <div className="fireworks" data-fading={phase === 'fading' || undefined} aria-hidden>
      {BURSTS.map((b) => (
        <div
          key={b.id}
          className="fw-burst"
          style={{
            left: `${b.left}%`,
            top: `${b.top}%`,
            ['--d' as string]: `${b.delay}s`,
            ['--t' as string]: `${b.duration}s`,
            ['--rise' as string]: `${100 - b.top}vh`,
            ['--c' as string]: b.color,
          }}
        >
          <span className="fw-rocket" />
          {b.sparks.map((s, k) => (
            <span key={k} className="fw-spark" style={{ ['--a' as string]: `${s.angle}deg`, ['--r' as string]: `${b.radius}px`, ['--c' as string]: s.color }} />
          ))}
        </div>
      ))}
    </div>
  )
}
