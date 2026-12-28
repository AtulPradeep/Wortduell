import { tr, trServer } from '../../lib/i18n'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Check, Delete, Volume2, X } from 'lucide-react'
import clsx from 'clsx'
import type { Question } from '../../lib/types'
import { fitText } from '../../lib/fitText'
import { readAloudOn, speak } from '../../lib/tts'
import { recordAnswer } from '../../lib/learnStats'
import { articleColor } from '../../lib/text'
import { GenderWord } from '../ui/GenderWord'
import { Button } from '../ui/Button'
import { Input } from '../ui/Field'
import { optionMeaning } from '../../lib/translate'

export interface Feedback {
  correct: boolean
  correct_answer: string
  explanation?: string | null
  points?: number
  speed_bonus?: number
}

const TYPE_LABEL: Record<Question['qtype'], string> = {
  de_en: tr('German → English'),
  en_de: tr('English → German'),
  article: tr('Der, die oder das?'),
  fill_blank: tr('Fill the gap'),
  listening: tr('Listening'),
  sentence_order: tr('Sentence builder'),
  typing: tr('Type it'),
  choice: tr('Multiple choice'),
  true_false: tr('True or false'),
  fill_typed: tr('Fill the gap'),
  open: tr('Open question'),
}

/** "der Hund" → coloured article (Settings → Article colours); anything else unchanged. */
function tinted(text: string): ReactNode {
  const m = /^(der|die|das) (\S.*)$/.exec(text)
  return m ? <GenderWord article={m[1]} german={m[2]} /> : text
}

/**
 * Renders one quiz question of any type. The parent decides correctness
 * (server for the official duel, locally for practice) and passes `feedback`.
 */
export function QuestionView({ question, feedback, submitting, onAnswer, onContinue, continueLabel = tr('Continue') }: {
  question: Question
  feedback: Feedback | null
  submitting?: boolean
  onAnswer: (answer: string) => void
  onContinue: () => void
  continueLabel?: string
}) {
  const [selected, setSelected] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [picked, setPicked] = useState<number[]>([])
  const p = question.payload
  const tokens = useMemo(() => p.tokens ?? [], [p.tokens])

  useEffect(() => {
    setSelected(null)
    setTyped('')
    setPicked([])
    if (question.qtype === 'listening' && p.tts) {
      const t = setTimeout(() => speak(p.tts!), 350)
      return () => clearTimeout(t)
    }
  }, [question.id, question.qtype, p.tts])

  // each answered question counts once for the Progress page; optionally read the German aloud
  const counted = useRef<string | null>(null)
  useEffect(() => {
    if (!feedback || counted.current === question.id) return
    counted.current = question.id
    recordAnswer(feedback.correct)
    if (!readAloudOn() || question.qtype === 'listening') return
    const german = p.tts ?? (['en_de', 'typing'].includes(question.qtype) ? feedback.correct_answer : null)
    if (german) speak(german)
  }, [feedback, question.id, question.qtype, p.tts])

  const locked = !!feedback || !!submitting
  const choose = (opt: string) => {
    if (locked) return
    setSelected(opt)
    onAnswer(opt)
  }

  const isMc = ['de_en', 'en_de', 'article', 'fill_blank', 'listening', 'choice', 'true_false'].includes(question.qtype)

  // after a wrong answer, show what every option means (German under English options and vice versa)
  const optionLang = question.qtype === 'de_en' ? 'en' : ['en_de', 'listening', 'fill_blank'].includes(question.qtype) ? 'de' : null
  const [meanings, setMeanings] = useState<{ id: string; map: Record<string, string> } | null>(null)
  const wrong = !!feedback && !feedback.correct
  useEffect(() => {
    if (!wrong || !optionLang || !p.options?.length) return
    let live = true
    const opts = p.options
    void Promise.all(opts.map((o) => optionMeaning(o, optionLang).catch(() => null))).then((res) => {
      if (!live) return
      const map: Record<string, string> = {}
      res.forEach((m, k) => {
        if (m && m.toLowerCase() !== opts[k].toLowerCase()) map[opts[k]] = m
      })
      setMeanings({ id: question.id, map })
    })
    return () => {
      live = false
    }
  }, [wrong, optionLang, p.options, question.id])
  const meaningOf = (opt: string) => (wrong && meanings?.id === question.id ? meanings.map[opt] : undefined)
  const isTyped = ['typing', 'fill_typed', 'open'].includes(question.qtype)

  return (
    <div className={clsx('flex min-h-full flex-col', !feedback && 'pb-safe')}>
      <div className="flex-1">
        <div className="mb-1 text-xs font-extrabold uppercase tracking-wider text-brand">{TYPE_LABEL[question.qtype]}</div>
        <h2 className="font-display text-xl font-extrabold text-ink-soft">{trServer(p.instruction)}</h2>

        {/* Prompt */}
        <motion.div key={question.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="my-6">
          {question.qtype === 'listening' ? (
            <div className="flex justify-center">
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={() => p.tts && speak(p.tts)}
                className="grid size-28 place-items-center rounded-[2rem] text-white shadow-pop brand-gradient"
                aria-label={tr('Play audio')}
              >
                <Volume2 className="size-12" />
              </motion.button>
            </div>
          ) : (
            <div className="flex items-start gap-3">
              <p className={clsx('word-fit flex-1 font-display font-extrabold leading-tight', (p.prompt?.length ?? 0) > 40 ? 'text-2xl' : fitText(p.prompt, 'lg'))}>
                {question.qtype === 'fill_blank' || question.qtype === 'fill_typed' ? <FillBlank text={p.prompt ?? ''} answer={feedback?.correct_answer} /> : question.qtype === 'de_en' ? tinted(p.prompt ?? '') : p.prompt}
              </p>
              {p.tts && (
                <button onClick={() => speak(p.tts!)} className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand" aria-label={tr('Listen')}>
                  <Volume2 className="size-6" />
                </button>
              )}
            </div>
          )}
          {p.hint && question.qtype !== 'typing' && <p className="word-fit mt-2 font-semibold text-ink-soft">{p.hint}</p>}
          {question.qtype === 'typing' && p.hint && <p className="mt-2 text-sm font-bold uppercase tracking-wide text-ink-faint">{trServer(p.hint)}</p>}
        </motion.div>

        {/* Answer area */}
        {isMc && (
          <div className={clsx('grid gap-3', question.qtype === 'article' ? 'grid-cols-3' : 'grid-cols-1 sm:grid-cols-2')}>
            {(p.options ?? []).map((opt, i) => {
              const isCorrect = feedback && opt === feedback.correct_answer
              const isWrongPick = feedback && selected === opt && !feedback.correct
              return (
                <motion.button
                  key={opt}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }}
                  whileTap={{ scale: locked ? 1 : 0.97 }}
                  onClick={() => choose(opt)}
                  disabled={locked}
                  className={clsx(
                    'word-fit min-h-14 rounded-2xl border-2 px-4 py-3 text-left font-extrabold transition-colors',
                    question.qtype !== 'article' && (opt.length > 40 ? 'text-base' : 'text-lg'),
                    question.qtype === 'article' && 'text-center text-2xl',
                    isCorrect && 'border-good bg-good-soft text-good',
                    isWrongPick && 'border-bad bg-bad-soft text-bad',
                    !isCorrect && !isWrongPick && selected === opt && 'border-brand bg-brand-soft',
                    !isCorrect && !isWrongPick && selected !== opt && 'border-line bg-elev shadow-[0_3px_0_0_var(--line)]',
                  )}
                >
                  {question.qtype === 'true_false' ? tr(opt) : feedback ? opt : question.qtype === 'article' ? <span className={articleColor[opt]}>{opt}</span> : question.qtype === 'en_de' ? tinted(opt) : opt}
                  {meaningOf(opt) && (
                    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} lang={optionLang === 'en' ? 'de' : 'en'} className="mt-0.5 block text-sm font-semibold opacity-75">
                      = {meaningOf(opt)}
                    </motion.span>
                  )}
                </motion.button>
              )
            })}
          </div>
        )}

        {isTyped && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (typed.trim() && !locked) onAnswer(typed.trim())
            }}
          >
            <Input
              autoFocus
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              lang={question.qtype === 'typing' ? 'de' : undefined}
              placeholder={question.qtype === 'typing' ? tr('Auf Deutsch…') : tr('Your answer…')}
              value={typed}
              disabled={locked}
              onChange={(e) => setTyped(e.target.value)}
              className={clsx('h-14 text-xl', feedback && (feedback.correct ? 'border-good' : 'border-bad'))}
            />
            <div className="mt-3 flex gap-2">
              {['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((c) => (
                <button type="button" key={c} disabled={locked} onClick={() => setTyped((t) => t + c)} className="h-11 flex-1 rounded-xl bg-sunken text-lg font-extrabold active:bg-line">
                  {c}
                </button>
              ))}
            </div>
            {!feedback && (
              <Button type="submit" block size="lg" className="mt-5" disabled={!typed.trim()} loading={submitting}>{tr('Check')}</Button>
            )}
          </form>
        )}

        {question.qtype === 'sentence_order' && (
          <div>
            <div className={clsx('flex min-h-24 flex-wrap content-start gap-2 rounded-2xl border-2 border-dashed p-3', feedback ? (feedback.correct ? 'border-good bg-good-soft' : 'border-bad bg-bad-soft') : 'border-line')}>
              {picked.length === 0 && <span className="self-center font-semibold text-ink-faint">{tr('Tap the words in order…')}</span>}
              {picked.map((idx) => (
                <motion.button layoutId={`tok-${question.id}-${idx}`} key={idx} disabled={locked} onClick={() => setPicked((p) => p.filter((x) => x !== idx))} className="h-11 rounded-xl bg-elev px-3 text-lg font-bold shadow-[0_3px_0_0_var(--line)] ring-1 ring-line">
                  {tokens[idx]}
                </motion.button>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {tokens.map((t, idx) =>
                picked.includes(idx) ? (
                  <span key={idx} className="h-11 rounded-xl bg-sunken px-3 text-lg font-bold text-transparent">{t}</span>
                ) : (
                  <motion.button layoutId={`tok-${question.id}-${idx}`} key={idx} disabled={locked} onClick={() => setPicked((p) => [...p, idx])} className="h-11 rounded-xl bg-elev px-3 text-lg font-bold shadow-[0_3px_0_0_var(--line)] ring-1 ring-line">
                    {t}
                  </motion.button>
                ),
              )}
            </div>
            {!feedback && (
              <div className="mt-5 flex gap-2">
                <Button variant="secondary" size="lg" disabled={!picked.length || locked} onClick={() => setPicked((p) => p.slice(0, -1))} aria-label={tr('Undo')}>
                  <Delete className="size-5" />
                </Button>
                <Button block size="lg" disabled={picked.length !== tokens.length} loading={submitting} onClick={() => onAnswer(picked.map((i) => tokens[i]).join(' '))}>{tr('Check')}</Button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Feedback panel */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className={clsx('sticky bottom-0 -mx-4 mt-6 rounded-t-[2rem] px-5 pb-safe pt-5', feedback.correct ? 'bg-good-soft' : 'bg-bad-soft')}
          >
            <div className="flex items-center gap-3">
              <div className={clsx('grid size-11 place-items-center rounded-full text-white', feedback.correct ? 'bg-good' : 'bg-bad')}>
                {feedback.correct ? <Check className="size-6" strokeWidth={3} /> : <X className="size-6" strokeWidth={3} />}
              </div>
              <div className="min-w-0 flex-1">
                <div className={clsx('font-display text-xl font-extrabold', feedback.correct ? 'text-good' : 'text-bad')}>
                  {feedback.correct ? pickPraise(question.id) : tr('Nicht ganz…')}
                </div>
                {!feedback.correct && <div className="font-bold">{tr('Answer: {0}', question.qtype === 'true_false' ? tr(feedback.correct_answer) : feedback.correct_answer)}</div>}
                {feedback.explanation && <div className="truncate text-sm font-semibold text-ink-soft">{feedback.explanation}</div>}
              </div>
              {feedback.points !== undefined && feedback.correct && (
                <div className="text-right font-display font-extrabold text-gold">
                  +{(feedback.points ?? 0) + (feedback.speed_bonus ?? 0)}
                  {!!feedback.speed_bonus && <div className="text-xs font-bold text-flame">{tr('⚡ speed')}</div>}
                </div>
              )}
            </div>
            <Button block size="lg" variant={feedback.correct ? 'good' : 'danger'} className="mt-4" onClick={onContinue} autoFocus>
              {continueLabel}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function FillBlank({ text, answer }: { text: string; answer?: string }) {
  const parts = text.split('_____')
  return (
    <>
      {parts.map((part, i) => (
        <span key={i}>
          {part}
          {i < parts.length - 1 && (
            <span className={clsx('mx-1 inline-block min-w-16 border-b-4 px-1', answer ? 'border-good text-good' : 'border-brand text-transparent')}>
              {answer ?? '____'}
            </span>
          )}
        </span>
      ))}
    </>
  )
}

const PRAISE = [tr('Richtig!'), tr('Super!'), tr('Genau!'), tr('Toll!'), tr('Sehr gut!'), tr('Perfekt!'), tr('Klasse!')]
function pickPraise(seed: string) {
  let h = 0
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) | 0
  return PRAISE[Math.abs(h) % PRAISE.length]
}
