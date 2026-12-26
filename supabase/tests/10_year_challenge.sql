-- New Year Challenge: locked until the start, 50 questions, champion gets +1000 XP, certificates for all. Runs after 09_game_xp.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.fails(p_sql text, msg text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'ASSERTION FAILED: should have failed: %', msg;
end $$;
-- answers up to p_max questions as player p; wrong where position % wrong_every = 0 (0: all right)
create or replace function pg_temp.play_year(p uuid, wrong_every int, p_max int) returns jsonb language plpgsql as $$
declare r record; res jsonb;
begin
  perform set_config('request.jwt.claim.sub', p::text, false);
  set local role authenticated;
  perform start_year_challenge();
  reset role;
  for r in select q.position, k.correct_answer from year_challenge_questions q join year_challenge_keys k on k.question_id = q.id
            where q.challenge_id = (select id from year_challenges where year = 2026) order by q.position limit p_max loop
    set local role authenticated;
    res := submit_year_challenge_answer(r.position,
             case when wrong_every > 0 and r.position % wrong_every = 0 then 'wrong' else r.correct_answer end);
    reset role;
  end loop;
  return res;
end $$;

-- three fresh players (f1 Fay, f2 Gus, f3 Hal)
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'fay@example.com', '{"display_name":"Fay","username":"fay"}'),
  ('00000000-0000-0000-0000-0000000000f2', 'gus@example.com', '{"display_name":"Gus","username":"gus"}'),
  ('00000000-0000-0000-0000-0000000000f3', 'hal@example.com', '{"display_name":"Hal","username":"hal"}');
update profiles set status = 'approved' where id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f3');

select pg_temp.assert((select count(*) from year_challenges) = 1, 'the 2026 challenge exists');
select pg_temp.assert((select to_char(starts_at at time zone app_tz(), 'YYYY-MM-DD HH24:MI') from year_challenges where year = 2026) = '2026-12-29 12:00',
  'it starts on 29.12. at 12:00 (app time)');
select pg_temp.assert((select question_count = 50 and winner_xp = 1000 from year_challenges where year = 2026), '50 questions, 1000 XP for the winner');

-- not open yet
update year_challenges set starts_at = now() + interval '1 hour', ends_at = now() + interval '2 hours' where year = 2026;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
select pg_temp.assert(get_year_challenge() ->> 'phase' = 'upcoming', 'the profile shows it as upcoming');
select pg_temp.fails($$select start_year_challenge()$$, 'it cannot be started before the start time');
reset role;
select pg_temp.assert(not exists (select 1 from year_challenge_questions), 'no questions are made before the start');

-- open
update year_challenges set starts_at = now() - interval '1 minute', ends_at = now() + interval '1 hour' where year = 2026;
update player_stats set xp = 1000 where user_id in ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-0000000000f3');
delete from notifications where kind = 'year_challenge';

select pg_temp.assert((pg_temp.play_year('00000000-0000-0000-0000-0000000000f1', 0, 100) ->> 'finished')::boolean, 'f1 answers all 50 and finishes');
select pg_temp.assert((select count(*) from year_challenge_questions) = 50, '50 questions were made');
select pg_temp.assert((select count(distinct vocab_id) from year_challenge_questions) > 1, 'from different words');
select pg_temp.assert((select count(*) from year_challenge_questions q join vocabulary v on v.id = q.vocab_id where v.contributed_by is null) = 0,
  'only words the players added');
select pg_temp.play_year('00000000-0000-0000-0000-0000000000f2', 2, 100);   -- every second one wrong
select pg_temp.play_year('00000000-0000-0000-0000-0000000000f3', 0, 3);     -- leaves after 3
select pg_temp.assert((select count(*) from year_challenge_questions) = 50, 'everyone gets the same questions');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
select pg_temp.assert((get_year_challenge() -> 'me' ->> 'finished')::boolean and (get_year_challenge() -> 'me' ->> 'correct')::int = 50, 'f1 sees the finished try');
select pg_temp.fails($$select submit_year_challenge_answer(0, 'x')$$, 'a finished try cannot answer again');
select pg_temp.assert((start_year_challenge() ->> 'finished')::boolean, 'starting again does not reset it');
select pg_temp.fails($$select * from year_challenge_keys$$, 'players cannot read the answers');
select pg_temp.fails($$select * from certificates$$, 'players cannot read the certificate table directly');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f3', false);
select pg_temp.fails($$select submit_year_challenge_answer(7, 'x')$$, 'questions are answered in order');
select pg_temp.assert(get_year_challenge() ->> 'phase' = 'live' and (get_year_challenge() ->> 'participants')::int = 3, 'three players so far');
reset role;
select pg_temp.assert(not has_function_privilege('anon', 'get_year_challenge()', 'execute'), 'anonymous users cannot see it');

-- the end
update year_challenges set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 second' where year = 2026;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f3', false);
set role authenticated;
select pg_temp.fails($$select submit_year_challenge_answer(3, 'x')$$, 'no answers after the end');
reset role;
select settle_due_quizzes();
select pg_temp.assert((select status = 'settled' and winner_id = '00000000-0000-0000-0000-0000000000f1' from year_challenges where year = 2026), 'f1 is the champion');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000f1') = 2000, 'the champion gets +1000 XP, not capped');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000f2') = 1000, 'the others get no prize XP');
select pg_temp.assert((select count(*) from certificates) = 3, 'a certificate for each player who took part');
select pg_temp.assert((select kind = 'champion' and title = 'Champion of the Year 2026' and rank = 1 and correct = 50 and total = 50
  from certificates where user_id = '00000000-0000-0000-0000-0000000000f1'), 'the champion certificate');
select pg_temp.assert((select kind = 'participant' and rank = 2 and participants = 3 from certificates where user_id = '00000000-0000-0000-0000-0000000000f2'), 'f2 is second');
select pg_temp.assert((select kind = 'participant' and rank = 3 and correct = 3 from certificates where user_id = '00000000-0000-0000-0000-0000000000f3'), 'f3 (left early) is third');
select pg_temp.assert(exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-0000000000f1' and title like '🏆 You are the Champion of the Year 2026!'), 'the champion is told');
select pg_temp.assert(exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-0000000000f2' and body like 'You placed #2 of 3.%'), 'participants hear their place');
select pg_temp.assert(exists (select 1 from notifications n where n.kind = 'year_challenge' and n.title = '🏆 Fay is the Champion of the Year 2026'
  and n.user_id not in (select user_id from certificates)), 'the others hear who won');

select settle_due_quizzes();
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000f1') = 2000, 'the prize is paid only once');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f3', false);
set role authenticated;
select pg_temp.assert(jsonb_array_length(get_my_certificates()) = 1 and get_my_certificates() -> 0 ->> 'kind' = 'participant'
  and get_my_certificates() -> 0 ->> 'display_name' = 'Hal', 'f3 sees their own certificate');
select pg_temp.assert(get_year_challenge() ->> 'phase' = 'settled' and get_year_challenge() -> 'winner' ->> 'display_name' = 'Fay', 'the result shows the champion');
select pg_temp.fails($$select start_year_challenge()$$, 'it cannot be started after the end');
reset role;
select set_config('request.jwt.claim.sub', '', false);
