import { locale, tr } from '../lib/i18n'
import { useParams } from 'react-router-dom'
import clsx from 'clsx'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useTone } from '../stores/auth'
import { formatDate } from '../lib/text'
import { levelFor } from '../lib/levels'
import { StreakBadge, DayDots } from '../components/ui/Streak'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { ProgressBar } from '../components/ui/Progress'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'
import type { PlayerProfile } from '../lib/types'
import { GenderWord } from '../components/ui/GenderWord'

const QTYPE: Record<string, { label: string; icon: string }> = {
  de_en: { label: tr('German → English'), icon: '🇩🇪' },
  en_de: { label: tr('English → German'), icon: '🇬🇧' },
  article: { label: tr('Der, die oder das?'), icon: '🎯' },
  fill_blank: { label: tr('Fill the gap'), icon: '✍️' },
  listening: { label: tr('Listening'), icon: '🎧' },
  sentence_order: { label: tr('Sentence builder'), icon: '🧩' },
  typing: { label: tr('Type it'), icon: '⌨️' },
}

const PRACTICE: Record<string, { label: string; icon: string }> = {
  review: { label: tr('Flashcard reviews'), icon: '🃏' },
  grammar: { label: tr('Grammar challenges'), icon: '🧠' },
  sentence: { label: tr('Sentence builder'), icon: '🧩' },
  listening: { label: tr('Listening'), icon: '🎧' },
  speaking: { label: tr('Speaking'), icon: '🎙️' },
}

const WORD_TYPE: Record<string, string> = {
  noun: tr('Nouns'), verb: tr('Verbs'), adjective: tr('Adjectives'), adverb: tr('Adverbs'), phrase: tr('Phrases'),
  preposition: tr('Prepositions'), pronoun: tr('Pronouns'), conjunction: tr('Conjunctions'), other: tr('Other'),
}

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const secs = (ms: number | null | undefined) => (ms ? `${(ms / 1000).toLocaleString(locale, { maximumFractionDigits: 1 })} s` : '—')

export default function PlayerStats() {
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useAsync(() => api.playerProfile(id), [id])
  if (loading && !data) return <PageSkeleton />
  if (error && !data) return (
    <div>
      <PageHeader title={tr('Player stats')} back />
      <ErrorState message={error} onRetry={() => void reload()} />
    </div>
  )
  return <StatsView d={data!} />
}

function StatsView({ d }: { d: PlayerProfile }) {
  const tone = useTone()
  const p = d.player
  const s = p.stats
  const lvl = levelFor(s.xp)
  const types = d.question_types.filter((t) => QTYPE[t.qtype])
  const weakest = types.filter((t) => t.answered >= 3).sort((a, b) => pct(a.correct, a.answered) - pct(b.correct, b.answered))[0]
  const totalAnswered = types.reduce((n, t) => n + t.answered, 0)
  const totalWrong = types.reduce((n, t) => n + t.answered - t.correct, 0)
  const name = d.is_me ? tr('You') : p.display_name.split(' ')[0]

  return (
    <div>
      <PageHeader title={d.is_me ? tr('Your stats') : p.display_name} subtitle={`@${p.username}`} back />

      <Card className="mesh p-5">
        <div className="flex items-center gap-4">
          <Avatar emoji={p.avatar_emoji} tone={tone(p.id)} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="truncate font-display text-2xl font-extrabold">{p.display_name}</div>
            <div className="text-sm font-bold text-ink-soft">
              {lvl.current.icon} {lvl.current.name} · {tr('{0} XP', s.xp.toLocaleString(locale))}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-faint">
              <StreakBadge days={p.daily_streak} />
              <span>{tr('Joined {0}', formatDate(d.joined, { month: 'long', year: 'numeric' }))}</span>
            </div>
          </div>
        </div>
        {d.champion_years.length > 0 && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-gold-soft px-3 py-1 text-sm font-extrabold text-gold">
            👑 {tr('Champion of the Year {0}', d.champion_years.join(', '))}
          </div>
        )}
        <div className="mt-4">
          <DayDots days={p.last_days} />
        </div>
      </Card>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Tile label={tr('Words added')} value={d.words.total} />
        <Tile label={tr('Wins')} value={s.wins} />
        <Tile label={tr('Accuracy')} value={totalAnswered ? `${pct(totalAnswered - totalWrong, totalAnswered)}%` : '—'} />
        <Tile label={tr('XP · 30 days')} value={d.xp_30} />
        <Tile label={tr('Best score')} value={d.best_score ?? '—'} />
        <Tile label={tr('Avg answer')} value={secs(d.avg_answer_ms)} />
        <Tile label={tr('Mastered')} value={p.words_mastered} />
        <Tile label={tr('Longest win streak')} value={s.longest_streak} />
        <Tile label={tr('Achievements')} value={d.achievements} />
      </div>

      {d.head_to_head && (
        <>
          <SectionTitle>{tr('You vs {0}', name)}</SectionTitle>
          <Card className="!p-4">
            <div className="flex items-center justify-between font-display text-xl font-extrabold tabular">
              <span className="text-good">{tr('{0} wins', d.head_to_head.wins)}</span>
              <span className="text-ink-faint">{tr('{0} draws', d.head_to_head.draws)}</span>
              <span className="text-bad">{tr('{0} losses', d.head_to_head.losses)}</span>
            </div>
            {d.head_to_head.wins + d.head_to_head.losses + d.head_to_head.draws > 0 && (
              <div className="mt-3 flex h-3 gap-[2px] overflow-hidden rounded-full bg-sunken">
                <div style={{ flex: d.head_to_head.wins }} className="bg-good" />
                <div style={{ flex: d.head_to_head.draws }} className="bg-ink-faint/50" />
                <div style={{ flex: d.head_to_head.losses }} className="bg-bad" />
              </div>
            )}
          </Card>
        </>
      )}

      <SectionTitle>{tr('Mistakes by question type')}</SectionTitle>
      {!types.length ? (
        <Card><EmptyState icon="⚔️" title={tr('No duel answers yet')} body={tr('Stats appear after the first finished duel.')} /></Card>
      ) : (
        <Card className="space-y-4">
          {weakest && pct(weakest.correct, weakest.answered) < 100 && (
            <div className="rounded-2xl bg-bad-soft px-4 py-3 text-sm font-bold text-bad">
              {tr('Most mistakes: {0} — {1}% correct', `${QTYPE[weakest.qtype].icon} ${QTYPE[weakest.qtype].label}`, pct(weakest.correct, weakest.answered))}
            </div>
          )}
          {types.map((t) => {
            const ok = pct(t.correct, t.answered)
            return (
              <div key={t.qtype}>
                <div className="flex items-baseline justify-between gap-2 text-sm font-extrabold">
                  <span>{QTYPE[t.qtype].icon} {QTYPE[t.qtype].label}</span>
                  <span className="tabular text-ink-soft">
                    {tr('{0} wrong of {1}', t.answered - t.correct, t.answered)} · {ok}%
                  </span>
                </div>
                <ProgressBar value={t.correct} max={t.answered} tone={ok >= 80 ? 'good' : ok >= 50 ? 'gold' : 'flame'} height="h-2.5" className="mt-1.5" />
                <div className="mt-0.5 text-xs font-semibold text-ink-faint">{tr('avg {0} per answer', secs(t.avg_ms))}</div>
              </div>
            )
          })}
        </Card>
      )}

      <SectionTitle>{tr('Most missed words')}</SectionTitle>
      {!d.most_missed.length ? (
        <Card><EmptyState icon="🎯" title={tr('No missed words yet')} /></Card>
      ) : (
        <Card className="divide-y divide-line !p-0">
          {d.most_missed.map((w, i) => (
            <div key={w.id} className="flex items-center gap-3 px-4 py-3">
              <span className="w-6 text-center font-display font-extrabold text-ink-faint">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="truncate font-extrabold"><GenderWord article={w.article} german={w.german} /></div>
                <div className="truncate text-sm font-semibold text-ink-soft">{w.english}</div>
              </div>
              <span className="rounded-full bg-bad-soft px-2.5 py-1 text-xs font-extrabold tabular text-bad">✗ {w.wrong}</span>
            </div>
          ))}
        </Card>
      )}

      <SectionTitle>{tr('Words added')}</SectionTitle>
      <Card>
        <div className="flex items-baseline gap-2">
          <span className="font-display text-3xl font-extrabold tabular">{d.words.total.toLocaleString(locale)}</span>
          <span className="text-sm font-bold text-ink-soft">{tr('words on {0} days', d.words.days)}</span>
        </div>
        {d.words.by_type.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {d.words.by_type.map((t) => (
              <span key={t.key} className="rounded-full bg-sunken px-2.5 py-1 text-xs font-extrabold text-ink-soft">
                {WORD_TYPE[t.key] ?? t.key} · {t.n}
              </span>
            ))}
          </div>
        )}
        {d.words.by_level.length > 0 && (
          <div className="mt-4 flex h-16 items-end gap-2">
            {d.words.by_level.map((l) => {
              const max = Math.max(...d.words.by_level.map((x) => x.n))
              return (
                <div key={l.key} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-xs font-extrabold tabular text-ink-soft">{l.n}</span>
                  <div className="w-full rounded-t-md bg-brand" style={{ height: `${Math.max(6, (l.n / max) * 40)}px` }} />
                  <span className="text-xs font-extrabold text-ink-faint">{l.key}</span>
                </div>
              )
            })}
          </div>
        )}
        {d.words.recent.length > 0 && (
          <>
            <div className="mb-1 mt-4 text-xs font-extrabold uppercase tracking-wide text-ink-faint">{tr('Latest words')}</div>
            <ul className="divide-y divide-line/60">
              {d.words.recent.map((w) => (
                <li key={w.id} className="flex items-center gap-2 py-2 text-sm">
                  <span className="min-w-0 flex-1 truncate font-extrabold"><GenderWord article={w.article} german={w.german} /></span>
                  <span className="min-w-0 flex-1 truncate text-right font-semibold text-ink-soft">{w.english}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <SectionTitle>{tr('Practice')}</SectionTitle>
      {!d.practice.length ? (
        <Card><EmptyState icon="📚" title={tr('No practice yet')} /></Card>
      ) : (
        <Card className="divide-y divide-line !p-0">
          {d.practice.filter((x) => PRACTICE[x.kind]).map((x) => (
            <div key={x.kind} className="flex items-center gap-3 px-4 py-3">
              <span className="text-xl">{PRACTICE[x.kind].icon}</span>
              <div className="min-w-0 flex-1 font-extrabold">{PRACTICE[x.kind].label}</div>
              <div className="text-right text-sm font-extrabold tabular">
                <div>{x.total.toLocaleString(locale)}</div>
                {x.graded > 0 && (
                  <div className={clsx('text-xs', pct(x.correct, x.graded) >= 70 ? 'text-good' : 'text-bad')}>{tr('{0}% correct', pct(x.correct, x.graded))}</div>
                )}
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}

function Tile({ label, value }: { label: string; value: number | string }) {
  return (
    <Card className="!px-3 !py-3 text-center">
      <div className="font-display text-xl font-extrabold tabular">{typeof value === 'number' ? value.toLocaleString(locale) : value}</div>
      <div className="text-[11px] font-bold leading-tight text-ink-faint">{label}</div>
    </Card>
  )
}
