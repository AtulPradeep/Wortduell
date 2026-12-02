import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bell, BookOpen, ChevronRight, Crown, Flame, Scale, ShieldCheck, Trophy, UserPlus, Zap } from 'lucide-react'
import clsx from 'clsx'
import { api } from '../lib/api'
import { levelFor } from '../lib/levels'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useTone } from '../stores/auth'
import type { Dashboard, PlayerSummary, ResultLetter } from '../lib/types'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { AnimatedNumber } from '../components/ui/AnimatedNumber'
import { ProgressBar, Ring } from '../components/ui/Progress'
import { Button } from '../components/ui/Button'
import { ErrorState, PageSkeleton } from '../components/ui/States'

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Guten Morgen'
  if (h < 17) return 'Guten Tag'
  return 'Guten Abend'
}

export default function Home() {
  const { data, error, loading, reload } = useAsync(() => api.dashboard(), [])
  useRealtime(['player_stats', 'quiz_attempts', 'daily_quizzes', 'daily_results', 'daily_contributions', 'punishment_cases', 'notifications', 'friendships'], () => void reload({ silent: true }))
  useOnResume(() => void reload({ silent: true }))

  if (loading && !data) return <PageSkeleton />
  if (error && !data) return <ErrorState message={error} onRetry={() => void reload()} />
  if (!data) return null
  return <DashboardView d={data} />
}

function DashboardView({ d }: { d: Dashboard }) {
  const tone = useTone()
  const navigate = useNavigate()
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
        <Link to="/notifications" className="relative grid size-11 place-items-center rounded-2xl bg-elev shadow-card" aria-label="Notifications">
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
            <span>{lvl.current.name}</span>
            <span className="text-gold">
              <AnimatedNumber value={me.stats.xp} /> XP
            </span>
          </div>
          <ProgressBar value={lvl.progress} tone="gold" height="h-2" className="mt-1.5" />
        </div>
      </Link>

      {/* Alerts */}
      {d.pending_approvals > 0 && (
        <Alert icon={<ShieldCheck className="size-6 text-brand" />} cls="bg-brand-soft ring-brand/40" title={`${d.pending_approvals} sign-up${d.pending_approvals === 1 ? '' : 's'} waiting`} body="Approve or reject new accounts." onClick={() => navigate('/admin')} />
      )}
      {d.friend_requests > 0 && (
        <Alert icon={<UserPlus className="size-6 text-p2" />} cls="bg-p2-soft ring-p2/40" title={`${d.friend_requests} friend request${d.friend_requests === 1 ? '' : 's'}`} body="Accept to duel each other." onClick={() => navigate('/friends')} />
      )}
      {d.open_punishments > 0 && (
        <Alert icon={<Scale className="size-6 text-flame" />} cls="bg-flame/15 ring-flame/40" title="Punishment pending ⚖️" body="Someone owes someone something…" onClick={() => navigate('/punishments')} />
      )}

      {/* Circle */}
      <CircleCard me={me} friends={d.friends} />

      {/* Today */}
      <SectionTitle>Today</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        <TodayWords me={me} friends={d.friends} goal={goal} />
        <TodayDuel d={d} />
      </div>

      {/* All player-added words, as a swipeable deck */}
      <Link to="/words" className="mt-3 block">
        <Card interactive className="flex items-center gap-3">
          <span className="text-2xl">🃏</span>
          <div className="min-w-0 flex-1">
            <div className="font-display text-lg font-extrabold leading-tight">All words</div>
            <div className="text-sm font-semibold text-ink-soft">{d.total_words} {d.total_words === 1 ? 'card' : 'cards'} · swipe through</div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>

      {/* Stat grid */}
      <SectionTitle action={<Link to="/leaderboard" className="text-sm font-extrabold text-brand">Leaderboard</Link>}>Your progress</SectionTitle>
      <div className="grid grid-cols-3 gap-3">
        <Stat icon={<Flame className="size-5 text-flame" />} label="Win streak" value={me.stats.current_streak} sub={`best ${me.stats.longest_streak}`} />
        <Stat icon={<Zap className="size-5 text-gold" />} label="Learning streak" value={me.learning_streak} sub="days" />
        <Stat icon={<BookOpen className="size-5 text-brand" />} label="Words learned" value={me.words_learned} sub={`${me.words_mastered} mastered`} />
        <Stat icon={<Trophy className="size-5 text-gold" />} label="Wins" value={me.stats.wins} sub={`${me.stats.losses} L · ${me.stats.draws} D`} />
        <Stat icon={<span className="text-lg">✍️</span>} label="This week" value={me.words_this_week} sub="words added" />
        <Stat icon={<span className="text-lg">⚖️</span>} label="Loss counter" value={me.stats.loss_counter} sub={`of ${d.settings.loss_threshold}`} />
      </div>

      {/* Daily learning progress */}
      <Card className="mt-3 flex items-center gap-4">
        <Ring value={Math.min(me.reviews_today, 20)} max={20} size={60} tone="brand">
          <span className="text-sm font-extrabold">{me.reviews_today}</span>
        </Ring>
        <div className="flex-1">
          <div className="font-extrabold">Daily revision</div>
          <div className="text-sm font-semibold text-ink-soft">{me.reviews_today >= 20 ? 'Goal reached — wunderbar!' : `${20 - me.reviews_today} cards to today's goal`} · +{me.xp_today} XP today</div>
        </div>
        <Button size="sm" onClick={() => navigate('/learn/flashcards?mode=de_en&scope=due')}>Learn</Button>
      </Card>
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
        <div className="font-display text-xs font-extrabold uppercase tracking-[0.25em] text-ink-soft">Your circle</div>
        <Link to="/friends" className="text-sm font-extrabold text-brand">
          {friends.length ? 'Friends' : 'Add'}
        </Link>
      </div>
      {friends.length === 0 ? (
        <div className="py-5 text-center">
          <div className="text-5xl">👋</div>
          <div className="mt-2 font-display text-xl font-extrabold">Add friends to start dueling</div>
          <p className="mx-auto mt-1 max-w-xs text-sm font-semibold text-ink-soft">Everyone plays the same daily quiz — you win by beating every friend who played.</p>
          <Button className="mt-4" icon={<UserPlus className="size-5" />} onClick={() => navigate('/friends')}>
            Find friends
          </Button>
        </div>
      ) : (
        <ol className="mt-3 space-y-2">
          {ranked.map((p, i) => (
            <motion.li
              key={p.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0, transition: { delay: i * 0.04 } }}
              className={clsx('flex items-center gap-3 rounded-2xl bg-elev/80 px-3 py-2', p.id === me.id && 'ring-2 ring-p1/40')}
            >
              <span className="w-5 text-center font-display font-extrabold text-ink-faint">{i + 1}</span>
              <div className="relative">
                <Avatar emoji={p.avatar_emoji} tone={tone(p.id)} size="sm" />
                {leaderId === p.id && <Crown className="absolute -top-3 left-1/2 size-4 -translate-x-1/2 fill-gold text-gold" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-extrabold">{p.id === me.id ? 'You' : p.display_name}</div>
                <ResultDots results={p.recent_results} />
              </div>
              <div className="text-right">
                <div className={clsx('font-display text-lg font-extrabold tabular', p.id === me.id ? 'text-p1' : 'text-p2')}>
                  <AnimatedNumber value={p.stats.xp} />
                </div>
                <div className="text-xs font-extrabold text-flame">🔥 {p.stats.current_streak}</div>
              </div>
            </motion.li>
          ))}
        </ol>
      )}
    </div>
  )
}

function ResultDots({ results }: { results: ResultLetter[] }) {
  if (!results.length) return <div className="text-[11px] font-semibold text-ink-faint">No results yet</div>
  return (
    <div className="mt-0.5 flex gap-1" aria-label="Recent results">
      {results.slice(0, 5).map((r, i) => (
        <span
          key={i}
          className={clsx(
            'grid size-4 place-items-center rounded-full text-[9px] font-extrabold text-white',
            r === 'W' && 'bg-good',
            r === 'L' && 'bg-bad',
            r === 'D' && 'bg-gold',
            r === 'V' && 'bg-line text-ink-faint',
          )}
        >
          {r}
        </span>
      ))}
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
        <div className="mt-2 font-extrabold">{done ? 'Words done!' : 'Add words'}</div>
        <ProgressBar value={me.words_today} max={goal} tone={done ? 'good' : 'brand'} height="h-2" className="mt-2" />
        {friends.length > 0 && (
          <div className="mt-2 text-xs font-bold text-ink-soft">
            {friendsDone}/{friends.length} friends done
          </div>
        )}
      </Card>
    </Link>
  )
}

function TodayDuel({ d }: { d: Dashboard }) {
  const duel = d.duel
  const friendCount = d.friends.length
  let title = 'Duel waiting'
  let sub = 'Play before midnight'
  let accent = 'bg-elev'
  if (!duel && d.total_words < d.min_duel_words) {
    title = 'Add words to unlock'
    sub = `${d.total_words}/${d.min_duel_words} words so far`
  } else if (duel?.result) {
    const o = duel.result.outcome
    if (o === 'win') {
      title = 'You won! 🏆'
      sub = 'Streak +1'
      accent = 'bg-gold-soft'
    } else if (o === 'loss') {
      title = `${duel.result.beaten_by_name ?? 'A friend'} won`
      sub = 'Revenge tomorrow'
      accent = 'bg-bad-soft'
    } else if (o === 'draw') {
      title = 'Shared 1st 🤝'
      sub = 'Streak unchanged'
    } else {
      title = 'No result'
      sub = 'Nobody to compete with'
    }
  } else if (duel?.me_finished) {
    title = 'Result pending'
    sub = friendCount ? `${duel.friends_finished}/${friendCount} friends played` : 'Add friends to compete'
  } else if (duel?.me_started) {
    title = 'Resume duel'
    sub = 'Your progress is saved'
  } else if (duel && duel.friends_finished > 0) {
    sub = `${duel.friends_finished} friend${duel.friends_finished === 1 ? '' : 's'} already played!`
  }

  return (
    <Link to="/duel">
      <Card interactive className={clsx('h-full', accent)}>
        <div className="flex items-center justify-between">
          <span className="text-2xl">⚔️</span>
          {duel && !duel.result && duel.friends_finished > 0 && (
            <span className="rounded-full bg-p2-soft px-2 py-0.5 text-[10px] font-extrabold text-p2">{duel.friends_finished} DONE</span>
          )}
        </div>
        <div className="mt-2 font-extrabold">{title}</div>
        <div className="mt-1 text-xs font-bold text-ink-soft">{sub}</div>
      </Card>
    </Link>
  )
}

function Stat({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number; sub?: string }) {
  return (
    <Card className="!p-3">
      {icon}
      <div className="mt-1 font-display text-2xl font-extrabold">
        <AnimatedNumber value={value} />
      </div>
      <div className="text-xs font-extrabold leading-tight">{label}</div>
      {sub && <div className="text-[11px] font-semibold text-ink-faint">{sub}</div>}
    </Card>
  )
}
