import { api } from '../lib/api'
import { academyUnlocked } from '../lib/academy'
import { useAsync } from './useAsync'

/** Your XP and whether the Grammar Academy is open (from level 3, German Explorer). */
export function useAcademyAccess() {
  const { data, loading, error, reload } = useAsync(() => api.dashboard(), [])
  const xp = data?.me.stats.xp ?? 0
  return { loading: loading && !data, error: data ? null : error, reload, xp, unlocked: !!data && academyUnlocked(xp) }
}
