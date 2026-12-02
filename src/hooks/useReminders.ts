import { tr } from '../lib/i18n'
import { useEffect } from 'react'
import { api } from '../lib/api'
import { showSystemNotification } from '../lib/notify'
import { useAuth } from '../stores/auth'

/**
 * Local reminders while the app/PWA is running (foreground or backgrounded tab).
 * Checks every minute whether a configured reminder time has passed today and
 * the matching task is still open; each slot fires at most once per day per device.
 * (Push while the app is fully closed needs Web Push — see docs/NOTIFICATIONS.md.)
 */
export function useReminders() {
  const prefs = useAuth((s) => s.prefs)
  const me = useAuth((s) => s.me)

  useEffect(() => {
    if (!prefs?.notifications_enabled || !me) return
    const check = async () => {
      const now = new Date()
      const hhmm = now.toTimeString().slice(0, 5)
      const day = now.toLocaleDateString('en-CA')
      const slots: { key: string; at: string | null }[] = [
        { key: 'morning', at: prefs.reminder_morning?.slice(0, 5) ?? null },
        { key: 'afternoon', at: prefs.reminder_afternoon?.slice(0, 5) ?? null },
        { key: 'evening', at: prefs.reminder_evening?.slice(0, 5) ?? null },
      ]
      for (const slot of slots) {
        if (!slot.at || hhmm < slot.at) continue
        const firedKey = `wd-reminder-${slot.key}-${day}`
        try {
          if (localStorage.getItem(firedKey)) continue
        } catch {
          continue
        }
        try {
          const d = await api.dashboard()
          localStorage.setItem(firedKey, '1')
          const goal = d.settings.daily_word_goal
          const doneFriend = d.friends.find((f) => f.words_today >= goal)
          if (slot.key === 'morning' && d.me.words_today < goal) {
            await showSystemNotification(tr('🇩🇪 Guten Morgen!'), tr('You haven\'t added your {0} German words today.', goal), '/vocabulary/add')
          } else if (slot.key === 'afternoon' && doneFriend && d.me.words_today < goal) {
            await showSystemNotification(tr('✍️ {0} already added {1} words!', doneFriend.display_name, goal), tr('Your turn — don\'t fall behind.'), '/vocabulary/add')
          } else if (slot.key === 'evening' && !d.duel?.me_finished) {
            await showSystemNotification(tr('⚔️ Today\'s German Duel is waiting'), d.duel && d.duel.friends_finished > 0 ? tr('{0} friend{1} already played. Beat them!', d.duel.friends_finished, d.duel.friends_finished === 1 ? '' : 's') : tr('Play before midnight.'), '/duel')
          }
        } catch {
          /* offline */
        }
      }
    }
    void check()
    const t = setInterval(check, 60_000)
    return () => clearInterval(t)
  }, [prefs, me])
}
