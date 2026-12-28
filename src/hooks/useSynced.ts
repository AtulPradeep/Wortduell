import { useEffect, useState } from 'react'
import { SYNCED_EVENT } from '../lib/cloudSync'

/** A number that changes whenever progress from another device was merged in (to re-read local stores). */
export function useSynced() {
  const [v, setV] = useState(0)
  useEffect(() => {
    const on = () => setV((n) => n + 1)
    window.addEventListener(SYNCED_EVENT, on)
    return () => window.removeEventListener(SYNCED_EVENT, on)
  }, [])
  return v
}
