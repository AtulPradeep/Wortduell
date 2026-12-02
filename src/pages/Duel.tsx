import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import clsx from 'clsx'
import { CheckCircle2, ChevronDown, ChevronRight, Clock, Hourglass, Lock, Play, RotateCcw, Swords, Trophy, UserPlus } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useAuth, usePlayer, useTone } from '../stores/auth'
import { formatDate, formatDuration } from '../lib/text'
import type { CircleMember, DuelOutcome, DuelReviewItem, DuelState, MatchHistoryItem } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Confetti } from '../components/ui/Confetti'
import { EmptyState, ErrorState, PageSkeleton, Skeleton } from '../components/ui/States'

const REASON: Record<string, string> = {
  score: 'Decided by score',
  time: 'Same score — decided by time',
  draw: 'Shared first place — same score and time',
  forfeit: 'Decided by forfeit (not played before midnight)',
  alone: 'Nobody else in your circle played',
  nobody: 'Nobody in your circle played',
}

export default function Duel() {
  const navigate = useNavigate()
  const state = useAsync(() => api.duelState(), [])
  const history = useAsync(() => api.matchHistory(10), [])

  const reloadAll = () => {
    void state.reload({ silent: true })
    void history.reload({ silent: true })
  }
  useRealtime(['quiz_attempts', 'daily_quizzes', 'daily_results', 'vocabulary'], reloadAll)
  useOnResume(reloadAll)

  const notEnoughView = (count: number | null, min: number) => (
    <div>
      <PageHeader title="Daily Duel" />
      <EmptyState
        icon="📚"
        title="Add words to unlock the duel"
        body={`The duel only tests words added by players. ${count !== null ? `There are ${count} so far — ` : ''}at least ${min} are needed to start dueling.`}
        action={<Button onClick={() => navigate('/vocabulary/add')}>Add words</Button>}
      />
    </div>
  )

  if (state.loading && !state.data) return <PageSkeleton />
  if (state.error && !state.data) {
    const m = state.error.match(/at least (\d+) words/i)
    if (m) return notEnoughView(null, Number(m[1]))
    return (
      <div>
        <PageHeader title="Daily Duel" />
        <ErrorState message={state.error} onRetry={() => void state.reload()} />
      </div>
    )
  }
  if (state.data?.status === 'not_enough_words') return notEnoughView(state.data.word_count ?? 0, state.data.min_words ?? 4)
  const s = state.data!
  const settled = s.status === 'settled' && !!s.result
  const won = settled && s.result?.outcome === 'win'
  const friends = s.circle.filter((m) => !m.is_me)
  const waitingFor = friends.filter((m) => !m.finished).length

  return (
    <div>
      {won && <Confetti />}
      <PageHeader title="Daily Duel" subtitle={formatDate(s.quiz_date, { weekday: 'long', day: 'numeric', month: 'long' })} />

      {s.friend_count === 0 && (
        <Link to="/friends" className="mb-3 flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3 ring-1 ring-brand/30">
          <UserPlus className="size-6 shrink-0 text-brand" />
          <div className="min-w-0 flex-1 text-sm font-bold">No friends yet — you can still play, but results only count against friends.</div>
          <span className="text-sm font-extrabold text-brand">Add</span>
        </Link>
      )}

      {settled ? (
        <ResultCard s={s} />
      ) : s.me?.finished ? (
        <Card className="p-5 text-center">
          <Hourglass className="mx-auto size-10 text-brand" />
          <h2 className="mt-2 font-display text-2xl font-extrabold">
            {friends.length ? `Waiting for ${waitingFor} of ${friends.length} friend${friends.length === 1 ? '' : 's'}` : 'Result pending'}
          </h2>
          <p className="mt-1 font-semibold text-ink-soft">Your result is decided once all friends played — or at midnight.</p>
          <div className="mt-4 inline-flex items-baseline gap-2 rounded-2xl bg-sunken px-5 py-3">
            <span className="font-display text-4xl font-extrabold tabular">{s.me.score}</span>
            <span className="font-bold text-ink-soft">
              pts · {s.me.correct}/{s.total_questions} · {formatDuration(s.me.duration_ms)}
            </span>
          </div>
          <Countdown deadline={s.deadline} />
          <ReviewToggle quizId={s.quiz_id} />
          <Button className="mt-3" variant="secondary" icon={<RotateCcw className="size-4" />} onClick={() => navigate('/duel/practice')}>
            Practice while you wait
          </Button>
        </Card>
      ) : (
        <Card className="p-5">
          <div className="flex items-center gap-3">
            <div className="grid size-12 place-items-center rounded-2xl text-white brand-gradient">
              <Swords className="size-6" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-extrabold">{s.me?.started ? 'Duel in progress' : "Today's duel is ready"}</h2>
              <p className="text-sm font-semibold text-ink-soft">
                {friends.length === 0 ? 'Same quiz for everyone today.' : `${friends.filter((f) => f.finished).length} of ${friends.length} friends already played.`}
              </p>
            </div>
          </div>
          <Button block size="lg" className="mt-5" icon={<Play className="size-5" />} onClick={() => navigate('/duel/play')}>
            {s.me?.started ? `Resume (question ${Math.min(s.me.position + 1, s.total_questions)}/${s.total_questions})` : 'Start duel'}
          </Button>
          <Countdown deadline={s.deadline} />
          <Rules total={s.total_questions} />
        </Card>
      )}

      <SectionTitle>Your circle today</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden !p-0">
        {s.circle.map((m, i) => (
          <CircleRow key={m.id} m={m} rank={m.finished && m.score !== null ? i + 1 : null} total={s.total_questions} />
        ))}
      </Card>

      <Link to="/challenges" className="mt-3 block">
        <Card interactive className="flex items-center gap-3">
          <span className="text-2xl">🎯</span>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold">Challenge a friend</div>
            <div className="text-sm font-semibold text-ink-soft">Your own 5-question exam, or a live duel</div>
          </div>
          <ChevronRight className="size-5 text-ink-faint" />
        </Card>
      </Link>

      <SectionTitle action={<Link to="/leaderboard" className="text-sm font-extrabold text-brand">Leaderboard →</Link>}>Recent duels</SectionTitle>
      {history.loading && !history.data ? (
        <Skeleton className="h-24" />
      ) : history.error ? (
        <ErrorState message={history.error} onRetry={() => void history.reload()} />
      ) : !history.data?.length ? (
        <Card>
          <EmptyState icon="🗓️" title="No results yet" body="Your results appear here once they are decided." />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden !p-0">
          {history.data.map((m) => (
            <HistoryRow key={m.id} m={m} />
          ))}
        </Card>
      )}
    </div>
  )
}

function CircleRow({ m, rank, total }: { m: CircleMember; rank: number | null; total: number }) {
  const tone = useTone()
  const hidden = m.finished && m.score === null
  return (
    <div className={clsx('flex items-center gap-3 px-4 py-3', m.is_me && 'bg-p1-soft/50')}>
      <span className="w-6 text-center font-display font-extrabold text-ink-faint tabular">{rank ?? '–'}</span>
      <Avatar emoji={m.avatar_emoji} tone={tone(m.id)} size="sm" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="truncate font-extrabold">{m.is_me ? 'You' : m.display_name}</span>
          {m.outcome && <OutcomeBadge outcome={m.outcome} />}
        </div>
        <div className="mt-0.5">
          {m.finished ? (
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-good">
              <CheckCircle2 className="size-3.5" /> Finished
            </span>
          ) : m.started ? (
            <span className="text-xs font-extrabold text-gold">Playing…</span>
          ) : (
            <span className="text-xs font-extrabold text-ink-faint">Not started</span>
          )}
        </div>
      </div>
      <div className="text-right">
        {hidden ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-ink-faint">
            <Lock className="size-3.5" /> hidden until<br />you finish
          </span>
        ) : m.score !== null ? (
          <>
            <div className="font-display text-xl font-extrabold tabular">{m.score}</div>
            <div className="text-[11px] font-bold text-ink-faint">
              {m.correct}/{total} · {formatDuration(m.duration_ms)}
            </div>
          </>
        ) : null}
      </div>
    </div>
  )
}

function OutcomeBadge({ outcome }: { outcome: DuelOutcome }) {
  const map: Record<DuelOutcome, [string, string]> = {
    win: ['🏆 Win', 'bg-good-soft text-good'],
    loss: ['Loss', 'bg-bad-soft text-bad'],
    draw: ['Draw', 'bg-gold-soft text-gold'],
    none: ['No result', 'bg-sunken text-ink-faint'],
  }
  const [label, cls] = map[outcome]
  return <span className={clsx('shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold', cls)}>{label}</span>
}

function Countdown({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const ms = Math.max(0, new Date(deadline).getTime() - now)
  const h = Math.floor(ms / 3_600_000)
  const m = Math.floor((ms % 3_600_000) / 60_000)
  const sec = Math.floor((ms % 60_000) / 1000)
  return (
    <div className="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-sunken py-2 text-sm font-extrabold text-ink-soft">
      <Clock className="size-4" />
      Ends&nbsp;in{' '}
      <span className="tabular text-ink">
        {String(h).padStart(2, '0')}:{String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
      </span>
      <span className="text-ink-faint">· Berlin time</span>
    </div>
  )
}

function Rules({ total }: { total: number }) {
  const rows = [
    ['🎯', `${total} questions — the same quiz for everyone today`],
    ['☝️', 'One attempt only — progress saves if you leave'],
    ['✅', '+10 per correct answer · ⚡ +5 speed bonus · 💯 +25 perfect'],
    ['🏆', 'You win if you beat every friend who played'],
    ['⏱️', 'Tie on points? Faster total time wins'],
    ['⏳', 'Result pending until all friends played or midnight'],
    ['🚪', 'Friends skip and you played? You win by forfeit'],
  ]
  return (
    <details className="group mt-4 rounded-2xl bg-sunken text-sm font-semibold text-ink-soft">
      <summary className="flex h-12 cursor-pointer list-none items-center justify-between px-4 font-extrabold [&::-webkit-details-marker]:hidden">
        How it works
        <ChevronDown className="size-5 transition-transform group-open:rotate-180" />
      </summary>
      <ul className="grid gap-2 px-4 pb-4">
      {rows.map(([icon, text]) => (
        <li key={text} className="flex gap-2">
          <span>{icon}</span>
          {text}
        </li>
      ))}
      </ul>
    </details>
  )
}

function ResultCard({ s }: { s: DuelState }) {
  const navigate = useNavigate()
  const tone = useTone()
  const player = usePlayer()
  const me = useAuth((st) => st.me)
  const r = s.result!
  const beater = player(r.beaten_by)
  const win = r.outcome === 'win'
  const loss = r.outcome === 'loss'
  const draw = r.outcome === 'draw'

  const headline = win ? 'You won! 🏆' : loss ? `${r.beaten_by_name ?? 'A friend'} wins` : draw ? 'Shared first place!' : 'No result today'
  const sub = win
    ? r.reason === 'forfeit'
      ? 'Your friends did not play in time.'
      : 'Best in your circle — streak +1.'
    : loss
      ? r.reason === 'forfeit'
        ? 'You did not play before midnight. Streak reset.'
        : 'Your winning streak was reset. Revenge tomorrow!'
      : draw
        ? 'Streaks stay as they are.'
        : 'Nobody to compete with — streaks unchanged.'
  const heroEmoji = win ? (me?.avatar_emoji ?? '🏆') : beater?.avatar_emoji

  return (
    <Card className="overflow-hidden !p-0">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 200, damping: 18 }}
        className={clsx('px-5 py-6 text-center text-white', win ? 'brand-gradient' : loss ? 'bg-gradient-to-br from-slate-600 to-slate-800' : 'bg-ink-soft')}
      >
        {heroEmoji && (win || loss) && (
          <motion.div initial={{ y: -20, scale: 0.5 }} animate={{ y: 0, scale: 1 }} transition={{ delay: 0.2, type: 'spring', stiffness: 260 }} className="relative mx-auto mb-2 w-fit">
            <Avatar emoji={heroEmoji} tone={win ? 'p1' : tone(beater?.id)} size="xl" ring />
            <Trophy className="absolute -right-2 -top-2 size-9 fill-gold text-gold drop-shadow" />
          </motion.div>
        )}
        <h2 className="font-display text-3xl font-extrabold">{headline}</h2>
        <p className="mt-1 font-bold text-white/85">{sub}</p>
        {r.rank && r.participants > 1 ? (
          <p className="mt-2 font-display text-lg font-extrabold">
            Rank {r.rank} of {r.participants}
          </p>
        ) : null}
        {r.reason && <p className="mt-2 text-xs font-extrabold uppercase tracking-wider text-white/70">{REASON[r.reason] ?? r.reason}</p>}
      </motion.div>

      {s.me?.finished && (
        <div className="flex items-baseline justify-center gap-2 border-b border-line py-3">
          <span className="font-display text-3xl font-extrabold tabular">{s.me.score}</span>
          <span className="font-bold text-ink-soft">
            pts · {s.me.correct}/{s.total_questions} · {formatDuration(s.me.duration_ms)}
          </span>
        </div>
      )}

      <div className="space-y-3 p-4">
        {s.me?.finished && <ReviewToggle quizId={s.quiz_id} />}
        <Button block icon={<RotateCcw className="size-5" />} onClick={() => navigate('/duel/practice')}>
          Rematch for fun
        </Button>
        <p className="text-center text-xs font-semibold text-ink-faint">Rematches don't affect official scores or streaks.</p>
      </div>
    </Card>
  )
}

function ReviewToggle({ quizId }: { quizId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="mt-3 text-left">
      <Button block variant="secondary" icon={<ChevronDown className={clsx('size-5 transition-transform', open && 'rotate-180')} />} onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide answers' : 'Review answers'}
      </Button>
      <AnimatePresence>{open && <Review quizId={quizId} />}</AnimatePresence>
    </div>
  )
}

function Review({ quizId }: { quizId: string }) {
  const meId = useAuth((s) => s.me?.id)
  const player = usePlayer()
  const review = useAsync<DuelReviewItem[]>(() => api.duelReview(quizId), [quizId])
  return (
    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="mt-3 overflow-hidden">
      {review.loading ? (
        <Skeleton className="h-40" />
      ) : review.error ? (
        <ErrorState message={review.error} onRetry={() => void review.reload()} />
      ) : (
        <ol className="space-y-2">
          {(review.data ?? []).map((q) => {
            const answers = Object.entries(q.answers ?? {}).sort(([a], [b]) => (a === meId ? -1 : b === meId ? 1 : 0))
            return (
              <li key={q.position} className="rounded-2xl bg-sunken p-3">
                <div className="text-xs font-extrabold uppercase tracking-wide text-ink-faint">
                  Q{q.position + 1} · {q.payload.instruction}
                </div>
                <div className="font-bold">{q.payload.prompt ?? (q.payload.tts ? `🔊 ${q.payload.tts}` : '')}</div>
                <div className="mt-1 text-sm font-extrabold text-good">✓ {q.correct_answer}</div>
                <div className="mt-1 grid grid-cols-1 gap-1.5 text-sm sm:grid-cols-2">
                  {answers.map(([uid, a]) => (
                    <AnswerPill key={uid} label={uid === meId ? 'You' : (player(uid)?.display_name ?? 'Friend')} a={a} />
                  ))}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </motion.div>
  )
}

function AnswerPill({ label, a }: { label: string; a: { given: string; correct: boolean; points: number; time_ms: number; message?: string | null } }) {
  return (
    <div className={clsx('rounded-xl px-2 py-1 font-bold', a.correct ? 'bg-good-soft text-good' : 'bg-bad-soft text-bad')}>
      {label}: {a.given || '∅'}{' '}
      <span className="text-xs opacity-70">
        +{a.points} · {formatDuration(a.time_ms)}
      </span>
      {a.message && <div className="break-words text-ink">💬 {a.message}</div>}
    </div>
  )
}

function HistoryRow({ m }: { m: MatchHistoryItem }) {
  const letter = m.outcome === 'win' ? 'W' : m.outcome === 'loss' ? 'L' : m.outcome === 'draw' ? 'D' : 'V'
  const detail =
    m.outcome === 'loss' && m.beaten_by_name
      ? `Beaten by ${m.beaten_by_name}`
      : m.rank && m.participants > 1
        ? `Rank ${m.rank} of ${m.participants}`
        : m.reason
          ? (REASON[m.reason] ?? m.reason)
          : ''
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <ResultPill letter={letter} />
      <div className="min-w-0 flex-1">
        <div className="font-bold">{formatDate(m.quiz_date, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
        <div className="truncate text-xs font-semibold text-ink-faint">{detail}</div>
      </div>
      <div className="text-right">
        <div className="font-display font-extrabold tabular">{m.score ?? '–'}</div>
        {m.top_score !== null && <div className="text-[11px] font-bold text-ink-faint">top {m.top_score}</div>}
      </div>
    </div>
  )
}

export function ResultPill({ letter }: { letter: string }) {
  const cls: Record<string, string> = {
    W: 'bg-good text-white',
    L: 'bg-bad text-white',
    D: 'bg-gold text-[#3a2a00]',
    V: 'bg-sunken text-ink-faint',
  }
  return <span className={clsx('grid size-9 shrink-0 place-items-center rounded-xl font-display font-extrabold', cls[letter] ?? 'bg-sunken text-ink-soft')}>{letter}</span>
}
