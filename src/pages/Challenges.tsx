import { tr } from '../lib/i18n'
import { Link, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { ChevronRight, Plus } from 'lucide-react'
import { api } from '../lib/api'
import { timeAgo } from '../lib/text'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { useAuth } from '../stores/auth'
import type { Challenge } from '../lib/types'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorState, PageSkeleton } from '../components/ui/States'

/** Direct challenges between friends: custom exams and live duels. */
export default function Challenges() {
  const navigate = useNavigate()
  const meId = useAuth((s) => s.me?.id) ?? ''
  const { data, error, loading, reload } = useAsync(() => api.friendChallenges(), [])
  useRealtime(['challenges', 'challenge_players'], () => void reload({ silent: true }))
  useOnResume(() => void reload({ silent: true }))

  if (loading && !data) return <PageSkeleton />
  const all = data ?? []
  const forYou = all.filter((c) => c.status !== 'finished' && needsMe(c, meId))
  const waiting = all.filter((c) => c.status !== 'finished' && !needsMe(c, meId))
  const done = all.filter((c) => c.status === 'finished')

  return (
    <div>
      <PageHeader back title={tr('Challenges')} subtitle={tr('Test your friends')} />
      <Button block size="lg" icon={<Plus className="size-5" strokeWidth={3} />} onClick={() => navigate('/challenges/new')}>{tr('New challenge')}</Button>
      {error && !data ? (
        <ErrorState message={error} onRetry={() => void reload()} />
      ) : all.length === 0 ? (
        <EmptyState icon="🎯" title={tr('No challenges yet')} body={tr('Write five questions for a friend, or race them live.')} />
      ) : (
        <>
          <Group title={tr('Your turn')} items={forYou} meId={meId} />
          <Group title={tr('Waiting for friends')} items={waiting} meId={meId} />
          <Group title={tr('Finished')} items={done} meId={meId} />
        </>
      )}
    </div>
  )
}

function needsMe(c: Challenge, meId: string) {
  if (c.status === 'pending') return c.opponent.id === meId
  const mine = c.players.find((p) => p.user_id === meId)
  return !!mine && !mine.finished
}

function Group({ title, items, meId }: { title: string; items: Challenge[]; meId: string }) {
  if (!items.length) return null
  return (
    <>
      <SectionTitle>{title}</SectionTitle>
      <Card className="divide-y divide-line overflow-hidden !p-0">
        {items.map((c) => (
          <Row key={c.id} c={c} meId={meId} />
        ))}
      </Card>
    </>
  )
}

function Row({ c, meId }: { c: Challenge; meId: string }) {
  const other = c.creator.id === meId ? c.opponent : c.creator
  const finished = c.status === 'finished'
  const result = !finished ? null : !c.winner_id ? tr('Draw') : c.winner_id === meId ? tr('Won') : tr('Lost')
  return (
    <Link to={`/challenges/${c.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-sunken">
      <Avatar emoji={other.avatar_emoji} tone="p2" />
      <div className="min-w-0 flex-1">
        <div className="truncate font-extrabold">{c.title ?? (c.kind === 'live' ? tr('Live duel') : tr('5-question exam'))}</div>
        <div className="truncate text-sm font-semibold text-ink-soft">
          {c.kind === 'live' ? '⚡' : '🎯'} {c.creator.id === meId ? tr('You → {0}', other.display_name) : tr('{0} → you', other.display_name)} · {timeAgo(c.created_at)}
        </div>
      </div>
      {result && (
        <span className={clsx('rounded-full px-2.5 py-1 text-xs font-extrabold', result === 'Won' ? 'bg-good-soft text-good' : result === 'Lost' ? 'bg-bad-soft text-bad' : 'bg-sunken text-ink-soft')}>
          {result}
        </span>
      )}
      <ChevronRight className="size-5 shrink-0 text-ink-faint" />
    </Link>
  )
}
