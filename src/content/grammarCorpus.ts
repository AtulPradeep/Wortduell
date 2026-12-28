// Grammar exercises built from real sentences (Tatoeba, CC BY 2.0 FR) by
// scripts/build-grammar-corpus.mjs. One file per level in public/grammar/, loaded
// when that level is opened and kept by the service worker for offline use.
import type { GrammarExercise, GrammarTopic } from './grammar'
import type { Level } from '../lib/types'

interface LevelFile {
  topics: string[]
  why: string[]
  /** [topic index, id, prompt, options (answer first), english, why index] */
  items: [number, string, string, string[], string, number][]
}

const cache = new Map<string, Promise<GrammarExercise[]>>()

export function loadGrammarLevel(level: Level): Promise<GrammarExercise[]> {
  let p = cache.get(level)
  if (!p) {
    p = fetch(`/grammar/${level}.json`)
      .then((r) => {
        if (!r.ok) throw new Error(`grammar ${level}: ${r.status}`)
        return r.json() as Promise<LevelFile>
      })
      .then((f) =>
        f.items.map(([ti, id, prompt, options, english, wi]) => ({
          id: `tb:${f.topics[ti]}:${id}`,
          level,
          topic: f.topics[ti] as GrammarTopic,
          prompt,
          options,
          answer: options[0],
          explanation: f.why[wi] ?? '',
          english,
        })),
      )
      .catch((e: unknown) => {
        cache.delete(level) // try again next time (e.g. offline)
        throw e
      })
    cache.set(level, p)
  }
  return p
}
