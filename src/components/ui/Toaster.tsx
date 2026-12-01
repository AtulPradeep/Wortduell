import { AnimatePresence, motion } from 'framer-motion'
import clsx from 'clsx'
import { useUi } from '../../stores/ui'

export function Toaster() {
  const { toasts, dismiss } = useUi()
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex flex-col items-center gap-2 px-4 pt-safe">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.button
            key={t.id}
            layout
            initial={{ y: -40, opacity: 0, scale: 0.95 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: -20, opacity: 0 }}
            onClick={() => dismiss(t.id)}
            className={clsx(
              'pointer-events-auto w-full max-w-sm rounded-2xl px-4 py-3 text-left shadow-pop ring-1',
              t.tone === 'error' && 'bg-bad-soft ring-bad/30',
              t.tone === 'success' && 'bg-good-soft ring-good/30',
              t.tone === 'xp' && 'bg-gold-soft ring-gold/40',
              (!t.tone || t.tone === 'default') && 'bg-elev ring-line',
            )}
          >
            <div className="font-extrabold">{t.title}</div>
            {t.body && <div className="text-sm text-ink-soft">{t.body}</div>}
          </motion.button>
        ))}
      </AnimatePresence>
    </div>
  )
}
