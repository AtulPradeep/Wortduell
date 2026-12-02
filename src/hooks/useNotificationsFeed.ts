import { trServer } from '../lib/i18n'
import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { showSystemNotification } from '../lib/notify'
import { useAuth } from '../stores/auth'
import { toast } from '../stores/ui'
import type { AppNotification } from '../lib/types'

/**
 * Listens for new server-side notifications (opponent finished, punishments, achievements…).
 * Visible app → in-app toast. Hidden/background → system notification (if enabled & permitted).
 */
export function useNotificationsFeed(onNew?: () => void) {
  const me = useAuth((s) => s.me)
  const prefs = useAuth((s) => s.prefs)
  const cb = useRef(onNew)
  cb.current = onNew
  const enabled = prefs?.notifications_enabled ?? false

  useEffect(() => {
    if (!me) return
    const channel = supabase
      .channel(`notif-${me.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${me.id}` },
        (payload) => {
          const n = payload.new as AppNotification
          if (document.visibilityState === 'visible') {
            toast({ title: trServer(n.title), body: n.body ? trServer(n.body) : undefined, tone: n.kind === 'achievement' ? 'xp' : 'default' })
          } else if (enabled) {
            void showSystemNotification(trServer(n.title), n.body ? trServer(n.body) : undefined, n.link ?? undefined)
          }
          cb.current?.()
        },
      )
      .subscribe()
    return () => {
      void supabase.removeChannel(channel)
    }
  }, [me, enabled])
}
