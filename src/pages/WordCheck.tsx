import { tr } from '../lib/i18n'
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { ArrowRight, BookOpen, Check, X } from 'lucide-react'
import { api } from '../lib/api'
import { loadWords } from '../lib/words'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import { haptic } from '../lib/haptics'
import { articleColor, withArticle } from '../lib/text'
import { checkWord, corrected, draftOf, issueText, type WordIssue } from '../lib/wordCheck'
import { useDictionary } from '../lib/dictionary'
import type { Vocab, WordFix } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Button } from '../components/ui/Button'
import { Segmented } from '../components/ui/Segmented'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'
import { SuggestFixForm } from '../components/words/SuggestFixForm'

const IGNORE_KEY = 'wd-check-ignored'
const sig = (w: Vocab) => `${w.id}:${w.german}|${w.article ?? ''}|${w.plural ?? ''}`
function ignored(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(IGNORE_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}
function ignore(w: Vocab) {
  const all = ignored()
  all.add(sig(w))
  try {
    localStorage.setItem(IGNORE_KEY, JSON.stringify([...all]))
  } catch {
    /* storage unavailable */
  }
}

/** Suggested fixes for your words + a dictionary check of all shared words. */
export default function WordCheck() {
  const me = useAuth((s) => s.me)!
  const { data, error, loading, reload } = useAsync(async () => {
    const [words, fixes] = await Promise.all([loadWords(), api.wordFixes().catch(() => [] as WordFix[])])
    return { words, fixes }
  })
  const [scope, setScope] = useState<'mine' | 'all'>('mine')
  const [skip, setSkip] = useState(ignored)
  const [busy, setBusy] = useState<string | null>(null)
  const [suggest, setSuggest] = useState<{ word: Vocab; issues: WordIssue[] } | null>(null)

  // the full dictionary for every letter the words start with, so it checks against ~180 000 entries
  const dict = useDictionary(useMemo(() => (data?.words ?? []).map((w) => w.german), [data]))
  const found = useMemo(
    () => (data?.words ?? []).flatMap((w) => {
      const issues = checkWord(w)
      return issues.length ? [{ word: w, issues }] : []
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, dict],
  )
  const shown = found.filter((f) => !skip.has(sig(f.word)) && (scope === 'all' || f.word.contributed_by === me.id))

  if (loading && !data) return <PageSkeleton />
  if (error || !data) return <ErrorState message={error ?? 'Could not load.'} onRetry={() => void reload()} />

  const resolve = async (fix: WordFix, accept: boolean) => {
    setBusy(fix.id)
    try {
      await api.resolveWordFix(fix.id, accept)
      haptic(accept ? 'success' : 'tap')
      toast({ title: accept ? tr('Fix accepted') : tr('Fix rejected'), tone: accept ? 'success' : 'default' })
      await reload({ silent: true })
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  const fixMine = async (w: Vocab, issues: WordIssue[]) => {
    const f = corrected(w, issues)
    setBusy(w.id)
    try {
      await api.updateWord(w.id, { german: f.german, article: f.article, plural: f.plural })
      haptic('success')
      toast({ title: tr('Fixed: {0}', withArticle(f)), tone: 'success' })
      await reload({ silent: true })
    } catch (e) {
      const msg = errorMessage(e)
      toast({ title: /duplicate|unique/i.test(msg) ? tr('That word already exists.') : msg, tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader back="/vocabulary" title={tr('Check words')} subtitle={tr('Fix spelling and article mistakes together')} />

      {data.fixes.length > 0 && (
        <section className="mb-6">
          <h2 className="mb-2 px-1 font-display text-lg font-extrabold">{tr('Suggested fixes for your words')}</h2>
          <div className="space-y-3">
            {data.fixes.map((f) => (
              <div key={f.id} className="rounded-[var(--radius-card)] bg-elev p-4 shadow-card ring-1 ring-line/60">
                <div className="flex flex-wrap items-center gap-2 font-extrabold">
                  <span className="text-ink-soft line-through decoration-2">{withArticle(f.current)}{f.current.plural ? ` · ${f.current.plural}` : ''}</span>
                  <ArrowRight className="size-4 shrink-0 text-ink-faint" />
                  <span>
                    {f.proposed.article && <span className={clsx('mr-1', articleColor[f.proposed.article])}>{f.proposed.article}</span>}
                    {f.proposed.german}{f.proposed.plural ? ` · ${f.proposed.plural}` : ''}
                  </span>
                </div>
                {f.proposed.english !== f.current.english && (
                  <div className="mt-1 text-sm font-semibold"><span className="text-ink-faint line-through">{f.current.english}</span> → {f.proposed.english}</div>
                )}
                <div className="mt-1 text-xs font-bold text-ink-faint">{tr('Suggested by {0}', f.by)}</div>
                {f.note && <p className="mt-2 rounded-xl bg-sunken px-3 py-2 text-sm font-semibold">“{f.note}”</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button variant="secondary" size="sm" disabled={!!busy} icon={<X className="size-4" />} onClick={() => void resolve(f, false)}>{tr('Reject')}</Button>
                  <Button variant="good" size="sm" loading={busy === f.id} disabled={!!busy && busy !== f.id} icon={<Check className="size-4" />} onClick={() => void resolve(f, true)}>{tr('Accept')}</Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <h2 className="mb-2 px-1 font-display text-lg font-extrabold">{tr('Possible mistakes')}</h2>
      <p className="mb-3 px-1 text-sm font-semibold text-ink-soft">{tr('Compared with the built-in dictionary. Words it doesn\'t know are not checked, and it can be wrong. Ignore what is fine.')}</p>
      <Segmented
        value={scope}
        onChange={setScope}
        options={[
          { value: 'mine', label: tr('My words') },
          { value: 'all', label: tr('All words') },
        ]}
      />

      {shown.length === 0 ? (
        <div className="mt-4">
          <EmptyState icon="✅" title={tr('Nothing found')} body={scope === 'mine' ? tr('Your words match the dictionary.') : tr('All checked words match the dictionary.')} />
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {shown.map(({ word: w, issues }) => {
            const f = corrected(w, issues)
            const mine = w.contributed_by === me.id
            const canFix = mine || me.is_admin // the admin fixes any word directly
            return (
              <li key={w.id} className="rounded-[var(--radius-card)] bg-elev p-4 shadow-card ring-1 ring-line/60">
                <div className="flex flex-wrap items-center gap-2 font-extrabold">
                  <span className="text-ink-soft">{withArticle(w)}</span>
                  <ArrowRight className="size-4 shrink-0 text-ink-faint" />
                  <span>{withArticle(f)}{f.plural !== w.plural && f.plural ? ` · ${f.plural}` : ''}</span>
                </div>
                <p className="mt-1 flex items-start gap-1.5 text-sm font-semibold text-ink-soft"><BookOpen className="mt-0.5 size-4 shrink-0" />{issues.map(issueText).join(' ')}</p>
                {!mine && <p className="mt-1 text-xs font-bold text-ink-faint">{tr('Added by {0}', w.contributor_name ?? 'someone')}</p>}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      ignore(w)
                      setSkip(ignored())
                    }}
                  >
                    {tr('It\'s correct')}
                  </Button>
                  {canFix ? (
                    <Button size="sm" loading={busy === w.id} disabled={!!busy && busy !== w.id} onClick={() => void fixMine(w, issues)}>{tr('Fix it')}</Button>
                  ) : (
                    <Button size="sm" onClick={() => setSuggest({ word: w, issues })}>{tr('Suggest fix')}</Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Sheet open={!!suggest} onClose={() => setSuggest(null)} title={tr('Suggest a fix')}>
        {suggest && (
          <SuggestFixForm
            key={suggest.word.id}
            word={suggest.word}
            prefill={draftOf(corrected(suggest.word, suggest.issues))}
            hint={suggest.issues.map(issueText).join(' ')}
            onCancel={() => setSuggest(null)}
            onSent={() => setSuggest(null)}
          />
        )}
      </Sheet>
    </div>
  )
}
