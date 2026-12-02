import { tr } from '../lib/i18n'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { api } from '../lib/api'
import { errorMessage } from '../lib/supabase'
import { useAsync } from '../hooks/useAsync'
import { useOnResume, useRealtime } from '../hooks/useRealtime'
import { toast } from '../stores/ui'
import { Button } from './ui/Button'
import { Card, SectionTitle } from './ui/Card'
import { ProgressBar } from './ui/Progress'

/** Streak freeze, team goal, trickiest word, recap and the challenge banner, around `children`. Only `children` if the server lacks them. */
export function HomeExtras({ onChanged, children }: { onChanged: () => void; children: React.ReactNode }) {
  const { data: x, reload } = useAsync(() => api.homeExtras(), [])
  useRealtime(['challenges', 'quiz_attempts'], () => void reload({ silent: true }))
  useOnResume(() => void reload({ silent: true }))
  const [busy, setBusy] = useState(false)
  if (!x) return <>{children}</>

  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true)
    try {
      await fn()
      toast({ title: done, tone: 'success' })
      await reload({ silent: true })
      onChanged()
    } catch (e) {
      toast({ title: tr('Something went wrong'), body: errorMessage(e), tone: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {x.freeze.available && (
        <Card className="mt-3 flex items-center gap-3 bg-p1-soft">
          <span className="text-3xl">🧊</span>
          <div className="min-w-0 flex-1">
            <div className="font-extrabold">{tr('Save your {0}-day streak', x.freeze.streak)}</div>
            <div className="text-sm font-semibold text-ink-soft">{tr('You missed yesterday. Today is the last chance.')}</div>
          </div>
          <Button size="sm" loading={busy} disabled={!x.freeze.affordable} onClick={() => void run(() => api.useStreakFreeze(), tr('Streak saved 🧊'))}>{tr('{0} XP', x.freeze.cost)}</Button>
        </Card>
      )}

      <SectionTitle action={<Link to="/recap" className="text-sm font-extrabold text-brand">{tr('Recap')}</Link>}>{tr('This week')}</SectionTitle>
      <Card>
        <div className="flex items-center justify-between">
          <span className="font-extrabold">{tr('👥 Team goal')}</span>
          <span className="font-display font-extrabold tabular">{x.team.done}/{x.team.goal}</span>
        </div>
        <ProgressBar value={x.team.done} max={x.team.goal} tone={x.team.done >= x.team.goal ? 'good' : 'brand'} className="mt-2" />
        <div className="mt-2 text-sm font-semibold text-ink-soft">{tr('{0} · you: {1}', x.team.members > 1 ? tr('Words learned by you and your friends') : tr('Words learned this week. Add friends to team up.'), x.team.mine)}</div>
        {x.team.done >= x.team.goal && x.team.mine > 0 && !x.team.claimed && (
          <Button block className="mt-3" variant="gold" loading={busy} onClick={() => void run(() => api.claimTeamGoal(), tr('+{0} XP for the team 🎉', x.team.reward))}>{tr('Claim {0} XP', x.team.reward)}</Button>
        )}
      </Card>
      {x.trickiest && (
        <Card className="mt-3 flex items-center gap-3">
          <span className="text-3xl">🧩</span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-extrabold uppercase tracking-wider text-ink-faint">{tr('Trickiest word')}</div>
            <div className="break-words font-display text-xl font-extrabold">{x.trickiest.german}</div>
            <div className="text-sm font-semibold text-ink-soft">{tr('{0} · stumped {1}× · by {2}', x.trickiest.english, x.trickiest.count, x.trickiest.mine ? 'you' : x.trickiest.author)}</div>
          </div>
        </Card>
      )}

      {children}

      <Link to="/challenges" className="brand-gradient mt-4 flex items-center gap-3 rounded-[2rem] p-5 text-white shadow-pop">
        <span className="text-4xl">🎯</span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-extrabold leading-tight">{tr('Challenge your friends and increase your XP')}</div>
          <div className="mt-1 text-sm font-bold text-white/90">
            {x.open_challenges ? tr('{0} challenge{1} waiting for you!', x.open_challenges, x.open_challenges === 1 ? '' : 's') : tr('Win a live duel: +10 XP')}
          </div>
        </div>
        <ChevronRight className="size-6 shrink-0" />
      </Link>
    </>
  )
}
