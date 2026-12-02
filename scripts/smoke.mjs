#!/usr/bin/env node
// API smoke test through PostgREST/Auth exactly as the browser uses it.
// Usage: SUPABASE_URL=... SUPABASE_ANON_KEY=... EMAIL=... PASSWORD=... node scripts/smoke.mjs
import { createClient } from '@supabase/supabase-js'

const { SUPABASE_URL, SUPABASE_ANON_KEY, EMAIL, PASSWORD } = process.env
const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } })
const ok = (cond, msg) => { if (!cond) { console.error('✗', msg); process.exitCode = 1 } else console.log('✓', msg) }

// anonymous: nothing readable, no sign-up
const anon = await sb.from('vocabulary').select('id').limit(1)
ok(!anon.error && anon.data.length === 0 || anon.error, 'anonymous sees no vocabulary')
// sign-up works and the account is active right away, but never an admin
const stranger = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } })
const signup = await stranger.auth.signUp({ email: `smoke${Date.now()}@example.com`, password: 'smoke-test-123456', options: { data: { username: `smoke${Date.now() % 100000}`, display_name: 'Smoke' } } })
ok(!signup.error, `public sign-up accepted (${signup.error?.message ?? 'ok'})`)
if (signup.data.session) {
  const st = await stranger.rpc('my_status')
  ok(st.data === 'approved', `new account is active (${st.data})`)
  const admin = await stranger.rpc('admin_list_users')
  ok(!!admin.error, 'new account is not an admin')
  await stranger.rpc('delete_my_account')
}
const { error: loginErr } = await sb.auth.signInWithPassword({ email: EMAIL, password: PASSWORD })
ok(!loginErr, 'player login')
const dash = await sb.rpc('get_dashboard')
ok(!dash.error && dash.data.me && Array.isArray(dash.data.friends), `dashboard: ${dash.data?.me?.display_name} with ${dash.data?.friends?.length} friend(s)`)
const keys = await sb.from('quiz_question_keys').select('*')
ok(!!keys.error, 'quiz keys blocked over REST')
const cheat = await sb.from('player_stats').update({ xp: 99999 }).eq('user_id', dash.data.me.id).select()
ok(!!cheat.error, 'cannot update own XP over REST')
const friends = await sb.rpc('get_friends')
ok(!friends.error, `friends list (${friends.data?.friends?.length} friends)`)
const queue = await sb.rpc('get_review_queue', { p_limit: 5, p_scope: 'all' })
ok(!queue.error, `review queue (${queue.data?.length} player words)`)
