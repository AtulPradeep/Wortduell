import { tr } from '../lib/i18n'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeftRight, Copy, Globe, NotebookPen, Plus, Sparkles, Volume2, X } from 'lucide-react'
import { articleColor, nounColor } from '../lib/text'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { guessDir, lookup, translateOnline, type DictHit, type Dir } from '../lib/translate'
import { plainWord } from '../lib/dictionary'
import { speak } from '../lib/tts'
import { toast } from '../stores/ui'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { Textarea } from '../components/ui/Field'
import { EmptyState } from '../components/ui/States'
import type { Vocab } from '../lib/types'

const HISTORY_KEY = 'wd-translate-history'
type HistoryItem = { q: string; dir: Dir; out: string }

function loadHistory(): HistoryItem[] {
  try {
    return (JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as HistoryItem[]).slice(0, 10)
  } catch {
    return []
  }
}
function saveHistory(items: HistoryItem[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items.slice(0, 10)))
  } catch {
    /* storage unavailable */
  }
}

let playerWords: Vocab[] | null = null

// examples the AI wrote for rare words, remembered on this device
const AI_EX_KEY = 'wd-ai-examples'
type Ex = { de: string; en: string }
function loadAiExamples(): Record<string, Ex> {
  try {
    return JSON.parse(localStorage.getItem(AI_EX_KEY) ?? '{}') as Record<string, Ex>
  } catch {
    return {}
  }
}
function saveAiExample(key: string, ex: Ex) {
  try {
    const all = Object.entries({ ...loadAiExamples(), [key]: ex }).slice(-300)
    localStorage.setItem(AI_EX_KEY, JSON.stringify(Object.fromEntries(all)))
  } catch {
    /* storage unavailable */
  }
}

export default function Translate() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const initial = params.get('q') ?? ''
  const [text, setText] = useState(initial)
  const [dir, setDir] = useState<Dir>(initial ? guessDir(initial) : 'de-en')
  const [dirTouched, setDirTouched] = useState(false)
  const [hits, setHits] = useState<DictHit[] | null>(null)
  const [online, setOnline] = useState<string | null>(null)
  const [onlineLoading, setOnlineLoading] = useState(false)
  const [history, setHistory] = useState<HistoryItem[]>(loadHistory)
  const [aiExamples, setAiExamples] = useState<Record<string, Ex>>(loadAiExamples)
  const [aiBusy, setAiBusy] = useState<string | null>(null)
  const seq = useRef(0)

  // the players' words (loaded once per session) take part in the dictionary search
  useEffect(() => {
    if (playerWords) return
    api.vocabulary().then((w) => (playerWords = w)).catch(() => (playerWords = []))
  }, [])

  // guess the language while typing, until the user picks a direction
  const activeDir = dirTouched ? dir : text.trim() ? guessDir(text) : dir

  useEffect(() => {
    const q = text.trim()
    const id = ++seq.current
    if (!q) return
    const t = setTimeout(() => {
      void lookup(q, activeDir, playerWords ?? []).then((h) => id === seq.current && setHits(h))
    }, 200)
    return () => clearTimeout(t)
  }, [text, activeDir])

  const swap = () => {
    setDirTouched(true)
    setDir(activeDir === 'de-en' ? 'en-de' : 'de-en')
  }

  const askOnline = async () => {
    const q = text.trim()
    if (!q) return
    setOnlineLoading(true)
    try {
      const out = await translateOnline(q, activeDir)
      setOnline(out)
      const next = [{ q, dir: activeDir, out }, ...history.filter((h) => h.q !== q)]
      setHistory(next)
      saveHistory(next)
    } catch (e) {
      const limit = (e as Error)?.message === 'limit'
      toast({ title: tr('Online translation is not available right now.'), body: limit ? tr('The daily limit is reached. Try again tomorrow.') : undefined, tone: 'error' })
    } finally {
      setOnlineLoading(false)
    }
  }

  const saveNote = async (word: string, meaning: string) => {
    try {
      await api.addNote({ word, meaning })
      toast({ title: tr('Saved to your notes'), tone: 'success' })
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    }
  }

  const german = (h: DictHit) => `${h.article ? `${h.article} ` : ''}${plainWord(h.german)}`
  const exKey = (h: DictHit) => `${h.article ?? ''}|${h.german}`
  const exampleOf = (h: DictHit): Ex | null => (h.example_de ? { de: h.example_de, en: h.example_en ?? '' } : aiExamples[exKey(h)] ?? null)

  const writeExample = async (h: DictHit) => {
    const key = exKey(h)
    setAiBusy(key)
    try {
      const s = await api.suggestWord(german(h))
      if (!s.example_de) throw new Error(tr('No example came back. Try again.'))
      const ex = { de: s.example_de, en: s.example_en }
      saveAiExample(key, ex)
      setAiExamples((all) => ({ ...all, [key]: ex }))
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    } finally {
      setAiBusy(null)
    }
  }
  const [from, to] = activeDir === 'de-en' ? ['🇩🇪 Deutsch', '🇬🇧 English'] : ['🇬🇧 English', '🇩🇪 Deutsch']
  const onlineGerman = activeDir === 'en-de' ? online : text.trim()
  const onlineEnglish = activeDir === 'en-de' ? text.trim() : online

  return (
    <div>
      <PageHeader title={tr('Translator')} subtitle={tr('German ⇄ English')} back right={
        <Button variant="ghost" size="sm" icon={<NotebookPen className="size-4" />} onClick={() => navigate('/notes')}>{tr('Notes')}</Button>
      } />

      <Card className="!p-4">
        <div className="mb-3 flex items-center gap-2 text-sm font-extrabold">
          <span className="flex-1 rounded-xl bg-sunken px-3 py-2 text-center">{from}</span>
          <button onClick={swap} className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand active:scale-95" aria-label={tr('Swap languages')}>
            <ArrowLeftRight className="size-4" />
          </button>
          <span className="flex-1 rounded-xl bg-sunken px-3 py-2 text-center">{to}</span>
        </div>
        <div className="relative">
          <Textarea
            autoFocus
            value={text}
            maxLength={450}
            onChange={(e) => {
              setText(e.target.value)
              setOnline(null)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                if (!hits?.length) void askOnline()
              }
            }}
            placeholder={activeDir === 'de-en' ? tr('Type a German word or sentence…') : tr('Type an English word or sentence…')}
            className="min-h-24 pr-10 text-lg"
            lang={activeDir === 'de-en' ? 'de' : 'en'}
          />
          {text && (
            <button onClick={() => { setText(''); setOnline(null) }} className="absolute right-3 top-3 text-ink-faint" aria-label={tr('Clear')}>
              <X className="size-5" />
            </button>
          )}
        </div>
        <Button block className="mt-3" variant="secondary" loading={onlineLoading} disabled={!text.trim()} icon={<Globe className="size-5" />} onClick={() => void askOnline()}>
          {tr('Translate online')}
        </Button>
        <p className="mt-2 text-center text-[11px] font-semibold text-ink-faint">{tr('The dictionary works offline. Online translation sends the text to MyMemory.')}</p>
        <p className="mt-1 text-center text-[11px] font-semibold text-ink-faint">
          {tr('Dictionary:')} <a href="https://dict.tu-chemnitz.de/" target="_blank" rel="noreferrer" className="underline">Ding, TU Chemnitz</a> (GPL) · {tr('Examples:')}{' '}
          <a href="https://tatoeba.org" target="_blank" rel="noreferrer" className="underline">Tatoeba</a> (CC BY 2.0 FR)
        </p>
      </Card>

      {online && (
        <Card className="mt-3 border-2 border-brand/30">
          <div className="text-xs font-extrabold uppercase tracking-wide text-brand">{tr('Online translation')}</div>
          <p className="mt-1 font-display text-2xl font-extrabold leading-snug" lang={activeDir === 'en-de' ? 'de' : 'en'}>{online}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onlineGerman && (
              <Button size="sm" variant="secondary" icon={<Volume2 className="size-4" />} onClick={() => speak(onlineGerman)}>{tr('Listen')}</Button>
            )}
            <Button size="sm" variant="secondary" icon={<Copy className="size-4" />} onClick={() => void navigator.clipboard?.writeText(online).then(() => toast({ title: tr('Copied') }))}>
              {tr('Copy')}
            </Button>
            <Button size="sm" variant="secondary" icon={<NotebookPen className="size-4" />} onClick={() => void saveNote(onlineGerman ?? '', onlineEnglish ?? '')}>
              {tr('Save to notes')}
            </Button>
          </div>
        </Card>
      )}

      {hits && text.trim() && (
        <>
          <SectionTitle>{tr('Dictionary')}</SectionTitle>
          {!hits.length ? (
            <Card>
              <EmptyState icon="🔎" title={tr('Not in the dictionary')} body={tr('Tap “Translate online” for sentences and rare words.')} />
            </Card>
          ) : (
            <div className="space-y-2">
              {hits.map((h) => (
                <Card key={`${h.article}|${h.german}`} className="!p-4">
                  <div className="flex items-start gap-3">
                    <button onClick={() => speak(german(h))} className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand" aria-label={tr('Listen')}>
                      <Volume2 className="size-4" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="font-display text-xl font-extrabold">
                        {h.article && <span className={articleColor[h.article]}>{h.article} </span>}
                        <span className={nounColor[h.article ?? '']}>{h.german}</span>
                        {h.plural && <span className="ml-1.5 text-sm font-bold text-ink-faint">· {tr('pl.')} {h.plural}</span>}
                      </div>
                      <div className="font-bold text-ink-soft">{h.english}</div>
                      {exampleOf(h) ? (
                        <button onClick={() => speak(exampleOf(h)!.de)} className="mt-2 block w-full rounded-xl bg-sunken px-3 py-2 text-left text-sm">
                          <div className="font-bold" lang="de">{exampleOf(h)!.de}</div>
                          {exampleOf(h)!.en && <div className="font-semibold text-ink-faint">{exampleOf(h)!.en}</div>}
                          {!h.example_de && <div className="mt-1 text-[11px] font-bold text-ink-faint">✨ {tr('Written by AI')}</div>}
                        </button>
                      ) : (
                        <button
                          onClick={() => void writeExample(h)}
                          disabled={aiBusy === exKey(h)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-sunken px-3 py-2 text-sm font-extrabold text-brand disabled:opacity-60"
                        >
                          <Sparkles className="size-4" /> {aiBusy === exKey(h) ? tr('Writing…') : tr('Write an example sentence')}
                        </button>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-extrabold">
                        {h.level && <span className="rounded-full bg-sunken px-2 py-0.5 text-ink-faint">{h.level}</span>}
                        {h.source === 'players' && <span className="rounded-full bg-gold-soft px-2 py-0.5 text-gold">{tr('Added by a player')}</span>}
                        <button onClick={() => void saveNote(german(h), h.english)} className="inline-flex items-center gap-1 text-brand">
                          <NotebookPen className="size-3.5" /> {tr('Save to notes')}
                        </button>
                        {h.source !== 'players' && (
                          <button
                            onClick={() => navigate('/vocabulary/add', { state: { prefill: { german: plainWord(h.german), english: h.english.split('; ').slice(0, 3).join('; ').slice(0, 160), article: h.article, word_type: h.article ? 'noun' : /^to /.test(h.english) ? 'verb' : undefined, plural: h.plural ?? '', example_de: exampleOf(h)?.de ?? '', example_en: exampleOf(h)?.en ?? '' } } })}
                            className="inline-flex items-center gap-1 text-brand"
                          >
                            <Plus className="size-3.5" /> {tr('Add to words')}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {!text.trim() && history.length > 0 && (
        <>
          <SectionTitle action={<button className="text-sm font-extrabold text-brand" onClick={() => { setHistory([]); saveHistory([]) }}>{tr('Clear')}</button>}>
            {tr('Recent')}
          </SectionTitle>
          <Card className="divide-y divide-line !p-0">
            {history.map((h) => (
              <button key={h.q} onClick={() => { setText(h.q); setOnline(h.out); setDirTouched(true); setDir(h.dir) }} className="block w-full px-4 py-3 text-left">
                <div className="truncate font-extrabold">{h.q}</div>
                <div className="truncate text-sm font-semibold text-ink-soft">{h.out}</div>
              </button>
            ))}
          </Card>
        </>
      )}
    </div>
  )
}
