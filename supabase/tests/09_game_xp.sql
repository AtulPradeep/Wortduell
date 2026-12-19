-- XP for winning word games: 10 / 15 per win, 100 a day. Runs after 08_task_penalties.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.fails(p_sql text, msg text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'ASSERTION FAILED: should have failed: %', msg;
end $$;
-- pretend the last game win was long ago, so the 10-second spacing does not block the next one
create or replace function pg_temp.later() returns void language sql as $$
  update xp_events set created_at = created_at - interval '1 minute' where reason = 'game' $$;

delete from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3';
update player_stats set xp = 1000 where user_id = '00000000-0000-0000-0000-0000000000e3';
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e3', false);

select pg_temp.assert(award_game_xp('wortjagd', false) = 10, 'a win gives 10 XP');
select pg_temp.assert(award_game_xp('blitz', true) = 0, 'a second win within 10 seconds gives nothing');
select pg_temp.later();
select pg_temp.assert(award_game_xp('blitz', true) = 15, 'a great win gives 15 XP');
select pg_temp.fails($$select award_game_xp('nope', false)$$, 'unknown games are refused');

-- fill up to the daily game cap of 100
select pg_temp.later(); select award_game_xp('wortpaare', true);   -- 40
select pg_temp.later(); select award_game_xp('wortpaare', true);   -- 55
select pg_temp.later(); select award_game_xp('wortpaare', true);   -- 70
select pg_temp.later(); select award_game_xp('wortpaare', true);   -- 85
select pg_temp.later();
select pg_temp.assert(award_game_xp('wortsuche', true) = 15, 'reaches exactly 100');
select pg_temp.later();
select pg_temp.assert(award_game_xp('wortsuche', true) = 0, 'no more game XP after 100 a day');
select pg_temp.assert((select sum(amount) from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3' and reason = 'game') = 100, '100 game XP in total');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 1100, 'XP added to the player');
select pg_temp.assert((get_game_xp_today() ->> 'earned')::int = 100, 'remaining game XP is reported');

-- only signed-in players may call it
select pg_temp.assert(not has_function_privilege('anon', 'award_game_xp(text, boolean)', 'execute'), 'anonymous users cannot earn game XP');
select set_config('request.jwt.claim.sub', '', false);
delete from xp_events where user_id = '00000000-0000-0000-0000-0000000000e3';
