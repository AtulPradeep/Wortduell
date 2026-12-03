import { locale, tr } from '../../lib/i18n'
import { Fragment } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lock, Star } from 'lucide-react'
import clsx from 'clsx'
import { ACADEMY, ACADEMY_LEVELS } from '../../content/academy'
import { ACADEMY_UNLOCK } from '../../lib/academy'
import { Card } from '../ui/Card'
import { ProgressBar } from '../ui/Progress'
import { Button } from '../ui/Button'

/** Renders **bold** parts of a lesson text. */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/\*\*(.+?)\*\*/g).map((part, i) => (i % 2 ? <b key={i} className="font-extrabold text-brand">{part}</b> : <Fragment key={i}>{part}</Fragment>))}
    </>
  )
}

export function Stars({ n, size = 'size-4', className }: { n: number; size?: string; className?: string }) {
  return (
    <span className={clsx('inline-flex gap-0.5', className)} aria-label={tr('{0} of 3 stars', n)}>
      {[0, 1, 2].map((i) => (
        <Star key={i} className={clsx(size, i < n ? 'fill-gold text-gold' : 'text-line')} strokeWidth={2.5} />
      ))}
    </span>
  )
}

/** Shown until the player reaches German Explorer. */
export function AcademyLocked({ xp }: { xp: number }) {
  const navigate = useNavigate()
  const left = Math.max(0, ACADEMY_UNLOCK.min - xp)
  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mesh relative overflow-hidden rounded-[var(--radius-card)] p-6 text-center shadow-card ring-1 ring-line/60">
        <motion.div animate={{ rotate: [0, -8, 8, -4, 0] }} transition={{ duration: 1.2, repeat: Infinity, repeatDelay: 2.5 }} className="mx-auto grid size-20 place-items-center rounded-3xl bg-elev text-ink-soft shadow-card">
          <Lock className="size-10" />
        </motion.div>
        <div className="mt-4 font-display text-2xl font-extrabold">{tr('Unlocks at level 3')}</div>
        <div className="mt-1 text-lg font-extrabold text-brand">{ACADEMY_UNLOCK.icon} {tr(ACADEMY_UNLOCK.name)}</div>
        <ProgressBar value={Math.min(xp, ACADEMY_UNLOCK.min)} max={ACADEMY_UNLOCK.min} tone="gold" className="mt-5" />
        <div className="mt-2 text-sm font-bold text-ink-soft tabular">
          {tr('{0} / {1} XP · {2} XP to go', xp.toLocaleString(locale), ACADEMY_UNLOCK.min.toLocaleString(locale), left.toLocaleString(locale))}
        </div>
      </motion.div>

      <h2 className="mb-2 mt-6 px-1 font-display text-lg font-extrabold">{tr('Waiting for you inside')}</h2>
      <div className="space-y-2">
        {ACADEMY_LEVELS.map((lv) => (
          <Card key={lv.level} className="flex items-center gap-3 py-3">
            <span className="text-2xl">{lv.emoji}</span>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">{lv.level} · {tr(lv.title)}</div>
              <div className="truncate text-sm font-semibold text-ink-soft">{tr(lv.desc)}</div>
            </div>
            <span className="text-xs font-extrabold text-ink-faint">{tr('{0} lessons', ACADEMY.filter((l) => l.level === lv.level).length)}</span>
          </Card>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2 opacity-60 blur-[1.5px]" aria-hidden>
        {ACADEMY.slice(0, 10).map((l) => (
          <span key={l.id} className="rounded-full bg-elev px-3 py-1.5 text-sm font-bold ring-1 ring-line">{l.emoji} {l.de}</span>
        ))}
      </div>

      <h2 className="mb-2 mt-6 px-1 font-display text-lg font-extrabold">{tr('How to get there faster')}</h2>
      <Card className="space-y-2 text-sm font-semibold text-ink-soft">
        <p>⚔️ {tr('Play the daily duel — wins give the most XP')}</p>
        <p>🧠 {tr('Grammar challenges: +2 XP per correct answer')}</p>
        <p>✅ {tr('Claim your daily challenges in Learn')}</p>
        <p>📝 {tr('Add your five words every day')}</p>
      </Card>
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Button block variant="secondary" onClick={() => navigate('/duel')}>{tr('Duel')}</Button>
        <Button block onClick={() => navigate('/learn/grammar')}>{tr('Grammar')}</Button>
      </div>
    </div>
  )
}
