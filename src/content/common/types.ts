import type { Level, WordType } from '../../lib/types'

/** Built-in learning word (never stored in the database, never used in duels or scores). */
export interface CommonWord {
  de: string // dictionary form without article, e.g. "Hund", "gehen", "schnell"
  en: string // concise English meaning(s)
  type: WordType
  art?: 'der' | 'die' | 'das' // nouns only
  pl?: string // plural without article; omit if none/uncountable
  exDe: string // short natural German example sentence
  exEn: string // English translation of the example
  level: Level
  cat: CommonCategory
}

export const COMMON_CATEGORIES = [
  'people', 'body', 'home', 'clothing', 'food', 'shopping', 'city', 'travel', 'nature', 'animals',
  'work', 'school', 'tech', 'time', 'abstract', 'feelings', 'leisure', 'verbs', 'adjectives', 'adverbs',
  'function words', 'phrases', 'numbers', 'more nouns',
] as const
export type CommonCategory = (typeof COMMON_CATEGORIES)[number]
