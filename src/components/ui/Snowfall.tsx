import { useSeason } from '../../lib/season'

// Random once per page load, outside render.
const FLAKES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: Math.random() * 100,
  size: 4 + Math.random() * 6,
  duration: 9 + Math.random() * 10,
  delay: -Math.random() * 18,
  drift: (Math.random() - 0.5) * 60,
  opacity: 0.35 + Math.random() * 0.45,
}))

/** Gentle CSS snowfall over the content during the festive season (clicks pass through). */
export function Snowfall() {
  const { festive, snow } = useSeason()
  if (!festive || !snow) return null
  return (
    <div className="snowfall" aria-hidden>
      {FLAKES.map((f) => (
        <span
          key={f.id}
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            animationDuration: `${f.duration}s`,
            animationDelay: `${f.delay}s`,
            ['--drift' as string]: `${f.drift}px`,
          }}
        />
      ))}
    </div>
  )
}
