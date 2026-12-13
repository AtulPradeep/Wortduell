import { tr, trServer } from '../lib/i18n'
import { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { CheckCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import { errorMessage } from '../lib/supabase'
import { timeAgo } from '../lib/text'
import type { AppNotification } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card } from '../components/ui/Card'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

const ICON: Record<string, string> = {
  duel_result: '🏆',
  penalty: '💸',
  duel_finished: '🏁',
  duel_started: '⚔️',
  words_done: '✍️',
  punishment: '⚖️',
  achievement: '🏅',
  settings: '⚙️',
  friend: '👋',
  signup: '🆕',
  approved: '🎉',
  challenge: '🎯',
  stump: '🧩',
  report: '🚩',
  password: '🔑',
}

export default function Notifications() {
  const me = useAuth((s) => s.me)
  const navigate = useNavigate()
  const { data, error, loading, reload, setData } = useAsync(() => api.notifications())
  useRealtime(['notifications'], () => void reload({ silent: true }))

  const unreadIds = useMemo(() => (data ?? []).filter((n) => !n.read_at).map((n) => n.id), [data])

  const markRead = async (ids: number[]) => {
    if (!ids.length) return
    const now = new Date().toISOString()
    setData((d) => d?.map((n) => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n)) ?? d)
    try {
      await api.markNotificationsRead(ids)
    } catch (e) {
      toast({ title: errorMessage(e), tone: 'error' })
      void reload({ silent: true })
    }
  }

  // auto-mark what's on screen as read after a moment
  useEffect(() => {
    if (!unreadIds.length) return
    const t = setTimeout(() => void markRead(unreadIds), 1500)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unreadIds.join(',')])

  if (loading && !data) return <PageSkeleton />
  if (error && !data) return <ErrorState message={error} onRetry={() => void reload()} />
  if (!data || !me) return null

  const todayStr = new Date().toDateString()
  const groups: { label: string; items: AppNotification[] }[] = [
    { label: tr('Today'), items: data.filter((n) => new Date(n.created_at).toDateString() === todayStr) },
    { label: tr('Earlier'), items: data.filter((n) => new Date(n.created_at).toDateString() !== todayStr) },
  ].filter((g) => g.items.length)

  return (
    <div>
      <PageHeader
        title={tr('Notifications')}
        back
        right={
          unreadIds.length > 0 && (
            <Button size="sm" variant="ghost" icon={<CheckCheck className="size-4" />} onClick={() => void markRead(unreadIds)}>{tr('Mark all read')}</Button>
          )
        }
      />
      {data.length === 0 ? (
        <EmptyState icon="🔔" title={tr('All quiet')} body={tr('You\'ll hear here when friends play or add you, punishments happen or you unlock achievements.')} />
      ) : (
        <div className="space-y-5">
          {groups.map((g) => (
            <section key={g.label}>
              <h3 className="mb-2 px-1 text-xs font-extrabold uppercase tracking-wider text-ink-faint">{g.label}</h3>
              <Card className="divide-y divide-line overflow-hidden !p-0">
                {g.items.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (!n.read_at) void markRead([n.id])
                      if (n.link) navigate(n.link)
                    }}
                    className={clsx('flex w-full items-start gap-3 px-4 py-3 text-left active:bg-sunken', !n.read_at && 'bg-brand-soft/40')}
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-sunken text-xl">{ICON[n.kind] ?? '🔔'}</span>
                    <div className="min-w-0 flex-1">
                      <div className="font-extrabold leading-snug">{trServer(n.title)}</div>
                      {n.body && <div className="text-sm font-semibold text-ink-soft">{trServer(n.body)}</div>}
                      <div className="mt-0.5 text-xs font-bold text-ink-faint">{timeAgo(n.created_at)}</div>
                    </div>
                    {!n.read_at && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-brand" aria-label={tr('Unread')} />}
                  </button>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
