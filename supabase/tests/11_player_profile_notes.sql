-- Player stats page and private notes. Runs after 10_year_challenge.sql (players f1, f2, f3 exist).
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.fails(p_sql text, msg text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'ASSERTION FAILED: should have failed: %', msg;
end $$;

-- f1 and f2 are friends, f3 is not a friend of f1
delete from friendships where '00000000-0000-0000-0000-0000000000f1' in (requester_id, addressee_id);
insert into friendships (requester_id, addressee_id, status, responded_at)
values ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000f2', 'accepted', now());

-- a word f2 added that f2 got wrong in the New Year Challenge (which has ended)
update year_challenges set ends_at = now() - interval '1 minute' where year = 2026;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
select pg_temp.assert(get_player_profile('00000000-0000-0000-0000-0000000000f1') ->> 'is_me' = 'true', 'you can see your own stats');
select pg_temp.assert((get_player_profile('00000000-0000-0000-0000-0000000000f2') -> 'player' ->> 'display_name') = 'Gus', 'you can see a friend''s stats');
select pg_temp.assert(jsonb_array_length(get_player_profile('00000000-0000-0000-0000-0000000000f2') -> 'question_types') > 0,
  'question types are counted');
select pg_temp.assert(jsonb_array_length(get_player_profile('00000000-0000-0000-0000-0000000000f2') -> 'most_missed') > 0,
  'the most missed words are listed (Gus got every second one wrong)');
select pg_temp.assert(get_player_profile('00000000-0000-0000-0000-0000000000f2') -> 'head_to_head' is not null, 'head-to-head is shown for a friend');
select pg_temp.assert(get_player_profile('00000000-0000-0000-0000-0000000000f1') -> 'champion_years' = '[2026]'::jsonb, 'Fay is champion of 2026');
select pg_temp.fails($$select get_player_profile('00000000-0000-0000-0000-0000000000f3')$$, 'no stats of players who are not friends');
reset role;
select pg_temp.fails($$set local role anon; select get_player_profile('00000000-0000-0000-0000-0000000000f1')$$, 'not for anon');

-- notes
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
insert into notes (word, meaning, body) values ('  die Rechnung ', 'the bill', 'Feminine, -ung');
insert into notes (word, user_id) values ('der Hund', '00000000-0000-0000-0000-0000000000f2');   -- user_id is overwritten
select pg_temp.assert((select count(*) from notes) = 2, 'notes can be added');
select pg_temp.assert((select word from notes where meaning = 'the bill') = 'die Rechnung', 'the word is trimmed');
select pg_temp.assert((select bool_and(user_id = '00000000-0000-0000-0000-0000000000f1') from notes), 'notes always belong to the writer');
update notes set pinned = true, user_id = '00000000-0000-0000-0000-0000000000f2' where word = 'der Hund';
select pg_temp.assert((select pinned and user_id = '00000000-0000-0000-0000-0000000000f1' from notes where word = 'der Hund'), 'notes can be pinned but not given away');
select pg_temp.fails($$insert into notes (word) values ('')$$, 'a note needs a word');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f2', false);
set role authenticated;
select pg_temp.assert((select count(*) from notes) = 0, 'other players cannot read your notes');
update notes set body = 'hacked';
delete from notes;
reset role;
select pg_temp.assert((select count(*) from notes where body = 'hacked') = 0 and (select count(*) from notes) = 2, 'nor change or delete them');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
select pg_temp.assert(jsonb_array_length(export_my_data() -> 'notes') = 2, 'notes are in the data export');
delete from notes where word = 'der Hund';
select pg_temp.assert((select count(*) from notes) = 1, 'notes can be deleted');
reset role;
