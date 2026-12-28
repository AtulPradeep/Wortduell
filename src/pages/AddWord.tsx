import { tr } from '../lib/i18n'
import { useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import { motion, AnimatePresence } from 'framer-motion'
import { BookOpen, ChevronDown, Info, Sparkles, Volume2 } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { toast } from '../stores/ui'
import { haptic } from '../lib/haptics'
import { speak } from '../lib/tts'
import { articleColor } from '../lib/text'
import { checkWord, dictionaryEntries, issueFix, issueText, type WordIssue } from '../lib/wordCheck'
import { useDictionary } from '../lib/dictionary'
import { CATEGORIES, LEVELS, WORD_TYPES, type Article, type Level, type WordSuggestion, type WordType } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Ring } from '../components/ui/Progress'
import { Chip } from '../components/ui/Segmented'
import { Confetti } from '../components/ui/Confetti'
import { ErrorState, PageSkeleton } from '../components/ui/States'
import { Input, Label, Select, Textarea } from '../components/ui/Field'

interface Form {
  german: string
  english: string
  word_type: WordType
  article: Article | null
  plural: string
  example_de: string
  example_en: string
  category: string
  level: Level
  pronunciation: string
}

const EMPTY: Form = {
  german: '', english: '', word_type: 'other', article: null, plural: '', example_de: '', example_en: '',
  category: 'everyday', level: 'A1', pronunciation: '',
}

type Field = keyof Form
type Errors = Partial<Record<Field, string>>

const LIMITS: Partial<Record<Field, number>> = { german: 80, english: 160, plural: 80, example_de: 300, example_en: 300, category: 40, pronunciation: 80 }

function validate(f: Form): Errors {
  const e: Errors = {}
  if (!f.german.trim()) e.german = tr('Enter the German word.')
  if (!f.english.trim()) e.english = tr('Enter the English meaning.')
  for (const [k, max] of Object.entries(LIMITS) as [Field, number][]) {
    const v = String(f[k] ?? '')
    if (v.length > max) e[k] = tr('Max {0} characters.', max)
  }
  return e
}

export default function AddWord() {
  const { data: dash, error, loading, reload } = useAsync(() => api.dashboard())
  // the translator can open this page with a word filled in
  const prefill = (useLocation().state as { prefill?: Partial<Form> } | null)?.prefill
  const [form, setForm] = useState<Form>(() => ({ ...EMPTY, ...prefill, plural: prefill?.plural ?? '', example_de: prefill?.example_de ?? '', example_en: prefill?.example_en ?? '' }))
  const [errors, setErrors] = useState<Errors>({})
  const [aiFields, setAiFields] = useState<Set<Field>>(new Set())
  const [typeTouched, setTypeTouched] = useState(false)
  const [suggestion, setSuggestion] = useState<WordSuggestion | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiLoading, setAiLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [quick, setQuick] = useState(true)
  const [celebrate, setCelebrate] = useState(false)
  const [kept, setKept] = useState('') // the entry the user chose to keep despite a dictionary hint
  useDictionary([form.german], true) // loads this letter of the full dictionary for the check and "Fill in"
  const germanRef = useRef<HTMLInputElement>(null)

  if (loading && !dash) return <PageSkeleton />
  if (error || !dash) return <ErrorState message={error ?? 'Could not load.'} onRetry={() => void reload()} />

  const isNounForm = form.word_type === 'noun'
  const issues = checkWord({ german: form.german, word_type: form.word_type, article: isNounForm ? form.article : null, plural: isNounForm ? form.plural : null })
  const checkSig = `${form.german.trim()}|${form.word_type}|${isNounForm ? form.article : ''}|${isNounForm ? form.plural.trim() : ''}`
  const openIssues = kept === checkSig ? [] : issues
  const dictEntry = !form.english.trim() && !issues.length ? dictionaryEntries(form.german).find((e) => e.english) : undefined
  const fixIssue = (i: WordIssue) => {
    haptic('tap')
    if (i.kind === 'article') {
      set('article', i.expected)
    } else if (i.kind === 'plural') {
      set('plural', i.entry.plural ?? '')
      setQuick(false)
    } else {
      setForm((f) => ({
        ...f,
        german: i.entry.german,
        word_type: i.entry.word_type,
        article: i.entry.word_type === 'noun' ? f.article ?? i.entry.article : null,
      }))
      setTypeTouched(true)
      setErrors((e) => ({ ...e, german: undefined }))
    }
  }
  const fillFromDictionary = (e: NonNullable<typeof dictEntry>) => {
    haptic('success')
    const full = e.id.startsWith('d:') // full dictionary: no level or example, many meanings
    setForm((f) => ({
      ...f,
      german: e.german, english: full ? e.english.split('; ').slice(0, 3).join('; ').slice(0, 160) : e.english, word_type: e.word_type, article: e.article, plural: e.plural ?? '',
      example_de: e.example_de ?? f.example_de, example_en: e.example_en ?? f.example_en, level: full ? f.level : e.level,
    }))
    setTypeTouched(true)
    setErrors({})
  }

  const goal = dash.settings.daily_word_goal
  const today = dash.me.words_today
  const done = today >= goal

  const set = <K extends Field>(k: K, v: Form[K]) => {
    if (k === 'word_type') setTypeTouched(true)
    setForm((f) => {
      const next = { ...f, [k]: v }
      // until the user picks a type, guess it from what they type (avoids everything defaulting to "noun")
      if (k === 'german' && !typeTouched && !aiFields.has('word_type')) next.word_type = guessType(String(v))
      return next
    })
    setErrors((e) => ({ ...e, [k]: undefined }))
    setServerError(null)
    // editing an AI field makes it the user's own value
    if (aiFields.has(k)) setAiFields((s) => { const n = new Set(s); n.delete(k); return n })
  }

  const suggest = async () => {
    const word = form.german.trim()
    if (!word) {
      setErrors((e) => ({ ...e, german: tr('Type a word first.') }))
      germanRef.current?.focus()
      return
    }
    setAiError(null)
    setAiLoading(true)
    try {
      const s = await api.suggestWord(word)
      setSuggestion(s)
      const next: Form = {
        german: s.german || word,
        english: s.english,
        word_type: s.word_type,
        article: s.word_type === 'noun' ? s.article : null,
        plural: s.plural ?? '',
        example_de: s.example_de,
        example_en: s.example_en,
        category: s.category?.toLowerCase() || 'everyday',
        level: s.level,
        pronunciation: s.pronunciation ?? '',
      }
      setForm(next)
      setErrors({})
      setAiFields(new Set(Object.keys(next).filter((k) => String(next[k as Field] ?? '') !== '') as Field[]))
      setQuick(false)
      haptic('success')
    } catch (e) {
      setAiError(errorMessage(e))
    } finally {
      setAiLoading(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    // "die Fußball" typed into the word field: the article goes to the article buttons
    const lead = form.german.trim().match(/^(der|die|das)\s+(\S.*)$/i)
    const f: Form = lead ? { ...form, german: lead[2], word_type: 'noun', article: lead[1].toLowerCase() as Article } : form
    if (lead) setForm(f)
    const errs = validate(f)
    const pending = lead ? checkWord({ ...f, plural: f.plural }) : openIssues
    if (!errs.german && pending.length) errs.german = tr('Please check the dictionary hint: tap the fix or “Keep mine”.')
    setErrors(errs)
    if (Object.keys(errs).length) {
      haptic('error')
      if (errs.example_de || errs.example_en || errs.plural || errs.pronunciation || errs.category) setQuick(false)
      return
    }
    setSubmitting(true)
    setServerError(null)
    try {
      await api.addWord({
        german: f.german.trim(),
        english: f.english.trim(),
        word_type: f.word_type,
        article: f.word_type === 'noun' ? f.article : null,
        plural: f.word_type === 'noun' ? f.plural.trim() || null : null,
        example_de: f.example_de.trim() || null,
        example_en: f.example_en.trim() || null,
        category: f.category.trim().toLowerCase() || 'everyday',
        level: f.level,
        pronunciation: f.pronunciation.trim() || null,
        ai_assisted: aiFields.size > 0 || !!suggestion,
      })
      haptic('success')
      const count = today + 1
      if (count >= goal) {
        setCelebrate(true)
        setTimeout(() => setCelebrate(false), 3200)
        toast({ title: tr('🎉 {0}/{1} — daily words complete!', goal, goal), body: tr('+5 XP and +15 XP bonus'), tone: 'xp' })
      } else {
        toast({ title: tr('Added “{0}”', f.german.trim()), body: tr('+5 XP · {0}/{1} today', count, goal), tone: 'xp' })
      }
      setForm((f) => ({ ...EMPTY, word_type: 'other', category: f.category, level: f.level }))
      setTypeTouched(false)
      setKept('')
      setAiFields(new Set())
      setSuggestion(null)
      setAiError(null)
      await reload({ silent: true })
      requestAnimationFrame(() => germanRef.current?.focus())
    } catch (err) {
      const msg = errorMessage(err)
      haptic('error')
      if (/already in your shared vocabulary|duplicate|unique/i.test(msg)) setErrors((x) => ({ ...x, german: msg }))
      else setServerError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const aiHint = (k: Field, conf?: 'high' | 'medium' | 'low') => {
    if (!aiFields.has(k)) return undefined
    const uncertain = conf && conf !== 'high'
    return (
      <span className="flex items-center gap-1">
        {uncertain && <span className="text-flame">{tr('Please double-check')}</span>}
        <span className="rounded-md bg-brand-soft px-1.5 py-0.5 text-[10px] font-extrabold text-brand">{tr('AI')}</span>
      </span>
    )
  }
  const conf = suggestion?.confidence
  const isNoun = form.word_type === 'noun'

  return (
    <div>
      {celebrate && <Confetti />}
      <PageHeader title={tr('Add a word')} back="/vocabulary" subtitle={done ? tr('All done for today') : tr('{0} more to go today', goal - today)} />

      <Card className="mesh flex items-center gap-4">
        <Ring value={today} max={goal} size={72} tone={done ? 'good' : 'brand'}>
          <span className="font-display text-lg font-extrabold tabular">{Math.min(today, goal)}/{goal}</span>
        </Ring>
        <div className="min-w-0">
          <div className="font-display text-lg font-extrabold">{done ? tr('Wunderbar! 🎉') : tr('Today\'s words')}</div>
          <div className="text-sm font-semibold text-ink-soft">
            {done ? tr('Come back tomorrow for five more.') : tr('+5 XP per word, +15 XP bonus at {0}/{1}.', goal, goal)}
          </div>
          {dash.friends.length > 0 && (
            <div className="mt-1 text-sm font-bold text-ink-faint">{tr('👥 {0} of {1} friend{2} done today', dash.friends.filter((f) => f.words_today >= goal).length, dash.friends.length, dash.friends.length === 1 ? '' : 's')}</div>
          )}
        </div>
      </Card>

      {done ? (
        <div className="mt-6 grid gap-3">
          <Link to="/learn/flashcards"><Button block size="lg">{tr('🃏 Practise flashcards')}</Button></Link>
          <Link to="/duel"><Button block size="lg" variant="secondary">{tr('⚔️ Go to today\'s duel')}</Button></Link>
          <Link to="/vocabulary"><Button block variant="ghost">{tr('See all words')}</Button></Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-5 space-y-4">
          {/* German + AI */}
          <div>
            <Label hint={aiHint('german')}>{tr('German word')}</Label>
            <div className="flex gap-2">
              <Input
                ref={germanRef}
                autoFocus
                lang="de"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                maxLength={80}
                placeholder={tr('z. B. Schmetterling')}
                value={form.german}
                invalid={!!errors.german}
                onChange={(e) => set('german', e.target.value)}
                className="h-14 text-xl"
              />
              {form.german.trim() && (
                <button type="button" onClick={() => speak(form.article && isNoun ? `${form.article} ${form.german}` : form.german)} className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand" aria-label={tr('Listen')}>
                  <Volume2 className="size-6" />
                </button>
              )}
            </div>
            <div className="mt-2 flex gap-2">
              {['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'].map((c) => (
                <button type="button" key={c} onClick={() => { set('german', form.german + c); germanRef.current?.focus() }} className="h-10 flex-1 rounded-xl bg-sunken text-lg font-extrabold active:bg-line">
                  {c}
                </button>
              ))}
            </div>
            {errors.german && <p className="mt-1 px-1 text-sm font-bold text-bad">{errors.german}</p>}
            <Button type="button" variant="secondary" block className="mt-3" loading={aiLoading} icon={<Sparkles className="size-5 text-brand" />} onClick={() => void suggest()}>{tr('Suggest with AI')}</Button>
            {aiError && (
              <p className="mt-2 rounded-xl bg-gold-soft px-3 py-2 text-sm font-bold">{tr('{0} You can still fill in the details yourself.', aiError)}</p>
            )}
          </div>

          <AnimatePresence>
            {suggestion?.notes && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex gap-2 rounded-2xl bg-brand-soft p-3 text-sm font-semibold">
                <Info className="mt-0.5 size-4 shrink-0 text-brand" />
                <span>{suggestion.notes}</span>
              </motion.div>
            )}
          </AnimatePresence>
          {suggestion && (
            <p className="px-1 text-xs font-bold text-ink-faint">{tr('AI suggestions can be wrong. Everything below is editable — check the grammar before saving.')}</p>
          )}

          <div>
            <Label hint={aiHint('english', conf?.english)} warn={aiFields.has('english') && conf?.english !== 'high'}>{tr('English meaning')}</Label>
            <Input value={form.english} maxLength={160} invalid={!!errors.english} placeholder="butterfly" enterKeyHint="next" onChange={(e) => set('english', e.target.value)} />
            {errors.english && <p className="mt-1 px-1 text-sm font-bold text-bad">{errors.english}</p>}
          </div>

          <div>
            <Label hint={aiHint('word_type', conf?.word_type)} warn={aiFields.has('word_type') && conf?.word_type !== 'high'}>{tr('Word type')}</Label>
            <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
              {WORD_TYPES.map((t) => (
                <Chip key={t} active={form.word_type === t} onClick={() => set('word_type', t)}>{tr(t)}</Chip>
              ))}
            </div>
          </div>

          {isNoun && (
            <div>
              <Label hint={aiHint('article', conf?.article) ?? tr('optional · tap again to clear')} warn={aiFields.has('article') && conf?.article !== 'high'}>{tr('Article')}</Label>
              <div className="grid grid-cols-3 gap-2">
                {(['der', 'die', 'das'] as Article[]).map((a) => (
                  <motion.button
                    type="button"
                    key={a}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => set('article', form.article === a ? null : a)}
                    className={clsx(
                      'h-14 rounded-2xl border-2 font-display text-2xl font-extrabold transition-colors',
                      articleColor[a],
                      form.article === a ? 'border-current bg-elev shadow-pop' : 'border-line bg-elev',
                    )}
                    aria-pressed={form.article === a}
                  >
                    {a}
                  </motion.button>
                ))}
              </div>
              {errors.article && <p className="mt-1 px-1 text-sm font-bold text-bad">{errors.article}</p>}
            </div>
          )}

          <AnimatePresence>
            {openIssues.length > 0 && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-gold-soft p-3">
                <div className="flex items-center gap-2 text-sm font-extrabold"><BookOpen className="size-4 shrink-0" />{tr('Dictionary check')}</div>
                <ul className="mt-2 space-y-2">
                  {openIssues.map((i) => (
                    <li key={i.kind} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 text-sm font-bold">{issueText(i)}</span>
                      <Button type="button" size="sm" onClick={() => fixIssue(i)}>{issueFix(i)}</Button>
                    </li>
                  ))}
                </ul>
                <button type="button" onClick={() => { setKept(checkSig); setErrors((e) => ({ ...e, german: undefined })) }} className="mt-2 text-xs font-extrabold text-ink-soft underline">
                  {tr('Keep mine — I\'m sure it\'s right')}
                </button>
              </motion.div>
            )}
            {dictEntry && (
              <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex items-center gap-2 rounded-2xl bg-brand-soft p-3">
                <BookOpen className="size-4 shrink-0 text-brand" />
                <span className="min-w-0 flex-1 text-sm font-bold">
                  {tr('In the dictionary:')} {dictEntry.article && <span className={articleColor[dictEntry.article]}>{dictEntry.article} </span>}{dictEntry.german} — {dictEntry.english}
                </span>
                <Button type="button" size="sm" variant="secondary" onClick={() => fillFromDictionary(dictEntry)}>{tr('Fill in')}</Button>
              </motion.div>
            )}
          </AnimatePresence>

          <button type="button" onClick={() => setQuick((q) => !q)} className="flex w-full items-center justify-between rounded-2xl bg-sunken px-4 py-3 font-extrabold text-ink-soft">
            <span>{quick ? tr('More details (plural, example, level…)') : tr('Hide details')}</span>
            <ChevronDown className={clsx('size-5 transition-transform', !quick && 'rotate-180')} />
          </button>

          <AnimatePresence initial={false}>
            {!quick && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="space-y-4 overflow-hidden">
                {isNoun && (
                  <div>
                    <Label hint={aiHint('plural', conf?.plural)} warn={aiFields.has('plural') && conf?.plural !== 'high'}>{tr('Plural')}</Label>
                    <Input lang="de" autoCapitalize="off" value={form.plural} maxLength={80} placeholder={tr('Schmetterlinge')} onChange={(e) => set('plural', e.target.value)} invalid={!!errors.plural} />
                  </div>
                )}
                <div>
                  <Label hint={aiHint('example_de')}>{tr('Example sentence (German)')}</Label>
                  <Textarea lang="de" value={form.example_de} maxLength={300} placeholder={tr('Der Schmetterling ist bunt.')} onChange={(e) => set('example_de', e.target.value)} />
                  {form.example_de && form.german && !form.example_de.toLowerCase().includes(form.german.trim().toLowerCase()) && (
                    <p className="mt-1 px-1 text-xs font-bold text-ink-faint">{tr('Tip: include “{0}” exactly so it can appear in fill-the-gap questions.', form.german.trim())}</p>
                  )}
                </div>
                <div>
                  <Label hint={aiHint('example_en')}>{tr('Translation of the example')}</Label>
                  <Textarea value={form.example_en} maxLength={300} placeholder={tr('The butterfly is colourful.')} onChange={(e) => set('example_en', e.target.value)} />
                </div>
                <div>
                  <Label hint={aiHint('level')}>{tr('Level')}</Label>
                  <div className="grid grid-cols-6 gap-1.5">
                    {LEVELS.map((l) => (
                      <button type="button" key={l} onClick={() => set('level', l)} className={clsx('h-11 rounded-xl text-sm font-extrabold', form.level === l ? 'bg-ink text-bg' : 'bg-elev ring-1 ring-line text-ink-soft')}>
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label hint={aiHint('category')}>{tr('Topic')}</Label>
                    <Select value={CATEGORIES.includes(form.category as never) ? form.category : '__custom'} onChange={(e) => set('category', e.target.value === '__custom' ? '' : e.target.value)}>
                      {CATEGORIES.map((c) => <option key={c} value={c}>{tr(c)}</option>)}
                      <option value="__custom">{tr('custom…')}</option>
                    </Select>
                  </div>
                  <div>
                    <Label hint={aiHint('pronunciation')}>{tr('IPA (optional)')}</Label>
                    <Input value={form.pronunciation} maxLength={80} placeholder="ˈʃmɛtɐlɪŋ" onChange={(e) => set('pronunciation', e.target.value)} />
                  </div>
                </div>
                {!CATEGORIES.includes(form.category as never) && (
                  <div>
                    <Label>{tr('Custom topic')}</Label>
                    <Input value={form.category} maxLength={40} placeholder={tr('e.g. garden')} onChange={(e) => set('category', e.target.value)} />
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {serverError && <p className="rounded-xl bg-bad-soft px-3 py-2 text-sm font-bold text-bad">{serverError}</p>}

          <div className="sticky bottom-0 z-10 -mx-4 bg-bg/90 px-4 pb-safe pt-3 backdrop-blur-xl lg:bottom-4 lg:mx-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
            <Button type="submit" size="lg" block loading={submitting}>{tr('Add word · {0}/{1}', today + 1, goal)}</Button>
          </div>
        </form>
      )}
    </div>
  )
}

/** Heuristic first guess of the word type; the user (or AI) can always change it. */
function guessType(german: string): WordType {
  const w = german.trim()
  if (!w) return 'other'
  if (/\s/.test(w)) return /^sich\s+\p{Ll}+(en|ern|eln)$/u.test(w) ? 'verb' : 'phrase'
  if (w[0] !== w[0].toLowerCase()) return 'noun'
  if (/(en|ern|eln)$/.test(w)) return 'verb'
  return 'other'
}
