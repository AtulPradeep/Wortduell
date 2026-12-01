-- Optional: settle yesterday's duel right after midnight (Europe/Berlin) even if
-- nobody opens the app. The app also settles lazily on every load, so this is
-- only for timely notifications. Enable "pg_cron" under Database → Extensions first.
create extension if not exists pg_cron;

-- Runs every 15 minutes; settle_due_quizzes() is idempotent and only touches
-- open duels whose Berlin date is in the past.
select cron.schedule('wortduell-settle', '*/15 * * * *', $$ select public.settle_due_quizzes(); $$);
