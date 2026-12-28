import { tr } from '../lib/i18n'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bell, BookOpen, ChevronRight, Crown, Flame, Scale, Swords, UserPlus, X } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../lib/api'
import { festiveGreeting } from '../lib/season'
import { DAILY_XP_CAP, MISSED_DAY_PENALTY, levelFor } from '../lib/levels'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useAuth, useTone } from '../stores/auth'
import type { Dashboard, PlayerSummary } from '../lib/types'
import { DayDots, StreakBadge } from '../components/ui/Streak'
import { HomeExtras } from '../components/HomeExtras'
import { YearChallengeBanner } from '../components/YearChallengeCard'
import { QuickTranslate } from '../components/QuickTranslate'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { AnimatedNumber } from '../components/ui/AnimatedNumber'
import { ProgressBar, Ring } from '../components/ui/Progress'
import { Button } from '../components/ui/Button'
import { ErrorState, PageSkeleton } from '../components/ui/States'

function greeting() {
  const special = festiveGreeting()
  if (special) return special
  const h = new Date().getHours()
  if (h < 11) return tr('Guten Morgen')
  if (h < 17) return tr('Guten Tag')
  return tr('Guten Abend')
}

export default function Home() {
  const { data, error, loading, reload } = useAsync(() => api.dashboard(), [])
  useRealtime(['player_stats', 'quiz_attempts', 'daily_quizzes', 'daily_results', 'daily_contributions', 'punishment_cases', 'notifications', 'friendships'], () => void reload({ silent: true }))
  useOnResume(() => void reload({ silent: true }))

  if (loading && !data) return <PageSkeleton />
  if (error && !data) return <ErrorState message={error} onRetry={() => void reload()} />
  if (!data) return null
  return <DashboardView d={data} onChanged={() => void reload({ silent: true })} />
}

function DashboardView({ d, onChanged }: { d: Dashboard; onChanged: () => void }) {
  const tone = useTone()
  const navigate = useNavigate()
  const friendsOnly = useAuth((s) => s.prefs?.word_scope === 'friends')
  const me = d.me
  const goal = d.settings.daily_word_goal
  const lvl = levelFor(me.stats.xp)

  return (
    <div className="pt-safe">
      {/* Top bar */}
      <div className="flex items-center gap-3 pb-2 pt-2">
        <Avatar emoji={me.avatar_emoji} tone={tone(me.id)} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-ink-soft">{greeting()},</p>
          <h1 className="truncate font-display text-2xl font-extrabold leading-tight">{me.display_name}</h1>
        </div>
        <Link to="/notifications" className="relative grid size-11 place-items-center rounded-2xl bg-elev shadow-card" aria-label={tr('Notifications')}>
          <Bell className="size-5 text-ink-soft" />
          {d.unread_notifications > 0 && (
            <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-bad px-1 text-[11px] font-extrabold text-white">
              {d.unread_notifications}
            </span>
          )}
        </Link>
      </div>

      {/* Level strip */}
      <Link to="/profile" className="mt-2 flex items-center gap-3 rounded-2xl bg-elev px-4 py-3 shadow-card">
        <span className="text-2xl">{lvl.current.icon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex justify-between text-sm font-extrabold">
            <span>{tr(lvl.current.name)}</span>
            <span className="text-gold">
              <AnimatedNumber value={me.stats.xp} />{' '}{tr('XP')}</span>
          </div>
          <ProgressBar value={lvl.progress} tone="gold" height="h-2" className="mt-1.5" />
          <div className="mt-1 flex justify-between text-xs font-bold text-ink-faint">
            <span>{lvl.next ? tr('{0} XP to {1}', lvl.toNext.toLocaleString(), tr(lvl.next.name)) : tr('Max level!')}</span>
            <span className="tabular">{tr('{0}/{1} XP today', Math.max(0, me.xp_today), DAILY_XP_CAP)}</span>
          </div>
        </div>
      </Link>

      <QuickTranslate />

      <YearChallengeBanner />

      {/* Alerts */}
      {d.friend_requests > 0 && (
        <Alert icon={<UserPlus className="size-6 text-p2" />} cls="bg-p2-soft ring-p2/40" title={tr('{0} friend request{1}', d.friend_requests, d.friend_requests === 1 ? '' : 's')} body={tr('Accept to duel each other.')} onClick={() => navigate('/friends')} />
      )}
      {d.open_punishments > 0 && (
        <Alert icon={<Scale className="size-6 text-flame" />} cls="bg-flame/15 ring-flame/40" title={tr('Punishment pending ⚖️')} body={tr('Someone owes someone something…')} onClick={() => navigate('/punishments')} />
      )}

      <GuideHint />

      {/* Today */}
      <SectionTitle>{tr('Today')}</SectionTitle>
      <MissedDayWarning streak={me.daily_streak ?? 0} wordsLeft={Math.max(0, goal - me.words_today)} duelLeft={d.total_words >= d.min_duel_words && !d.duel?.me_finished} />
      <div className="grid grid-cols-2 gap-3">
        <TodayWords me={me} friends={d.friends} goal={goal} />
        <TodayDuel d={d} />
      </div>

      {/* All player-added words, as a swipeable deck */}
      <Link to="/words" className="mt-3 block">
        <Card interactive className="flex items-center gap-3">
          <span className="text-2xl">🃏</span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-extrabold leading-tight">{tr('All words')}</div>
            <div className="text-sm font-semibold text-ink-soft">{friendsOnly ? tr('Words from you and your friends') : tr('{0} {1} · swipe through', d.total_words, d.total_words === 1 ? 'card' : 'cards')}</div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>

      <HomeExtras onChanged={onChanged}>
      {/* Daily learning progress */}
      <Card className="mt-3 flex items-center gap-4">
        <Ring value={Math.min(me.reviews_today, 20)} max={20} size={60} tone="brand">
          <span className="text-sm font-extrabold">{me.reviews_today}</span>
        </Ring>
        <div className="flex-1">
          <div className="font-extrabold">{tr('Daily revision')}</div>
          <div className="text-sm font-semibold text-ink-soft">{tr('{0} · +{1} XP today', me.reviews_today >= 20 ? tr('Goal reached — wunderbar!') : tr('{0} cards to today\'s goal', 20 - me.reviews_today), me.xp_today)}</div>
        </div>
        <Button size="sm" onClick={() => navigate('/learn/flashcards?mode=de_en&scope=due')}>{tr('Learn')}</Button>
      </Card>
      </HomeExtras>

      {/* Circle */}
      <CircleCard me={me} friends={d.friends} />

      {/* Streaks; the full stats live on Profile */}
      <SectionTitle action={<Link to="/profile" className="text-sm font-extrabold text-brand">{tr('All stats')}</Link>}>{tr('Your progress')}</SectionTitle>
      <div className="grid grid-cols-3 gap-3">
        <Stat icon={<Flame className="size-5 text-flame" />} label={tr('Daily streak')} value={me.daily_streak ?? 0} />
        <Stat icon={<Swords className="size-5 text-brand" />} label={tr('Win streak')} value={me.stats.current_streak} />
        <Stat icon={<BookOpen className="size-5 text-brand" />} label={tr('Learned')} value={me.words_learned} />
      </div>
    </div>
  )
}

/** Reminds what is still open today: each missed task costs XP after midnight. */
function MissedDayWarning({ streak, wordsLeft, duelLeft }: { streak: number; wordsLeft: number; duelLeft: boolean }) {
  if (!wordsLeft && !duelLeft) return null
  const todo = [wordsLeft ? tr('{0} more words', wordsLeft) : null, duelLeft ? tr('the duel') : null].filter(Boolean).join(tr(' and '))
  return (
    <div className="mb-3 flex items-center gap-3 rounded-2xl bg-bad-soft px-4 py-3 text-sm font-bold text-bad">
      <span className="text-xl">⏰</span>
      <span>
        {tr('Before midnight: {0}. Each missed task costs {1} XP.', todo, MISSED_DAY_PENALTY)}
        {streak > 0 && <> {tr('Keep your 🔥 {0}-day streak alive!', streak)}</>}
      </span>
    </div>
  )
}

/** Shown until the player opens or closes it, on this device. */
function GuideHint() {
  const [shown, setShown] = useState(() => {
    try {
      return !localStorage.getItem('wd-guide-seen')
    } catch {
      return false
    }
  })
  const done = () => {
    setShown(false)
    try {
      localStorage.setItem('wd-guide-seen', '1')
    } catch {
      /* storage unavailable */
    }
  }
  if (!shown) return null
  return (
    <div className="mt-3 flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3">
      <span className="text-2xl">📖</span>
      <Link to="/guide" onClick={done} className="min-w-0 flex-1">
        <div className="font-extrabold">{tr('New here? See how it works')}</div>
        <div className="text-sm font-semibold text-ink-soft">{tr('All features and tips to learn faster')}</div>
      </Link>
      <button onClick={done} aria-label={tr('Close')} className="grid size-10 shrink-0 place-items-center text-ink-faint">
        <X className="size-5" />
      </button>
    </div>
  )
}

function Alert({ icon, cls, title, body, onClick }: { icon: React.ReactNode; cls: string; title: string; body: string; onClick: () => void }) {
  return (
    <motion.button
      initial={{ scale: 0.95, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      onClick={onClick}
      className={clsx('mt-3 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ring-2', cls)}
    >
      {icon}
      <div className="min-w-0 flex-1">
        <div className="font-extrabold">{title}</div>
        <div className="text-sm font-semibold text-ink-soft">{body}</div>
      </div>
      <ChevronRight className="size-5 text-ink-faint" />
    </motion.button>
  )
}

function CircleCard({ me, friends }: { me: PlayerSummary; friends: PlayerSummary[] }) {
  const tone = useTone()
  const navigate = useNavigate()
  const ranked = [me, ...friends].sort((a, b) => b.stats.xp - a.stats.xp)
  const leaderId = friends.length && ranked[0].stats.xp > 0 ? ranked[0].id : null

  return (
    <div className="mesh relative mt-4 overflow-hidden rounded-[2rem] p-5 shadow-card ring-1 ring-line/60">
      <div className="flex items-center justify-between">
        <div className="font-display text-xs font-extrabold uppercase tracking-[0.25em] text-ink-soft">{tr('Your circle')}</div>
        <Link to="/friends" className="text-sm font-extrabold text-brand">
          {friends.length ? tr('Friends') : tr('Add')}
        </Link>
      </div>
      {friends.length === 0 ? (
        <div className="py-5 text-center">
          <div className="text-5xl">👋</div>
          <div className="mt-2 font-display text-xl font-extrabold">{tr('Add friends to start dueling')}</div>
          <p className="mx-auto mt-1 max-w-xs text-sm font-semibold text-ink-soft">{tr('Everyone plays the same daily quiz — you win by beating every friend who played.')}</p>
          <Button className="mt-4" icon={<UserPlus className="size-5" />} onClick={() => navigate('/friends')}>{tr('Find friends')}</Button>
        </div>
      ) : (
        <ol className="mt-3 space-y-2">
          {ranked.map((p, i) => (
            <motion.li key={p.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0, transition: { delay: i * 0.04 } }}>
              <Link
                to={`/player/${p.id}`}
                className={clsx('flex items-center gap-3 rounded-2xl bg-elev/80 px-3 py-2 transition active:scale-[0.99]', p.id === me.id && 'ring-2 ring-p1/40')}
              >
                <span className="w-5 text-center font-display font-extrabold text-ink-faint">{i + 1}</span>
                <div className="relative">
                  <Avatar emoji={p.avatar_emoji} tone={tone(p.id)} size="sm" />
                  {leaderId === p.id && <Crown className="absolute -top-3 left-1/2 size-4 -translate-x-1/2 fill-gold text-gold" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-extrabold">{p.id === me.id ? tr('You') : p.display_name}</span>
                    {p.stats.current_streak > 0 && <span className="shrink-0 text-[11px] font-extrabold text-ink-faint" title={tr('Win streak')}>⚔️{p.stats.current_streak}</span>}
                  </div>
                  <DayDots days={p.last_days} />
                </div>
                <div className="text-right">
                  <div className={clsx('font-display text-lg font-extrabold tabular', p.id === me.id ? 'text-p1' : 'text-p2')}>
                    <AnimatedNumber value={p.stats.xp} />
                  </div>
                  <StreakBadge days={p.daily_streak} className="text-sm" />
                </div>
                <ChevronRight className="size-4 shrink-0 text-ink-faint" />
              </Link>
            </motion.li>
          ))}
        </ol>
      )}
    </div>
  )
}

function TodayWords({ me, friends, goal }: { me: PlayerSummary; friends: PlayerSummary[]; goal: number }) {
  const done = me.words_today >= goal
  const friendsDone = friends.filter((f) => f.words_today >= goal).length
  return (
    <Link to={done ? '/vocabulary' : '/vocabulary/add'}>
      <Card interactive className={clsx('h-full', done && 'bg-good-soft')}>
        <div className="flex items-center justify-between">
          <span className="text-2xl">✍️</span>
          <span className={clsx('font-display text-xl font-extrabold', done ? 'text-good' : 'text-ink')}>
            {me.words_today}/{goal}
          </span>
        </div>
        <div className="mt-2 font-extrabold">{done ? tr('Words done!') : tr('Add words')}</div>
        <ProgressBar value={me.words_today} max={goal} tone={done ? 'good' : 'brand'} height="h-2" className="mt-2" />
        {friends.length > 0 && (
          <div className="mt-2 text-xs font-bold text-ink-soft">{tr('{0}/{1} friends done', friendsDone, friends.length)}</div>
        )}
      </Card>
    </Link>
  )
}

function TodayDuel({ d }: { d: Dashboard }) {
  const duel = d.duel
  const friendCount = d.friends.length
  let title = tr('Duel waiting')
  let sub = tr('Play before midnight')
  let accent = 'bg-elev'
  if (!duel && d.total_words < d.min_duel_words) {
    title = tr('Add words to unlock')
    sub = tr('{0}/{1} words so far', d.total_words, d.min_duel_words)
  } else if (duel?.result) {
    const o = duel.result.outcome
    if (o === 'win') {
      title = tr('You won! 🏆')
      sub = tr('Streak +1')
      accent = 'bg-gold-soft'
    } else if (o === 'loss') {
      title = tr('{0} won', duel.result.beaten_by_name ?? tr('A friend'))
      sub = tr('Revenge tomorrow')
      accent = 'bg-bad-soft'
    } else if (o === 'draw') {
      title = tr('Shared 1st 🤝')
      sub = tr('Streak unchanged')
    } else {
      title = tr('No result')
      sub = tr('Nobody to compete with')
    }
  } else if (duel?.me_finished) {
    title = tr('Result pending')
    sub = friendCount ? tr('{0}/{1} friends played', duel.friends_finished, friendCount) : tr('Add friends to compete')
  } else if (duel?.me_started) {
    title = tr('Resume duel')
    sub = tr('Your progress is saved')
  } else if (duel && duel.friends_finished > 0) {
    sub = tr('{0} friend{1} already played!', duel.friends_finished, duel.friends_finished === 1 ? '' : 's')
  }

  return (
    <Link to="/duel">
      <Card interactive className={clsx('h-full', accent)}>
        <div className="flex items-center justify-between">
          <span className="text-2xl">⚔️</span>
          {duel && !duel.result && duel.friends_finished > 0 && (
            <span className="rounded-full bg-p2-soft px-2 py-0.5 text-[10px] font-extrabold text-p2">{tr('{0} DONE', duel.friends_finished)}</span>
          )}
        </div>
        <div className="mt-2 font-extrabold">{title}</div>
        <div className="mt-1 text-xs font-bold text-ink-soft">{sub}</div>
      </Card>
    </Link>
  )
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Card className="!p-3">
      {icon}
      <div className="mt-1 font-display text-2xl font-extrabold">
        <AnimatedNumber value={value} />
      </div>
      <div className="text-xs font-extrabold leading-tight">{label}</div>
    </Card>
  )
}
