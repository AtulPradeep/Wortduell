import { useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { Bell, ChevronRight, LogOut, Scale, Settings as SettingsIcon, ShieldCheck, Trophy, UserPlus, Users } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth, useTone } from '../stores/auth'
import { levelFor, PLAYER_LEVELS } from '../lib/levels'
import { formatDate } from '../lib/text'
import { PageHeader } from '../components/ui/PageHeader'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { ProgressBar } from '../components/ui/Progress'
import { AnimatedNumber } from '../components/ui/AnimatedNumber'
import { Button } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { ErrorState, PageSkeleton } from '../components/ui/States'

export default function Profile() {
  const { me, signOut } = useAuth()
  const tone = useTone()
  const [confirmOut, setConfirmOut] = useState(false)
  const { data, error, loading, reload } = useAsync(async () => {
    const [dash, achievements, unlocked] = await Promise.all([api.dashboard(), api.achievements(), api.unlocked()])
    return { dash, achievements, unlocked }
  })
  useRealtime(['player_stats', 'notifications', 'friendships'], () => void reload({ silent: true }))

  if (loading && !data) return <PageSkeleton />
  if (error || !data || !me) return <ErrorState message={error ?? 'Could not load your profile.'} onRetry={() => void reload()} />

  const { dash, achievements, unlocked } = data
  const mine = dash.me
  const friends = dash.friends
  const s = mine.stats
  const lvl = levelFor(s.xp)
  const myUnlocked = new Map(unlocked.filter((u) => u.user_id === me.id).map((u) => [u.key, u.unlocked_at]))
  // friends who unlocked each achievement (RLS only returns you + friends)
  const friendsByKey = new Map<string, typeof friends>()
  for (const u of unlocked) {
    if (u.user_id === me.id) continue
    const f = friends.find((x) => x.id === u.user_id)
    if (f) friendsByKey.set(u.key, [...(friendsByKey.get(u.key) ?? []), f])
  }

  const stats: [string, number | string, string?][] = [
    ['XP', s.xp, '⭐'],
    ['Win streak', s.current_streak, '🔥'],
    ['Longest streak', s.longest_streak, '🏔️'],
    ['Learning streak', `${mine.learning_streak}d`, '📅'],
    ['Words learned', mine.words_learned, '📚'],
    ['Mastered', mine.words_mastered, '🎯'],
    ['Contributed', s.words_contributed, '✍️'],
    ['W / L / D', `${s.wins} / ${s.losses} / ${s.draws}`, '⚔️'],
  ]

  return (
    <div>
      <PageHeader title="Profile" right={<Link to="/settings" aria-label="Settings" className="grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken"><SettingsIcon className="size-6" /></Link>} />

      <Card className="mesh text-center">
        <Avatar emoji={me.avatar_emoji} tone={tone(me.id)} size="xl" ring className="mx-auto" />
        <h2 className="mt-3 font-display text-3xl font-extrabold">{me.display_name}</h2>
        <div className="text-sm font-bold text-ink-faint">@{me.username}{me.is_admin && ' · admin'}</div>
        <div className="mt-1 font-extrabold text-brand">{lvl.current.icon} {lvl.current.name}</div>
        <div className="mx-auto mt-4 max-w-xs">
          <ProgressBar value={lvl.progress} max={1} tone="gold" height="h-4" />
          <div className="mt-1.5 flex justify-between text-xs font-extrabold text-ink-soft">
            <span><AnimatedNumber value={s.xp} /> XP</span>
            <span>{lvl.next ? `${lvl.toNext} XP to ${lvl.next.name}` : 'Max level!'}</span>
          </div>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([label, value, icon]) => (
          <Card key={label} className="p-3">
            <div className="text-xl">{icon}</div>
            <div className="mt-1 font-display text-2xl font-extrabold tabular">
              {typeof value === 'number' ? <AnimatedNumber value={value} /> : value}
            </div>
            <div className="text-xs font-extrabold uppercase tracking-wide text-ink-faint">{label}</div>
          </Card>
        ))}
      </div>

      <SectionTitle action={<Link to="/friends" className="text-sm font-extrabold text-brand">Manage</Link>}>Friends</SectionTitle>
      {friends.length === 0 ? (
        <Link to="/friends">
          <Card interactive className="flex items-center gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
              <UserPlus className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">Add friends to duel</div>
              <div className="text-sm font-semibold text-ink-soft">Search by username or e-mail</div>
            </div>
            <ChevronRight className="size-5 text-ink-faint" />
          </Card>
        </Link>
      ) : (
        <Link to="/friends">
          <Card interactive className="flex items-center gap-3">
            <div className="flex -space-x-3">
              {friends.slice(0, 5).map((f) => (
                <Avatar key={f.id} emoji={f.avatar_emoji} tone={tone(f.id)} className="ring-2 ring-elev" />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">
                {friends.length} friend{friends.length === 1 ? '' : 's'}
              </div>
              <div className="truncate text-sm font-semibold text-ink-soft">
                {friends.slice(0, 3).map((f) => f.display_name).join(', ')}
                {friends.length > 3 ? ` +${friends.length - 3}` : ''}
              </div>
            </div>
            {!!dash.friend_requests && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-bad px-1.5 text-xs font-extrabold text-white">{dash.friend_requests}</span>}
            <ChevronRight className="size-5 text-ink-faint" />
          </Card>
        </Link>
      )}

      <SectionTitle>Levels</SectionTitle>
      <Card className="p-2">
        {PLAYER_LEVELS.map((l, i) => {
          const reached = i <= lvl.index
          return (
            <div key={l.name} className={clsx('flex items-center gap-3 rounded-2xl px-3 py-2.5', i === lvl.index && 'bg-brand-soft')}>
              <span className={clsx('text-2xl', !reached && 'opacity-30 grayscale')}>{l.icon}</span>
              <span className={clsx('flex-1 font-extrabold', !reached && 'text-ink-faint')}>{l.name}</span>
              <span className="text-sm font-bold text-ink-faint tabular">{l.min.toLocaleString()} XP</span>
              {reached && <span className="text-good">✓</span>}
            </div>
          )
        })}
      </Card>

      <SectionTitle action={<span className="text-sm font-bold text-ink-faint">{myUnlocked.size}/{achievements.length}</span>}>Achievements</SectionTitle>
      {achievements.length === 0 ? (
        <Card className="text-center text-ink-soft">No achievements configured.</Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {achievements.map((a) => {
            const at = myUnlocked.get(a.key)
            return (
              <Card key={a.key} className={clsx('relative p-3', !at && 'opacity-60')}>
                {!!friendsByKey.get(a.key)?.length && (
                  <span className="absolute right-2 top-2 flex -space-x-2" title={`Unlocked by ${friendsByKey.get(a.key)!.map((f) => f.display_name).join(', ')}`}>
                    {friendsByKey.get(a.key)!.slice(0, 3).map((f) => (
                      <Avatar key={f.id} emoji={f.avatar_emoji} tone={tone(f.id)} size="sm" className="size-6 text-xs ring-2 ring-elev" />
                    ))}
                  </span>
                )}
                <div className={clsx('text-3xl', !at && 'grayscale')}>{a.icon}</div>
                <div className="mt-1 font-extrabold leading-tight">{a.title}</div>
                <div className="text-xs font-semibold text-ink-soft">{a.description}</div>
                <div className={clsx('mt-2 text-xs font-extrabold', at ? 'text-good' : 'text-gold')}>
                  {at ? `Unlocked ${formatDate(at.slice(0, 10))}` : `+${a.xp_reward} XP`}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <SectionTitle>More</SectionTitle>
      <Card className="divide-y divide-line p-0">
        <MenuLink to="/friends" icon={<Users className="size-5 text-p1" />} label="Friends" badge={dash.friend_requests} />
        {me.is_admin && <MenuLink to="/admin" icon={<ShieldCheck className="size-5 text-good" />} label="Admin panel" badge={dash.pending_approvals} />}
        <MenuLink to="/leaderboard" icon={<Trophy className="size-5 text-gold" />} label="Leaderboard & stats" />
        <MenuLink to="/punishments" icon={<Scale className="size-5 text-p2" />} label="Punishments" badge={dash.open_punishments} />
        <MenuLink to="/notifications" icon={<Bell className="size-5 text-brand" />} label="Notifications" badge={dash.unread_notifications} />
        <MenuLink to="/settings" icon={<SettingsIcon className="size-5 text-ink-soft" />} label="Settings" />
        <button onClick={() => setConfirmOut(true)} className="flex h-14 w-full items-center gap-3 px-4 font-extrabold text-bad active:bg-sunken">
          <LogOut className="size-5" /> Sign out
        </button>
      </Card>

      <Sheet open={confirmOut} onClose={() => setConfirmOut(false)} title="Sign out?">
        <p className="font-semibold text-ink-soft">Your progress is saved in the cloud. You can sign back in any time.</p>
        <div className="mt-4 grid grid-cols-2 gap-2 pb-2">
          <Button variant="secondary" onClick={() => setConfirmOut(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => void signOut()}>Sign out</Button>
        </div>
      </Sheet>
    </div>
  )
}

function MenuLink({ to, icon, label, badge }: { to: string; icon: React.ReactNode; label: string; badge?: number }) {
  return (
    <Link to={to} className="flex h-14 items-center gap-3 px-4 font-extrabold active:bg-sunken">
      {icon}
      <span className="flex-1">{label}</span>
      {!!badge && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-bad px-1.5 text-xs font-extrabold text-white">{badge}</span>}
      <ChevronRight className="size-5 text-ink-faint" />
    </Link>
  )
}
