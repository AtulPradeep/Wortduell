import { useState } from 'react'
import { motion } from 'framer-motion'
import { RefreshCw } from 'lucide-react'
import { useAuth } from '../stores/auth'
import { Button } from '../components/ui/Button'

const COPY = {
  pending: {
    icon: '⏳',
    title: 'Waiting for approval',
    body: 'Thanks for signing up! The admin has to approve new accounts before you can play. This page unlocks automatically once you are approved.',
  },
  rejected: { icon: '🚫', title: 'Sign-up not approved', body: 'The admin did not approve this account. Contact them if you think this is a mistake.' },
  blocked: { icon: '🔒', title: 'Account blocked', body: 'This account has been blocked by the admin.' },
  missing: { icon: '🤔', title: 'Profile not found', body: 'Your account exists but has no profile yet. Try again in a moment.' },
} as const

/** Shown to signed-in users who are not (yet) approved players. */
export default function AccountStatus() {
  const { me, signOut, loadPlayers } = useAuth()
  const [checking, setChecking] = useState(false)
  const c = COPY[(me?.status as keyof typeof COPY) ?? 'missing'] ?? COPY.missing
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 pb-safe pt-safe text-center">
      <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-7xl">
        {c.icon}
      </motion.div>
      <h1 className="mt-4 font-display text-3xl font-extrabold">{c.title}</h1>
      {me && (
        <p className="mt-2 font-bold text-ink-soft">
          {me.display_name} · @{me.username}
        </p>
      )}
      <p className="mt-3 max-w-sm font-semibold text-ink-soft">{c.body}</p>
      <div className="mt-8 grid w-full max-w-xs gap-3">
        {(me?.status === 'pending' || !me) && (
          <Button
            variant="secondary"
            icon={<RefreshCw className="size-4" />}
            loading={checking}
            onClick={async () => {
              setChecking(true)
              await loadPlayers()
              setChecking(false)
            }}
          >
            Check again
          </Button>
        )}
        <Button variant="ghost" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>
    </div>
  )
}
