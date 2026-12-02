-- Word choice per player and time spent. Runs after 04_safety.sql.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', p::text, false); end $$;
create or replace function pg_temp.fails(p_sql text, msg text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'ASSERTION FAILED: should have failed: %', msg;
end $$;
-- one word each from z (friend of x) and from the admin (a stranger to x)
delete from user_blocks;
insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e3','accepted') on conflict do nothing;
insert into vocabulary (german, english, word_type, contributed_by, contribution_date) values
  ('Freundeswort', 'friend word', 'other', '00000000-0000-0000-0000-0000000000e3', app_today()),
  ('Fremdwortxyz', 'stranger word', 'other', '00000000-0000-0000-0000-00000000000a', app_today());
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.assert(exists (select 1 from get_review_queue(200, 'all') w where w->>'german' = 'Fremdwortxyz'), 'default: words from all players');
update user_preferences set word_scope = 'friends' where user_id = auth.uid();
select pg_temp.assert(not exists (select 1 from get_review_queue(200, 'all') w where w->>'german' = 'Fremdwortxyz'), 'friends only: no words from strangers');
select pg_temp.assert(exists (select 1 from get_review_queue(200, 'all') w where w->>'german' = 'Freundeswort'), 'friends only: friends'' words stay');
select pg_temp.fails($q$ update user_preferences set word_scope = 'nobody' where user_id = auth.uid() $q$, 'only all or friends');
select log_usage(500);
select pg_temp.assert((get_usage()->>'today')::int = 120, 'one call counts at most two minutes');
select log_usage(60);
select pg_temp.assert((get_usage()->>'today')::int < 125, 'time that has not passed is not counted');
select log_usage(-50);
select pg_temp.assert((get_usage()->>'today')::int >= 120, 'negative time ignored');
select pg_temp.assert(jsonb_array_length(get_usage()->'days') = 7, 'seven days');
select pg_temp.fails($q$ select * from usage_days $q$, 'usage unreadable directly');
reset role;
update usage_days set last_at = now() - interval '40 seconds' where user_id = '00000000-0000-0000-0000-0000000000e1';
set role authenticated;
select log_usage(60);
select pg_temp.assert((get_usage()->>'today')::int between 159 and 163, 'only real time since the last call counts');
select pg_temp.assert(jsonb_array_length(export_my_data()->'usage_time') = 1, 'export has usage time');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select pg_temp.assert((get_usage()->>'total')::int = 0, 'others'' time is private');
reset role;
-- ================================================================ daily limit also for imports
delete from daily_contributions where user_id = '00000000-0000-0000-0000-0000000000e3';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select add_word('Einzelwort','single word','other',null,null,null,null,'everyday','A1');
select pg_temp.assert((import_words('[{"german":"Importeins","english":"one"},{"german":"Einzelwort","english":"duplicate"},{"german":"Importzwei","english":"two"},{"german":"Importdrei","english":"three"},{"german":"Importvier","english":"four"},{"german":"Importfuenf","english":"five"},{"german":"Importsechs","english":"six"}]')->>'inserted')::int = 4, 'import stops at 5 words a day, duplicates do not use a slot');
select pg_temp.fails($q$ select import_words('[{"german":"Importsieben","english":"seven"}]') $q$, 'no import after 5 words');
select pg_temp.fails($q$ select add_word('Nochmehr','more','other',null,null,null,null,'everyday','A1') $q$, 'no single word after 5 words');
delete from vocabulary where german = 'Importeins';
select pg_temp.fails($q$ select import_words('[{"german":"Importacht","english":"eight"}]') $q$, 'deleting a word gives no slot back');
reset role;
select pg_temp.assert((select words_added from daily_contributions where user_id = '00000000-0000-0000-0000-0000000000e3' and contribution_date = app_today()) = 5, 'exactly 5 counted');
do $$ begin raise notice 'ALL SCOPE AND USAGE TESTS PASSED'; end $$;
