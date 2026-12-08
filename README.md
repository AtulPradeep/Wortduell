# Wortduell 🇩🇪⚔️

A mobile-first PWA to learn German as a daily competition with friends. Anyone can sign up and play; the admin can block
accounts. Players add friends (request → accept) and everyone duels the same daily quiz against their friends:
5 new words each per day, spaced-repetition flashcards, and one identical 15-question **German Duel** per day
with streaks, losses, and winner-approved punishments.

---

## 1. Architecture

```
┌──────────────── Phone (installed PWA) ────────────────┐
│ React 19 + TS + Vite · Tailwind v4 · Framer Motion     │
│ Zustand (auth/ui) · React Router · Recharts · Lucide   │
│ Web Speech API (TTS de-DE + speech recognition)        │
│ Service worker (vite-plugin-pwa): app shell offline    │
└───────────────┬───────────────────────────────────────┘
                │ supabase-js (anon key + user JWT)
┌───────────────▼──────────── Supabase ─────────────────┐
│ Auth (email+password sign-up; open to everyone      ) │
│ Postgres + RLS: reads for players only                 │
│ SECURITY DEFINER RPCs = the only write path for        │
│   words, reviews, quiz serving/grading, settlement,    │
│   XP, streaks, achievements, punishments               │
│ Realtime: notifications, attempts, stats, cases        │
│ Edge Function `suggest-word` → Claude (grammar hints)  │
│ (optional) pg_cron: settle duels after midnight        │
└────────────────────────────────────────────────────────┘
```

**Trust model.** The browser is never trusted with anything that affects the competition:

| Concern | How it's enforced |
|---|---|
| Points / XP / streaks / wins | `player_stats` & `xp_events` have no client write privileges; only RPCs change them |
| Quiz answers | Stored in `quiz_question_keys` (RLS on, no policies, privileges revoked) — unreadable by clients |
| Same quiz for both | Generated once per Berlin date under an advisory lock + `unique(quiz_date)` |
| One attempt | `unique(quiz_id, user_id)`; answers must be submitted in order, once each |
| Speed bonus & tiebreak time | Measured server-side from when each question was served to when it was answered |
| Opponent score before you play | Hidden by `get_duel_state` and RLS until you finish or the duel settles |
| Winner / streak / loss counter | `_settle_quiz` runs when the 2nd player finishes, or lazily/cron after the Berlin deadline |
| Streak reset after punishment | Only `reset_loss_streak()` — callable by the winner, only after they approved completion |
| Daily 5-word limit | `daily_contributions` counter (never decremented, so delete+re-add can't farm XP) |
| Access | Sign-ups are active right away; only `approved` users pass `is_player()`, which every policy and RPC requires. The admin blocks |
| Privacy | Stats, results, attempts and activity are visible only to yourself and accepted friends (`can_see()`); friend graph is not queryable |

## 2. Database schema

`supabase/migrations/20261201000001_schema.sql` (tables, RLS, functions), `…02_seed_content.sql`
(achievements, challenges, starter punishments — **no sample words**), `…03_optional_article.sql`
(article optional when adding words) and `…04_players_words_only.sql` (revision and duel use only words the
players added; the duel unlocks at 4 words) and `…05_multiuser.sql` (sign-up with admin approval, usernames,
friendships, circle duels, per-user daily results, privacy rules).

**Circle duels:** everyone plays the same daily quiz. Your result is decided against your accepted friends who
played: best score (ties → faster total time) wins, a tie on both is a draw. It stays pending until all your friends
finished or the Berlin deadline passed; if you played and no friend did, you win by forfeit; friends who skipped lose.
Punishments are chosen by the friend who beat you on the day you hit the loss threshold.

**Two kinds of words:**
- **Your words** (`vocabulary` table) — only what Atul and Sreelakshmi add. These drive daily revision
  (spaced repetition), the daily duel, rematches, XP and scores.
- **Common words** (`src/content/common/bank-*.ts`, ~2,200 entries A1–B2, built into the app) — for learning
  only: Learn → *Common German words* and the *Wörterbuch*. Never stored in the database, never in the duel,
  no XP. Progress is kept on the device. Validate edits with `node scripts/validate-common-words.mjs`.
  In the *Wörterbuch* you can pick built-in words (tap +) and add them to today's words. They then become your
  own words through `add_word`, so the daily 5-word limit and XP rules apply as usual.

**Word mistakes (migration 12):** `src/lib/wordCheck.ts` compares a word with the built-in dictionary (wrong article,
misspelling incl. ae/oe/ue/ss spellings, missing capital, different plural). *Add a word* shows a hint with a one-tap fix
and asks once before saving a flagged word ("Keep mine"). Words → menu → *Check words for mistakes* (`/vocabulary/fixes`)
lists flagged words: your own you fix directly, for others you send a fix (`suggest_word_fix`). The person who added the
word gets a notification and accepts or rejects it (`resolve_word_fix`); ownerless words go to the admin. Words the
dictionary doesn't know are never flagged.

| Table | Purpose |
|---|---|
| `app_settings` | singleton: timezone (Europe/Berlin), loss threshold (5), quiz length (15), daily word goal (5), allowed e-mails |
| `profiles` | users: username, name, emoji avatar, status (pending/approved/rejected/blocked), admin flag |
| `friendships` | requests and accepted friendships |
| `daily_results` | each user's decided outcome per day (win/loss/draw/none, rank, beaten by) |
| `user_preferences` | theme, learning level, German-only, reminders |
| `player_stats` | XP, wins/losses/draws, current & longest streak, loss counter, accuracy totals |
| `vocabulary` | shared collection; contributor, date, source (daily/import/seed), unique case-insensitive word |
| `daily_contributions` | per user per day counter (the "0/5 → 5/5") |
| `user_word_state` | per-user SM-2 state (ease, interval, due date, lapses), favourite, difficult, personal note |
| `xp_events` | XP ledger (weekly/monthly charts) |
| `activity_log` | reviews, grammar, sentences, listening, speaking (challenges & learning streak) |
| `daily_quizzes` | one row per Berlin date: status, winner, draw, reason (score/time/draw/forfeit/void) |
| `quiz_questions` | 15 questions (payload without answers) |
| `quiz_question_keys` | answers — server only |
| `quiz_attempts` / `quiz_answers` | per player attempt, per-question answer, points, speed bonus, time |
| `punishments` | catalogue both players can extend |
| `punishment_cases` | the workflow: awaiting_choice → assigned → acknowledged → done_claimed → approved (+ explicit counter reset) |
| `achievements` / `user_achievements` | badges + XP rewards |
| `notifications` | server-generated events (opponent finished, punishment chosen, …) pushed over Realtime |
| `daily_challenge_defs` / `daily_challenge_claims` | optional daily challenges, verified server-side from the activity log |
| `word_of_day` | one word per day, same for both |

**Duel rules implemented in SQL:** +10 per correct answer, +5 speed bonus (≤10 s, ≤25 s for typing/sentence
building), +25 perfect quiz. Higher score wins; equal score → lower total answer time wins; equal time → draw.
Result is pending until both finish. After Berlin midnight: if only one player finished they win by forfeit; if
nobody played the day is void (no streak changes). Win → streak +1; loss → streak 0, loss counter +1; draw → unchanged.

**Social features (migration 6):** friends can send each other a 5-question exam they wrote themselves (multiple choice,
fill in the blank, true/false, open, word order; no XP) or race a live duel (10 XP per win, max 30 a day). Wrong answers can
carry a message such as "I knew it!". A word that stumps a friend in the daily duel earns its author 5 XP (max 30 a day), paid
only after the author has played or the day is over; two open reports stop a word from earning. Cards have reactions and
memory hints. A streak freeze costs 50 XP and covers yesterday (once per 7 days). Team goal: 100 words a week per circle.

**Accounts & privacy (migration 7):** users change their password in Settings. If they forget it, *Forgot password?* notifies the
admin, who creates a temporary password under Admin; the user must replace it at the next login. Settings also has data export
(Art. 15/20 GDPR) and account deletion (Art. 17). Speech recognition asks for consent first; fonts are self-hosted.
**Languages:** English texts are the keys of `tr()`; German is in `src/i18n/de.ts`.

## 3. Folder structure

```
src/
  App.tsx                 routes (lazy pages), auth gate
  index.css               design tokens (light/dark), Tailwind v4 theme
  lib/                    supabase client, typed api (all RPCs), types, tts, speech, practice quiz, csv, levels, notify
  stores/                 zustand: auth (session, players, prefs), ui (theme, toasts)
  hooks/                  useAsync, useRealtime/useOnResume, notifications feed, reminders
  components/ui/          Button, Card, Avatar, Progress/Ring, AnimatedNumber, Sheet, Segmented, Field, States, Toaster, Confetti
  components/layout/      AppShell (bottom nav on mobile, sidebar on desktop)
  components/quiz/        QuestionView (all 7 question types; used by duel & practice)
  components/flashcards/  SwipeCard
  content/                grammar, sentence-builder and speaking banks (A1–C1)
  pages/                  Home, Learn, Flashcards, Grammar, SentenceBuilder, Speaking, Duel, DuelPlay, Practice,
                          Vocabulary, AddWord, Profile, Leaderboard, Punishments, Settings, Notifications, Login
supabase/
  migrations/             schema + seed (run in order)
  functions/suggest-word  Claude-powered word metadata (Edge Function)
  optional/cron.sql       pg_cron settlement job
  tests/                  auth stub + end-to-end SQL test of the whole game loop (run.sh, uses Docker)
scripts/create-admin.mjs    one-time creation of the admin account on a fresh project (service role, run locally)
```

## 4. Design system

- **Feel:** playful-premium — Duolingo's chunky, tactile buttons (3D bottom edge, press-down), Headspace's soft
  canvas, gaming-dashboard VS hero.
- **Type:** *Bricolage Grotesque* (display numbers & headings) + *Nunito* (rounded, friendly UI text).
- **Colour tokens** (`src/index.css`, light + dark): lavender canvas, ink text, electric-violet brand gradient;
  **player one = sky blue, player two = rose**, used consistently for avatars, charts and the tug-of-war bar;
  gold = XP, flame = streaks, green/red = right/wrong. Articles are colour-coded (der blue · die pink · das green).
- **Mobile:** bottom tab bar with raised centre Duel button, full-screen immersive flashcards/duel, bottom sheets,
  ≥44 px targets, 16 px inputs (no iOS zoom), safe-area padding, `100dvh`, haptics, reduced-motion support.

## 5. Setup

### Credentials you need to supply

| What | Where it goes | Secret? |
|---|---|---|
| Supabase project URL | `.env.local` → `VITE_SUPABASE_URL` | public |
| Supabase anon key | `.env.local` → `VITE_SUPABASE_ANON_KEY` | public (protected by RLS) |
| Supabase service role key | only when running `scripts/create-admin.mjs` locally | **secret — never in frontend** |
| Anthropic API key (optional, AI word suggestions) | `supabase secrets set ANTHROPIC_API_KEY=…` | **secret — server only** |
| Admin e-mail + password | env vars for `create-admin.mjs` | secret |

### Steps

1. **Create a Supabase project** (region EU recommended).
2. **Run the migrations** — SQL editor → paste & run, in order:
   every file in `supabase/migrations/`, from `20261201000001_schema.sql` to `20261208000013_article_free_typing.sql`.
   (Or with the CLI: `supabase link --project-ref … && supabase db push`.)
3. **Sign-ups:** keep *Allow new users to sign up* **on** (Authentication → Sign In / Providers). New accounts are
   active right away; the admin can block them. Turn *Confirm email* **off**: no e-mails
   are sent, so e-mail addresses are not verified.
4. **Create the admin** (locally):
   ```bash
   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=… \
   ADMIN_EMAIL=… ADMIN_PASSWORD=… ADMIN_USERNAME=atul ADMIN_NAME=Atul \
   node scripts/create-admin.mjs
   ```
   (Without this, the very first account that signs up becomes the admin.)
5. **Frontend env:** `cp .env.example .env.local` and fill in URL + anon key, plus the operator details (`VITE_OPERATOR_*`, `VITE_DATA_REGION`) shown on `/impressum` and `/datenschutz`.
6. **Run:** `npm install && npm run dev` (open on your phone via the LAN URL `npm run dev -- --host`).
7. **AI suggestions (optional):** `supabase functions deploy suggest-word` and
   `supabase secrets set ANTHROPIC_API_KEY=sk-ant-…`. Without it, adding words works fully manually and the UI says AI is unavailable.
8. **Timely settlement (optional):** enable `pg_cron` and run `supabase/optional/cron.sql`. Without it, duels settle
   the moment the second player finishes, or on the next app open after midnight.
9. **Deploy:** `npm run build` → host `dist/` on Vercel/Netlify/Cloudflare Pages (SPA fallback to `index.html`).
   Set the two `VITE_` env vars in the host. Open on the phone → *Add to Home Screen*.

### Resetting the game

`supabase/optional/reset_game.sql` wipes every score, duel, streak, punishment case, achievement, notification
and learning statistic, and removes any word without a contributor. It keeps both players, their settings, the
punishment catalogue and all words you added. Run it in the SQL editor.

### Tests

```bash
supabase/tests/run.sh   # spins up Postgres in Docker, applies migrations, plays a full game loop (~66 assertions)
npm run build           # type-check + production build
```

## 6. Implementation plan (status)

| Phase | Scope | Status |
|---|---|---|
| 1 | Vite/React/TS, Tailwind, Supabase client, auth gate, schema + RLS, navigation | ✅ |
| 2 | Dashboard, word contribution (+AI), flashcards with SRS & 6 modes | ✅ |
| 3 | Daily duel (generation, serving, grading, speed/tiebreak), streaks, punishments workflow | ✅ |
| 4 | Leaderboard & charts, achievements, notifications & reminders, grammar / sentence builder / speaking / challenges | ✅ |
| 5 | PWA, safe areas, dark mode, loading/error/empty states | ✅ |

Known limits: reminders fire while the PWA is open or in the background; true push to a *closed* app needs Web Push
(VAPID keys + an Edge Function cron) — see `docs/NOTIFICATIONS.md`.
# Wortduell
