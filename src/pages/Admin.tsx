import { tr } from '../lib/i18n'
import { Link } from 'react-router-dom'
import { useMemo, useState } from 'react'
import clsx from 'clsx'
import { ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { formatDate, timeAgo } from '../lib/text'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import type { AdminUser, ContentReport, PasswordRequest, UserStatus } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Field'
import { Chip } from '../components/ui/Segmented'
import { Sheet } from '../components/ui/Sheet'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

type Filter = UserStatus | 'all'
const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: tr('All') },
  { value: 'approved', label: tr('Active accounts') },
  { value: 'blocked', label: tr('Blocked') },
  { value: 'rejected', label: tr('Rejected') },
]

const STATUS_CHIP: Record<UserStatus, string> = {
  pending: 'bg-gold-soft text-flame',
  approved: 'bg-good-soft text-good',
  blocked: 'bg-bad-soft text-bad',
  rejected: 'bg-sunken text-ink-soft',
}

/** Admin: all accounts; block and unblock them. Server enforces is_admin on every call. */
export default function Admin() {
  const me = useAuth((s) => s.me)!
  const loadPlayers = useAuth((s) => s.loadPlayers)
  const { data, error, loading, reload } = useAsync(() => api.adminListUsers(), [])
  useRealtime(['profiles'], () => void reload({ silent: true }))
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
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

  const nq = q.trim().toLowerCase()
  const users = data.filter((u) => (filter === 'all' || u.status === filter) && (!nq || [u.display_name, u.username, u.email].some((x) => x.toLowerCase().includes(nq))))

  const setStatus = async (u: AdminUser, status: 'approved' | 'rejected' | 'blocked') => {
    setBusy(u.id + status)
    try {
      await api.adminSetStatus(u.id, status)
      toast({
        title: status === 'approved' ? tr('{0} approved', u.display_name) : status === 'blocked' ? tr('{0} blocked', u.display_name) : tr('{0} rejected', u.display_name),
        tone: status === 'approved' ? 'success' : 'default',
      })
      await reload({ silent: true })
      void loadPlayers()
    } catch (e) {
      toast({ title: tr('Could not update user'), body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader back title={tr('Admin')} subtitle={tr('{0} accounts', counts.all)} />

      <PasswordRequests />

      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none">
        {FILTERS.map((f) => (
          <Chip key={f.value} active={filter === f.value} onClick={() => setFilter(f.value)}>
            {f.label} {counts[f.value] > 0 && <span className="ml-1 tabular opacity-70">{counts[f.value]}</span>}
          </Chip>
        ))}
      </div>

      <Input className="mb-3" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={tr('Search name, username or e-mail…')} aria-label={tr('Search users')} />

      {users.length === 0 ? (
        <EmptyState
          icon="🗂️"
          title={tr('Nobody here')}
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
                          <ShieldCheck className="size-3" />{' '}{tr('ADMIN')}</span>
                      )}
                      <span className={clsx('rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase', STATUS_CHIP[u.status])}>{u.status === 'approved' ? tr('active') : tr(u.status)}</span>
                    </div>
                    <div className="truncate text-sm font-semibold text-ink-soft">@{u.username}</div>
                    <div className="truncate text-sm font-semibold text-ink-faint">{u.email}</div>
                    <div className="mt-1 text-xs font-bold text-ink-faint">{tr('Signed up {0} · {1} words', formatDate(u.created_at.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' }), u.words)}</div>
                  </div>
                </div>
                {!isMe && !u.is_admin && (
                  <div className="mt-3 flex gap-2">
                    {u.status === 'pending' && (
                      <>
                        <Button size="sm" variant="good" className="flex-1" loading={busy === u.id + 'approved'} onClick={() => void setStatus(u, 'approved')}>{tr('Approve')}</Button>
                        <Button size="sm" variant="secondary" className="flex-1" loading={busy === u.id + 'rejected'} onClick={() => void setStatus(u, 'rejected')}>{tr('Reject')}</Button>
                      </>
                    )}
                    {u.status === 'approved' && (
                      <Button size="sm" variant="secondary" className="flex-1 !text-bad" onClick={() => setBlocking(u)}>{tr('Block')}</Button>
                    )}
                    {(u.status === 'blocked' || u.status === 'rejected') && (
                      <Button size="sm" variant="good" className="flex-1" loading={busy === u.id + 'approved'} onClick={() => void setStatus(u, 'approved')}>
                        {u.status === 'blocked' ? tr('Unblock') : tr('Approve')}
                      </Button>
                    )}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <ContentReports />
      <WordReports />

      <Sheet open={!!blocking} onClose={() => setBlocking(null)} title={tr('Block user?')}>
        {blocking && (
          <div className="pb-4">
            <p className="font-semibold text-ink-soft">{tr('{0} (@{1}) will be locked out immediately and disappears from friends\' circles. Their words stay in the shared list. You can unblock them later.', blocking.display_name, blocking.username)}</p>
            <div className="mt-5 grid gap-3">
              <Button variant="danger" block loading={busy === blocking.id + 'blocked'}
                onClick={async () => {
                  await setStatus(blocking, 'blocked')
                  setBlocking(null)
                }}>{tr('Block {0}', blocking.display_name)}</Button>
              <Button variant="secondary" block onClick={() => setBlocking(null)}>{tr('Cancel')}</Button>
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
      <SectionTitle>{tr('Reported words')}</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden !p-0">
        {data.map((r) => (
          <div key={r.vocab_id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="break-words font-extrabold">{r.german}</div>
              <div className="text-sm font-semibold text-ink-soft">{r.english}</div>
              <div className="text-xs font-semibold text-ink-faint">{tr('Added by {0} · 🚩 {1}', r.added_by ?? tr('a former player'), r.reports)}</div>
            </div>
            <Link to={`/vocabulary?word=${r.vocab_id}`}><Button size="sm">{tr('Edit')}</Button></Link>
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
                  toast({ title: tr('Could not clear reports'), body: errorMessage(e), tone: 'error' })
                } finally {
                  setBusy(null)
                }
              }}
            >{tr('Word is fine')}</Button>
          </div>
        ))}
      </Card>
    </>
  )
}

/** Players who forgot their password. The admin hands over a temporary one. */
function PasswordRequests() {
  const { data, reload } = useAsync(() => api.adminPasswordRequests(), [])
  useRealtime(['notifications'], () => void reload({ silent: true }))
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<PasswordRequest | null>(null)
  const [temp, setTemp] = useState<string | null>(null)
  if (!data?.length && !confirm) return null

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
      await reload({ silent: true })
    } catch (e) {
      toast({ title: tr('Something went wrong'), body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }
  const close = () => {
    setConfirm(null)
    setTemp(null)
  }

  return (
    <>
      <SectionTitle>{tr('Password requests')}</SectionTitle>
      <div className="space-y-3">
        {(data ?? []).map((r) => (
          <Card key={r.user_id}>
            <div className="font-extrabold">{r.display_name} · @{r.username}</div>
            <div className="truncate text-sm font-semibold text-ink-faint">{r.email} · {timeAgo(r.created_at)}</div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button size="sm" onClick={() => setConfirm(r)}>{tr('Reset password')}</Button>
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => void run(() => api.adminDismissPasswordRequest(r.user_id))}>{tr('Dismiss')}</Button>
            </div>
          </Card>
        ))}
      </div>
      <Sheet open={!!confirm} onClose={close} title={temp ? tr('Temporary password') : tr('Reset password?')}>
        {confirm && (
          <div className="space-y-4 pb-4">
            {temp ? (
              <>
                <p className="select-all break-all rounded-2xl bg-sunken p-4 text-center font-mono text-2xl font-bold">{temp}</p>
                <p className="font-semibold text-ink-soft">{tr('Give it to {0} personally. It is shown only now, and they must choose a new one after logging in.', confirm.display_name)}</p>
                <Button block onClick={close}>{tr('Done')}</Button>
              </>
            ) : (
              <>
                <p className="font-semibold text-ink-soft">{tr('Anyone can send a request with an e-mail address. First make sure, for example by phone, that it really comes from {0}. They are signed out on all devices.', confirm.display_name)}</p>
                <Button block loading={busy} onClick={() => void run(async () => setTemp(await api.adminResetPassword(confirm.user_id)))}>{tr('Create temporary password')}</Button>
                <Button block variant="secondary" onClick={close}>{tr('Cancel')}</Button>
              </>
            )}
          </div>
        )}
      </Sheet>
    </>
  )
}

const KIND: Record<ContentReport['kind'], string> = {
  player: 'Player',
  hint: 'Memory hint',
  duel_message: 'Message',
  challenge: '5-question exam',
  challenge_message: 'Message',
}

/** Reported players and content. Players are blocked in the list above. */
function ContentReports() {
  const { data, reload } = useAsync(() => api.adminContentReports(), [])
  const [busy, setBusy] = useState<string | null>(null)
  if (!data?.length) return null
  const resolve = async (id: string, remove: boolean) => {
    setBusy(id)
    try {
      await api.adminResolveReport(id, remove)
      await reload({ silent: true })
    } catch (e) {
      toast({ title: tr('Something went wrong'), body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(null)
    }
  }
  return (
    <>
      <SectionTitle>{tr('Reports')}</SectionTitle>
      <div className="space-y-3">
        {data.map((r) => (
          <Card key={r.id}>
            <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr(KIND[r.kind])} · {timeAgo(r.created_at)}</div>
            <p className="mt-1 whitespace-pre-line break-words font-bold">{r.snapshot}</p>
            {r.reason && <p className="mt-1 break-words text-sm font-semibold text-ink-soft">„{r.reason}“</p>}
            <p className="mt-1 text-xs font-semibold text-ink-faint">{tr('From {0} about {1}', r.reporter, r.reported)}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {r.kind !== 'player' && <Button size="sm" variant="danger" disabled={busy === r.id} onClick={() => void resolve(r.id, true)}>{tr('Remove content')}</Button>}
              <Button size="sm" variant="secondary" disabled={busy === r.id} onClick={() => void resolve(r.id, false)}>{tr('Close report')}</Button>
            </div>
          </Card>
        ))}
      </div>
    </>
  )
}
