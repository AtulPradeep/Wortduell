import { tr } from '../../lib/i18n'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BookOpen, GraduationCap, Home, NotebookPen, Swords, User, Trophy, Scale, Settings, Target, Users, ShieldCheck } from 'lucide-react'
import clsx from 'clsx'
import { useAuth } from '../../stores/auth'
import { useNotificationsFeed } from '../../hooks/useNotificationsFeed'
import { useReminders } from '../../hooks/useReminders'
import { useUsageTime } from '../../hooks/useUsageTime'
import { SEASON_ICON, useSeason } from '../../lib/season'
import { Snowfall } from '../ui/Snowfall'
import { Fireworks } from '../ui/Fireworks'
import { DailyTasksPopup } from '../DailyTasksPopup'
import { startSync } from '../../lib/cloudSync'

const tabs: { to: string; label: string; icon: typeof Home; end?: boolean; center?: boolean }[] = [
  { to: '/', label: tr('Home'), icon: Home, end: true },
  { to: '/learn', label: tr('Learn'), icon: GraduationCap },
  { to: '/duel', label: tr('Duel'), icon: Swords, center: true },
  { to: '/vocabulary', label: tr('Words'), icon: BookOpen },
  { to: '/profile', label: tr('Profile'), icon: User },
]

const extra: { to: string; label: string; icon: typeof Home; end?: boolean; admin?: boolean }[] = [
  { to: '/mistakes', label: tr('My mistakes'), icon: NotebookPen },
  { to: '/friends', label: tr('Friends'), icon: Users },
  { to: '/challenges', label: tr('Challenges'), icon: Target },
  { to: '/leaderboard', label: tr('Leaderboard'), icon: Trophy },
  { to: '/punishments', label: tr('Punishments'), icon: Scale },
  { to: '/settings', label: tr('Settings'), icon: Settings },
  { to: '/admin', label: tr('Admin'), icon: ShieldCheck, admin: true },
]

/** Routes that take over the whole screen (no bottom nav). */
const immersive = [/^\/duel\/play/, /^\/year-challenge/, /^\/duel\/practice/, /^\/learn\/flashcards/, /^\/vocabulary\/add/, /^\/words/, /^\/challenges\/./]

export function AppShell() {
  const location = useLocation()
  const me = useAuth((s) => s.me)
  useNotificationsFeed()
  useReminders()
  useUsageTime()
  useEffect(() => {
    if (me?.id && me.status === 'approved') startSync(me.id)
  }, [me?.id, me?.status])
  const hideNav = immersive.some((r) => r.test(location.pathname))
  const season = useSeason((s) => s.season)

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-elev/60 px-4 py-6 lg:flex">
        <div className="mb-8 flex items-center gap-2 px-2">
          <img src="/favicon.svg" alt="" className="size-9" />
          <span className="font-display text-xl font-extrabold tracking-tight">{tr('Wortduell')}</span>
          {season && <span className="text-xl" aria-hidden>{SEASON_ICON[season]}</span>}
        </div>
        <nav className="flex flex-col gap-1">
          {[...tabs, ...extra.filter((x) => !x.admin || me?.is_admin)].map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) =>
                clsx('flex h-12 items-center gap-3 rounded-2xl px-3 font-extrabold transition-colors', isActive ? 'bg-brand-soft text-brand' : 'text-ink-soft hover:bg-sunken')
              }
            >
              <t.icon className="size-5" />
              {t.label}
            </NavLink>
          ))}
        </nav>
        {me && (
          <div className="mt-auto flex items-center gap-2 rounded-2xl bg-sunken p-3 text-sm font-bold">
            <span className="text-xl">{me.avatar_emoji}</span>
            {me.display_name}
          </div>
        )}
      </aside>

      <header className="app-header sticky top-0 z-40 flex items-end border-b border-line bg-elev/95 px-4 backdrop-blur-xl lg:hidden">
        <NavLink to="/" aria-label={tr('Home')} className="flex h-12 items-center gap-2">
          <img src="/favicon.svg" alt="" className="size-7" />
          <span className="font-display text-lg font-extrabold tracking-tight">Wortduell</span>
          {season && <span className="text-lg" aria-hidden>{SEASON_ICON[season]}</span>}
        </NavLink>
      </header>

      <main className={clsx('in-shell mx-auto w-full max-w-2xl px-4', !hideNav && 'pb-nav')}>
        {/* Enter-only transition. An exit animation (AnimatePresence) would keep the old
            route wrapper alive while its <Outlet/> already renders the NEW page; that
            duplicate instance is then replaced after the first interaction, wiping state. */}
        <motion.div
          key={location.pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          <Outlet />
        </motion.div>
      </main>

      {!hideNav && <BottomNav />}
      <Snowfall />
      <Fireworks />
      <DailyTasksPopup paused={hideNav || location.pathname === '/guide'} />
    </div>
  )
}

function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-elev/90 pb-safe backdrop-blur-xl lg:hidden" aria-label={tr('Main')}>
      <div className="mx-auto flex max-w-lg items-end justify-around px-2 pt-1.5">
        {tabs.map((t) =>
          t.center ? (
            <NavLink key={t.to} to={t.to} className="-mt-6 flex flex-col items-center" aria-label={t.label}>
              {({ isActive }) => (
                <>
                  <motion.div
                    whileTap={{ scale: 0.92 }}
                    className={clsx('grid size-16 place-items-center rounded-[1.4rem] text-white shadow-pop brand-gradient ring-4 ring-bg', isActive && 'scale-105')}
                  >
                    <t.icon className="size-7" strokeWidth={2.5} />
                  </motion.div>
                  <span className={clsx('mt-0.5 text-[11px] font-extrabold', isActive ? 'text-brand' : 'text-ink-faint')}>{t.label}</span>
                </>
              )}
            </NavLink>
          ) : (
            <NavLink key={t.to} to={t.to} end={t.end} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1.5" aria-label={t.label}>
              {({ isActive }) => (
                <>
                  <motion.div whileTap={{ scale: 0.85 }} className={clsx('grid h-8 w-14 place-items-center rounded-full transition-colors', isActive ? 'bg-brand-soft text-brand' : 'text-ink-faint')}>
                    <t.icon className="size-6" strokeWidth={isActive ? 2.6 : 2.2} />
                  </motion.div>
                  <span className={clsx('text-[11px] font-extrabold', isActive ? 'text-brand' : 'text-ink-faint')}>{t.label}</span>
                </>
              )}
            </NavLink>
          ),
        )}
      </div>
    </nav>
  )
}
