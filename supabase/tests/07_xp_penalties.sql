-- Daily XP cap, missed-day penalties, no article questions. Runs after 06_word_fixes.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;

-- no der/die/das in newly generated duels
select pg_temp.assert(not exists (select 1 from quiz_questions where qtype = 'article'), 'no article questions in duels');
select pg_temp.assert(not exists (select 1 from challenge_questions where qtype = 'article'), 'no article questions in live challenges');

-- the daily cap: e3 starts the day fresh
delete from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3';
update player_stats set xp = 1000 where user_id = '00000000-0000-0000-0000-0000000000e3';
select _award_xp('00000000-0000-0000-0000-0000000000e3', 100, 'test');
select _award_xp('00000000-0000-0000-0000-0000000000e3', 100, 'test');
select _award_xp('00000000-0000-0000-0000-0000000000e3', 100, 'test');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 1150, 'earned XP stops at 150 a day');
select _award_xp('00000000-0000-0000-0000-0000000000e3', 50, 'achievement', 'x');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 1200, 'achievements are not capped');
select _award_xp('00000000-0000-0000-0000-0000000000e3', -50, 'streak_freeze');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 1150, 'spending XP still works');
delete from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3';
select _award_xp('00000000-0000-0000-0000-0000000000e3', 150, 'duel_score', 'q');
select pg_temp.assert((select amount from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3' and reason = 'duel_score') = 50, 'duel score XP is a third');

-- penalties: e3 signed up 10 days ago, penalties count from 3 days ago
update profiles set created_at = now() - interval '10 days' where id = '00000000-0000-0000-0000-0000000000e3';
update app_settings set penalties_from = app_today() - 3 where id;
-- the duel was playable on those days (enough words existed)
insert into vocabulary (german, english, word_type, contributed_by, contribution_date)
  select 'Altwort' || g, 'old word ' || g, 'other', '00000000-0000-0000-0000-0000000000e1', app_today() - 5 from generate_series(1, 4) g;
insert into daily_contributions (user_id, contribution_date, words_added) values
  ('00000000-0000-0000-0000-0000000000e3', app_today() - 3, 5),
  ('00000000-0000-0000-0000-0000000000e3', app_today() - 2, 2)
  on conflict (user_id, contribution_date) do update set words_added = excluded.words_added;
update player_stats set xp = 5000 where user_id = '00000000-0000-0000-0000-0000000000e3';
select settle_due_quizzes();
select pg_temp.assert((select count(*) from daily_penalty_checks where user_id = '00000000-0000-0000-0000-0000000000e3') = 3, 'three finished days checked');
select pg_temp.assert((select count(*) from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3' and reason = 'penalty_words') = 2, 'two days without 5 words');
select pg_temp.assert(not exists (select 1 from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3' and reason = 'penalty_words' and ref = (app_today() - 3)::text), 'a full day is not penalised');
select pg_temp.assert((select count(*) from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3' and reason = 'penalty_duel') = 3, 'missed duels cost XP');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 5000 - 5 * 200, '−200 XP each');
select pg_temp.assert(exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-0000000000e3' and kind = 'penalty'), 'the player is told');
select settle_due_quizzes();
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 4000, 'each day is penalised only once');
update player_stats set xp = 100 where user_id = '00000000-0000-0000-0000-0000000000e3';
delete from daily_penalty_checks where user_id = '00000000-0000-0000-0000-0000000000e3';
select settle_due_quizzes();
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 0, 'XP never goes below zero');
update app_settings set penalties_from = app_today() + 1 where id;
