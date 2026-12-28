import { tr } from '../../lib/i18n'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronRight, GraduationCap, Lock } from 'lucide-react'
import { ACADEMY } from '../../content/academy'
import { academyState, ACADEMY_UNLOCK, activeToday, nextLesson, streak, totals, unlockSeen } from '../../lib/academy'
import { useAcademyAccess } from '../../hooks/useAcademyAccess'
import { ProgressBar } from '../ui/Progress'
import { Skeleton } from '../ui/States'
import { useSynced } from '../../hooks/useSynced'

/** The Grammar Academy entry in Learn: locked teaser below German Explorer, progress and streak above. */
export function AcademyCard() {
  const access = useAcademyAccess()
  const synced = useSynced()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- re-read after a sync
  const s = useMemo(() => academyState(), [synced])
  if (access.loading) return <Skeleton className="mt-4 h-28 w-full rounded-[1.5rem]" />
  if (access.error) return null

  if (!access.unlocked) {
    return (
      <Link to="/learn/academy" className="mt-4 block">
        <motion.div whileTap={{ scale: 0.98 }} className="relative overflow-hidden rounded-[var(--radius-card)] bg-elev p-4 shadow-card ring-1 ring-line">
          <div className="flex items-center gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sunken text-ink-faint">
              <Lock className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">{tr('Grammar Academy')} · B1–C1</div>
              <div className="text-sm font-semibold text-ink-soft">{tr('Unlocks at level 3 · {0} {1}', ACADEMY_UNLOCK.icon, tr(ACADEMY_UNLOCK.name))}</div>
            </div>
            <ChevronRight className="size-5 text-ink-faint" />
          </div>
          <ProgressBar value={Math.min(access.xp, ACADEMY_UNLOCK.min)} max={ACADEMY_UNLOCK.min} tone="gold" height="h-2" className="mt-3" />
          <div className="mt-1 text-right text-xs font-bold text-ink-faint tabular">{tr('{0} XP to go', Math.max(0, ACADEMY_UNLOCK.min - access.xp))}</div>
        </motion.div>
      </Link>
    )
  }

  const t = totals(s)
  const next = nextLesson(s)
  const days = streak(s)
  const done = activeToday()
  return (
    <Link to="/learn/academy" className="mt-4 block">
      <motion.div whileTap={{ scale: 0.98 }} className="brand-gradient relative overflow-hidden rounded-[var(--radius-card)] p-4 text-white shadow-card">
        {!unlockSeen() && (
          <motion.span animate={{ scale: [1, 1.12, 1] }} transition={{ repeat: Infinity, duration: 1.4 }} className="absolute right-3 top-3 rounded-full bg-gold px-2 py-0.5 text-[11px] font-extrabold text-[#3a2a00]">
            {tr('NEW · unlocked!')}
          </motion.span>
        )}
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/20">
            <GraduationCap className="size-7" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-extrabold">{tr('Grammar Academy')}</div>
            <div className="truncate text-sm font-semibold opacity-90">
              {t.done ? tr('Next: {0}', `${next.emoji} ${tr(next.title)}`) : tr('B1 → C1 · {0} lessons', ACADEMY.length)}
            </div>
          </div>
          <ChevronRight className="size-6" />
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs font-extrabold">
          <span className="rounded-full bg-white/20 px-2 py-1">🔥 {days}{done ? ' ✓' : ''}</span>
          <span className="rounded-full bg-white/20 px-2 py-1">⭐ {t.stars}/{t.maxStars}</span>
          <span className="rounded-full bg-white/20 px-2 py-1">📘 {t.done}/{t.total}</span>
        </div>
      </motion.div>
    </Link>
  )
}
