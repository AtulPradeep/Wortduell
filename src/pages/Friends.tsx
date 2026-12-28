import { locale, tr } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Search, Target, UserPlus, X } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import type { FriendUser, ReportTarget, UserSearchResult } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { StreakBadge } from '../components/ui/Streak'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { Sheet } from '../components/ui/Sheet'
import { ReportSheet } from '../components/safety/ReportSheet'
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States'

export default function Friends() {
  const loadPlayers = useAuth((s) => s.loadPlayers)
  const { data, error, loading, reload } = useAsync(() => api.friends(), [])
  useRealtime(['friendships'], () => void reload({ silent: true }))

  const [q, setQ] = useState('')
  const [results, setResults] = useState<UserSearchResult[] | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const blocked = useAsync(() => api.blockedUsers(), [])
  const [report, setReport] = useState<ReportTarget | null>(null)
  const [removing, setRemoving] = useState<FriendUser | null>(null)
  const isFriend = !!data?.friends.some((f) => f.id === removing?.id)

  // debounced search
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) {
      setResults(null)
      setSearchError(null)
      return
    }
    let cancelled = false
    setSearching(true)
    const t = setTimeout(async () => {
      try {
        const r = await api.searchUsers(term)
        if (!cancelled) {
          setResults(r)
          setSearchError(null)
        }
      } catch (e) {
        if (!cancelled) setSearchError(errorMessage(e))
      } finally {
        if (!cancelled) setSearching(false)
      }
    }, 300)
    return () => {
      cancelled = true
      clearTimeout(t)
    }
  }, [q])

  const refreshAll = async () => {
    await reload({ silent: true })
    void loadPlayers()
    if (q.trim().length >= 2) setResults(await api.searchUsers(q.trim()).catch(() => results))
  }

  const run = async (key: string, fn: () => Promise<void>, success: string) => {
    setBusy(key)
    try {
      await fn()
      toast({ title: success, tone: 'success' })
      await refreshAll()
    } catch (e) {
      toast({ title: tr('Something went wrong'), body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader back title={tr('Friends')} subtitle={tr('Duel your friends every day')} />

      {/* Search */}
      <label className="relative block">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={tr('Find people…')}
          className="pl-12"
          autoCapitalize="off"
          autoCorrect="off"
          inputMode="search"
          aria-label={tr('Search users')}
        />
      </label>
      <p className="mt-1.5 px-1 text-xs font-bold text-ink-faint">{tr('Search by username or full e-mail address')}</p>

      {q.trim().length >= 2 && (
        <div className="mt-3">
          {searching && !results ? (
            <Skeleton className="h-16 w-full" />
          ) : searchError ? (
            <ErrorState message={searchError} />
          ) : results && results.length === 0 ? (
            <Card className="text-center text-sm font-bold text-ink-soft">{tr('No users found for “{0}”.', q.trim())}</Card>
          ) : (
            <Card className="!p-0 overflow-hidden">
              {results?.map((u) => (
                <div key={u.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                  <Avatar emoji={u.avatar_emoji} tone="p2" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-extrabold">{u.display_name}</div>
                    <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                  </div>
                  <SearchAction u={u} busy={busy === u.id} onAdd={() => void run(u.id, () => api.sendFriendRequest(u.id), tr('Request sent to {0}', u.display_name))}
                    onAccept={() => void run(u.id, () => api.sendFriendRequest(u.id), tr('You and {0} are now friends', u.display_name))} />
                </div>
              ))}
            </Card>
          )}
        </div>
      )}

      {loading && !data ? (
        <div className="mt-6 space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : error && !data ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : data ? (
        <>
          {data.incoming.length > 0 && (
            <>
              <SectionTitle>{tr('Requests ({0})', data.incoming.length)}</SectionTitle>
              <Card className="!p-0 overflow-hidden">
                {data.incoming.map((u) => (
                  <div key={u.request_id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                    <Avatar emoji={u.avatar_emoji} tone="p2" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{u.display_name}</div>
                      <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                    </div>
                    <Button size="sm" variant="good" loading={busy === u.request_id + 'a'} aria-label={tr('Accept {0}', u.display_name)}
                      onClick={() => void run(u.request_id! + 'a', () => api.respondFriendRequest(u.request_id!, true), tr('You and {0} are now friends', u.display_name))}>
                      <Check className="size-4" strokeWidth={3} />
                    </Button>
                    <Button size="sm" variant="secondary" loading={busy === u.request_id + 'd'} aria-label={tr('Decline {0}', u.display_name)}
                      onClick={() => void run(u.request_id! + 'd', () => api.respondFriendRequest(u.request_id!, false), tr('Request declined'))}>
                      <X className="size-4" strokeWidth={3} />
                    </Button>
                    <button onClick={() => setRemoving(u)} className="h-10 px-2 text-sm font-bold text-ink-faint" aria-label={tr('Options for {0}', u.display_name)}>{tr('More')}</button>
                  </div>
                ))}
              </Card>
            </>
          )}

          <SectionTitle>{tr('Your friends ({0})', data.friends.length)}</SectionTitle>
          {data.friends.length === 0 ? (
            <EmptyState icon="👥" title={tr('No friends yet')} body={tr('Search for someone above and send a friend request. Friends play the daily duel against each other.')} />
          ) : (
            <Card className="!p-0 overflow-hidden">
              {data.friends.map((u) => (
                <div key={u.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                  <Link to={`/player/${u.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar emoji={u.avatar_emoji} tone="p2" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{u.display_name}</div>
                      <div className="truncate text-sm font-semibold text-ink-soft">
                        @{u.username} · <span className="text-gold">{tr('{0} XP', (u.xp ?? 0).toLocaleString(locale))}</span> · <StreakBadge days={u.daily_streak} />
                      </div>
                    </div>
                  </Link>
                  <Link to={`/challenges/new?to=${u.id}`} aria-label={tr('Challenge {0}', u.display_name)} className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
                    <Target className="size-5" />
                  </Link>
                  <button onClick={() => setRemoving(u)} className="h-10 rounded-xl px-3 text-sm font-bold text-ink-faint active:bg-sunken" aria-label={tr('Options for {0}', u.display_name)}>{tr('More')}</button>
                </div>
              ))}
            </Card>
          )}

          {data.outgoing.length > 0 && (
            <>
              <SectionTitle>{tr('Sent requests ({0})', data.outgoing.length)}</SectionTitle>
              <Card className="!p-0 overflow-hidden">
                {data.outgoing.map((u) => (
                  <div key={u.request_id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                    <Avatar emoji={u.avatar_emoji} tone="p2" size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{u.display_name}</div>
                      <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                    </div>
                    <span className="rounded-full bg-sunken px-2.5 py-1 text-xs font-extrabold text-ink-soft">{tr('Pending')}</span>
                    <button
                      onClick={() => void run(u.request_id! + 'c', () => api.removeFriend(u.id), tr('Request cancelled'))}
                      className="h-10 rounded-xl px-2 text-sm font-bold text-ink-faint active:bg-sunken"
                      aria-label={tr('Cancel request to {0}', u.display_name)}
                    >{tr('Cancel')}</button>
                  </div>
                ))}
              </Card>
            </>
          )}
        </>
      ) : null}

      {!!blocked.data?.length && (
        <>
          <SectionTitle>{tr('Blocked')} ({blocked.data.length})</SectionTitle>
          <Card className="overflow-hidden !p-0">
            {blocked.data.map((u) => (
              <div key={u.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                <Avatar emoji={u.avatar_emoji} tone="p2" size="sm" />
                <div className="min-w-0 flex-1 truncate font-extrabold">{u.display_name}</div>
                <Button size="sm" variant="secondary" loading={busy === u.id + 'u'}
                  onClick={async () => {
                    await run(u.id + 'u', () => api.unblockUser(u.id), tr('{0} unblocked', u.display_name))
                    await blocked.reload({ silent: true })
                  }}>
                  {tr('Unblock')}
                </Button>
              </div>
            ))}
          </Card>
        </>
      )}

      <ReportSheet target={report} onClose={() => setReport(null)} />

      <Sheet open={!!removing} onClose={() => setRemoving(null)} title={removing?.display_name}>
        {removing && (
          <div className="pb-4">
            {isFriend && <p className="font-semibold text-ink-soft">{tr('{0} will no longer be in your duel circle and you won\'t see each other\'s progress. Your past results stay.', removing.display_name)}</p>}
            <div className="mt-5 grid gap-3">
              {isFriend && (
              <Button variant="danger" block loading={busy === 'rm'}
                onClick={async () => {
                  const u = removing
                  await run('rm', () => api.removeFriend(u.id), tr('{0} removed', u.display_name))
                  setRemoving(null)
                }}>{tr('Remove {0}', removing.display_name)}</Button>
              )}
              <Button variant="secondary" block onClick={() => { setReport({ kind: 'player', user: removing.id }); setRemoving(null) }}>{tr('Report')}</Button>
              <Button variant="secondary" block loading={busy === 'block'}
                onClick={async () => {
                  const u = removing
                  await run('block', () => api.blockUser(u.id), tr('{0} blocked', u.display_name))
                  await blocked.reload({ silent: true })
                  setRemoving(null)
                }}>
                <span className="text-bad">{tr('Block {0}', removing.display_name)}</span>
              </Button>
              <Button variant="secondary" block onClick={() => setRemoving(null)}>{tr('Cancel')}</Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}

function SearchAction({ u, busy, onAdd, onAccept }: { u: UserSearchResult; busy: boolean; onAdd: () => void; onAccept: () => void }) {
  if (u.friendship_status === 'accepted')
    return <span className="rounded-full bg-good-soft px-3 py-1.5 text-xs font-extrabold text-good">{tr('Friends ✓')}</span>
  if (u.friendship_status === 'pending' && u.requested_by_me)
    return <span className="rounded-full bg-sunken px-3 py-1.5 text-xs font-extrabold text-ink-soft">{tr('Requested')}</span>
  if (u.friendship_status === 'pending')
    return (
      <Button size="sm" variant="good" loading={busy} onClick={onAccept}>{tr('Accept')}</Button>
    )
  return (
    <Button size="sm" loading={busy} onClick={onAdd} icon={<UserPlus className="size-4" />}>{tr('Add')}</Button>
  )
}
