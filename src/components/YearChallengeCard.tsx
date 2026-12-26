import { locale, tr, trServer } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Lock, Play } from 'lucide-react'
import type { YearChallenge } from '../lib/types'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useOnResume } from '../hooks/useRealtime'
import { Button } from './ui/Button'

/** Loads the challenge itself (for pages that do not load it anyway, like Home). Shows nothing once it is decided. */
export function YearChallengeBanner() {
  const { data, reload } = useAsync(() => api.yearChallenge().catch(() => null), [])
  useOnResume(() => void reload({ silent: true }))
  if (!data || data.phase === 'settled') return null
  return <YearChallengeCard challenge={data} onPhaseChange={() => void reload({ silent: true })} />
}

function useNow(offsetMs: number) {
  const [now, setNow] = useState(() => Date.now() + offsetMs)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now() + offsetMs), 1000)
    return () => clearInterval(t)
  }, [offsetMs])
  return now
}

function countdown(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000))
  const d = Math.floor(s / 86400)
  const h = Math.floor((s % 86400) / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return d > 0 ? tr('{0}d {1}h {2}m', d, h, pad(m)) : `${pad(h)}:${pad(m)}:${pad(sec)}`
}

/** Profile banner: counts down to the start, then lets the player start or continue until it ends. */
export function YearChallengeCard({ challenge, onPhaseChange }: { challenge: YearChallenge; onPhaseChange: () => void }) {
  const navigate = useNavigate()
  // the server's clock decides: correct the countdown if the phone's clock is off
  const offset = useMemo(() => new Date(challenge.server_now).getTime() - Date.now(), [challenge.server_now])
  const now = useNow(offset)
  const starts = new Date(challenge.starts_at).getTime()
  const ends = new Date(challenge.ends_at).getTime()
  const phase = challenge.phase === 'settled' ? 'settled' : now < starts ? 'upcoming' : now < ends ? 'live' : 'ended'

  // reload once when the countdown crosses the start or the end
  const reloadedFor = useRef<string | null>(null)
  useEffect(() => {
    if (phase === challenge.phase || reloadedFor.current === phase) return
    reloadedFor.current = phase
    onPhaseChange()
  }, [phase, challenge.phase, onPhaseChange])

  const when = new Date(challenge.starts_at).toLocaleString(locale, { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
  const me = challenge.me

  return (
    <div className="relative mt-4 overflow-hidden rounded-[var(--radius-card)] p-5 text-white shadow-card"
      style={{ background: 'radial-gradient(circle at 85% 0%, #f5c84c55 0%, transparent 45%), radial-gradient(circle at 0% 100%, #7c5cff66 0%, transparent 50%), linear-gradient(135deg, #141b3d 0%, #1f1650 60%, #2a1240 100%)' }}>
      <Sparkles />
      <div className="relative">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-[.2em] text-[#f5c84c]">
          <span>🎆</span>
          <span>{phase === 'live' ? tr('Live now') : phase === 'upcoming' ? tr('Coming up') : tr('Finished')}</span>
          {phase === 'live' && <span className="size-2 animate-pulse rounded-full bg-[#ff5c7a]" />}
        </div>
        <h3 className="mt-1 font-display text-2xl font-extrabold leading-tight">{trServer(challenge.title)}</h3>
        <p className="mt-1 text-sm font-semibold text-white/80">
          {tr('{0} questions from the words you all added. One try each.', challenge.question_count)}
        </p>

        <div className="mt-3 flex flex-wrap gap-2 text-sm font-extrabold">
          <span className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">🏆 {tr('Winner: +{0} XP', challenge.winner_xp)}</span>
          <span className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">👑 {tr('Champion of the Year {0}', challenge.year)}</span>
          <span className="rounded-full bg-white/10 px-3 py-1 ring-1 ring-white/15">📜 {tr('Certificate for everyone')}</span>
        </div>

        {phase === 'upcoming' && (
          <>
            <div className="mt-4 text-sm font-bold text-white/70">{tr('Starts {0}', when)}</div>
            <div className="font-display text-4xl font-extrabold tabular text-[#f5c84c]">{countdown(starts - now)}</div>
            <Button className="mt-4" block size="lg" variant="secondary" disabled icon={<Lock className="size-5" />}>
              {tr('Opens at {0}', new Date(challenge.starts_at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }))}
            </Button>
          </>
        )}

        {phase === 'live' && (
          <>
            <div className="mt-4 text-sm font-bold text-white/70">{tr('Ends in')}</div>
            <div className="font-display text-3xl font-extrabold tabular text-[#f5c84c]">{countdown(ends - now)}</div>
            {me?.finished ? (
              <div className="mt-4 rounded-2xl bg-white/10 p-3 text-center font-extrabold ring-1 ring-white/15">
                ✅ {tr('Done: {0} points, {1}/{2} right', me.score, me.correct, challenge.question_count)}
                <div className="text-sm font-semibold text-white/70">{tr('The champion is announced at midnight.')}</div>
              </div>
            ) : (
              <Button className="mt-4" block size="lg" icon={<Play className="size-5" />} onClick={() => navigate('/year-challenge')}>
                {me && me.position > 0 ? tr('Continue ({0}/{1})', me.position, challenge.question_count) : tr('Start the challenge')}
              </Button>
            )}
            {challenge.participants > 0 && (
              <div className="mt-2 text-center text-xs font-bold text-white/60">{tr('{0} playing so far', challenge.participants)}</div>
            )}
          </>
        )}

        {phase === 'ended' && (
          <div className="mt-4 rounded-2xl bg-white/10 p-3 text-center font-extrabold ring-1 ring-white/15">⏳ {tr('Choosing the champion…')}</div>
        )}
      </div>
    </div>
  )
}

function Sparkles() {
  const dots = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ x: (i * 53) % 100, y: (i * 37) % 100, s: 1 + (i % 3), d: (i % 5) * 0.6 })), [])
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {dots.map((p, i) => (
        <span key={i} className="absolute animate-pulse rounded-full bg-white" style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, opacity: 0.5, animationDelay: `${p.d}s` }} />
      ))}
    </div>
  )
}
