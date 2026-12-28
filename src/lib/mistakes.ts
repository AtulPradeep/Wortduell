// "My mistakes": every question answered wrong anywhere in the app, kept on this device (and synced to the account)
// until the player removes it. The same question again only updates the entry.
import { useSyncExternalStore } from 'react'
import { tr, trServer } from './i18n'
import type { Question } from './types'
import { markDirty, markRemoved, unmarkRemoved, SYNCED_EVENT } from './cloudSync'

export type MistakeSource = 'academy' | 'grammar' | 'sentence' | 'practice' | 'duel' | 'challenge'

export interface Mistake {
  id: string
  source: MistakeSource
  question: string
  /** extra context, e.g. "B1 · Relativsätze" or the instruction */
  context?: string
  /** answer choices, shown for "which sentence is correct" style questions */
  options?: string[]
  given: string
  correct: string
  why?: string
  /** text to read aloud (defaults to the correct answer) */
  tts?: string
  at: string
  count: number
}

export const SOURCE_LABEL: Record<MistakeSource, { label: string; icon: string }> = {
  academy: { label: 'Grammar Academy', icon: '🎓' },
  grammar: { label: 'Grammar', icon: '🧠' },
  sentence: { label: 'Sentence builder', icon: '🧩' },
  practice: { label: 'Word practice', icon: '🃏' },
  duel: { label: 'Daily duel', icon: '⚔️' },
  challenge: { label: 'Challenges', icon: '🎯' },
}

const KEY = 'wd-mistakes-v1'
const MAX = 500
const listeners = new Set<() => void>()
let cache: Mistake[] | null = null

function load(): Mistake[] {
  if (cache) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Mistake[]
  } catch {
    cache = []
  }
  return cache
}
function save(list: Mistake[]) {
  cache = list
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* storage unavailable: kept for this session only */
  }
  markDirty('mistakes')
  listeners.forEach((l) => l())
}

// another device's mistakes arrived
if (typeof window !== 'undefined') {
  window.addEventListener(SYNCED_EVENT, () => {
    cache = null
    listeners.forEach((l) => l())
  })
}

function keyFor(source: MistakeSource, question: string, correct: string) {
  let h = 0
  for (const ch of `${source}|${question}|${correct}`) h = (h * 31 + ch.charCodeAt(0)) | 0
  return `${source}-${(h >>> 0).toString(36)}`
}

/** Saves a wrong answer. Never throws: saving mistakes must not break a quiz. */
export function saveMistake(m: Omit<Mistake, 'id' | 'at' | 'count'>) {
  try {
    if (!m.question.trim() || !m.correct.trim()) return
    const id = keyFor(m.source, m.question, m.correct)
    const list = load()
    const old = list.find((x) => x.id === id)
    const entry: Mistake = { ...m, id, at: new Date().toISOString(), count: (old?.count ?? 0) + 1 }
    save([entry, ...list.filter((x) => x.id !== id)].slice(0, MAX))
  } catch {
    /* ignore */
  }
}

export function removeMistake(id: string) {
  markRemoved('mistakes', [id])
  save(load().filter((x) => x.id !== id))
}
export function restoreMistake(m: Mistake) {
  unmarkRemoved('mistakes', [m.id])
  save([m, ...load().filter((x) => x.id !== m.id)].sort((a, b) => b.at.localeCompare(a.at)))
}
export function clearMistakes(source?: MistakeSource) {
  markRemoved('mistakes', load().filter((x) => !source || x.source === source).map((x) => x.id))
  save(source ? load().filter((x) => x.source !== source) : [])
}

function subscribe(l: () => void) {
  listeners.add(l)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null
      l()
    }
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(l)
    window.removeEventListener('storage', onStorage)
  }
}

export function useMistakes(): Mistake[] {
  return useSyncExternalStore(subscribe, load, load)
}

/** For quiz questions of the duel, challenges and word practice. */
export function saveQuestionMistake(source: MistakeSource, q: Question, given: string, correct: string, why?: string | null) {
  const p = q.payload
  const tf = q.qtype === 'true_false'
  saveMistake({
    source,
    question: p.prompt || (q.qtype === 'listening' && p.tts ? `🔊 ${p.tts}` : '') || trServer(p.instruction),
    context: p.prompt || q.qtype === 'listening' ? trServer(p.instruction) : undefined,
    given: tf ? tr(given) : given,
    correct: tf ? tr(correct) : correct,
    why: why ?? undefined,
    tts: q.qtype === 'listening' ? p.tts : undefined,
  })
}
