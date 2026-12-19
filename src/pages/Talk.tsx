import { tr } from '../lib/i18n'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Eye, Lightbulb, Mic, MicOff, RotateCcw, Snail, Volume2 } from 'lucide-react'
import clsx from 'clsx'
import { ROLE_PLAYS, TALK_QUESTIONS, type RolePlay } from '../content/talk'
import { api } from '../lib/api'
import { freshFirst, markSeen } from '../lib/recent'
import { hasSpeechConsent, listenOnce, recognitionSupported, setSpeechConsent } from '../lib/speech'
import { speak, ttsSupported } from '../lib/tts'
import { haptic } from '../lib/haptics'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import { PageHeader } from '../components/ui/PageHeader'
import { Segmented } from '../components/ui/Segmented'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Confetti } from '../components/ui/Confetti'
import type { Level } from '../lib/types'

// Free speaking to build confidence. Nothing is graded: every word you say counts.

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
type TLevel = (typeof LEVELS)[number]
const WORDS_KEY = 'wd-talk-words'

const TIPS = [
  tr('Mistakes are proof you are trying. Native speakers understand far more than you think.'),
  tr('Speak slowly. Slow and clear beats fast and stressed.'),
  tr('Stuck? Say it more simply. „Das Ding für …“ works too!'),
  tr('Fillers buy time like a native: „Also …“, „Na ja …“, „Moment mal …“'),
  tr('Say it out loud even if no one is listening. Your mouth needs the practice, not just your head.'),
  tr('Two short sentences are better than one long, perfect one you never say.'),
]

function defaultLevel(l?: Level): TLevel {
  if (!l) return 'A1'
  return l === 'C2' ? 'C1' : (l as TLevel)
}
const countWords = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
function totalWords() {
  return Number(localStorage.getItem(WORDS_KEY) ?? 0)
}
function addWords(n: number) {
  try {
    localStorage.setItem(WORDS_KEY, String(totalWords() + n))
  } catch {
    /* storage unavailable */
  }
}
function logSpeaking() {
  api
    .logActivity('speaking', true)
    .then((xp) => xp > 0 && toast({ title: tr('+{0} XP', xp), body: tr('Speaking practice'), tone: 'xp' }))
    .catch(() => {})
}

/** Microphone button + consent; reports each recognised utterance. */
function useMic(onText: (t: string) => void) {
  const [consent, setConsent] = useState(hasSpeechConsent)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const stop = useRef<() => void>(() => {})
  useEffect(() => () => stop.current(), [])
  const toggle = () => {
    if (listening) {
      stop.current()
      setListening(false)
      return
    }
    haptic('tap')
    setInterim('')
    setListening(true)
    stop.current = listenOnce({
      onInterim: setInterim,
      onResult: (alts) => {
        setInterim('')
        if (alts[0]) onText(alts[0])
      },
      onError: (msg) => {
        toast({ title: tr('Microphone'), body: msg, tone: 'error' })
        setListening(false)
      },
      onEnd: () => setListening(false),
    })
  }
  const allow = () => {
    setSpeechConsent(true)
    setConsent(true)
  }
  return { can: recognitionSupported() && consent, askConsent: recognitionSupported() && !consent, allow, listening, interim, toggle }
}

function MicButton({ mic, size = 'lg' }: { mic: ReturnType<typeof useMic>; size?: 'lg' | 'sm' }) {
  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      onClick={mic.toggle}
      aria-label={mic.listening ? tr('Stop recording') : tr('Start recording')}
      className={clsx('relative grid shrink-0 place-items-center rounded-full text-white shadow-pop', size === 'lg' ? 'size-20' : 'size-14', mic.listening ? 'bg-bad' : 'brand-gradient')}
    >
      {mic.listening && <motion.span className="absolute inset-0 rounded-full bg-bad" animate={{ scale: [1, 1.35], opacity: [0.5, 0] }} transition={{ repeat: Infinity, duration: 1.1 }} />}
      {mic.listening ? <MicOff className="relative size-8" /> : <Mic className={size === 'lg' ? 'size-8' : 'size-6'} />}
    </motion.button>
  )
}

function ConsentCard({ onAllow }: { onAllow: () => void }) {
  return (
    <Card className="mt-4">
      <div className="font-extrabold">{tr('Use speech recognition?')}</div>
      <p className="mt-1 text-sm font-semibold text-ink-soft">{tr('Your browser may send the recording to its provider (for example Google or Apple) to recognise it. We do not store recordings. You can turn this off in Settings.')}</p>
      <Button className="mt-4" block onClick={onAllow}>{tr('Allow')}</Button>
      <p className="mt-2 text-center text-xs font-semibold text-ink-faint">{tr('You can also practise without it: just speak out loud.')}</p>
    </Card>
  )
}

export default function Talk() {
  const prefs = useAuth((s) => s.prefs)
  const [mode, setMode] = useState<'ask' | 'role'>('ask')
  const [level, setLevel] = useState<TLevel>(defaultLevel(prefs?.learning_level))
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)])
  return (
    <div>
      <PageHeader title={tr('Talk time')} subtitle={tr('Speak freely — no wrong answers')} back="/learn" />
      <div className="mb-3 flex items-start gap-2 rounded-2xl bg-gold-soft px-4 py-3 text-sm font-bold text-flame">
        <span>💡</span>
        <span>{tip}</span>
      </div>
      <Segmented value={mode} onChange={setMode} options={[{ value: 'ask', label: tr('🙋 Ask me') }, { value: 'role', label: tr('🎭 Role-play') }]} />
      <Segmented className="mt-2" value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l, label: l }))} />
      {mode === 'ask' ? <AskMe key={level} level={level} /> : <RolePlays key={level} level={level} />}
    </div>
  )
}

// ------------------------------------------------------------------ Ask me
function AskMe({ level }: { level: TLevel }) {
  // questions of this level first, then easier ones for a confidence boost
  const queue = useMemo(() => {
    const idx = LEVELS.indexOf(level)
    const own = freshFirst(TALK_QUESTIONS.filter((q) => q.level === level), 'talk-q')
    const easier = freshFirst(TALK_QUESTIONS.filter((q) => LEVELS.indexOf(q.level as TLevel) < idx), 'talk-q')
    return [...own, ...easier]
  }, [level])
  const [n, setN] = useState(0)
  const [said, setSaid] = useState<string[]>([])
  const [showStarters, setShowStarters] = useState(false)
  const [showExample, setShowExample] = useState(false)
  const [selfDone, setSelfDone] = useState(false)
  const [total, setTotal] = useState(totalWords)
  const logged = useRef(false)
  const q = queue[n % queue.length]
  const words = said.reduce((a, s) => a + countWords(s), 0)

  const mic = useMic((t) => {
    setSaid((s) => [...s, t])
    const w = countWords(t)
    addWords(w)
    setTotal(totalWords())
    haptic('success')
    if (!logged.current && words + w >= 3) {
      logged.current = true
      logSpeaking()
    }
  })

  useEffect(() => {
    if (!q) return
    markSeen('talk-q', q.id)
    speak(q.de)
  }, [q])

  const next = () => {
    setSaid([])
    setShowStarters(false)
    setShowExample(false)
    setSelfDone(false)
    logged.current = false
    setN((x) => x + 1)
  }

  if (!q) return null
  const cheer = words >= 25 ? tr('Wow, a real little speech! 🏆') : words >= 12 ? tr('Super! You are really talking now 💪') : words >= 3 ? tr('Good start! Can you add one more sentence?') : ''

  return (
    <div className="mt-4">
      <motion.div key={q.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
        <Card>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand">{tr('Answer out loud')}</div>
              <p className="mt-1 font-display text-2xl font-extrabold leading-snug">{q.de}</p>
              <p className="mt-1 font-semibold text-ink-soft">{q.en}</p>
            </div>
            {ttsSupported() && (
              <button aria-label={tr('Listen')} onClick={() => speak(q.de)} className="grid size-10 shrink-0 place-items-center rounded-full bg-sunken">
                <Volume2 className="size-5" />
              </button>
            )}
          </div>
          <div className="mt-4">
            {showStarters ? (
              <div className="flex flex-wrap gap-2">
                {q.starters.map((s) => (
                  <button key={s} onClick={() => speak(s.replace(/…/g, ''))} className="rounded-full bg-brand-soft px-3 py-1.5 text-sm font-bold text-brand">
                    {s}
                  </button>
                ))}
              </div>
            ) : (
              <Button variant="secondary" size="sm" icon={<Lightbulb className="size-4" />} onClick={() => setShowStarters(true)}>{tr('Help me start')}</Button>
            )}
          </div>
        </Card>
      </motion.div>

      {mic.askConsent ? (
        <ConsentCard onAllow={mic.allow} />
      ) : mic.can ? (
        <div className="mt-6 flex flex-col items-center">
          <MicButton mic={mic} />
          <div className="mt-3 min-h-6 text-center font-bold text-ink-soft">
            {mic.listening ? mic.interim || tr('Listening… take your time') : said.length ? tr('Tap again to keep talking') : tr('Tap and answer in German')}
          </div>
          {said.length > 0 && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-2 w-full rounded-2xl bg-good-soft p-4">
              <div className="flex items-center justify-between">
                <span className="font-display text-lg font-extrabold text-good">{tr('{0} words spoken', words)}</span>
                <span className="text-2xl">🗣️</span>
              </div>
              <div className="mt-1 text-sm font-semibold text-ink">„{said.join(' ')}“</div>
              {cheer && <div className="mt-2 text-sm font-extrabold text-good">{cheer}</div>}
            </motion.div>
          )}
        </div>
      ) : (
        <Card className="mt-6">
          <p className="text-sm font-semibold text-ink-soft">{tr('Answer out loud in German, then tap the button. Nobody is listening — that is the point!')}</p>
          {selfDone ? (
            <div className="mt-3 rounded-2xl bg-good-soft p-3 font-bold text-good">{tr('Stark! Every answer makes the next one easier.')}</div>
          ) : (
            <Button className="mt-3" block variant="good" onClick={() => { setSelfDone(true); logSpeaking() }}>{tr('I answered out loud')}</Button>
          )}
        </Card>
      )}

      <div className="mt-5">
        {showExample ? (
          <Card className="bg-sunken">
            <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr('One possible answer')}</div>
            <p className="mt-1 font-bold">{q.example}</p>
            {ttsSupported() && (
              <div className="mt-3 flex gap-2">
                <Button variant="secondary" size="sm" icon={<Volume2 className="size-4" />} onClick={() => speak(q.example)}>{tr('Listen')}</Button>
                <Button variant="secondary" size="sm" icon={<Snail className="size-4" />} onClick={() => speak(q.example, { rate: 0.6 })}>{tr('Slowly')}</Button>
              </div>
            )}
            <p className="mt-2 text-xs font-semibold text-ink-faint">{tr('Repeat it, then change it to fit your own life.')}</p>
          </Card>
        ) : (
          <Button variant="ghost" block icon={<Eye className="size-4" />} onClick={() => setShowExample(true)}>{tr('Show an example answer')}</Button>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between">
        <span className="text-sm font-bold text-ink-faint">{tr('{0} German words spoken in total', total)}</span>
        <Button variant="secondary" icon={<ChevronRight className="size-5" />} onClick={next}>{tr('Next question')}</Button>
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ Role-play
function RolePlays({ level }: { level: TLevel }) {
  const [scene, setScene] = useState<RolePlay | null>(null)
  const idx = LEVELS.indexOf(level)
  const list = ROLE_PLAYS.filter((r) => LEVELS.indexOf(r.level as TLevel) <= idx).sort((a, b) => LEVELS.indexOf(b.level as TLevel) - LEVELS.indexOf(a.level as TLevel))
  if (scene) return <Scene key={scene.id} scene={scene} onExit={() => setScene(null)} />
  return (
    <div className="mt-4 space-y-3">
      <p className="px-1 text-sm font-semibold text-ink-soft">{tr('The app plays the other person. You answer out loud — use your own words or ask for help.')}</p>
      {list.map((r) => (
        <button key={r.id} onClick={() => setScene(r)} className="block w-full text-left">
          <Card className="flex items-center gap-4">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sunken text-2xl">{r.icon}</div>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">{tr(r.title)}</div>
              <div className="truncate text-sm font-semibold text-ink-soft">{tr(r.situation)}</div>
            </div>
            <span className="text-xs font-extrabold text-ink-faint">{r.level}</span>
          </Card>
        </button>
      ))}
    </div>
  )
}

interface Line {
  who: 'them' | 'you'
  text: string
  en?: string
}

function Scene({ scene, onExit }: { scene: RolePlay; onExit: () => void }) {
  const [turn, setTurn] = useState(0)
  const [answers, setAnswers] = useState<string[]>([])
  const [help, setHelp] = useState(false)
  const [showEn, setShowEn] = useState(true)
  const [spoken, setSpoken] = useState(0)
  const bottom = useRef<HTMLDivElement>(null)
  const done = turn >= scene.turns.length
  const cur = scene.turns[turn]

  // the other person's line of each turn reached so far, followed by your answer
  const lines: Line[] = scene.turns.slice(0, turn + 1).flatMap((t, i) => [
    { who: 'them' as const, text: t.them, en: t.themEn },
    ...(answers[i] !== undefined ? [{ who: 'you' as const, text: answers[i] }] : []),
  ])

  // the other person speaks at the start of each turn
  useEffect(() => {
    if (cur) speak(cur.them)
  }, [cur])

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [turn, answers.length, help])

  useEffect(() => {
    if (done) logSpeaking()
  }, [done])

  const answer = (text: string) => {
    const w = countWords(text)
    addWords(w)
    setSpoken((s) => s + w)
    setAnswers((a) => [...a, text])
    setHelp(false)
    haptic('success')
    window.setTimeout(() => setTurn((t) => t + 1), 700)
  }
  const mic = useMic(answer)

  const restart = () => {
    setAnswers([])
    setTurn(0)
    setHelp(false)
    setSpoken(0)
  }

  return (
    <div className="mt-4">
      {done && <Confetti count={60} />}
      <div className="flex items-center justify-between px-1">
        <button onClick={onExit} className="text-sm font-extrabold text-brand">{tr('← All scenes')}</button>
        <label className="flex items-center gap-2 text-sm font-bold text-ink-soft">
          <input type="checkbox" checked={showEn} onChange={(e) => setShowEn(e.target.checked)} />
          {tr('Show English')}
        </label>
      </div>
      <Card className="mt-3 bg-sunken py-3 text-center">
        <span className="text-xl">{scene.icon}</span> <span className="font-extrabold">{tr(scene.title)}</span>
        <div className="text-sm font-semibold text-ink-soft">{tr(scene.situation)}</div>
      </Card>

      <div className="mt-4 space-y-3">
        <AnimatePresence initial={false}>
          {lines.map((l, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className={clsx('flex', l.who === 'you' ? 'justify-end' : 'justify-start')}>
              <div className={clsx('max-w-[85%] rounded-3xl px-4 py-3', l.who === 'you' ? 'rounded-br-md bg-brand text-white' : 'rounded-bl-md bg-elev ring-1 ring-line')}>
                <div className="flex items-start gap-2">
                  <span className="font-bold">{l.text}</span>
                  {l.who === 'them' && ttsSupported() && (
                    <button aria-label={tr('Listen')} onClick={() => speak(l.text)} className="mt-0.5 shrink-0 text-ink-faint">
                      <Volume2 className="size-4" />
                    </button>
                  )}
                </div>
                {l.en && showEn && <div className="mt-0.5 text-sm font-semibold text-ink-soft">{l.en}</div>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {!done && cur && (
        <div className="mt-5">
          {help && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mb-4 rounded-2xl bg-brand-soft p-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-brand">{tr('You could say')}</div>
              <div className="mt-1 font-bold text-ink">{cur.you}</div>
              {showEn && <div className="text-sm font-semibold text-ink-soft">{cur.youEn}</div>}
              {ttsSupported() && (
                <div className="mt-3 flex gap-2">
                  <Button variant="secondary" size="sm" icon={<Volume2 className="size-4" />} onClick={() => speak(cur.you)}>{tr('Listen')}</Button>
                  <Button variant="secondary" size="sm" icon={<Snail className="size-4" />} onClick={() => speak(cur.you, { rate: 0.6 })}>{tr('Slowly')}</Button>
                </div>
              )}
            </motion.div>
          )}
          {mic.askConsent ? (
            <ConsentCard onAllow={mic.allow} />
          ) : (
            <div className="flex items-center justify-center gap-4">
              {!help && <Button variant="secondary" size="sm" icon={<Lightbulb className="size-4" />} onClick={() => setHelp(true)}>{tr('Help')}</Button>}
              {mic.can ? (
                <MicButton mic={mic} size="sm" />
              ) : (
                <Button variant="good" onClick={() => answer(cur.you)}>{tr('I said my answer')}</Button>
              )}
            </div>
          )}
          {mic.can && <div className="mt-2 min-h-6 text-center text-sm font-bold text-ink-soft">{mic.listening ? mic.interim || tr('Listening…') : tr('Your turn — answer out loud')}</div>}
        </div>
      )}

      {done && (
        <Card className="mt-6 text-center">
          <div className="text-5xl">🎭</div>
          <div className="mt-2 font-display text-xl font-extrabold">{tr('Scene complete!')}</div>
          {spoken > 0 && <div className="font-bold text-ink-soft">{tr('{0} words spoken', spoken)}</div>}
          <p className="mt-2 text-sm font-semibold text-ink-soft">{tr('Try it again without English, or with different answers. The more you repeat a situation, the calmer you will be in real life.')}</p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Button variant="secondary" icon={<RotateCcw className="size-4" />} onClick={() => { setShowEn(false); restart() }}>{tr('Again')}</Button>
            <Button onClick={onExit}>{tr('New scene')}</Button>
          </div>
        </Card>
      )}
      <div ref={bottom} />
    </div>
  )
}
