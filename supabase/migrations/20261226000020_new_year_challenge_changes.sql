-- New Year Challenge changes:
--  1. it moves to 29.12.2026, open from 12:00 until midnight (app time zone) — only while nobody has started it yet;
--  2. the winner gets 1000 XP instead of 500 — only while it is not decided yet.
-- The announcement already sent is corrected and shown as new again. Safe to run more than once.
update public.year_challenges
   set starts_at = timestamp '2026-12-29 12:00' at time zone public.app_tz(),
       ends_at   = timestamp '2026-12-30 00:00' at time zone public.app_tz()
 where year = 2026 and status = 'open'
   and not exists (select 1 from public.year_challenge_questions q where q.challenge_id = year_challenges.id);

update public.year_challenges set winner_xp = 1000 where year = 2026 and status = 'open';

update public.notifications
   set title = '🎆 New Year Challenge on 29.12. at 12:00',
       body  = '50 questions from the words you all added. The winner gets 1000 XP and the title Champion of the Year.',
       read_at = null, created_at = now()
 where kind = 'year_challenge' and title like '🎆 New Year Challenge on %'
   and (title <> '🎆 New Year Challenge on 29.12. at 12:00' or body not like '%1000 XP%');
