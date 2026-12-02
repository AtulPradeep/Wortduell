import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Search, Target, UserPlus, X } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import type { FriendUser, UserSearchResult } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { Sheet } from '../components/ui/Sheet'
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
  const [removing, setRemoving] = useState<FriendUser | null>(null)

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
      toast({ title: 'Something went wrong', body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader back title="Friends" subtitle="Duel your friends every day" />

      {/* Search */}
      <label className="relative block">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink-faint" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Find people…"
          className="pl-12"
          autoCapitalize="off"
          autoCorrect="off"
          inputMode="search"
          aria-label="Search users"
        />
      </label>
      <p className="mt-1.5 px-1 text-xs font-bold text-ink-faint">Search by username or full e-mail address</p>

      {q.trim().length >= 2 && (
        <div className="mt-3">
          {searching && !results ? (
            <Skeleton className="h-16 w-full" />
          ) : searchError ? (
            <ErrorState message={searchError} />
          ) : results && results.length === 0 ? (
            <Card className="text-center text-sm font-bold text-ink-soft">No users found for “{q.trim()}”.</Card>
          ) : (
            <Card className="!p-0 overflow-hidden">
              {results?.map((u) => (
                <div key={u.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                  <Avatar emoji={u.avatar_emoji} tone="p2" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-extrabold">{u.display_name}</div>
                    <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                  </div>
                  <SearchAction u={u} busy={busy === u.id} onAdd={() => void run(u.id, () => api.sendFriendRequest(u.id), `Request sent to ${u.display_name}`)}
                    onAccept={() => void run(u.id, () => api.sendFriendRequest(u.id), `You and ${u.display_name} are now friends`)} />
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
              <SectionTitle>Requests ({data.incoming.length})</SectionTitle>
              <Card className="!p-0 overflow-hidden">
                {data.incoming.map((u) => (
                  <div key={u.request_id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                    <Avatar emoji={u.avatar_emoji} tone="p2" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{u.display_name}</div>
                      <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                    </div>
                    <Button size="sm" variant="good" loading={busy === u.request_id + 'a'} aria-label={`Accept ${u.display_name}`}
                      onClick={() => void run(u.request_id! + 'a', () => api.respondFriendRequest(u.request_id!, true), `You and ${u.display_name} are now friends`)}>
                      <Check className="size-4" strokeWidth={3} />
                    </Button>
                    <Button size="sm" variant="secondary" loading={busy === u.request_id + 'd'} aria-label={`Decline ${u.display_name}`}
                      onClick={() => void run(u.request_id! + 'd', () => api.respondFriendRequest(u.request_id!, false), 'Request declined')}>
                      <X className="size-4" strokeWidth={3} />
                    </Button>
                  </div>
                ))}
              </Card>
            </>
          )}

          <SectionTitle>Your friends ({data.friends.length})</SectionTitle>
          {data.friends.length === 0 ? (
            <EmptyState icon="👥" title="No friends yet" body="Search for someone above and send a friend request. Friends play the daily duel against each other." />
          ) : (
            <Card className="!p-0 overflow-hidden">
              {data.friends.map((u) => (
                <div key={u.id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                  <Avatar emoji={u.avatar_emoji} tone="p2" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-extrabold">{u.display_name}</div>
                    <div className="truncate text-sm font-semibold text-ink-soft">
                      @{u.username} · <span className="text-gold">{(u.xp ?? 0).toLocaleString()} XP</span> · 🔥 {u.current_streak ?? 0}
                    </div>
                  </div>
                  <Link to={`/challenges/new?to=${u.id}`} aria-label={`Challenge ${u.display_name}`} className="grid size-11 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
                    <Target className="size-5" />
                  </Link>
                  <button onClick={() => setRemoving(u)} className="h-10 rounded-xl px-3 text-sm font-bold text-ink-faint active:bg-sunken" aria-label={`Remove ${u.display_name}`}>
                    Remove
                  </button>
                </div>
              ))}
            </Card>
          )}

          {data.outgoing.length > 0 && (
            <>
              <SectionTitle>Sent requests ({data.outgoing.length})</SectionTitle>
              <Card className="!p-0 overflow-hidden">
                {data.outgoing.map((u) => (
                  <div key={u.request_id} className="flex items-center gap-3 border-b border-line px-4 py-3 last:border-0">
                    <Avatar emoji={u.avatar_emoji} tone="p2" size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-extrabold">{u.display_name}</div>
                      <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                    </div>
                    <span className="rounded-full bg-sunken px-2.5 py-1 text-xs font-extrabold text-ink-soft">Pending</span>
                    <button
                      onClick={() => void run(u.request_id! + 'c', () => api.removeFriend(u.id), 'Request cancelled')}
                      className="h-10 rounded-xl px-2 text-sm font-bold text-ink-faint active:bg-sunken"
                      aria-label={`Cancel request to ${u.display_name}`}
                    >
                      Cancel
                    </button>
                  </div>
                ))}
              </Card>
            </>
          )}
        </>
      ) : null}

      <Sheet open={!!removing} onClose={() => setRemoving(null)} title="Remove friend?">
        {removing && (
          <div className="pb-4">
            <p className="font-semibold text-ink-soft">
              {removing.display_name} will no longer be in your duel circle and you won't see each other's progress. Your past results stay.
            </p>
            <div className="mt-5 grid gap-3">
              <Button variant="danger" block loading={busy === 'rm'}
                onClick={async () => {
                  const u = removing
                  await run('rm', () => api.removeFriend(u.id), `${u.display_name} removed`)
                  setRemoving(null)
                }}>
                Remove {removing.display_name}
              </Button>
              <Button variant="secondary" block onClick={() => setRemoving(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}

function SearchAction({ u, busy, onAdd, onAccept }: { u: UserSearchResult; busy: boolean; onAdd: () => void; onAccept: () => void }) {
  if (u.friendship_status === 'accepted')
    return <span className="rounded-full bg-good-soft px-3 py-1.5 text-xs font-extrabold text-good">Friends ✓</span>
  if (u.friendship_status === 'pending' && u.requested_by_me)
    return <span className="rounded-full bg-sunken px-3 py-1.5 text-xs font-extrabold text-ink-soft">Requested</span>
  if (u.friendship_status === 'pending')
    return (
      <Button size="sm" variant="good" loading={busy} onClick={onAccept}>
        Accept
      </Button>
    )
  return (
    <Button size="sm" loading={busy} onClick={onAdd} icon={<UserPlus className="size-4" />}>
      Add
    </Button>
  )
}
