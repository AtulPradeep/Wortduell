import { tr, trServer } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { GraduationCap } from 'lucide-react'
import { api } from '../lib/api'
import { MISSED_DAY_PENALTY, MISSED_TASK_PENALTY } from '../lib/levels'
import type { DailyChallenge } from '../lib/types'
import { Sheet } from './ui/Sheet'
import { Button } from './ui/Button'

const KEY = 'wd-tasks-popup'
const today = () => new Date().toLocaleDateString('sv') // YYYY-MM-DD, local

function seenToday() {
  try {
    return localStorage.getItem(KEY) === today()
  } catch {
    return true // storage unavailable: never nag
  }
}

/** Once a day, when the app opens: where the daily tasks are and what missing them costs. */
export function DailyTasksPopup({ paused }: { paused: boolean }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [tasks, setTasks] = useState<DailyChallenge[] | null>(null)

  useEffect(() => {
    if (paused || open || seenToday()) return
    let cancelled = false
    api
      .challenges()
      .then((t) => {
        if (cancelled) return
        setTasks(t ?? [])
        setOpen(true)
      })
      .catch(() => {
        /* offline or not a player: skip today's popup */
      })
    return () => {
      cancelled = true
    }
  }, [paused, open])

  const close = () => {
    setOpen(false)
    try {
      localStorage.setItem(KEY, today())
    } catch {
      /* storage unavailable */
    }
  }

  const penalised = (tasks ?? []).filter((c) => (c.penalty ?? 0) > 0)
  const openTasks = penalised.filter((c) => c.progress < c.target)
  const penalty = penalised[0]?.penalty ?? MISSED_TASK_PENALTY

  return (
    <Sheet open={open} onClose={close} title={tr('Your daily tasks')}>
      <div className="space-y-3 pb-2">
        <div className="flex items-center gap-3 rounded-2xl bg-brand-soft px-4 py-3">
          <GraduationCap className="size-7 shrink-0 text-brand" />
          <div className="text-sm font-bold">
            {tr('Find them in the Learn tab under “Daily challenges”.')}
          </div>
        </div>

        <ul className="space-y-2 text-sm font-semibold text-ink-soft">
          <li>⏰ {tr('Each task still open at midnight costs {0} XP.', penalty)}</li>
          <li>🎧🎙️ {tr('Listening and speaking are free — no XP lost if you skip them.')}</li>
          <li>💸 {tr('Missing your daily words or the duel costs another {0} XP each.', MISSED_DAY_PENALTY)}</li>
        </ul>

        {openTasks.length > 0 ? (
          <div className="rounded-2xl bg-bad-soft p-3">
            <div className="mb-1.5 text-sm font-extrabold text-bad">
              {tr('Still open today: −{0} XP at risk', openTasks.length * penalty)}
            </div>
            <ul className="space-y-1 text-sm font-bold">
              {openTasks.map((c) => (
                <li key={c.key} className="flex items-center gap-2">
                  <span>{c.icon}</span>
                  <span className="min-w-0 flex-1 truncate">{trServer(c.title)}</span>
                  <span className="shrink-0 tabular text-ink-soft">{c.progress}/{c.target}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : penalised.length > 0 ? (
          <div className="rounded-2xl bg-good-soft px-4 py-3 text-sm font-bold text-good">✅ {tr('All daily tasks done — no XP lost tonight.')}</div>
        ) : null}

        <div className="flex gap-2 pt-1">
          <Button variant="secondary" block onClick={close}>{tr('Got it')}</Button>
          <Button
            block
            onClick={() => {
              close()
              navigate('/learn')
            }}
          >
            {tr('Go to tasks')}
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
