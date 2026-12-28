import { tr } from '../lib/i18n'
import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { RefreshCw } from 'lucide-react'
import { UPDATE_EVENT } from '../lib/appUpdate'

/** "New version — tap to update", when an update arrived while a reload would have interrupted something. */
export function UpdateBanner() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const on = () => setReady(true)
    window.addEventListener(UPDATE_EVENT, on)
    return () => window.removeEventListener(UPDATE_EVENT, on)
  }, [])
  return (
    <AnimatePresence>
      {ready && (
        <motion.button
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          onClick={() => location.reload()}
          className="fixed inset-x-0 bottom-24 z-[65] mx-auto flex w-fit max-w-[calc(100%-2rem)] items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-extrabold text-elev shadow-pop"
        >
          <RefreshCw className="size-4" /> {tr('New version — tap to update')}
        </motion.button>
      )}
    </AnimatePresence>
  )
}
