import { tr } from '../../lib/i18n'
import { useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, RotateCcw, X } from 'lucide-react'
import clsx from 'clsx'
import type { AcademyExercise } from '../../content/academy'
import { api } from '../../lib/api'
import { normalize, shuffle } from '../../lib/text'
import { haptic } from '../../lib/haptics'
import { recordAnswer } from '../../lib/learnStats'
import { speak } from '../../lib/tts'
import { addMistake, clearMistake, recordCombo } from '../../lib/academy'
import { exerciseById } from '../../content/academy'
import { saveMistake } from '../../lib/mistakes'
import { Button } from '../ui/Button'
import { ProgressBar } from '../ui/Progress'

export type QuizItem = AcademyExercise & { id: string }
export interface QuizResult { correct: number; total: number; bestCombo: number; xp: number; newRecord: boolean; fixed: number }

interface Step { item: QuizItem; retry: boolean; options: string[]; tiles: number[] }

const PRAISE: Record<number, string> = { 3: 'Three in a row!', 5: 'Five in a row! Unstoppable!', 8: 'Eight in a row! Grammar machine!', 12: 'Twelve! Are you a native?' }

function makeStep(item: QuizItem, retry: boolean): Step {
  let tiles: number[] = []
  if (item.kind === 'order') {
    const idx = item.tiles.map((_, i) => i)
    tiles = shuffle(idx)
    for (let k = 0; k < 5 && tiles.length > 2 && tiles.every((t, i) => t === i); k++) tiles = shuffle(idx)
  }
  return { item, retry, options: item.kind === 'order' ? [] : shuffle(item.options), tiles }
}

function solution(item: QuizItem) {
  if (item.kind === 'order') return item.tiles.join(' ')
  if (item.kind === 'choice') return item.prompt.replace('___', item.answer)
  return item.answer
}

/** Runs a set of exercises. Wrong answers come back once at the end; only first tries count. */
export function AcademyQuiz({ items, onDone, title }: { items: QuizItem[]; onDone: (r: QuizResult) => void; title: string }) {
  const [queue, setQueue] = useState<Step[]>(() => items.map((it) => makeStep(it, false)))
  const [pos, setPos] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [built, setBuilt] = useState<number[]>([])
  const [checked, setChecked] = useState<boolean | null>(null)
  const [combo, setCombo] = useState(0)
  const [praise, setPraise] = useState<string | null>(null)
  const [lastXp, setLastXp] = useState(0)
  const stats = useRef({ correct: 0, bestCombo: 0, xp: 0, fixed: 0 })

  const step = queue[pos]
  const item = step.item
  const firstTries = items.length
  const doneFirst = Math.min(pos, firstTries)

  const answer = (ok: boolean, given: string) => {
    setChecked(ok)
    setLastXp(0)
    haptic(ok ? 'success' : 'error')
    recordAnswer(ok)
    if (!step.retry) {
      if (ok) {
        stats.current.correct++
        clearMistake(item.id)
        const n = combo + 1
        setCombo(n)
        stats.current.bestCombo = Math.max(stats.current.bestCombo, n)
        if (PRAISE[n]) setPraise(tr(PRAISE[n]))
      } else {
        addMistake(item.id)
        const lesson = exerciseById(item.id)?.lesson
        saveMistake({
          source: 'academy',
          question: item.kind === 'choice' ? item.prompt : item.kind === 'order' ? item.en : tr('Which sentence is correct?'),
          context: lesson ? `${lesson.level} · ${lesson.de}` : undefined,
          options: item.kind === 'spot' ? item.options : undefined,
          given,
          correct: solution(item),
          why: item.why,
        })
        setCombo(0)
        setQueue((q) => [...q, makeStep(item, true)])
      }
      api
        .logActivity('grammar', ok)
        .then((xp) => {
          if (xp > 0) {
            stats.current.xp += xp
            setLastXp(xp)
          }
        })
        .catch(() => {})
    } else if (ok) {
      // stays in the mistake gym until it is right on a first try there
      stats.current.fixed++
    }
  }

  const choose = (opt: string) => {
    if (checked !== null || item.kind === 'order') return
    setPicked(opt)
    answer(opt === item.answer, opt)
  }

  const builtText = built.map((i) => (item.kind === 'order' ? item.tiles[i] : '')).join(' ')
  const checkOrder = () => {
    if (item.kind !== 'order' || checked !== null) return
    const mine = normalize(builtText)
    answer(mine === normalize(item.tiles.join(' ')) || (item.alts ?? []).some((a) => normalize(a) === mine), builtText)
  }

  const next = () => {
    setPraise(null)
    if (pos + 1 >= queue.length) {
      const newRecord = recordCombo(stats.current.bestCombo)
      onDone({ ...stats.current, total: firstTries, newRecord })
      return
    }
    setPos((p) => p + 1)
    setPicked(null)
    setBuilt([])
    setChecked(null)
    setLastXp(0)
  }

  const parts = useMemo(() => (item.kind === 'choice' ? item.prompt.split('___') : []), [item])

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col">
      <div className="flex items-center gap-3">
        <ProgressBar value={doneFirst} max={firstTries} className="flex-1" />
        <AnimatePresence mode="popLayout">
          {combo >= 2 && (
            <motion.span
              key={combo}
              initial={{ scale: 0.4, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ opacity: 0 }}
              className="shrink-0 rounded-full bg-gold-soft px-2.5 py-1 text-sm font-extrabold text-flame tabular"
            >
              🔥 ×{combo}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="mt-2 flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-ink-faint">
        <span className="truncate">{title}</span>
        {step.retry ? (
          <span className="flex items-center gap-1 text-flame"><RotateCcw className="size-3.5" />{tr('Second chance')}</span>
        ) : (
          <span className="tabular">{pos + 1}/{firstTries}</span>
        )}
      </div>

      <motion.div key={`${item.id}-${pos}`} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="mt-6 flex-1">
        {item.kind === 'choice' && (
          <>
            <div className="text-sm font-extrabold text-ink-soft">{tr('Fill the gap')}</div>
            <p className="mt-2 font-display text-2xl font-extrabold leading-snug sm:text-3xl">
              {parts.map((p, k) => (
                <span key={k}>
                  {p}
                  {k < parts.length - 1 && (
                    <span className={clsx('mx-1 inline-block min-w-14 border-b-4 px-1 text-center', checked === null ? 'border-brand text-transparent' : checked ? 'border-good text-good' : 'border-bad text-bad')}>
                      {checked === null ? '___' : item.answer}
                    </span>
                  )}
                </span>
              ))}
            </p>
          </>
        )}
        {item.kind === 'spot' && <div className="font-display text-2xl font-extrabold">{tr('Which sentence is correct?')}</div>}
        {item.kind === 'order' && (
          <>
            <div className="text-sm font-extrabold text-ink-soft">{tr('Build the sentence')}</div>
            <p className="mt-1 font-display text-2xl font-extrabold leading-snug">{item.en}</p>
          </>
        )}

        {item.kind !== 'order' ? (
          <div className="mt-6 grid grid-cols-1 gap-3">
            {step.options.map((opt) => {
              const isAnswer = checked !== null && opt === item.answer
              const isWrong = picked === opt && opt !== item.answer
              return (
                <motion.button
                  key={opt}
                  whileTap={{ scale: checked === null ? 0.97 : 1 }}
                  onClick={() => choose(opt)}
                  disabled={checked !== null}
                  className={clsx(
                    'min-h-14 rounded-2xl border-2 px-4 py-3 text-left font-extrabold',
                    item.kind === 'spot' ? 'text-base' : 'text-lg',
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
        ) : (
          <>
            <div
              className={clsx(
                'mt-6 flex min-h-[7.5rem] flex-wrap content-start gap-2 rounded-2xl border-2 border-dashed p-3',
                checked === null ? 'border-line' : checked ? 'border-good bg-good-soft' : 'border-bad bg-bad-soft',
              )}
            >
              {built.map((i) => (
                <motion.button
                  layoutId={`tile-${pos}-${i}`}
                  key={i}
                  disabled={checked !== null}
                  onClick={() => {
                    haptic('tap')
                    setBuilt((b) => b.filter((x) => x !== i))
                  }}
                  className="rounded-xl border-2 border-line bg-elev px-3 py-2 font-extrabold shadow-[0_2px_0_0_var(--line)]"
                >
                  {item.tiles[i]}
                </motion.button>
              ))}
              {!built.length && <span className="self-center px-1 text-sm font-bold text-ink-faint">{tr('Tap the words in the right order')}</span>}
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {step.tiles.map((i) =>
                built.includes(i) ? (
                  <span key={i} className="rounded-xl bg-sunken px-3 py-2 font-extrabold text-transparent">{item.tiles[i]}</span>
                ) : (
                  <motion.button
                    layoutId={`tile-${pos}-${i}`}
                    key={i}
                    disabled={checked !== null}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => {
                      haptic('tap')
                      setBuilt((b) => [...b, i])
                    }}
                    className="rounded-xl border-2 border-line bg-elev px-3 py-2 font-extrabold shadow-[0_2px_0_0_var(--line)]"
                  >
                    {item.tiles[i]}
                  </motion.button>
                ),
              )}
            </div>
            {checked === null && (
              <Button block size="lg" className="mt-6" disabled={built.length !== item.tiles.length} onClick={checkOrder}>
                {tr('Check')}
              </Button>
            )}
          </>
        )}
      </motion.div>

      <AnimatePresence>
        {checked !== null && (
          <motion.div
            initial={{ y: 60, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            className={clsx('sticky bottom-0 -mx-4 mt-6 rounded-t-[2rem] px-5 pb-safe pt-5', checked ? 'bg-good-soft' : 'bg-bad-soft')}
          >
            <div className="flex items-start gap-3">
              <div className={clsx('grid size-10 shrink-0 place-items-center rounded-full text-white', checked ? 'bg-good' : 'bg-bad')}>
                {checked ? <Check className="size-5" strokeWidth={3} /> : <X className="size-5" strokeWidth={3} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className={clsx('font-display text-xl font-extrabold', checked ? 'text-good' : 'text-bad')}>
                  {checked ? (praise ?? (step.retry ? tr('Fixed it! It stays in the mistake gym for now.') : tr('Richtig!'))) : step.retry ? tr('Not yet — practise it in the mistake gym') : tr('Not quite — you’ll get it again at the end')}
                </div>
                <button onClick={() => speak(solution(item))} className="mt-1 text-left font-bold">„{solution(item)}“ 🔊</button>
                <div className="mt-1 text-sm font-semibold text-ink-soft">{item.why}</div>
              </div>
              {lastXp > 0 && <div className="font-display font-extrabold text-gold">{tr('+{0} XP', lastXp)}</div>}
            </div>
            <Button block size="lg" className="mt-4" variant={checked ? 'good' : 'danger'} onClick={next} autoFocus>
              {pos + 1 >= queue.length ? tr('See results') : tr('Continue')}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
