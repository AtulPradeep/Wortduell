import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { formatDate } from '../lib/text'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import type { AdminUser, UserStatus } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Chip } from '../components/ui/Segmented'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

type Filter = UserStatus | 'all'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'all', label: 'All' },
]

const STATUS_CHIP: Record<UserStatus, string> = {
  pending: 'bg-gold-soft text-flame',
  approved: 'bg-good-soft text-good',
  blocked: 'bg-bad-soft text-bad',
  rejected: 'bg-sunken text-ink-soft',
}

/** Admin: approve, reject and block accounts. Server enforces is_admin on every call. */
export default function Admin() {
  const me = useAuth((s) => s.me)!
  const loadPlayers = useAuth((s) => s.loadPlayers)
  const { data, error, loading, reload } = useAsync(() => api.adminListUsers(), [])
  useRealtime(['profiles'], () => void reload({ silent: true }))
  const [filter, setFilter] = useState<Filter>('pending')
  const [busy, setBusy] = useState<string | null>(null)
  const [blocking, setBlocking] = useState<AdminUser | null>(null)

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { pending: 0, approved: 0, blocked: 0, rejected: 0, all: 0 }
    for (const u of data ?? []) {
      c[u.status]++
      c.all++
    }
    return c
  }, [data])

  if (loading && !data) return <PageSkeleton />
  if (error && !data) return <ErrorState message={error} onRetry={() => void reload()} />
  if (!data) return null

  const users = data.filter((u) => filter === 'all' || u.status === filter)

  const setStatus = async (u: AdminUser, status: 'approved' | 'rejected' | 'blocked') => {
    setBusy(u.id + status)
    try {
      await api.adminSetStatus(u.id, status)
      toast({
        title: status === 'approved' ? `${u.display_name} approved` : status === 'blocked' ? `${u.display_name} blocked` : `${u.display_name} rejected`,
        tone: status === 'approved' ? 'success' : 'default',
      })
      await reload({ silent: true })
      void loadPlayers()
    } catch (e) {
      toast({ title: 'Could not update user', body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader back title="Admin" subtitle={`${counts.all} accounts · ${counts.pending} waiting for approval`} />

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        {FILTERS.map((f) => (
          <Chip key={f.value} active={filter === f.value} onClick={() => setFilter(f.value)}>
            {f.label} {counts[f.value] > 0 && <span className="ml-1 tabular opacity-70">{counts[f.value]}</span>}
          </Chip>
        ))}
      </div>

      {users.length === 0 ? (
        <EmptyState
          icon={filter === 'pending' ? '✅' : '🗂️'}
          title={filter === 'pending' ? 'No pending sign-ups' : 'Nobody here'}
          body={filter === 'pending' ? 'New sign-ups will appear here for approval.' : undefined}
        />
      ) : (
        <div className="space-y-3">
          {users.map((u) => {
            const isMe = u.id === me.id
            return (
              <Card key={u.id}>
                <div className="flex items-start gap-3">
                  <Avatar emoji={u.avatar_emoji} tone={isMe ? 'p1' : 'p2'} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-extrabold">{u.display_name}</span>
                      {u.is_admin && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-brand-soft px-2 py-0.5 text-[10px] font-extrabold text-brand">
                          <ShieldCheck className="size-3" /> ADMIN
                        </span>
                      )}
                      <span className={clsx('rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase', STATUS_CHIP[u.status])}>{u.status}</span>
                    </div>
                    <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                    <div className="truncate text-sm font-semibold text-ink-faint">{u.email}</div>
                    <div className="mt-1 text-xs font-bold text-ink-faint">
                      Signed up {formatDate(u.created_at.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })} · {u.words} words
                    </div>
                  </div>
                </div>
                {!isMe && !u.is_admin && (
                  <div className="mt-3 flex gap-2">
                    {u.status === 'pending' && (
                      <>
                        <Button size="sm" variant="good" className="flex-1" loading={busy === u.id + 'approved'} onClick={() => void setStatus(u, 'approved')}>
                          Approve
                        </Button>
                        <Button size="sm" variant="secondary" className="flex-1" loading={busy === u.id + 'rejected'} onClick={() => void setStatus(u, 'rejected')}>
                          Reject
                        </Button>
                      </>
                    )}
                    {u.status === 'approved' && (
                      <Button size="sm" variant="secondary" className="flex-1 !text-bad" onClick={() => setBlocking(u)}>
                        Block
                      </Button>
                    )}
                    {(u.status === 'blocked' || u.status === 'rejected') && (
                      <Button size="sm" variant="good" className="flex-1" loading={busy === u.id + 'approved'} onClick={() => void setStatus(u, 'approved')}>
                        {u.status === 'blocked' ? 'Unblock' : 'Approve'}
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <WordReports />

      <Sheet open={!!blocking} onClose={() => setBlocking(null)} title="Block user?">
        {blocking && (
          <div className="pb-4">
            <p className="font-semibold text-ink-soft">
              {blocking.display_name} (@{blocking.username}) will be locked out immediately and disappears from friends' circles. Their words stay in the shared list. You can unblock them later.
            </p>
            <div className="mt-5 grid gap-3">
              <Button variant="danger" block loading={busy === blocking.id + 'blocked'}
                onClick={async () => {
                  await setStatus(blocking, 'blocked')
                  setBlocking(null)
                }}>
                Block {blocking.display_name}
              </Button>
              <Button variant="secondary" block onClick={() => setBlocking(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  )
}

/** Words reported as misspelled or unfair. Two open reports stop a word from earning stump XP. */
function WordReports() {
  const { data, reload } = useAsync(() => api.adminWordReports(), [])
  const [busy, setBusy] = useState<string | null>(null)
  if (!data?.length) return null
  return (
    <>
      <SectionTitle>Reported words</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden !p-0">
        {data.map((r) => (
          <div key={r.vocab_id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="break-words font-extrabold">{r.german}</div>
              <div className="text-sm font-semibold text-ink-soft">{r.english}</div>
              <div className="text-xs font-semibold text-ink-faint">Added by {r.added_by ?? 'a former player'} · 🚩 {r.reports}</div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              loading={busy === r.vocab_id}
              onClick={async () => {
                setBusy(r.vocab_id)
                try {
                  await api.adminClearReports(r.vocab_id)
                  await reload({ silent: true })
                } catch (e) {
                  toast({ title: 'Could not clear reports', body: errorMessage(e), tone: 'error' })
                } finally {
                  setBusy(null)
                }
              }}
            >
              Word is fine
            </Button>
          </div>
        ))}
      </Card>
    </>
  )
}
