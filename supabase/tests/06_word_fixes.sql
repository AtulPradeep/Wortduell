-- Suggested word fixes. Runs after 05_scope_usage.sql (x = e1, z = e3, friends; a = admin).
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
insert into vocabulary (german, english, word_type, article, contributed_by, contribution_date) values
  ('Füßball', 'football', 'noun', 'die', '00000000-0000-0000-0000-0000000000e3', app_today());

-- x suggests a fix for z's word
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.fails($q$ select suggest_word_fix((select id from vocabulary where german = 'Füßball'), 'Füßball', 'die', null, 'football') $q$, 'a fix must change something');
select suggest_word_fix((select id from vocabulary where german = 'Füßball'), 'Fußball', 'der', 'Fußbälle', 'football', 'der Ball');
select suggest_word_fix((select id from vocabulary where german = 'Füßball'), 'Fußball', 'der', 'Fußbälle', 'football', 'second try replaces the first');
select pg_temp.fails($q$ select * from word_fixes $q$, 'fixes are not readable directly');
select pg_temp.assert(jsonb_array_length(get_word_fixes()) = 0, 'the suggester does not get to decide');
select pg_temp.fails($q$ select resolve_word_fix((select id from word_fixes limit 1), true) $q$, 'the suggester cannot accept');
reset role;
select pg_temp.assert((select count(*) from word_fixes where status = 'open') = 1, 'one open fix per player and word');
select pg_temp.assert(exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-0000000000e3' and kind = 'word_fix'), 'the owner is notified');

-- z cannot suggest for their own word, but decides
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select pg_temp.fails($q$ select suggest_word_fix((select id from vocabulary where german = 'Füßball'), 'Fuss', 'der', null, 'x') $q$, 'no fixes for your own word');
select pg_temp.assert(jsonb_array_length(get_word_fixes()) = 1, 'the owner sees the fix');
select pg_temp.assert(get_word_fixes()->0->'proposed'->>'article' = 'der', 'with the proposed article');
select resolve_word_fix((get_word_fixes()->0->>'id')::uuid, true);
select pg_temp.assert(exists (select 1 from vocabulary where german = 'Fußball' and article = 'der' and plural = 'Fußbälle'), 'accepting updates the word');
select pg_temp.assert(jsonb_array_length(get_word_fixes()) = 0, 'no open fixes left');
reset role;
select pg_temp.assert(exists (select 1 from notifications where user_id = '00000000-0000-0000-0000-0000000000e1' and title like '✅ Your fix was accepted%'), 'the suggester hears about it');

-- rejecting leaves the word alone
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select suggest_word_fix((select id from vocabulary where german = 'Fußball'), 'Fußball', 'das', 'Fußbälle', 'football');
select pg_temp.assert(jsonb_array_length(export_my_data()->'word_fixes_suggested') = 2, 'export has suggested fixes');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
select resolve_word_fix((get_word_fixes()->0->>'id')::uuid, false);
select pg_temp.assert(exists (select 1 from vocabulary where german = 'Fußball' and article = 'der'), 'rejecting keeps the word');
select pg_temp.fails($q$ select resolve_word_fix((select id from word_fixes where status = 'rejected' limit 1), true) $q$, 'a decided fix cannot be decided again');
reset role;
-- the admin edits any word directly; other players cannot
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
update vocabulary set article = 'das' where german = 'Fußball';
reset role;
select pg_temp.assert(exists (select 1 from vocabulary where german = 'Fußball' and article = 'der'), 'players cannot edit others'' words');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
update vocabulary set english = 'football (soccer)' where german = 'Fußball';
reset role;
select pg_temp.assert(exists (select 1 from vocabulary where german = 'Fußball' and english = 'football (soccer)'), 'the admin edits any word');
do $$ begin raise notice 'ALL WORD FIX TESTS PASSED'; end $$;
