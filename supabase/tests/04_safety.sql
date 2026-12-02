-- Blocking, reporting, cleanup. Runs after 03_account.sql (x = e1, z = e3 and the admin are left).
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
insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e3','accepted');
create temp table ids (k text primary key, v uuid); grant all on ids to authenticated;
insert into ids select 'word', id from vocabulary where german = 'Gurke';

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select save_hint((select v from ids where k = 'word'), 'rude hint');
insert into ids select 'ch', create_custom_challenge('00000000-0000-0000-0000-0000000000e1', 'Rude title', '[
  {"qtype":"open","prompt":"q1","answer":"a"},{"qtype":"open","prompt":"q2","answer":"a"},{"qtype":"open","prompt":"q3","answer":"a"},
  {"qtype":"open","prompt":"q4","answer":"a"},{"qtype":"open","prompt":"q5","answer":"a"}]');
select pg_temp.fails($q$ select report_content('challenge', (select v from ids where k='ch')) $q$, 'cannot report own challenge');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
insert into ids select 'hint', (h->>'id')::uuid from jsonb_array_elements(get_word_social((select v from ids where k='word'))->'hints') h where h->>'body' = 'rude hint';
select report_content('hint', (select v from ids where k='hint'), null, null, 'insulting');
select report_content('hint', (select v from ids where k='hint'));
select report_content('challenge', (select v from ids where k='ch'));
select report_content('player', null, '00000000-0000-0000-0000-0000000000e3');
select pg_temp.fails($q$ select report_content('player', null, auth.uid()) $q$, 'cannot report yourself');
select pg_temp.fails($q$ select report_content('duel_message', gen_random_uuid(), '00000000-0000-0000-0000-0000000000e3', 0) $q$, 'cannot report a message that does not exist');
select pg_temp.fails($q$ select report_content('nonsense') $q$, 'unknown kind rejected');
select pg_temp.fails($q$ select admin_content_reports() $q$, 'players cannot read reports');
select pg_temp.fails($q$ select * from content_reports $q$, 'reports unreadable directly');
select pg_temp.fails($q$ select _cleanup() $q$, 'cleanup not callable');
select pg_temp.fails($q$ select is_blocked(auth.uid(), '00000000-0000-0000-0000-0000000000e3') $q$, 'block list not probeable');
reset role;
select pg_temp.assert((select count(*) from content_reports) = 3, 'same report counts once');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.assert(jsonb_array_length(admin_content_reports()) = 3, 'admin sees reports');
select pg_temp.assert(exists (select 1 from jsonb_array_elements(admin_content_reports()) r where r->>'snapshot' = 'rude hint' and r->>'reason' = 'insulting'), 'snapshot and reason kept');
select admin_resolve_report((select (r->>'id')::uuid from jsonb_array_elements(admin_content_reports()) r where r->>'kind' = 'hint'), true);
select admin_resolve_report((select (r->>'id')::uuid from jsonb_array_elements(admin_content_reports()) r where r->>'kind' = 'challenge'), false);
reset role;
select pg_temp.assert(not exists (select 1 from word_hints where body = 'rude hint'), 'admin removed the hint');
select pg_temp.assert(exists (select 1 from challenges where id = (select v from ids where k='ch')), 'keeping content works');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select save_hint((select v from ids where k = 'word'), 'another hint');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select block_user('00000000-0000-0000-0000-0000000000e3');
select pg_temp.fails($q$ select block_user(auth.uid()) $q$, 'cannot block yourself');
select pg_temp.assert(jsonb_array_length(get_blocked()) = 1, 'block list');
select pg_temp.assert(not are_friends('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000e3'), 'blocking ends the friendship');
select pg_temp.assert(not exists (select 1 from jsonb_array_elements(get_word_social((select v from ids where k='word'))->'hints') h where h->>'body' = 'another hint'), 'hints of blocked players hidden');
select pg_temp.assert(export_my_data()->'blocked_users'->0->>'blocked_id' = '00000000-0000-0000-0000-0000000000e3', 'export lists blocks');
reset role;
select pg_temp.assert((select status from challenges where id = (select v from ids where k='ch')) = 'cancelled', 'open challenges cancelled');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select pg_temp.assert(jsonb_array_length(search_users('xena')) = 0, 'blocked player cannot find you');
select pg_temp.fails($q$ select send_friend_request('00000000-0000-0000-0000-0000000000e1') $q$, 'blocked player cannot send requests');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select unblock_user('00000000-0000-0000-0000-0000000000e3');
select pg_temp.assert(jsonb_array_length(search_users('zoe')) = 1, 'unblocking shows the player again');
reset role;

insert into notifications (user_id, kind, title, created_at) values ('00000000-0000-0000-0000-0000000000e1', 'x', 'ancient', now() - interval '91 days'), ('00000000-0000-0000-0000-0000000000e1', 'x', 'recent', now() - interval '80 days');
insert into activity_log (user_id, kind, activity_date) values ('00000000-0000-0000-0000-0000000000e1', 'review', app_today() - 731);
update app_settings set last_cleanup = app_today() - 1;
set role authenticated;
select get_home_extras();
reset role;
select pg_temp.assert(not exists (select 1 from notifications where title = 'ancient') and exists (select 1 from notifications where title = 'recent'), 'old notifications deleted after 90 days');
select pg_temp.assert(not exists (select 1 from activity_log where activity_date < app_today() - 730), 'activity deleted after 2 years');
do $$ begin raise notice 'ALL SAFETY TESTS PASSED'; end $$;
