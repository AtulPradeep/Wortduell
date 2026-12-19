-- Missed daily tasks cost 25 XP each (listening and speaking exempt). Runs after 07_xp_penalties.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;

-- settle the duels 07_xp_penalties.sql left open first, so their win XP does not mix with the penalties below
select settle_due_quizzes();

select pg_temp.assert(not penalised, 'listening and speaking are exempt') from daily_challenge_defs where kind in ('listening', 'speaking');
select pg_temp.assert((select count(*) from daily_challenge_defs where penalised) = 5, 'five tasks can cost XP');

-- e3: penalties for tasks count from 2 days ago; the other penalties are off
update profiles set created_at = now() - interval '10 days' where id = '00000000-0000-0000-0000-0000000000e3';
update app_settings set penalties_from = null, task_penalties_from = app_today() - 2 where id;
delete from daily_task_penalty_checks where user_id = '00000000-0000-0000-0000-0000000000e3';
delete from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3';
delete from activity_log where user_id = '00000000-0000-0000-0000-0000000000e3' and activity_date >= app_today() - 2;
delete from daily_contributions where user_id = '00000000-0000-0000-0000-0000000000e3' and contribution_date >= app_today() - 2;
delete from quiz_attempts where user_id = '00000000-0000-0000-0000-0000000000e3'
  and quiz_id in (select id from daily_quizzes where quiz_date >= app_today() - 2);
update player_stats set xp = 1000 where user_id = '00000000-0000-0000-0000-0000000000e3';
-- two days ago: everything done except listening/speaking (free)
insert into daily_contributions (user_id, contribution_date, words_added) values ('00000000-0000-0000-0000-0000000000e3', app_today() - 2, 5);
insert into activity_log (user_id, kind, correct, activity_date)
  select '00000000-0000-0000-0000-0000000000e3', k, true, app_today() - 2
    from unnest(array['review','grammar','sentence','duel']) k cross join generate_series(1, 10);
-- yesterday: only the reviews
insert into activity_log (user_id, kind, correct, activity_date)
  select '00000000-0000-0000-0000-0000000000e3', 'review', true, app_today() - 1 from generate_series(1, 10);

select settle_due_quizzes();
select pg_temp.assert((select cardinality(missed) from daily_task_penalty_checks
  where user_id = '00000000-0000-0000-0000-0000000000e3' and day = app_today() - 2) = 0, 'a full day (without listening/speaking) costs nothing');
select pg_temp.assert((select missed from daily_task_penalty_checks
  where user_id = '00000000-0000-0000-0000-0000000000e3' and day = app_today() - 1) = array['add_words','grammar_5','translate_5','duel'], 'the four open tasks are found');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 1000 - 4 * 25, '−25 XP per missed task');
select pg_temp.assert(exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-0000000000e3'
  and kind = 'penalty' and title like '%daily tasks%' and link = '/learn'), 'the player is pointed to Learn');
select settle_due_quizzes();
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 900, 'each day is checked only once');

-- the Learn page shows the penalty per task
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e3', false);
set role authenticated;
select pg_temp.assert((select (x->>'penalty')::int from jsonb_array_elements(get_daily_challenges()) x where x->>'key' = 'review_10') = 25, 'tasks show what they cost');
select pg_temp.assert((select (x->>'penalty')::int from jsonb_array_elements(get_daily_challenges()) x where x->>'key' = 'listen_5') = 0, 'listening shows no penalty');
select pg_temp.assert((select (x->>'progress')::int from jsonb_array_elements(get_daily_challenges()) x where x->>'key' = 'review_10') = 0, 'progress still counts today only');
reset role;
update app_settings set task_penalties_from = app_today() + 1, penalties_from = app_today() + 1 where id;
