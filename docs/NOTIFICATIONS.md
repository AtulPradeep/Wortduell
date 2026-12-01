# Notifications

## What works today

| Source | Delivery |
|---|---|
| Server events (opponent started/finished the duel, result, punishment chosen/acknowledged/approved, achievements, opponent finished their 5 words) | Inserted into `notifications` by the game functions → Supabase Realtime → in-app toast when the app is visible, system notification via the service worker when it is in the background |
| Reminders (morning: add your words · afternoon: opponent already added 5 · evening: duel waiting) | `useReminders` checks once a minute while the app is running and fires each slot at most once per day per device, only if the task is still open |

Users enable notifications and choose reminder times in **Settings**. iOS requires the app to be installed to the
home screen (iOS 16.4+) before it may show notifications.

## Push when the app is fully closed (next step)

Browsers only deliver notifications to a closed app through the **Web Push** protocol:

1. Generate VAPID keys (`npx web-push generate-vapid-keys`); store the private key as a Supabase secret.
2. Add a `push_subscriptions (user_id, endpoint, p256dh, auth)` table with own-row RLS; subscribe in the client via
   `registration.pushManager.subscribe({ applicationServerKey })` when notifications are enabled.
3. Add a `push` handler to the service worker (switch vite-plugin-pwa to `injectManifest`).
4. Edge Function `send-push`, triggered by a database webhook on `notifications` inserts and by a pg_cron job for
   the three reminder slots (evaluated in Europe/Berlin), sends via `web-push`.
