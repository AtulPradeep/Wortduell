-- Device progress sync. Runs after 11_player_profile_notes.sql (players f1, f2 exist).
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.fails(p_sql text, msg text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'ASSERTION FAILED: should have failed: %', msg;
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
insert into player_sync (key, data, user_id) values ('academy', '{"lessons": {"b1-01": {"stars": 3}}}', '00000000-0000-0000-0000-0000000000f2');
select pg_temp.assert((select user_id = '00000000-0000-0000-0000-0000000000f1' from player_sync where key = 'academy'), 'sync data always belongs to the writer');
insert into player_sync (key, data) values ('academy', '{"lessons": {"b1-01": {"stars": 3}, "b1-02": {"stars": 2}}}')
  on conflict (user_id, key) do update set data = excluded.data;
select pg_temp.assert((select (select count(*) from jsonb_object_keys(data -> 'lessons')) = 2 from player_sync where key = 'academy'), 'sync data can be updated (upsert)');
select pg_temp.fails($$insert into player_sync (key, data) values ('anything', '{}')$$, 'only known keys');
select pg_temp.assert(export_my_data() -> 'device_progress' ? 'academy', 'the data export includes synced progress');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f2', false);
set role authenticated;
select pg_temp.assert((select count(*) from player_sync) = 0, 'other players cannot read your progress');
update player_sync set data = '{}';
delete from player_sync;
reset role;
select pg_temp.assert((select count(*) from player_sync where user_id = '00000000-0000-0000-0000-0000000000f1') = 1, 'other players cannot change or delete it');
select pg_temp.fails($$set local role anon; select * from player_sync$$, 'not for anon');
