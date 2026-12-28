import { locale, tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChevronRight, UserPlus } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useAuth, usePlayer, useTone } from '../stores/auth'
import { formatDate } from '../lib/text'
import { levelFor } from '../lib/levels'
import { StreakBadge } from '../components/ui/Streak'
import type { DuelOutcome, MatchHistoryItem, PlayerSummary, StatsOverview } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Segmented } from '../components/ui/Segmented'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

type View = 'week' | 'month' | 'duels'

// Categorical player palette (validated for CVD separation in both modes).
// Colour follows the person, never their rank: you = slot 1, friends by username.
const PALETTE_LIGHT = ['#2f8cff', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']
const PALETTE_DARK = ['#4a9cf5', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
const MAX_SERIES = PALETTE_LIGHT.length

export default function Leaderboard() {
  const me = useAuth((s) => s.me)!
  const stats = useAsync(() => api.stats(), [])
  const history = useAsync(() => api.matchHistory(60), [])
  const [view, setView] = useState<View>('week')

  const reload = () => {
    void stats.reload({ silent: true })
    void history.reload({ silent: true })
  }
  useRealtime(['daily_results', 'player_stats', 'friendships'], reload)
  useOnResume(reload)

  const players = useMemo(() => stats.data?.players ?? [], [stats.data])
  const colorOf = useColors(players, me.id)

  if (stats.loading && !stats.data) return <PageSkeleton />
  if (stats.error && !stats.data) return <ErrorState message={stats.error} onRetry={() => void stats.reload()} />
  const data = stats.data!
  const hasFriends = players.length > 1
  const chartPlayers = [...players.filter((p) => p.id === me.id), ...players.filter((p) => p.id !== me.id)].slice(0, MAX_SERIES)

  return (
    <div>
      <PageHeader title={tr('Leaderboard')} back subtitle={tr('You and your friends')} />

      {!hasFriends && (
        <Card className="mb-2">
          <EmptyState
            icon="👥"
            title={tr('No friends yet')}
            body={tr('Your circle is just you. Add friends to compare scores and duel every day.')}
            action={
              <Link to="/friends">
                <Button icon={<UserPlus className="size-5" />}>{tr('Find friends')}</Button>
              </Link>
            }
          />
        </Card>
      )}

      <SectionTitle>{tr('Your circle')}</SectionTitle>
      <p className="-mt-1 mb-2 px-1 text-xs font-semibold text-ink-faint">{tr('Tap a player to see all their stats.')}</p>
      <Podium players={players} meId={me.id} />
      <StatTable players={players} meId={me.id} />

      {hasFriends && (
        <>
          <SectionTitle>{tr('Head-to-head')}</SectionTitle>
          <HeadToHeadList data={data} />
        </>
      )}

      <SectionTitle>{tr('Trends')}</SectionTitle>
      <Card>
        <Segmented<View>
          value={view}
          onChange={setView}
          options={[
            { value: 'week', label: tr('Weekly XP') },
            { value: 'duels', label: tr('Duel scores') },
            { value: 'month', label: tr('Monthly wins') },
          ]}
        />
        <Legend players={chartPlayers} colorOf={colorOf} meId={me.id} />
        {players.length > MAX_SERIES && (
          <p className="mt-1 px-1 text-xs font-semibold text-ink-faint">{tr('Showing you and {0} friends.', MAX_SERIES - 1)}</p>
        )}
        <div className="mt-2">
          {view === 'week' && <WeeklyXp data={data} players={chartPlayers} colorOf={colorOf} />}
          {view === 'duels' && <DuelScores data={data} players={chartPlayers} colorOf={colorOf} />}
          {view === 'month' && <MonthlyWins data={data} players={chartPlayers} colorOf={colorOf} />}
        </div>
      </Card>

      <SectionTitle>{tr('Your match history')}</SectionTitle>
      {history.error ? (
        <ErrorState message={history.error} onRetry={() => void history.reload()} />
      ) : !history.data?.length ? (
        <Card>
          <EmptyState icon="⚔️" title={tr('No duels yet')} body={tr('Play today\'s duel — your result appears once your circle has played or after midnight.')} />
        </Card>
      ) : (
        <Card className="divide-y divide-line overflow-hidden !p-0">
          {history.data.map((m) => (
            <MatchRow key={m.id} m={m} />
          ))}
        </Card>
      )}
    </div>
  )
}

// ------------------------------------------------------------ colours

function useColors(players: PlayerSummary[], meId: string) {
  return useMemo(() => {
    const dark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
    const pal = dark ? PALETTE_DARK : PALETTE_LIGHT
    const others = players.filter((p) => p.id !== meId).sort((a, b) => a.username.localeCompare(b.username))
    const map = new Map<string, string>([[meId, pal[0]]])
    others.forEach((p, i) => map.set(p.id, pal[(i + 1) % pal.length]))
    return (id: string) => map.get(id) ?? 'var(--ink-faint)'
  }, [players, meId])
}

type ColorFn = (id: string) => string

// ------------------------------------------------------------ ranking

function Podium({ players, meId }: { players: PlayerSummary[]; meId: string }) {
  const tone = useTone()
  if (!players.length) return null
  return (
    <Card className="mesh mb-3 p-4">
      <ol className="space-y-2">
        {players.map((p, i) => (
          <li key={p.id}>
            <Link
              to={`/player/${p.id}`}
              className={clsx('flex items-center gap-3 rounded-2xl px-3 py-2 transition active:scale-[0.99]', p.id === meId ? 'bg-brand-soft ring-2 ring-brand/40' : 'bg-elev/70 hover:bg-elev')}
            >
              <span className="w-7 text-center font-display text-lg font-extrabold tabular text-ink-soft">
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
              </span>
              <Avatar emoji={p.avatar_emoji} tone={tone(p.id)} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate font-extrabold">
                  {p.display_name}
                  {p.id === meId && <span className="ml-1 text-xs text-ink-faint">{tr('(you)')}</span>}
                </div>
                <div className="truncate text-xs font-semibold text-ink-faint">
                  @{p.username} · {levelFor(p.stats.xp).current.icon} {levelFor(p.stats.xp).current.name}
                </div>
              </div>
              <div className="text-right">
                <div className="font-display font-extrabold tabular">{tr('{0} XP', p.stats.xp.toLocaleString(locale))}</div>
                <StreakBadge days={p.daily_streak} className="text-xs" />
              </div>
              <ChevronRight className="size-4 shrink-0 text-ink-faint" />
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  )
}

function StatTable({ players, meId }: { players: PlayerSummary[]; meId: string }) {
  const cols: { label: string; get: (p: PlayerSummary) => number | string; best?: 'max' | 'min' }[] = [
    { label: tr('XP'), get: (p) => p.stats.xp, best: 'max' },
    { label: tr('Wins'), get: (p) => p.stats.wins, best: 'max' },
    { label: tr('Losses'), get: (p) => p.stats.losses, best: 'min' },
    { label: tr('Draws'), get: (p) => p.stats.draws },
    { label: tr('Daily streak'), get: (p) => p.daily_streak ?? 0, best: 'max' },
    { label: tr('Win streak'), get: (p) => p.stats.current_streak, best: 'max' },
    { label: tr('Longest'), get: (p) => p.stats.longest_streak, best: 'max' },
    { label: tr('Words added'), get: (p) => p.stats.words_contributed, best: 'max' },
    { label: tr('Mastered'), get: (p) => p.words_mastered, best: 'max' },
    { label: tr('Accuracy'), get: (p) => (p.stats.total_answered ? `${Math.round((p.stats.total_correct / p.stats.total_answered) * 100)}%` : '—') },
    { label: tr('Avg score'), get: (p) => (p.stats.duels_played ? Math.round(p.stats.total_quiz_score / p.stats.duels_played) : '—') },
    { label: tr('Perfect'), get: (p) => p.stats.perfect_quizzes, best: 'max' },
    { label: tr('Loss count'), get: (p) => p.stats.loss_counter },
  ]
  const bests = cols.map((c) => {
    if (!c.best || players.length < 2) return null
    const nums = players.map(c.get).filter((v): v is number => typeof v === 'number')
    if (new Set(nums).size < 2) return null
    return c.best === 'max' ? Math.max(...nums) : Math.min(...nums)
  })
  return (
    <Card className="!p-0">
      {/* scrolls horizontally inside the card only */}
      <div className="overflow-x-auto rounded-[var(--radius-card)]">
        <table className="w-max min-w-full border-collapse text-sm">
          <thead>
            <tr className="bg-sunken text-left text-xs font-extrabold uppercase tracking-wide text-ink-faint">
              <th className="sticky left-0 z-10 bg-sunken px-4 py-3">{tr('Player')}</th>
              {cols.map((c) => (
                <th key={c.label} className="whitespace-nowrap px-3 py-3 text-right">
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {players.map((p) => {
              const mine = p.id === meId
              return (
                <tr key={p.id} className={clsx('border-t border-line/60', mine && 'bg-brand-soft')}>
                  <td className={clsx('sticky left-0 z-10 max-w-36 truncate px-4 py-2.5 font-extrabold', mine ? 'bg-brand-soft' : 'bg-elev')}>
                    <Link to={`/player/${p.id}`} className="underline decoration-line decoration-2 underline-offset-4 hover:decoration-brand">
                      {p.avatar_emoji} {p.display_name.split(' ')[0]}
                    </Link>
                  </td>
                  {cols.map((c, i) => {
                    const v = c.get(p)
                    const best = bests[i] !== null && v === bests[i]
                    return (
                      <td key={c.label} className={clsx('whitespace-nowrap px-3 py-2.5 text-right font-extrabold tabular', best ? 'text-ink' : 'text-ink-soft')}>
                        {best ? '▲ ' : ''}
                        {typeof v === 'number' ? v.toLocaleString(locale) : v}
                      </td>
                    )
                  })}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function HeadToHeadList({ data }: { data: StatsOverview }) {
  const player = usePlayer()
  const tone = useTone()
  const rows = data.head_to_head ?? []
  if (!rows.length) return null
  return (
    <div className="space-y-3">
      {rows.map((h) => {
        const p = player(h.friend_id) ?? data.players.find((x) => x.id === h.friend_id)
        const total = h.wins + h.losses + h.draws
        return (
          <Card key={h.friend_id} className="!p-4">
            <div className="flex items-center gap-3">
              <Avatar emoji={p?.avatar_emoji ?? '🙂'} tone={tone(h.friend_id)} size="sm" />
              <Link to={`/player/${h.friend_id}`} className="min-w-0 flex-1 truncate font-extrabold">{tr('vs {0}', p?.display_name ?? tr('Friend'))}</Link>
              <div className="font-display font-extrabold tabular">
                <span className="text-good">{h.wins}</span>
                <span className="text-ink-faint"> – </span>
                <span className="text-bad">{h.losses}</span>
                {h.draws > 0 && <span className="text-ink-faint"> ({h.draws} D)</span>}
              </div>
            </div>
            {total > 0 ? (
              <div className="mt-3 flex h-3 gap-[2px] overflow-hidden rounded-full bg-sunken" aria-label={tr('{0} wins, {1} draws, {2} losses', h.wins, h.draws, h.losses)}>
                <div style={{ flex: h.wins }} className="bg-good" />
                <div style={{ flex: h.draws }} className="bg-ink-faint/50" />
                <div style={{ flex: h.losses }} className="bg-bad" />
              </div>
            ) : (
              <p className="mt-2 text-xs font-semibold text-ink-faint">{tr('No duels played on the same day yet.')}</p>
            )}
          </Card>
        )
      })}
    </div>
  )
}

// ------------------------------------------------------------ charts

function Legend({ players, colorOf, meId }: { players: PlayerSummary[]; colorOf: ColorFn; meId: string }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-sm font-bold text-ink-soft">
      {players.map((p) => (
        <span key={p.id} className="inline-flex items-center gap-1.5">
          <span className="size-3 rounded-[4px]" style={{ background: colorOf(p.id) }} />
          {p.id === meId ? tr('You') : p.display_name}
        </span>
      ))}
    </div>
  )
}

const axis = { stroke: 'var(--line)', tick: { fill: 'var(--ink-faint)', fontSize: 12, fontWeight: 700 }, tickLine: false }

function ChartTooltip({ active, payload, label, players, labelFmt }: {
  active?: boolean
  payload?: { dataKey?: string | number; value?: number | string; color?: string }[]
  label?: string | number
  players: PlayerSummary[]
  labelFmt?: (l: string) => string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-xl bg-elev px-3 py-2 text-sm shadow-pop ring-1 ring-line">
      <div className="mb-1 font-extrabold text-ink">{labelFmt ? labelFmt(String(label)) : label}</div>
      {payload.map((e) => {
        const p = players.find((x) => x.id === e.dataKey)
        return (
          <div key={String(e.dataKey)} className="flex items-center gap-2 font-bold text-ink-soft">
            <span className="size-2.5 rounded-full" style={{ background: e.color }} />
            {p?.display_name ?? e.dataKey}: <span className="tabular text-ink">{e.value ?? '—'}</span>
          </div>
        )
      })}
    </div>
  )
}

function useRows<T extends { user_id: string }>(items: T[], key: (i: T) => string, value: (i: T) => number) {
  return useMemo(() => {
    const map = new Map<string, Record<string, string | number>>()
    for (const it of items) {
      const k = key(it)
      const row = map.get(k) ?? { x: k }
      row[it.user_id] = value(it)
      map.set(k, row)
    }
    return [...map.values()].sort((a, b) => String(a.x).localeCompare(String(b.x)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])
}

function ChartEmpty({ text }: { text: string }) {
  return <EmptyState icon="📈" title={tr('Nothing to chart yet')} body={text} />
}

function WeeklyXp({ data, players, colorOf }: { data: StatsOverview; players: PlayerSummary[]; colorOf: ColorFn }) {
  const rows = useRows(data.weekly_xp ?? [], (i) => i.week, (i) => i.xp).slice(-12)
  if (!rows.length) return <ChartEmpty text="Earn XP by learning — weekly totals show up here." />
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} barGap={2} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
          <XAxis dataKey="x" {...axis} tickFormatter={(w: string) => formatDate(w)} />
          <YAxis {...axis} axisLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: 'var(--bg-sunken)' }} content={<ChartTooltip players={players} labelFmt={(l) => tr('Week of {0}', formatDate(l))} />} />
          {players.map((p) => (
            <Bar key={p.id} dataKey={p.id} name={p.display_name} fill={colorOf(p.id)} radius={[4, 4, 0, 0]} maxBarSize={18} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

function DuelScores({ data, players, colorOf }: { data: StatsOverview; players: PlayerSummary[]; colorOf: ColorFn }) {
  const rows = useRows(data.daily_scores ?? [], (i) => i.quiz_date, (i) => i.score).slice(-30)
  if (!rows.length) return <ChartEmpty text="Duel scores will be plotted here." />
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={rows} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
          <XAxis dataKey="x" {...axis} tickFormatter={(d: string) => formatDate(d)} minTickGap={16} />
          <YAxis {...axis} axisLine={false} allowDecimals={false} />
          <Tooltip cursor={{ stroke: 'var(--ink-faint)', strokeWidth: 1 }} content={<ChartTooltip players={players} labelFmt={(l) => formatDate(l, { weekday: 'short', day: 'numeric', month: 'short' })} />} />
          {players.map((p) => (
            <Line
              key={p.id}
              type="monotone"
              dataKey={p.id}
              name={p.display_name}
              stroke={colorOf(p.id)}
              strokeWidth={2}
              dot={{ r: 4, strokeWidth: 2, stroke: 'var(--bg-elev)', fill: colorOf(p.id) }}
              activeDot={{ r: 6, strokeWidth: 2, stroke: 'var(--bg-elev)' }}
              connectNulls
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

function MonthlyWins({ data, players, colorOf }: { data: StatsOverview; players: PlayerSummary[]; colorOf: ColorFn }) {
  const rows = useRows(data.monthly_wins ?? [], (i) => i.month, (i) => i.wins).slice(-12)
  if (!rows.length) return <ChartEmpty text="Monthly win counts appear after the first decided duel." />
  const fmt = (m: string) => new Date(`${m}-15T12:00:00`).toLocaleDateString(locale, { month: 'short', year: '2-digit' })
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} barGap={2} margin={{ top: 8, right: 4, left: -16, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
          <XAxis dataKey="x" {...axis} tickFormatter={fmt} />
          <YAxis {...axis} axisLine={false} allowDecimals={false} />
          <Tooltip cursor={{ fill: 'var(--bg-sunken)' }} content={<ChartTooltip players={players} labelFmt={fmt} />} />
          {players.map((p) => (
            <Bar key={p.id} dataKey={p.id} name={p.display_name} fill={colorOf(p.id)} radius={[4, 4, 0, 0]} maxBarSize={24} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

// ------------------------------------------------------------ history

const OUTCOME_PILL: Record<DuelOutcome, { letter: string; cls: string; label: string }> = {
  win: { letter: 'W', cls: 'bg-good text-white', label: tr('Won') },
  loss: { letter: 'L', cls: 'bg-bad text-white', label: tr('Lost') },
  draw: { letter: 'D', cls: 'bg-ink-faint text-white', label: tr('Shared first place') },
  none: { letter: '–', cls: 'bg-sunken text-ink-faint', label: tr('No contest') },
}

const REASON_TEXT: Record<string, string> = {
  score: tr('by score'),
  time: tr('on time'),
  forfeit: tr('by forfeit'),
  alone: tr('no friends played'),
  nobody: tr('nobody played'),
  draw: tr('same score & time'),
}

function MatchRow({ m }: { m: MatchHistoryItem }) {
  const pill = OUTCOME_PILL[m.outcome] ?? OUTCOME_PILL.none
  const detail =
    m.outcome === 'loss'
      ? tr('{0} won{1}', m.beaten_by_name ?? tr('A friend'), m.reason ? ` ${REASON_TEXT[m.reason] ?? ''}` : '')
      : m.outcome === 'none'
        ? REASON_TEXT[m.reason ?? ''] ?? tr('No contest')
        : `${pill.label}${m.reason && m.reason !== 'draw' ? ` ${REASON_TEXT[m.reason] ?? ''}` : ''}`
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className={clsx('grid size-9 shrink-0 place-items-center rounded-full font-display font-extrabold', pill.cls)} aria-label={pill.label}>
        {pill.letter}
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-bold">{formatDate(m.quiz_date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</div>
        <div className="truncate text-xs font-semibold text-ink-faint">
          {detail}
          {m.rank && m.participants > 1 ? tr(' · #{0} of {1}', m.rank, m.participants) : ''}
        </div>
      </div>
      <div className="text-right font-display font-extrabold tabular">
        <div>{m.score ?? '–'}</div>
        {m.top_score != null && m.top_score !== m.score && <div className="text-xs font-bold text-ink-faint">{tr('top {0}', m.top_score)}</div>}
      </div>
    </div>
  )
}
