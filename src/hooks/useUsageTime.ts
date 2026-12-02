import { useEffect } from 'react'
import { api } from '../lib/api'

const TICK = 5
const SEND_EVERY = 60
/** no touch for this long = not using the app */
const IDLE_MS = 3 * 60_000

/** Counts active time while the app is visible and reports it about once a minute. */
export function useUsageTime() {
  useEffect(() => {
    let seconds = 0
    let lastTouch = Date.now()
    const touch = () => {
      lastTouch = Date.now()
    }
    const send = () => {
      if (seconds < TICK) return
      const n = seconds
      seconds = 0
      api.logUsage(n).catch(() => {
        /* offline: this minute is not counted */
      })
    }
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || Date.now() - lastTouch > IDLE_MS) return
      seconds += TICK
      if (seconds >= SEND_EVERY) send()
    }, TICK * 1000)
    const hidden = () => document.visibilityState === 'hidden' && send()
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    for (const e of events) window.addEventListener(e, touch, { passive: true })
    document.addEventListener('visibilitychange', hidden)
    return () => {
      clearInterval(t)
      for (const e of events) window.removeEventListener(e, touch)
      document.removeEventListener('visibilitychange', hidden)
      send()
    }
  }, [])
}
