import { api } from './api'
import type { Vocab } from './types'
import { useAuth } from '../stores/auth'

/** Player words, from everyone or only from you and your friends (see Settings). */
export async function loadWords(): Promise<Vocab[]> {
  const { me, prefs } = useAuth.getState()
  if (prefs?.word_scope !== 'friends') return api.vocabulary()
  const [words, f] = await Promise.all([api.vocabulary(), api.friends()])
  const ids = new Set([me?.id, ...f.friends.map((x) => x.id)])
  return words.filter((w) => ids.has(w.contributed_by ?? undefined))
}
