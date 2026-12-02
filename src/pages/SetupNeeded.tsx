export default function SetupNeeded() {
  return (
    <div className="mx-auto max-w-lg px-6 py-16">
      <img src="/favicon.svg" alt="" className="mb-6 size-16" />
      <h1 className="font-display text-3xl font-extrabold">Connect Supabase</h1>
      <p className="mt-3 font-semibold text-ink-soft">
        This build has no backend credentials, so nothing can be loaded or saved. Wortduell never fakes data.
      </p>
      <ol className="mt-6 list-decimal space-y-3 pl-5 font-semibold">
        <li>Create a Supabase project and run the SQL files in <code>supabase/migrations</code>.</li>
        <li>
          Copy <code>.env.example</code> to <code>.env.local</code> and set <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code>.
        </li>
        <li>Create the admin with <code>node scripts/create-admin.mjs</code>, or sign up first in the app.</li>
        <li>Restart <code>npm run dev</code>.</li>
      </ol>
      <p className="mt-6 text-sm text-ink-faint">Full guide: README.md → “Setup”.</p>
    </div>
  )
}
