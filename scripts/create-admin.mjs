#!/usr/bin/env node
// One-time setup for a fresh project: registers the admin e-mail and creates the admin account.
// Everyone else signs up in the app and waits for the admin's approval.
//
// Usage (run locally — NEVER ship the service role key to the browser):
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=eyJ... \
//   ADMIN_EMAIL=atul@example.com ADMIN_PASSWORD='...' ADMIN_USERNAME=atul ADMIN_NAME=Atul \
//   node scripts/create-admin.mjs
import { createClient } from '@supabase/supabase-js'

const env = (k, fallback) => {
  const v = process.env[k] ?? fallback
  if (!v) {
    console.error(`Missing env var ${k}`)
    process.exit(1)
  }
  return v
}
const url = env('SUPABASE_URL')
const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY')
const email = env('ADMIN_EMAIL').toLowerCase()
const password = env('ADMIN_PASSWORD')
const username = env('ADMIN_USERNAME', email.split('@')[0]).toLowerCase()
const displayName = env('ADMIN_NAME', username)
if (password.length < 10) {
  console.error('ADMIN_PASSWORD must be at least 10 characters.')
  process.exit(1)
}

const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

// 1) the account with this e-mail becomes approved admin on sign-up (see handle_new_user)
const { error: settingsError } = await admin.from('app_settings').update({ admin_email: email }).eq('id', true)
if (settingsError) {
  console.error('Could not update app_settings — did you run the migrations?', settingsError.message)
  process.exit(1)
}

// 2) create the admin user
const { data, error } = await admin.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
  user_metadata: { username, display_name: displayName, avatar_emoji: '🦁' },
})
if (error) {
  console.error(`✗ ${email}: ${error.message}`)
  process.exit(1)
}
const { data: profile } = await admin.from('profiles').select('username,status,is_admin').eq('id', data.user.id).single()
console.log(`✓ admin created: @${profile?.username} status=${profile?.status} admin=${profile?.is_admin}`)
console.log('Others can now sign up in the app; approve them under Profile → Admin.')
