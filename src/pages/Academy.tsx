import { tr } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronRight, Dumbbell, Lock, Shuffle } from 'lucide-react'
import clsx from 'clsx'
import { ACADEMY, ACADEMY_LEVELS, type AcademyLevel } from '../content/academy'
import { academyState, activeToday, lessonOpen, levelProgress, markUnlockSeen, nextLesson, streak, totals } from '../lib/academy'
import { useAcademyAccess } from '../hooks/useAcademyAccess'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { Segmented } from '../components/ui/Segmented'
import { ProgressBar } from '../components/ui/Progress'
import { Button } from '../components/ui/Button'
import { ErrorState, PageSkeleton } from '../components/ui/States'
import { AcademyLocked, Stars } from '../components/academy/AcademyParts'
import { useSynced } from '../hooks/useSynced'

export default function Academy() {
  const access = useAcademyAccess()
  return (
    <div>
      <PageHeader title={tr('Grammar Academy')} subtitle={tr('B1 → C1 · lessons with practice')} back="/learn" />
      {access.loading ? (
        <PageSkeleton />
      ) : access.error ? (
        <ErrorState message={access.error} onRetry={() => void access.reload()} />
      ) : access.unlocked ? (
        <AcademyMap />
      ) : (
        <AcademyLocked xp={access.xp} />
      )}
    </div>
  )
}

function AcademyMap() {
  const navigate = useNavigate()
  const synced = useSynced()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read after a sync
  const s = useMemo(() => academyState(), [synced])
  const next = nextLesson(s)
  const [level, setLevel] = useState<AcademyLevel>(next.level)
  const t = totals(s)
  const days = streak(s)
  const today = activeToday()
  const lp = levelProgress(level, s)
  const track = ACADEMY.filter((l) => l.level === level)
  const levelInfo = ACADEMY_LEVELS.find((l) => l.level === level)!
  const mistakeCount = s.mistakes.length

  useEffect(() => markUnlockSeen(), [])

  return (
    <div>
      {/* Stats */}
      <div className="grid grid-cols-3 gap-2">
        <Stat icon="🔥" value={days} label={days === 1 ? tr('day streak') : tr('days streak')} glow={today} />
        <Stat icon="⭐" value={`${t.stars}/${t.maxStars}`} label={tr('stars')} />
        <Stat icon="📘" value={`${t.done}/${t.total}`} label={tr('lessons')} />
      </div>
      <div className={clsx('mt-2 rounded-2xl px-4 py-2 text-center text-sm font-extrabold', today ? 'bg-good-soft text-good' : 'bg-gold-soft text-flame')}>
        {today ? tr('✅ Daily goal done — see you tomorrow!') : days > 0 ? tr('🔥 One session today keeps your {0}-day streak alive', days) : tr('🎯 Daily goal: one lesson or one mix')}
      </div>

      {/* Continue */}
      <Link to={`/learn/academy/${next.id}`} className="mt-4 block">
        <motion.div whileTap={{ scale: 0.98 }} className="brand-gradient flex items-center gap-4 rounded-[var(--radius-card)] p-5 text-white shadow-card">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20 text-3xl">{next.emoji}</div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold uppercase tracking-wider opacity-80">{s.lessons[next.id] ? tr('Get 3 stars') : t.done ? tr('Continue') : tr('Start here')} · {next.level}</div>
            <div className="truncate font-display text-xl font-extrabold">{tr(next.title)}</div>
            <div className="truncate text-sm font-semibold opacity-90">{next.de}</div>
          </div>
          <ChevronRight className="size-6 shrink-0" />
        </motion.div>
      </Link>

      {/* Practice */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <button disabled={!t.done} onClick={() => navigate('/learn/academy/mix')} className="text-left disabled:opacity-50">
          <Card interactive={!!t.done} className="h-full">
            <Shuffle className="size-6 text-p1" />
            <div className="mt-2 font-extrabold leading-tight">{tr('Daily mix')}</div>
            <div className="text-xs font-semibold text-ink-soft">{t.done ? tr('10 questions from your lessons') : tr('Finish a lesson first')}</div>
          </Card>
        </button>
        <button disabled={!mistakeCount} onClick={() => navigate('/learn/academy/mistakes')} className="text-left disabled:opacity-50">
          <Card interactive={!!mistakeCount} className="relative h-full">
            {mistakeCount > 0 && <span className="absolute right-3 top-3 grid min-w-6 place-items-center rounded-full bg-bad px-1.5 text-xs font-extrabold text-white">{mistakeCount}</span>}
            <Dumbbell className="size-6 text-bad" />
            <div className="mt-2 font-extrabold leading-tight">{tr('Mistake gym')}</div>
            <div className="text-xs font-semibold text-ink-soft">{mistakeCount ? tr('Fix what you got wrong') : tr('No mistakes to fix 🎉')}</div>
          </Card>
        </button>
      </div>

      {/* Level */}
      <Segmented className="mt-6" value={level} onChange={setLevel} options={ACADEMY_LEVELS.map((l) => ({ value: l.level, label: `${l.emoji} ${l.level}` }))} />
      <Card className="mt-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-display text-lg font-extrabold">{level} · {tr(levelInfo.title)}</div>
            <div className="truncate text-sm font-semibold text-ink-soft">{tr(levelInfo.desc)}</div>
          </div>
          <div className="shrink-0 text-right text-sm font-extrabold tabular">
            <div>{lp.done}/{lp.total}</div>
            <div className="text-gold">⭐ {lp.stars}/{lp.maxStars}</div>
          </div>
        </div>
        <ProgressBar value={lp.done} max={lp.total} tone="good" height="h-2" className="mt-3" />
        {lp.done === lp.total && (
          <div className={clsx('mt-3 flex items-center gap-3 rounded-2xl p-3', lp.stars === lp.maxStars ? 'bg-gold-soft' : 'bg-good-soft')}>
            <span className="text-3xl">{lp.stars === lp.maxStars ? '🏆' : '🎓'}</span>
            <div className="text-sm font-extrabold">
              {lp.stars === lp.maxStars ? tr('{0} gold certificate — every lesson perfect!', level) : tr('{0} certificate earned! Get all stars for gold.', level)}
            </div>
          </div>
        )}
      </Card>

      {/* Path */}
      <div className="relative mt-4 pb-4">
        {track.map((l, i) => {
          const rec = s.lessons[l.id]
          const open = lessonOpen(l, s)
          const isNext = l.id === next.id
          const offset = ['ml-0', 'ml-10', 'ml-16', 'ml-10'][i % 4]
          return (
            <motion.div key={l.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} className={clsx('mb-3 flex', offset)}>
              <button
                disabled={!open}
                onClick={() => navigate(`/learn/academy/${l.id}`)}
                className={clsx('flex w-full max-w-sm items-center gap-3 rounded-2xl p-2 pr-4 text-left transition', open ? 'bg-elev shadow-card active:scale-[0.98]' : 'bg-sunken')}
              >
                <div
                  className={clsx(
                    'relative grid size-14 shrink-0 place-items-center rounded-full text-2xl',
                    !open ? 'bg-line/60 grayscale' : rec ? (rec.stars === 3 ? 'bg-gold-soft ring-4 ring-gold' : 'bg-good-soft ring-4 ring-good') : 'bg-brand-soft ring-4 ring-brand',
                    isNext && 'animate-pulse',
                  )}
                >
                  {open ? l.emoji : <Lock className="size-6 text-ink-faint" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className={clsx('truncate font-extrabold', !open && 'text-ink-faint')}>{tr(l.title)}</div>
                  <div className="truncate text-xs font-semibold text-ink-soft">{l.de}</div>
                  {rec ? <Stars n={rec.stars} className="mt-0.5" /> : open ? <div className="mt-0.5 text-xs font-extrabold text-brand">{tr('New · {0} questions', l.exercises.length)}</div> : null}
                </div>
              </button>
            </motion.div>
          )
        })}
      </div>
      <p className="px-1 text-center text-xs font-semibold text-ink-faint">{tr('Correct answers give +2 XP (up to 40 XP a day with grammar challenges). Progress is saved to your account and syncs across your devices.')}</p>
      <Button className="mt-4" block variant="ghost" onClick={() => navigate('/learn')}>{tr('Back to Learn')}</Button>
    </div>
  )
}

function Stat({ icon, value, label, glow }: { icon: string; value: string | number; label: string; glow?: boolean }) {
  return (
    <Card className={clsx('!p-3 text-center', glow && 'ring-2 ring-flame')}>
      <div className="text-xl">{icon}</div>
      <div className="font-display text-lg font-extrabold tabular leading-tight">{value}</div>
      <div className="text-[11px] font-bold text-ink-soft">{label}</div>
    </Card>
  )
}
