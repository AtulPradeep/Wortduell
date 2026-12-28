import { tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Delete, Volume2, X } from 'lucide-react'
import clsx from 'clsx'
import { SENTENCES, type SentenceItem } from '../content/sentences'
import { generatedSentences } from '../content/sentencesGenerated'
import { freshFirst, markSeen } from '../lib/recent'
import { api } from '../lib/api'
import { normalize, shuffle } from '../lib/text'
import { saveMistake } from '../lib/mistakes'
import { speak } from '../lib/tts'
import { haptic } from '../lib/haptics'
import { useAuth } from '../stores/auth'
import { PageHeader } from '../components/ui/PageHeader'
import { Segmented } from '../components/ui/Segmented'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/Progress'
import { EmptyState } from '../components/ui/States'
import { Confetti } from '../components/ui/Confetti'
import type { Level } from '../lib/types'

const LEVELS = ['A1', 'A2', 'B1', 'B2'] as const
type SLevel = (typeof LEVELS)[number]
const ROUND = 8
const SEEN_KEY = 'sentences'
const HAND_PER_ROUND = 2

function defaultLevel(l?: Level): SLevel {
  if (!l) return 'A1'
  return (LEVELS as readonly string[]).includes(l) ? (l as SLevel) : 'B2'
}

const rank = (l: Level) => ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'].indexOf(l)

// Unseen sentences first (remembered per device), so rounds don't repeat: a couple of the
// hand-written ones (with alternatives and tricky decoys) plus sentences from the word bank.
function buildRound(level: SLevel): SentenceItem[] {
  const target = rank(level)
  const atLevel = (list: SentenceItem[]) => list.filter((s) => rank(s.level) === target || (level === 'B2' && rank(s.level) > target))
  const lower = (list: SentenceItem[]) => list.filter((s) => rank(s.level) < target)
  const hand = freshFirst(atLevel(SENTENCES), SEEN_KEY).slice(0, HAND_PER_ROUND)
  const gen = generatedSentences()
  const pool = [...hand, ...freshFirst(atLevel(gen), SEEN_KEY)].slice(0, ROUND)
  if (pool.length < ROUND) pool.push(...freshFirst([...lower(SENTENCES), ...lower(gen)], SEEN_KEY).slice(0, ROUND - pool.length))
  return shuffle(pool)
}

interface Token {
  id: number
  text: string
}

function tokensFor(item: SentenceItem): Token[] {
  const words = item.german.trim().split(/\s+/)
  return shuffle([...words, ...(item.extraTokens ?? [])]).map((text, id) => ({ id, text }))
}

export default function SentenceBuilder() {
  const navigate = useNavigate()
  const prefs = useAuth((s) => s.prefs)
  const [level, setLevel] = useState<SLevel>(defaultLevel(prefs?.learning_level))
  const [round, setRound] = useState<SentenceItem[] | null>(null)
  const [i, setI] = useState(0)
  const [picked, setPicked] = useState<number[]>([])
  const [result, setResult] = useState<null | boolean>(null)
  const [score, setScore] = useState(0)
  const [xp, setXp] = useState(0)

  const item = round?.[i]
  const tokens = useMemo(() => (item ? tokensFor(item) : []), [item])

  const start = () => {
    setRound(buildRound(level))
    setI(0)
    setPicked([])
    setResult(null)
    setScore(0)
    setXp(0)
  }

  const check = () => {
    if (!item) return
    const built = picked.map((id) => tokens.find((t) => t.id === id)!.text).join(' ')
    const ok = [item.german, ...(item.alternatives ?? [])].some((s) => normalize(s) === normalize(built))
    markSeen(SEEN_KEY, item.id)
    setResult(ok)
    haptic(ok ? 'success' : 'error')
    if (!ok)
      saveMistake({
        source: 'sentence',
        question: item.english,
        context: `${item.level} · ${item.focus}`,
        given: built,
        correct: item.german,
        why: item.alternatives?.length ? tr('Also correct: {0}', item.alternatives.join(' · ')) : undefined,
      })
    if (ok) setScore((s) => s + 1)
    api
      .logActivity('sentence', ok)
      .then((x) => x > 0 && setXp((v) => v + x))
      .catch(() => {})
  }

  const next = () => {
    setPicked([])
    setResult(null)
    setI((n) => n + 1)
  }

  if (!round) {
    return (
      <div>
        <PageHeader title={tr('Sentence builder')} subtitle={tr('Word order, cases, conjugation')} back="/learn" />
        <Card>
          <div className="mb-2 text-sm font-extrabold text-ink-soft">{tr('Level')}</div>
          <Segmented value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l === 'B2' ? 'B2+' : l }))} />
          <p className="mt-4 text-sm font-semibold text-ink-soft">{tr('You\'ll see an English sentence. Tap the German words in the right order — watch out for decoy words!')}</p>
        </Card>
        <Button block size="lg" className="mt-6" onClick={start}>{tr('Start {0} sentences', ROUND)}</Button>
      </div>
    )
  }

  if (!round.length) {
    return (
      <div>
        <PageHeader title={tr('Sentence builder')} back="/learn" />
        <EmptyState icon="🧩" title={tr('No sentences for this level')} action={<Button onClick={() => setRound(null)}>{tr('Pick another level')}</Button>} />
      </div>
    )
  }

  if (!item) {
    return (
      <div>
        <PageHeader title={tr('Round complete')} back="/learn" />
        {score >= round.length - 1 && <Confetti />}
        <Card className="text-center">
          <div className="text-6xl">{score === round.length ? '🏆' : score >= round.length / 2 ? '🎉' : '💪'}</div>
          <div className="mt-2 font-display text-4xl font-extrabold tabular">
            {score}/{round.length}
          </div>
          <div className="font-bold text-ink-soft">{xp > 0 ? tr('+{0} XP earned', xp) : tr('Practice logged')}</div>
        </Card>
        <div className="mt-6 space-y-3">
          <Button block size="lg" onClick={start}>{tr('Another round')}</Button>
          <Button block size="lg" variant="secondary" onClick={() => navigate('/learn')}>{tr('Back to Learn')}</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col">
      <PageHeader title={tr('Sentence builder')} subtitle={`${item.level} · ${item.focus}`} back="/learn" right={<span className="font-bold tabular text-ink-soft">{i + 1}/{round.length}</span>} />
      <ProgressBar value={i} max={round.length} />

      <motion.div key={item.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="mt-6 flex-1">
        <div className="text-xs font-extrabold uppercase tracking-wider text-brand">{tr('Translate')}</div>
        <p className="mt-1 font-display text-2xl font-extrabold leading-snug">{item.english}</p>

        <div
          className={clsx(
            'mt-6 flex min-h-28 flex-wrap content-start gap-2 rounded-2xl border-2 border-dashed p-3',
            result === null ? 'border-line' : result ? 'border-good bg-good-soft' : 'border-bad bg-bad-soft',
          )}
        >
          {picked.length === 0 && <span className="self-center font-semibold text-ink-faint">{tr('Tap words to build the sentence…')}</span>}
          {picked.map((id) => {
            const t = tokens.find((x) => x.id === id)!
            return (
              <motion.button
                layoutId={`sb-${item.id}-${id}`}
                key={id}
                disabled={result !== null}
                onClick={() => setPicked((p) => p.filter((x) => x !== id))}
                className="h-11 rounded-xl bg-elev px-3 text-lg font-bold shadow-[0_3px_0_0_var(--line)] ring-1 ring-line"
              >
                {t.text}
              </motion.button>
            )
          })}
        </div>

        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {tokens.map((t) =>
            picked.includes(t.id) ? (
              <span key={t.id} className="h-11 rounded-xl bg-sunken px-3 text-lg font-bold text-transparent">
                {t.text}
              </span>
            ) : (
              <motion.button
                layoutId={`sb-${item.id}-${t.id}`}
                key={t.id}
                disabled={result !== null}
                onClick={() => {
                  haptic('tap')
                  setPicked((p) => [...p, t.id])
                }}
                className="h-11 rounded-xl bg-elev px-3 text-lg font-bold shadow-[0_3px_0_0_var(--line)] ring-1 ring-line"
              >
                {t.text}
              </motion.button>
            ),
          )}
        </div>

        {result === null && (
          <div className="mt-6 flex gap-2">
            <Button variant="secondary" size="lg" aria-label={tr('Undo')} disabled={!picked.length} onClick={() => setPicked((p) => p.slice(0, -1))}>
              <Delete className="size-5" />
            </Button>
            <Button block size="lg" disabled={picked.length < 2} onClick={check}>{tr('Check')}</Button>
          </div>
        )}
      </motion.div>

      <AnimatePresence>
        {result !== null && (
          <motion.div initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }} className={clsx('sticky bottom-0 -mx-4 mt-6 rounded-t-[2rem] px-5 pb-safe pt-5', result ? 'bg-good-soft' : 'bg-bad-soft')}>
            <div className="flex items-start gap-3">
              <div className={clsx('grid size-10 shrink-0 place-items-center rounded-full text-white', result ? 'bg-good' : 'bg-bad')}>
                {result ? <Check className="size-5" strokeWidth={3} /> : <X className="size-5" strokeWidth={3} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className={clsx('font-display text-xl font-extrabold', result ? 'text-good' : 'text-bad')}>{result ? tr('Perfekt!') : tr('Correct sentence:')}</div>
                <button onClick={() => speak(item.german)} className="mt-0.5 flex items-start gap-1.5 text-left font-bold">
                  <Volume2 className="mt-1 size-4 shrink-0 text-brand" />
                  {item.german}
                </button>
                {!!item.alternatives?.length && <div className="mt-1 text-sm font-semibold text-ink-soft">{tr('Also correct: {0}', item.alternatives.join(' · '))}</div>}
              </div>
            </div>
            <Button block size="lg" className="mt-4" variant={result ? 'good' : 'danger'} onClick={next} autoFocus>
              {i + 1 >= round.length ? tr('See results') : tr('Continue')}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
