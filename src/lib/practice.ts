// Client-side practice quizzes (rematches, German-only mode). These never touch
// official scores, streaks or XP — the official duel is generated and graded server-side.
import type { Question, QType, Vocab } from './types'
import { normalize, shuffle, withArticle } from './text'

export interface PracticeQuestion {
  question: Question
  answer: string
  explanation: string
}

function distractors(pool: Vocab[], exclude: Vocab, pick: (v: Vocab) => string, n = 3) {
  const correct = pick(exclude).toLowerCase()
  const same = shuffle(pool.filter((v) => v.id !== exclude.id && v.word_type === exclude.word_type))
  const rest = shuffle(pool.filter((v) => v.id !== exclude.id && v.word_type !== exclude.word_type))
  const out: string[] = []
  for (const v of [...same, ...rest]) {
    const s = pick(v)
    if (s.toLowerCase() !== correct && !out.some((o) => o.toLowerCase() === s.toLowerCase())) out.push(s)
    if (out.length >= n) break
  }
  return out
}

// No der/die/das questions in the duel: articles are practised in Learn, not here.
const ORDER: QType[] = ['de_en', 'en_de', 'fill_blank', 'listening', 'sentence_order', 'typing']

export function buildPracticeQuiz(vocab: Vocab[], length = 10, opts: { germanOnly?: boolean } = {}): PracticeQuestion[] {
  const pool = shuffle(vocab)
  const used = new Set<string>()
  const out: PracticeQuestion[] = []
  // German-only mode skips English prompts/answers
  const types = opts.germanOnly ? (['fill_blank', 'listening', 'sentence_order'] as QType[]) : ORDER

  for (let i = 0; i < length; i++) {
    let qtype = types[i % types.length]
    const fits = (v: Vocab) => {
      if (used.has(v.id)) return false
      if (qtype === 'article') return !!v.article
      if (qtype === 'fill_blank') return !!v.example_de && v.example_de.toLowerCase().includes(v.german.toLowerCase())
      if (qtype === 'sentence_order') {
        const n = v.example_de?.trim().split(/\s+/).length ?? 0
        return n >= 3 && n <= 10
      }
      return true
    }
    let w = pool.find(fits)
    if (!w) {
      qtype = opts.germanOnly ? 'listening' : 'de_en'
      w = pool.find((v) => !used.has(v.id))
    }
    if (!w) break
    used.add(w.id)
    const full = withArticle(w)
    const id = `practice-${i}-${w.id}`
    const explanation = `${full} = ${w.english}${w.plural ? ` · Plural: ${w.plural}` : ''}`
    let q: PracticeQuestion
    switch (qtype) {
      case 'de_en':
        q = { answer: w.english, explanation, question: { id, position: i, qtype, payload: { prompt: full, tts: full, instruction: 'What does this mean?', options: shuffle([w.english, ...distractors(vocab, w, (v) => v.english)]) } } }
        break
      case 'en_de':
        q = { answer: full, explanation, question: { id, position: i, qtype, payload: { prompt: w.english, instruction: 'Choose the German word', options: shuffle([full, ...distractors(vocab, w, withArticle)]) } } }
        break
      case 'article':
        q = { answer: w.article!, explanation, question: { id, position: i, qtype, payload: { prompt: w.german, hint: opts.germanOnly ? undefined : w.english, instruction: 'Which article?', options: ['der', 'die', 'das'] } } }
        break
      case 'fill_blank': {
        const re = new RegExp(w.german.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
        q = { answer: w.german, explanation: w.example_de!, question: { id, position: i, qtype, payload: { prompt: w.example_de!.replace(re, '_____'), hint: opts.germanOnly ? undefined : w.example_en ?? undefined, instruction: 'Fill in the missing word', options: shuffle([w.german, ...distractors(vocab, w, (v) => v.german)]) } } }
        break
      }
      case 'listening':
        q = { answer: full, explanation, question: { id, position: i, qtype, payload: { tts: full, instruction: 'Listen and pick the word you hear', options: shuffle([full, ...distractors(vocab, w, withArticle)]) } } }
        break
      case 'sentence_order': {
        const sentence = w.example_de!.trim().replace(/\s+/g, ' ')
        q = { answer: sentence, explanation: sentence, question: { id, position: i, qtype, payload: { prompt: opts.germanOnly ? '🇩🇪 ' + '…' : w.example_en ?? '', instruction: 'Build the German sentence', tokens: shuffle(sentence.split(' ')) } } }
        break
      }
      default:
        q = { answer: w.german, explanation, question: { id, position: i, qtype: 'typing', payload: { prompt: w.english, instruction: 'Type the German word (no article needed)', hint: w.word_type } } }
    }
    out.push(q)
  }
  return out
}

export function checkPracticeAnswer(q: PracticeQuestion, given: string) {
  if (q.question.qtype === 'typing') {
    // the article never matters when typing (also for words saved as e.g. "die Fußball")
    const bare = (s: string) => normalize(s).replace(/^(der|die|das) /, '')
    return bare(given) === bare(q.answer)
  }
  if (q.question.qtype === 'sentence_order') return normalize(given) === normalize(q.answer)
  return given === q.answer
}
