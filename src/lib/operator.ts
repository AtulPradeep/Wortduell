// Who runs this installation. Set in .env.local and in the host's environment variables, so that a
// private address does not end up in the git history. Shown publicly on the legal pages.
const env = import.meta.env as Record<string, string | undefined>

export const operator = {
  name: env.VITE_OPERATOR_NAME?.trim() ?? '',
  /** lines separated by | */
  address: (env.VITE_OPERATOR_ADDRESS ?? '').split('|').map((l) => l.trim()).filter(Boolean),
  email: env.VITE_OPERATOR_EMAIL?.trim() ?? '',
  /** where the Supabase project is hosted, e.g. "Frankfurt, Deutschland (EU)" */
  dataRegion: env.VITE_DATA_REGION?.trim() ?? '',
}

export const operatorComplete = !!(operator.name && operator.address.length && operator.email && operator.dataRegion)

/** Version of terms and privacy notice; stored with the consent at sign-up. */
export const LEGAL_VERSION = '2026-12-03'
