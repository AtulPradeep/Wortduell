import { tr } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { ChevronRight, Mic, MicOff, Snail, ThumbsDown, ThumbsUp, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { SPEAKING, wordBankSentences } from '../content/speaking'
import { freshFirst, markSeen } from '../lib/recent'
import { api } from '../lib/api'
import { hasSpeechConsent, listenOnce, recognitionSupported, setSpeechConsent } from '../lib/speech'
import { normalize, similarity } from '../lib/text'
import { speak, ttsSupported } from '../lib/tts'
import { haptic } from '../lib/haptics'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import { PageHeader } from '../components/ui/PageHeader'
import { Segmented } from '../components/ui/Segmented'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { EmptyState } from '../components/ui/States'
import type { Level } from '../lib/types'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
type SLevel = (typeof LEVELS)[number]

function defaultLevel(l?: Level): SLevel {
  if (!l) return 'A1'
  return l === 'C2' ? 'C1' : (l as SLevel)
}

interface Attempt {
  transcript: string
  score: number
}

export default function Speaking() {
  const prefs = useAuth((s) => s.prefs)
  const [level, setLevel] = useState<SLevel>(defaultLevel(prefs?.learning_level))
  // hand-written sentences plus word-bank examples; unseen ones first, so the
  // same sentence doesn't come back every day
  const items = useMemo(() => freshFirst([...SPEAKING.filter((s) => s.level === level), ...wordBankSentences(level)], 'speaking'), [level])
  const [i, setI] = useState(0)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [selfRated, setSelfRated] = useState<boolean | null>(null)
  const [sessionCount, setSessionCount] = useState(0)
  const stopRef = useRef<() => void>(() => {})
  const [consent, setConsent] = useState(hasSpeechConsent)
  const [declined, setDeclined] = useState(false)
  const canRecognise = recognitionSupported() && consent

  const item = items.length ? items[i % items.length] : null

  useEffect(() => {
    setI(0)
  }, [level])

  const itemId = item?.id
  useEffect(() => {
    if (itemId) markSeen('speaking', itemId)
    setAttempt(null)
    setInterim('')
    setSelfRated(null)
    return () => stopRef.current()
  }, [itemId])

  const log = (ok: boolean) => {
    setSessionCount((n) => n + 1)
    api
      .logActivity('speaking', ok)
      .then((xp) => xp > 0 && toast({ title: tr('+{0} XP', xp), body: tr('Speaking practice'), tone: 'xp' }))
      .catch(() => {})
  }

  const record = () => {
    if (!item) return
    if (listening) {
      stopRef.current()
      setListening(false)
      return
    }
    haptic('tap')
    setAttempt(null)
    setInterim('')
    setListening(true)
    stopRef.current = listenOnce({
      onInterim: setInterim,
      onResult: (alts) => {
        // pick the alternative closest to the target sentence
        const best = alts.map((t) => ({ t, s: similarity(t, item.german) })).sort((a, b) => b.s - a.s)[0]
        setAttempt({ transcript: best.t, score: best.s })
        haptic(best.s >= 0.8 ? 'success' : best.s >= 0.5 ? 'tap' : 'error')
        log(best.s >= 0.6)
      },
      onError: (msg) => {
        toast({ title: tr('Microphone'), body: msg, tone: 'error' })
        setListening(false)
      },
      onEnd: () => setListening(false),
    })
  }

  const rate = (ok: boolean) => {
    setSelfRated(ok)
    haptic(ok ? 'success' : 'tap')
    log(ok)
  }

  const next = () => setI((n) => n + 1)

  // word-level highlighting of the target sentence
  const wordMarks = useMemo(() => {
    if (!item || !attempt) return null
    const said = new Map<string, number>()
    normalize(attempt.transcript)
      .split(' ')
      .filter(Boolean)
      .forEach((w) => said.set(w, (said.get(w) ?? 0) + 1))
    return item.german.split(/\s+/).map((w) => {
      const n = normalize(w)
      const left = said.get(n) ?? 0
      if (left > 0) said.set(n, left - 1)
      return { w, hit: left > 0 }
    })
  }, [item, attempt])

  const verdict = attempt
    ? attempt.score >= 0.8
      ? { text: tr('Ausgezeichnet! 🎉'), cls: 'bg-good-soft text-good' }
      : attempt.score >= 0.5
        ? { text: tr('Fast! Almost there 👍'), cls: 'bg-gold-soft text-flame' }
        : { text: tr('Try again — listen first 👂'), cls: 'bg-bad-soft text-bad' }
    : null

  return (
    <div>
      <PageHeader title={tr('Speaking')} subtitle={canRecognise ? tr('Read aloud — we listen in German') : tr('Listen & repeat')} back="/learn" />
      <Segmented value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l }))} />

      {!item ? (
        <EmptyState icon="🎙️" title={tr('No sentences for this level yet')} />
      ) : (
        <>
          <motion.div key={item.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <Card className="mt-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand">{tr('Say this')}</div>
              <p className="mt-2 font-display text-3xl font-extrabold leading-snug">
                {wordMarks
                  ? wordMarks.map((m, k) => (
                      <span key={k} className={clsx('mr-2 inline-block', m.hit ? 'text-good' : 'text-bad underline decoration-wavy decoration-2 underline-offset-4')}>
                        {m.w}
                      </span>
                    ))
                  : item.german}
              </p>
              <p className="mt-2 font-semibold text-ink-soft">{item.english}</p>
              {ttsSupported() && (
                <div className="mt-4 flex gap-2">
                  <Button variant="secondary" size="sm" icon={<Volume2 className="size-4" />} onClick={() => speak(item.german)}>{tr('Listen')}</Button>
                  <Button variant="secondary" size="sm" icon={<Snail className="size-4" />} onClick={() => speak(item.german, { rate: 0.6 })}>{tr('Slowly')}</Button>
                </div>
              )}
            </Card>
          </motion.div>

          {recognitionSupported() && !consent && !declined ? (
            <Card className="mt-6">
              <div className="font-extrabold">{tr('Use speech recognition?')}</div>
              <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('Your browser may send the recording to its provider (for example Google or Apple) to recognise it. We do not store recordings. You can turn this off in Settings.')}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Button onClick={() => { setSpeechConsent(true); setConsent(true) }}>{tr('Allow')}</Button>
                <Button variant="secondary" onClick={() => setDeclined(true)}>{tr('No thanks')}</Button>
              </div>
            </Card>
          ) : canRecognise ? (
            <div className="mt-8 flex flex-col items-center">
              <motion.button
                whileTap={{ scale: 0.92 }}
                onClick={record}
                aria-label={listening ? tr('Stop recording') : tr('Start recording')}
                className={clsx('relative grid size-24 place-items-center rounded-full text-white shadow-pop', listening ? 'bg-bad' : 'brand-gradient')}
              >
                {listening && <motion.span className="absolute inset-0 rounded-full bg-bad" animate={{ scale: [1, 1.35], opacity: [0.5, 0] }} transition={{ repeat: Infinity, duration: 1.1 }} />}
                {listening ? <MicOff className="relative size-10" /> : <Mic className="size-10" />}
              </motion.button>
              <div className="mt-3 min-h-6 text-center font-bold text-ink-soft">{listening ? interim || tr('Listening…') : attempt ? '' : tr('Tap and read the sentence aloud')}</div>
              {attempt && verdict && (
                <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={clsx('mt-2 w-full rounded-2xl p-4', verdict.cls)}>
                  <div className="flex items-center justify-between">
                    <span className="font-display text-lg font-extrabold">{verdict.text}</span>
                    <span className="font-display text-2xl font-extrabold tabular">{Math.round(attempt.score * 100)}%</span>
                  </div>
                  <div className="mt-1 text-sm font-semibold text-ink">{tr('We heard: „{0}“', attempt.transcript)}</div>
                </motion.div>
              )}
            </div>
          ) : (
            <Card className="mt-6">
              <p className="text-sm font-semibold text-ink-soft">{tr('Speech recognition is off or not available in this browser. Listen, repeat the sentence out loud, then rate yourself honestly.')}</p>
              {selfRated === null ? (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Button variant="good" icon={<ThumbsUp className="size-5" />} onClick={() => rate(true)}>{tr('I said it right')}</Button>
                  <Button variant="secondary" icon={<ThumbsDown className="size-5" />} onClick={() => rate(false)}>{tr('Need practice')}</Button>
                </div>
              ) : (
                <div className={clsx('mt-4 rounded-2xl p-3 font-bold', selfRated ? 'bg-good-soft text-good' : 'bg-gold-soft text-flame')}>
                  {selfRated ? tr('Super! Logged as practised.') : tr('No problem — repeat it a few more times.')}
                </div>
              )}
            </Card>
          )}

          <div className="mt-6 flex items-center justify-between">
            <span className="text-sm font-bold text-ink-faint">{tr('{0} practised this session', sessionCount)}</span>
            <Button variant="secondary" icon={<ChevronRight className="size-5" />} onClick={next}>{tr('Next sentence')}</Button>
          </div>
        </>
      )}
    </div>
  )
}
