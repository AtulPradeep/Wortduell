import { tr } from '../lib/i18n'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ArrowDown, ArrowUp, BarChart3, ChevronRight, Minus } from 'lucide-react'
import clsx from 'clsx'
import { COMMON_WORDS } from '../content/common'
import { localStats } from '../lib/localProgress'
import { readStats, STATS_EVENT, topicRows, weeks, type TopicRow } from '../lib/learnStats'
import { useMistakes } from '../lib/mistakes'
import { useSynced } from '../hooks/useSynced'
import { useAuth } from '../stores/auth'
import { formatDate } from '../lib/text'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Segmented } from '../components/ui/Segmented'
import { ProgressBar } from '../components/ui/Progress'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/States'

const axis = { stroke: 'var(--line)', tick: { fill: 'var(--ink-faint)', fontSize: 12, fontWeight: 700 }, tickLine: false }
/** A topic needs this many recent answers before it can count as weak or strong. */
const MIN_ANSWERS = 5
const pct = (c: number, n: number) => (n ? Math.round((c / n) * 100) : 0)

/** Re-reads the stats when this device records something or another device's copy is merged in. */
function useStats() {
  const synced = useSynced()
  const [v, setV] = useState(0)
  useEffect(() => {
    const on = () => setV((n) => n + 1)
    window.addEventListener(STATS_EVENT, on)
    return () => window.removeEventListener(STATS_EVENT, on)
  }, [])
  return useMemo(() => {
    void synced
    void v
    return readStats()
  }, [synced, v])
}

export default function Progress() {
  const navigate = useNavigate()
  const meId = useAuth((s) => s.me?.id)
  const stats = useStats()
  const mistakes = useMistakes().length
  const [metric, setMetric] = useState<'learned' | 'answers'>('learned')
  const [allTopics, setAllTopics] = useState(false)

  const rows = useMemo(() => weeks(stats, 8), [stats])
  const topics = useMemo(() => topicRows(stats).filter((t) => t.recentN >= MIN_ANSWERS), [stats])
  // re-read when the stats change (they change together with the word progress)
  const common = useMemo(() => {
    void stats
    return localStats(COMMON_WORDS)
  }, [stats])
  const now = rows[rows.length - 1]
  const before = rows[rows.length - 2]
  const weak = topics.filter((t) => pct(t.recent, t.recentN) < 70)
  const empty = !Object.keys(stats.learned).length && rows.every((r) => !r.answers)

  const practise = (t: TopicRow) => navigate('/learn/grammar', { state: { level: t.level, topic: t.topic } })

  return (
    <div>
      <PageHeader title={tr('Progress')} subtitle={tr('Your learning, week by week')} back="/learn" />

      {empty && (
        <EmptyState
          icon="📈"
          title={tr('Nothing to show yet')}
          body={tr('Answer some flashcards, grammar questions or a duel and your progress appears here.')}
          action={<Button onClick={() => navigate('/learn')}>{tr('Start learning')}</Button>}
        />
      )}

      {!empty && (
        <>
          {/* this week */}
          <div className="grid grid-cols-2 gap-3">
            <Stat label={tr('Words learned')} value={now.learned} prev={before.learned} />
            <Stat label={tr('Answers')} value={now.answers} prev={before.answers} />
            <Stat label={tr('Correct')} value={now.answers ? pct(now.correct, now.answers) : null} prev={before.answers ? pct(before.correct, before.answers) : null} unit="%" />
            <Stat label={tr('Active days')} value={now.activeDays} prev={before.activeDays} unit="/7" />
          </div>
          <p className="mt-2 px-1 text-xs font-semibold text-ink-faint">{tr('This week compared with last week')}</p>

          {/* 8 weeks */}
          <Card className="mt-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="font-display font-extrabold">{tr('Last 8 weeks')}</div>
              <div className="w-48">
                <Segmented value={metric} onChange={setMetric} options={[{ value: 'learned', label: tr('Words') }, { value: 'answers', label: tr('Answers') }]} />
              </div>
            </div>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={rows} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="3 3" />
                  <XAxis dataKey="start" {...axis} tickFormatter={(w: string) => formatDate(w)} />
                  <YAxis {...axis} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: 'var(--bg-sunken)' }}
                    content={({ active, payload, label }) =>
                      active && payload?.length ? (
                        <div className="rounded-xl bg-elev px-3 py-2 text-sm font-bold shadow-pop ring-1 ring-line">
                          <div className="text-ink-faint">{tr('Week of {0}', formatDate(String(label)))}</div>
                          <div>{metric === 'learned' ? tr('{0} words learned', payload[0].value as number) : tr('{0} answers', payload[0].value as number)}</div>
                        </div>
                      ) : null
                    }
                  />
                  <Bar dataKey={metric} fill={metric === 'learned' ? 'var(--good)' : 'var(--brand)'} radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-xs font-semibold text-ink-faint">{tr('A word counts as learned the first time you know it on a flashcard.')}</p>
          </Card>
        </>
      )}

      {/* built-in words */}
      <SectionTitle>{tr('Common German words')}</SectionTitle>
      <Card>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="font-display text-3xl font-extrabold tabular">{common.seen.toLocaleString()}</div>
            <div className="text-sm font-semibold text-ink-soft">{tr('of {0} words practised', common.total.toLocaleString())}</div>
          </div>
          <div className="text-right">
            <div className="font-display text-xl font-extrabold tabular text-good">{common.mastered.toLocaleString()}</div>
            <div className="text-xs font-bold text-ink-faint">{tr('mastered (3+ weeks)')}</div>
          </div>
        </div>
        <ProgressBar value={common.seen} max={common.total} tone="good" height="h-2" className="mt-3" />
        {common.due > 0 && (
          <Button className="mt-4" block onClick={() => navigate('/learn/flashcards?source=common&mode=de_en&level=all')}>
            {tr('Review {0} due words', common.due)}
          </Button>
        )}
      </Card>

      {/* grammar topics */}
      <SectionTitle>{tr('Grammar topics')}</SectionTitle>
      {!topics.length ? (
        <Card className="text-sm font-semibold text-ink-soft">
          {tr('Answer at least {0} questions of a grammar topic to see how well you know it.', MIN_ANSWERS)}
          <Button className="mt-3" block variant="secondary" onClick={() => navigate('/learn/grammar')}>{tr('Grammar challenges')}</Button>
        </Card>
      ) : (
        <>
          {weak.length > 0 && (
            <Card className="mb-3 flex items-center gap-3 bg-bad-soft">
              <span className="text-3xl">🎯</span>
              <div className="min-w-0 flex-1">
                <div className="font-extrabold">{tr('Your weakest topic')}</div>
                <div className="truncate text-sm font-semibold text-ink-soft">
                  {weak[0].level} · {weak[0].topic} — {tr('{0}% correct', pct(weak[0].recent, weak[0].recentN))}
                </div>
              </div>
              <Button size="sm" variant="danger" onClick={() => practise(weak[0])}>{tr('Practise')}</Button>
            </Card>
          )}
          <Card className="!p-2">
            {(allTopics ? topics : topics.slice(0, 6)).map((t, i) => {
              const p = pct(t.recent, t.recentN)
              return (
                <motion.button
                  key={`${t.level}|${t.topic}`}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { delay: i * 0.02 } }}
                  onClick={() => practise(t)}
                  className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left active:bg-sunken"
                >
                  <span className="w-8 shrink-0 rounded-lg bg-sunken py-0.5 text-center text-xs font-extrabold text-ink-soft">{t.level}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-sm font-extrabold">
                      <span className="truncate">{t.topic}</span>
                      <span className={clsx('tabular', p < 50 ? 'text-bad' : p < 70 ? 'text-flame' : 'text-good')}>{p}%</span>
                    </div>
                    <ProgressBar value={p} max={100} tone={p < 50 ? 'p2' : p < 70 ? 'flame' : 'good'} height="h-1.5" className="mt-1" />
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-ink-faint" />
                </motion.button>
              )
            })}
          </Card>
          {topics.length > 6 && (
            <Button className="mt-3" variant="secondary" block onClick={() => setAllTopics((v) => !v)}>
              {allTopics ? tr('Show fewer topics') : tr('Show all {0} topics', topics.length)}
            </Button>
          )}
          <p className="mt-2 px-1 text-xs font-semibold text-ink-faint">{tr('Based on your last 20 answers per topic. Tap a topic to practise it.')}</p>
        </>
      )}

      {/* more */}
      <SectionTitle>{tr('More')}</SectionTitle>
      <div className="space-y-3">
        <Link to="/mistakes" className="block">
          <Card interactive className="flex items-center gap-3">
            <span className="text-2xl">📝</span>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">{tr('My mistakes')}</div>
              <div className="text-sm font-semibold text-ink-soft">{mistakes ? tr('{0} to revise', mistakes) : tr('Nothing to revise')}</div>
            </div>
            <ChevronRight className="size-5 text-ink-faint" />
          </Card>
        </Link>
        {meId && (
          <Link to={`/player/${meId}`} className="block">
            <Card interactive className="flex items-center gap-3">
              <BarChart3 className="size-6 text-brand" />
              <div className="min-w-0 flex-1">
                <div className="font-extrabold">{tr('Duel statistics')}</div>
                <div className="text-sm font-semibold text-ink-soft">{tr('Accuracy per question type, most missed words')}</div>
              </div>
              <ChevronRight className="size-5 text-ink-faint" />
            </Card>
          </Link>
        )}
      </div>
    </div>
  )
}

function Stat({ label, value, prev, unit = '' }: { label: string; value: number | null; prev: number | null; unit?: string }) {
  const diff = value !== null && prev !== null ? value - prev : null
  return (
    <Card className="!p-4">
      <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{label}</div>
      <div className="mt-1 flex items-end gap-2">
        <span className="font-display text-3xl font-extrabold tabular">{value ?? '–'}{value !== null && <span className="text-base text-ink-faint">{unit}</span>}</span>
        {diff !== null && (
          <span className={clsx('mb-1 flex items-center text-xs font-extrabold', diff > 0 ? 'text-good' : diff < 0 ? 'text-bad' : 'text-ink-faint')}>
            {diff > 0 ? <ArrowUp className="size-3.5" /> : diff < 0 ? <ArrowDown className="size-3.5" /> : <Minus className="size-3.5" />}
            {Math.abs(diff)}
          </span>
        )}
      </div>
    </Card>
  )
}
