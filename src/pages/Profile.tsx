import { locale, tr, trServer } from '../lib/i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { Bell, BookOpen, ChevronRight, LogOut, NotebookPen, Printer, Scale, Settings as SettingsIcon, ShieldCheck, Trophy, UserPlus } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useRealtime } from '../hooks/useRealtime'
import { useAuth, useTone } from '../stores/auth'
import { levelFor, PLAYER_LEVELS } from '../lib/levels'
import { formatDate } from '../lib/text'
import { PageHeader } from '../components/ui/PageHeader'
import { UsageCard } from '../components/UsageCard'
import { Card, SectionTitle } from '../components/ui/Card'
import { Avatar } from '../components/ui/Avatar'
import { ProgressBar } from '../components/ui/Progress'
import { AnimatedNumber } from '../components/ui/AnimatedNumber'
import { Button } from '../components/ui/Button'
import { Sheet } from '../components/ui/Sheet'
import { ErrorState, PageSkeleton } from '../components/ui/States'
import { useMistakes } from '../lib/mistakes'
import type { Certificate as Cert } from '../lib/types'
import { Certificate, ordinal, usePrintCertificate } from '../components/Certificate'
import { YearChallengeCard } from '../components/YearChallengeCard'

export default function Profile() {
  const { me, signOut } = useAuth()
  const tone = useTone()
  const [confirmOut, setConfirmOut] = useState(false)
  const [openCert, setOpenCert] = useState<Cert | null>(null)
  const printer = usePrintCertificate()
  const mistakeCount = useMistakes().length
  const { data, error, loading, reload } = useAsync(async () => {
    // the challenge and certificates are extras: the profile still loads if they fail
    const [dash, achievements, unlocked, challenge, certificates] = await Promise.all([
      api.dashboard(), api.achievements(), api.unlocked(),
      api.yearChallenge().catch(() => null), api.certificates().catch(() => [] as Cert[]),
    ])
    return { dash, achievements, unlocked, challenge, certificates }
  })
  useRealtime(['player_stats', 'notifications', 'friendships'], () => void reload({ silent: true }))

  if (loading && !data) return <PageSkeleton />
  if (error || !data || !me) return <ErrorState message={error ?? 'Could not load your profile.'} onRetry={() => void reload()} />

  const { dash, achievements, unlocked, challenge, certificates } = data
  const championOf = certificates.filter((c) => c.kind === 'champion')
  const showChallenge = !!challenge && challenge.phase !== 'settled'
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
    [tr('Daily streak'), mine.daily_streak ?? 0, '🔥'],
    [tr('Win streak'), s.current_streak, '⚔️'],
    [tr('Longest streak'), s.longest_streak, '🏔️'],
    [tr('Learning streak'), mine.learning_streak, '📅'],
    [tr('Words learned'), mine.words_learned, '📚'],
    [tr('Mastered'), mine.words_mastered, '🎯'],
    [tr('Contributed'), s.words_contributed, '✍️'],
    [tr('This week'), mine.words_this_week, '🗓️'],
    [tr('Loss counter'), `${s.loss_counter}/${dash.settings.loss_threshold}`, '⚖️'],
    [tr('W / L / D'), `${s.wins}/${s.losses}/${s.draws}`, '⚔️'],
  ]

  return (
    <div>
      <PageHeader title={tr('Profile')} right={<Link to="/settings" aria-label={tr('Settings')} className="grid size-11 place-items-center rounded-2xl text-ink-soft active:bg-sunken"><SettingsIcon className="size-6" /></Link>} />

      <Card className="mesh text-center">
        <Avatar emoji={me.avatar_emoji} tone={tone(me.id)} size="xl" ring className="mx-auto" />
        <h2 className="mt-3 font-display text-3xl font-extrabold">{me.display_name}</h2>
        <div className="text-sm font-bold text-ink-faint">@{me.username}{me.is_admin && tr(' · admin')}</div>
        <div className="mt-1 font-extrabold text-brand">{lvl.current.icon} {tr(lvl.current.name)}</div>
        {championOf.map((c) => (
          <div key={c.id} className="mx-auto mt-2 w-fit rounded-full bg-gradient-to-r from-[#f7d774] to-[#c9971c] px-3 py-1 text-sm font-extrabold text-[#3b2a0f] shadow-card">
            👑 {tr('Champion of the Year {0}', c.year)}
          </div>
        ))}
        <div className="mx-auto mt-4 max-w-xs">
          <ProgressBar value={lvl.progress} max={1} tone="gold" height="h-4" />
          <div className="mt-1.5 flex justify-between text-xs font-extrabold text-ink-soft">
            <span><AnimatedNumber value={s.xp} />{' '}{tr('XP')}</span>
            <span>{lvl.next ? tr('{0} XP to {1}', lvl.toNext, tr(lvl.next.name)) : tr('Max level!')}</span>
          </div>
        </div>
      </Card>

      {showChallenge && <YearChallengeCard challenge={challenge} onPhaseChange={() => void reload({ silent: true })} />}

      <div className="mt-4 grid grid-cols-3 gap-2">
        {stats.map(([label, value, icon]) => (
          <Card key={label} className="!p-3">
            <div className="text-xl">{icon}</div>
            <div className="mt-1 font-display text-xl font-extrabold tabular">
              {typeof value === 'number' ? <AnimatedNumber value={value} /> : value}
            </div>
            <div className="text-xs font-bold leading-tight text-ink-faint">{label}</div>
          </Card>
        ))}
      </div>

      {(certificates.length > 0 || showChallenge) && (
        <>
          <SectionTitle action={certificates.length > 0 ? <span className="text-sm font-bold text-ink-faint">{certificates.length}</span> : undefined}>{tr('Certificates')}</SectionTitle>
          {certificates.length === 0 ? (
            <Card className="flex items-center gap-3">
              <div className="text-3xl grayscale">📜</div>
              <div className="text-sm font-semibold text-ink-soft">{tr('Take part in the {0} to earn your first certificate. The winner gets the champion certificate.', trServer(challenge?.title ?? ''))}</div>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {certificates.map((c) => (
                <button key={c.id} onClick={() => setOpenCert(c)} className="block rounded-[var(--radius-card)] text-left transition-transform active:scale-[.98]" aria-label={tr('Open certificate')}>
                  <Certificate cert={c} />
                  <div className="mt-1.5 px-1 text-xs font-extrabold text-ink-faint">
                    {c.kind === 'champion' ? `👑 ${trServer(c.title)}` : tr('{0} · {1} of {2}', trServer(c.event), ordinal(c.rank), c.participants)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      <UsageCard />

      <SectionTitle action={<Link to="/friends" className="text-sm font-extrabold text-brand">{tr('Manage')}</Link>}>{tr('Friends')}</SectionTitle>
      {friends.length === 0 ? (
        <Link to="/friends">
          <Card interactive className="flex items-center gap-3">
            <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
              <UserPlus className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-extrabold">{tr('Add friends to duel')}</div>
              <div className="text-sm font-semibold text-ink-soft">{tr('Search by username or e-mail')}</div>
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
              <div className="font-extrabold">{tr('{0} friend{1}', friends.length, friends.length === 1 ? '' : 's')}</div>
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

      <Card className="mt-4 divide-y divide-line overflow-hidden !p-0">
        {me.is_admin && <MenuLink to="/admin" icon={<ShieldCheck className="size-5 text-good" />} label={tr('Admin panel')} />}
        <MenuLink to="/mistakes" icon={<NotebookPen className="size-5 text-bad" />} label={tr('My mistakes')} badge={mistakeCount} />
        <MenuLink to="/leaderboard" icon={<Trophy className="size-5 text-gold" />} label={tr('Leaderboard & stats')} />
        <MenuLink to="/punishments" icon={<Scale className="size-5 text-p2" />} label={tr('Punishments')} badge={dash.open_punishments} />
        <MenuLink to="/notifications" icon={<Bell className="size-5 text-brand" />} label={tr('Notifications')} badge={dash.unread_notifications} />
        <MenuLink to="/guide" icon={<BookOpen className="size-5 text-brand" />} label={tr('How to use Wortduell')} />
        <MenuLink to="/settings" icon={<SettingsIcon className="size-5 text-ink-soft" />} label={tr('Settings')} />
      </Card>

      <SectionTitle>{tr('Levels')}</SectionTitle>
      <Card className="!p-2">
        {PLAYER_LEVELS.map((l, i) => {
          const reached = i <= lvl.index
          return (
            <div key={l.name} className={clsx('flex items-center gap-3 rounded-2xl px-3 py-2.5', i === lvl.index && 'bg-brand-soft')}>
              <span className={clsx('text-2xl', !reached && 'opacity-30 grayscale')}>{l.icon}</span>
              <span className={clsx('flex-1 font-extrabold', !reached && 'text-ink-faint')}>{tr(l.name)}</span>
              <span className="text-sm font-bold text-ink-faint tabular">{tr('{0} XP', l.min.toLocaleString(locale))}</span>
              {reached && <span className="text-good">✓</span>}
            </div>
          )
        })}
      </Card>

      <SectionTitle action={<span className="text-sm font-bold text-ink-faint">{myUnlocked.size}/{achievements.length}</span>}>{tr('Achievements')}</SectionTitle>
      {achievements.length === 0 ? (
        <Card className="text-center text-ink-soft">{tr('No achievements configured.')}</Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {achievements.map((a) => {
            const at = myUnlocked.get(a.key)
            return (
              <Card key={a.key} className={clsx('relative !p-3', !at && 'opacity-60')}>
                {!!friendsByKey.get(a.key)?.length && (
                  <span className="absolute right-2 top-2 flex -space-x-2" title={tr('Unlocked by {0}', friendsByKey.get(a.key)!.map((f) => f.display_name).join(', '))}>
                    {friendsByKey.get(a.key)!.slice(0, 3).map((f) => (
                      <Avatar key={f.id} emoji={f.avatar_emoji} tone={tone(f.id)} size="sm" className="size-6 text-xs ring-2 ring-elev" />
                    ))}
                  </span>
                )}
                <div className={clsx('text-3xl', !at && 'grayscale')}>{a.icon}</div>
                <div className="mt-1 font-extrabold leading-tight">{trServer(a.title)}</div>
                <div className="text-xs font-semibold text-ink-soft">{trServer(a.description)}</div>
                <div className={clsx('mt-2 text-xs font-extrabold', at ? 'text-good' : 'text-gold')}>
                  {at ? tr('Unlocked {0}', formatDate(at.slice(0, 10))) : tr('+{0} XP', a.xp_reward)}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Button className="mt-6" block variant="secondary" icon={<LogOut className="size-5" />} onClick={() => setConfirmOut(true)}>{tr('Sign out')}</Button>

      <Sheet open={!!openCert} onClose={() => setOpenCert(null)} title={openCert?.kind === 'champion' ? trServer(openCert.title) : tr('Certificate of Participation')}>
        {openCert && (
          <div className="pb-2">
            <Certificate cert={openCert} />
            <Button className="mt-4" block icon={<Printer className="size-5" />} onClick={() => printer.print(openCert)}>{tr('Print or save as PDF')}</Button>
          </div>
        )}
      </Sheet>
      {printer.node}

      <Sheet open={confirmOut} onClose={() => setConfirmOut(false)} title={tr('Sign out?')}>
        <p className="font-semibold text-ink-soft">{tr('Your progress is saved in the cloud. You can sign back in any time.')}</p>
        <div className="mt-4 grid grid-cols-2 gap-2 pb-2">
          <Button variant="secondary" onClick={() => setConfirmOut(false)}>{tr('Cancel')}</Button>
          <Button variant="danger" onClick={() => void signOut()}>{tr('Sign out')}</Button>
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
