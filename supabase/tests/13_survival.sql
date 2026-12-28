-- Survival scores and the "stats" sync key. Runs after 12_player_sync.sql. Players d1 and d2 are friends, d3 is not.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.fails(p_sql text, msg text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'ASSERTION FAILED: should have failed: %', msg;
end $$;
create or replace function pg_temp.as_user(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, false) $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 's1@example.com', '{"display_name":"Sam","username":"sam_s"}'),
  ('00000000-0000-0000-0000-0000000000d2', 's2@example.com', '{"display_name":"Sia","username":"sia_s"}'),
  ('00000000-0000-0000-0000-0000000000d3', 's3@example.com', '{"display_name":"Sol","username":"sol_s"}');
update profiles set status = 'approved' where id in ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-0000000000d3');
insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000d2', 'accepted');

select pg_temp.assert(extract(isodow from _survival_week()) = 1, 'weeks start on Monday');
select pg_temp.assert(_survival_week() <= app_today() and _survival_week() > app_today() - 7, 'the week is the current one');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.assert((submit_survival(30, 12) ->> 'best')::int = 30, 'a run is saved');
select pg_temp.assert((submit_survival(20, 10) ->> 'best')::int = 30, 'a worse run keeps the best');
select pg_temp.assert((submit_survival(45, 15) ->> 'best')::int = 45, 'a better run replaces it');
select pg_temp.assert((select runs = 3 and words = 15 from survival_scores where user_id = '00000000-0000-0000-0000-0000000000d1'), 'runs are counted, words belong to the best run');
select pg_temp.fails($$select submit_survival(60, 10)$$, 'more than 5 points per word is refused');
select pg_temp.fails($$select submit_survival(-1, 0)$$, 'negative scores are refused');
select pg_temp.fails($$select submit_survival(10, 2000)$$, 'impossible runs are refused');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d2');
select submit_survival(50, 20);
select pg_temp.as_user('00000000-0000-0000-0000-0000000000d3');
select submit_survival(99, 25);

select pg_temp.as_user('00000000-0000-0000-0000-0000000000d1');
select pg_temp.assert(jsonb_array_length(get_survival_board() -> 'top') = 2, 'the top list has you and your friends only');
select pg_temp.assert((get_survival_board() -> 'top' -> 0 ->> 'best')::int = 50, 'sorted by best score');
select pg_temp.assert((get_survival_board() -> 'top' -> 1 ->> 'is_me')::boolean, 'your own entry is marked');
select pg_temp.assert((get_survival_board() ->> 'all_time')::int = 45, 'all-time best is reported');
-- last week's score counts for all time but not for this week
update survival_scores set week = week - 7 where user_id = '00000000-0000-0000-0000-0000000000d1';
select pg_temp.assert((get_survival_board() ->> 'best')::int = 0, 'a new week starts at zero');
select pg_temp.assert((get_survival_board() ->> 'all_time')::int = 45, 'all-time best stays');
select pg_temp.assert(jsonb_array_length(export_my_data() -> 'survival_scores') = 1, 'the data export includes survival scores');

-- the table itself is closed; only the functions work
set role authenticated;
select pg_temp.fails($$select * from survival_scores$$, 'players cannot read the table directly');
select pg_temp.fails($$insert into survival_scores (user_id, week, best) values ('00000000-0000-0000-0000-0000000000d1', current_date, 5000)$$, 'players cannot write scores directly');
-- learning statistics can now be synced
insert into player_sync (key, data) values ('stats', '{"learned": {}}') on conflict (user_id, key) do update set data = excluded.data;
select pg_temp.assert((select count(*) = 1 from player_sync where key = 'stats'), 'learning statistics sync');
select pg_temp.fails($$insert into player_sync (key, data) values ('anything', '{}')$$, 'other keys are still refused');
reset role;

select pg_temp.assert(award_game_xp('ueberleben', false) >= 0, 'survival earns game XP');
select pg_temp.assert(not has_function_privilege('anon', 'submit_survival(int, int)', 'execute'), 'anonymous users cannot submit scores');
select pg_temp.assert(not has_function_privilege('anon', 'get_survival_board()', 'execute'), 'anonymous users cannot read the top list');

select pg_temp.as_user('');
delete from survival_scores;
delete from player_sync where key = 'stats';
select 'PASSED 13_survival' as result;
