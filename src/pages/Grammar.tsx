import { tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Volume2, X } from 'lucide-react'
import clsx from 'clsx'
import { GRAMMAR, type GrammarExercise } from '../content/grammar'
import { generatedGrammar } from '../content/grammarGenerated'
import { moreGrammar } from '../content/grammarMore'
import { loadGrammarLevel } from '../content/grammarCorpus'
import { useAsync } from '../hooks/useAsync'
import { GRAMMAR_ENGLISH } from '../content/grammarEnglish'
import { freshFirst, markSeen } from '../lib/recent'
import { api } from '../lib/api'
import { shuffle } from '../lib/text'
import { haptic } from '../lib/haptics'
import { readAloudOn, speak } from '../lib/tts'
import { recordGrammar } from '../lib/learnStats'
import { saveMistake } from '../lib/mistakes'
import { useAuth } from '../stores/auth'
import { PageHeader } from '../components/ui/PageHeader'
import { Segmented, Chip } from '../components/ui/Segmented'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/Progress'
import { EmptyState } from '../components/ui/States'
import { Confetti } from '../components/ui/Confetti'
import type { Level } from '../lib/types'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
type GLevel = (typeof LEVELS)[number]
const ROUND = 10
const SEEN_KEY = 'grammar'

function defaultLevel(l?: Level): GLevel {
  if (!l) return 'A1'
  return l === 'C2' ? 'C1' : (l as GLevel)
}

// hand-written exercises plus ones generated from the word bank
const ALL: GrammarExercise[] = [...GRAMMAR.map((g) => ({ ...g, english: g.english ?? GRAMMAR_ENGLISH[g.id] })), ...generatedGrammar(), ...moreGrammar()]

/** What goes in each blank: "stehe … auf" fills two blanks, "—" means the blank stays empty. */
function blanks(ex: GrammarExercise, value: string): string[] {
  const n = ex.prompt.split('___').length - 1
  const parts = n > 1 ? value.split(' … ') : [value]
  return Array.from({ length: n }, (_, k) => (parts[k] ?? '').replace(/^—$/, ''))
}

/** The sentence with the given answer filled in. */
function filled(ex: GrammarExercise, value: string) {
  const fill = blanks(ex, value)
  return ex.prompt
    .split('___')
    .map((p, k) => p + (k < fill.length ? `[${fill[k]}]` : ''))
    .join('')
}

/** The sentence as it is read aloud. */
function spoken(ex: GrammarExercise) {
  const fill = blanks(ex, ex.answer)
  return ex.prompt
    .split('___')
    .map((p, k) => p + (k < fill.length ? fill[k] : ''))
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

/** A round only ever uses the chosen level (and topic); it is shorter rather than mixing in other levels. */
function buildRound(level: GLevel, topic: string | null, corpus: GrammarExercise[]): GrammarExercise[] {
  const atLevel = (l: GLevel) => [...ALL, ...corpus].filter((g) => g.level === l && (!topic || g.topic === topic))

  // one queue per topic, unseen exercises first; take turns between topics
  // so a mixed round covers many topics instead of ten article questions
  const groups = new Map<string, GrammarExercise[]>()
  for (const g of freshFirst(atLevel(level), SEEN_KEY)) {
    if (!groups.has(g.topic)) groups.set(g.topic, [])
    groups.get(g.topic)!.push(g)
  }
  const queues = shuffle([...groups.values()])
  const pool: GrammarExercise[] = []
  while (pool.length < ROUND && queues.some((q) => q.length)) {
    for (const q of queues) {
      const g = q.shift()
      if (g && pool.length < ROUND) pool.push(g)
    }
  }
  return shuffle(pool).map((g) => ({ ...g, options: shuffle(g.options) }))
}

interface Answer {
  ex: GrammarExercise
  picked: string
  correct: boolean
}

export default function Grammar() {
  const navigate = useNavigate()
  const prefs = useAuth((s) => s.prefs)
  // the Progress page can open a level and topic directly ("Practise this")
  const preset = useLocation().state as { level?: GLevel; topic?: string } | null
  const [level, setLevel] = useState<GLevel>(preset?.level && LEVELS.includes(preset.level) ? preset.level : defaultLevel(prefs?.learning_level))
  const [topic, setTopic] = useState<string | null>(preset?.topic ?? null)
  const [round, setRound] = useState<GrammarExercise[] | null>(null)
  const [i, setI] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [xpGained, setXpGained] = useState(0)
  const [lastXp, setLastXp] = useState(0)

  // real-sentence exercises for this level (loaded on demand; the built-in ones work without them)
  const { data: corpusData, loading: corpusLoading } = useAsync(() => loadGrammarLevel(level), [level])
  const corpus = useMemo(() => corpusData ?? [], [corpusData])

  const topics = useMemo(() => {
    const count = new Map<string, number>()
    for (const g of [...ALL, ...corpus]) if (g.level === level) count.set(g.topic, (count.get(g.topic) ?? 0) + 1)
    return [...count].sort((a, b) => a[0].localeCompare(b[0]))
  }, [level, corpus])

  const start = () => {
    setRound(buildRound(level, topic, corpus))
    setI(0)
    setAnswers([])
    setPicked(null)
    setXpGained(0)
  }

  const choose = (opt: string) => {
    if (!round || picked) return
    const ex = round[i]
    const correct = opt === ex.answer
    setPicked(opt)
    markSeen(SEEN_KEY, ex.id)
    setLastXp(0)
    haptic(correct ? 'success' : 'error')
    recordGrammar(ex.level, ex.topic, correct)
    if (readAloudOn()) speak(spoken(ex))
    setAnswers((a) => [...a, { ex, picked: opt, correct }])
    if (!correct) saveMistake({ source: 'grammar', question: ex.english ? `${ex.prompt} (${ex.english})` : ex.prompt, context: `${ex.level} · ${ex.topic}`, given: opt, correct: ex.answer, why: ex.explanation })
    api
      .logActivity('grammar', correct)
      .then((xp) => {
        if (xp > 0) {
          setLastXp(xp)
          setXpGained((x) => x + xp)
        }
      })
      .catch(() => {})
  }

  const next = () => {
    setPicked(null)
    setLastXp(0)
    setI((n) => n + 1)
  }

  // ------------------------------------------------------------ setup
  if (!round) {
    return (
      <div>
        <PageHeader title={tr('Grammar')} subtitle={tr('Short challenges, A1 → C1')} back="/learn" />
        <Card>
          <div className="mb-2 text-sm font-extrabold text-ink-soft">{tr('Level')}</div>
          <Segmented value={level} onChange={(v) => { setLevel(v); setTopic(null) }} options={LEVELS.map((l) => ({ value: l, label: l }))} />
          <div className="mb-2 mt-5 text-sm font-extrabold text-ink-soft">{tr('Topic')}</div>
          <div className="flex flex-wrap gap-2">
            <Chip active={!topic} onClick={() => setTopic(null)}>{tr('Mixed')}</Chip>
            {topics.map(([t, n]) => (
              <Chip key={t} active={topic === t} onClick={() => setTopic(t)}>
                {t} <span className="opacity-60">{n}</span>
              </Chip>
            ))}
          </div>
          {corpusLoading && <p className="mt-3 text-xs font-semibold text-ink-faint">{tr('Loading more exercises…')}</p>}
        </Card>
        <div className="mt-6">
          <Button block size="lg" onClick={start}>{tr('Start {0} questions', Math.min(ROUND, topic ? (topics.find(([t]) => t === topic)?.[1] ?? 0) : ROUND))}</Button>
        </div>
        <p className="mt-3 text-center text-xs font-semibold text-ink-faint">{tr('+2 XP per correct answer (up to 40 XP a day). Counts toward the daily grammar challenge.')}</p>
        <p className="mt-2 text-center text-[11px] font-semibold text-ink-faint">
          {tr('Many sentences come from')} <a className="underline" href="https://tatoeba.org" target="_blank" rel="noreferrer">Tatoeba</a> (CC BY 2.0 FR).
        </p>
      </div>
    )
  }

  if (!round.length) {
    return (
      <div>
        <PageHeader title={tr('Grammar')} back="/learn" />
        <EmptyState icon="🧠" title={tr('No exercises for this filter')} action={<Button onClick={() => setRound(null)}>{tr('Change filter')}</Button>} />
      </div>
    )
  }

  // ------------------------------------------------------------ summary
  if (i >= round.length) {
    const score = answers.filter((a) => a.correct).length
    const mistakes = answers.filter((a) => !a.correct)
    return (
      <div>
        <PageHeader title={tr('Round complete')} back="/learn" />
        {score >= 8 && <Confetti />}
        <Card className="text-center">
          <div className="text-6xl">{score === round.length ? '🧠' : score >= 7 ? '🎉' : '💪'}</div>
          <div className="mt-2 font-display text-4xl font-extrabold tabular">
            {score}/{round.length}
          </div>
          <div className="font-bold text-ink-soft">{xpGained > 0 ? tr('+{0} XP earned', xpGained) : tr('Daily grammar XP cap reached — still counts as practice!')}</div>
        </Card>
        {mistakes.length > 0 && (
          <>
            <h2 className="mb-2 mt-6 px-1 font-display text-lg font-extrabold">{tr('Review your mistakes')}</h2>
            <div className="space-y-2">
              {mistakes.map((m) => (
                <Card key={m.ex.id} className="py-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1 font-bold">{filled(m.ex, m.ex.answer)}</div>
                    <button onClick={() => speak(spoken(m.ex))} className="shrink-0 text-brand" aria-label={tr('Listen')}>
                      <Volume2 className="size-5" />
                    </button>
                  </div>
                  {m.ex.english && <div className="text-sm font-semibold italic text-ink-faint">{m.ex.english}</div>}
                  <div className="mt-1 text-sm font-semibold text-bad">{tr('You chose: {0}', m.picked)}</div>
                  <div className="text-sm font-semibold text-ink-soft">{m.ex.explanation}</div>
                </Card>
              ))}
            </div>
          </>
        )}
        <div className="mt-6 space-y-3">
          <Button block size="lg" onClick={start}>{tr('Another round')}</Button>
          <Button block size="lg" variant="secondary" onClick={() => setRound(null)}>{tr('Change level / topic')}</Button>
          <Button block variant="ghost" onClick={() => navigate('/learn')}>{tr('Back to Learn')}</Button>
        </div>
      </div>
    )
  }

  // ------------------------------------------------------------ play
  const ex = round[i]
  const parts = ex.prompt.split('___')
  const fill = blanks(ex, ex.answer)
  const correct = picked ? picked === ex.answer : null

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col">
      <PageHeader title={tr('Grammar')} subtitle={`${ex.level} · ${ex.topic}`} back="/learn" right={<span className="font-bold tabular text-ink-soft">{i + 1}/{round.length}</span>} />
      <ProgressBar value={i} max={round.length} />
      <motion.div key={ex.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="mt-8 flex-1">
        <p className="font-display text-3xl font-extrabold leading-snug">
          {parts.map((p, k) => (
            <span key={k}>
              {p}
              {k < parts.length - 1 && (
                <span className={clsx('mx-1 inline-block min-w-14 border-b-4 px-1 text-center', picked ? (correct ? 'border-good text-good' : 'border-bad text-bad') : 'border-brand text-transparent')}>
                  {picked ? fill[k] || '–' : '___'}
                </span>
              )}
            </span>
          ))}
        </p>
        {ex.english && <p className="mt-3 text-base font-semibold italic text-ink-soft">🇬🇧 {ex.english}</p>}
        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ex.options.map((opt) => {
            const isAnswer = picked && opt === ex.answer
            const isWrong = picked === opt && opt !== ex.answer
            return (
              <motion.button
                key={opt}
                whileTap={{ scale: picked ? 1 : 0.97 }}
                onClick={() => choose(opt)}
                disabled={!!picked}
                className={clsx(
                  'min-h-14 rounded-2xl border-2 px-4 py-3 text-left text-lg font-extrabold',
                  isAnswer && 'border-good bg-good-soft text-good',
                  isWrong && 'border-bad bg-bad-soft text-bad',
                  !isAnswer && !isWrong && 'border-line bg-elev shadow-[0_3px_0_0_var(--line)]',
                )}
              >
                {opt}
              </motion.button>
            )
          })}
        </div>
      </motion.div>

      <AnimatePresence>
        {picked && (
          <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className={clsx('sticky bottom-0 -mx-4 mt-6 rounded-t-[2rem] px-5 pb-safe pt-5', correct ? 'bg-good-soft' : 'bg-bad-soft')}>
            <div className="flex items-start gap-3">
              <div className={clsx('grid size-10 shrink-0 place-items-center rounded-full text-white', correct ? 'bg-good' : 'bg-bad')}>
                {correct ? <Check className="size-5" strokeWidth={3} /> : <X className="size-5" strokeWidth={3} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className={clsx('font-display text-xl font-extrabold', correct ? 'text-good' : 'text-bad')}>{correct ? tr('Richtig!') : tr('Answer: {0}', ex.answer)}</div>
                <div className="text-sm font-semibold text-ink-soft">{ex.explanation}</div>
              </div>
              {lastXp > 0 && <div className="font-display font-extrabold text-gold">{tr('+{0} XP', lastXp)}</div>}
              <button onClick={() => speak(spoken(ex))} className="grid size-10 shrink-0 place-items-center rounded-full bg-elev text-brand" aria-label={tr('Listen')}>
                <Volume2 className="size-5" />
              </button>
            </div>
            <Button block size="lg" className="mt-4" variant={correct ? 'good' : 'danger'} onClick={next} autoFocus>
              {i + 1 >= round.length ? tr('See results') : tr('Continue')}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
