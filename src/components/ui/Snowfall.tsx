import { useEffect, useState } from 'react'
import { useSeason } from '../../lib/season'

const GLYPHS = ['❄', '❅', '❆']
const SHOW_MS = 10_000
const FADE_MS = 1_500

// Random once per page load, outside render. Mix of small, blurry far-away flakes and larger near ones.
const FLAKES = Array.from({ length: 36 }, (_, i) => {
  const near = Math.random() < 0.35
  return {
    id: i,
    glyph: GLYPHS[i % GLYPHS.length],
    left: Math.random() * 100,
    size: near ? 16 + Math.random() * 10 : 8 + Math.random() * 7,
    duration: near ? 7 + Math.random() * 4 : 11 + Math.random() * 6, // near flakes fall faster
    delay: -Math.random() * 10, // already spread over the screen at start
    sway: 15 + Math.random() * 35,
    spin: (Math.random() < 0.5 ? -1 : 1) * (180 + Math.random() * 360),
    opacity: near ? 0.85 : 0.45 + Math.random() * 0.3,
    blur: near ? 0 : Math.random() < 0.5 ? 1 : 0,
  }
})

/** Snowflakes for the first 10 seconds after opening the app at Christmas (clicks pass through). */
export function Snowfall() {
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

  if (season !== 'christmas' || !effects || phase === 'off') return null
  return (
    <div className="snowfall" data-fading={phase === 'fading' || undefined} aria-hidden>
      {FLAKES.map((f) => (
        <span
          key={f.id}
          className="snowflake"
          style={{
            left: `${f.left}%`,
            fontSize: f.size,
            opacity: f.opacity,
            filter: f.blur ? `blur(${f.blur}px)` : undefined,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--sway' as string]: `${f.sway}px`,
            ['--spin' as string]: `${f.spin}deg`,
          }}
        >
          {f.glyph}
        </span>
      ))}
    </div>
  )
}
