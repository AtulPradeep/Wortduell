import { useEffect, useRef } from 'react'
import { supabase } from '../lib/supabase'

/** Calls `onChange` (debounced) whenever any of the given tables change. */
export function useRealtime(tables: string[], onChange: () => void, enabled = true) {
  const cb = useRef(onChange)
  cb.current = onChange
  const key = tables.join(',')

  useEffect(() => {
    if (!enabled || !supabase) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const channel = supabase.channel(`rt-${key}-${Math.random().toString(36).slice(2)}`)
    for (const table of key.split(',')) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, () => {
        clearTimeout(timer)
        timer = setTimeout(() => cb.current(), 250)
      })
    }
    channel.subscribe()
    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [key, enabled])
}

/** Re-run a callback when the tab becomes visible again (phones resume apps a lot). */
export function useOnResume(onResume: () => void) {
  const cb = useRef(onResume)
  cb.current = onResume
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === 'visible') cb.current()
    }
    document.addEventListener('visibilitychange', handler)
    return () => document.removeEventListener('visibilitychange', handler)
  }, [])
}
