-- Password reset by the admin, data export, account deletion. Runs after 02_social.sql.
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

select set_config('request.jwt.claim.sub', '', false);
set role anon;
select request_password_reset('Y@Example.com');
select request_password_reset('y@example.com');
select request_password_reset('nobody@example.com');
select request_password_reset('atul@example.com');
select request_password_reset(null);
select pg_temp.fails($q$ select admin_password_requests() $q$, 'anonymous cannot list requests');
select pg_temp.fails($q$ select admin_reset_password('00000000-0000-0000-0000-0000000000e2') $q$, 'anonymous cannot reset passwords');
select pg_temp.fails($q$ select export_my_data() $q$, 'anonymous cannot export');
select pg_temp.fails($q$ select delete_my_account() $q$, 'anonymous cannot delete');
reset role;
select pg_temp.assert((select count(*) from password_reset_requests) = 1, 'one request, unknown e-mails and admins ignored');
select pg_temp.assert((select count(*) from notifications where kind = 'password') = 1, 'admin notified once');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.fails($q$ select admin_reset_password('00000000-0000-0000-0000-0000000000e2') $q$, 'players cannot reset passwords');
select pg_temp.fails($q$ select admin_password_requests() $q$, 'players cannot see requests');
select pg_temp.fails($q$ select * from password_reset_requests $q$, 'requests unreadable directly');
select pg_temp.fails($q$ update user_preferences set must_change_password = false $q$, 'flag not writable by clients');
reset role;

insert into auth.sessions (user_id) values ('00000000-0000-0000-0000-0000000000e2');
create temp table pw (p text); grant all on pw to authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.assert(admin_password_requests()->0->>'email' = 'y@example.com', 'admin sees the request');
select pg_temp.fails($q$ select admin_reset_password('00000000-0000-0000-0000-00000000000a') $q$, 'admin cannot reset own password here');
insert into pw select admin_reset_password('00000000-0000-0000-0000-0000000000e2');
reset role;
select pg_temp.assert((select p ~ '^[A-Za-z2-9]{14}$' from pw), 'random 14-character password');
select pg_temp.assert((select encrypted_password = crypt((select p from pw), encrypted_password) from auth.users where id = '00000000-0000-0000-0000-0000000000e2'), 'password stored as a bcrypt hash');
select pg_temp.assert((select must_change_password from user_preferences where user_id = '00000000-0000-0000-0000-0000000000e2'), 'user must choose a new password');
select pg_temp.assert(not exists (select 1 from auth.sessions where user_id = '00000000-0000-0000-0000-0000000000e2'), 'user signed out everywhere');
select pg_temp.assert(not exists (select 1 from password_reset_requests), 'request closed');
update auth.users set encrypted_password = crypt('my own new one', gen_salt('bf', 4)) where id = '00000000-0000-0000-0000-0000000000e2';
select pg_temp.assert((select not must_change_password from user_preferences where user_id = '00000000-0000-0000-0000-0000000000e2'), 'own new password lifts the flag');

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select pg_temp.assert(export_my_data()->'account'->>'email' = 'y@example.com', 'export has own account');
select pg_temp.assert(export_my_data()::text not like '%x@example.com%', 'export has nobody else''s e-mail');
select pg_temp.assert(export_my_data()::text not like '%encrypted_password%' and export_my_data()::text not like '%$2a$%', 'export has no password hash');
select delete_my_account();
reset role;
select pg_temp.assert(not exists (select 1 from auth.users where id = '00000000-0000-0000-0000-0000000000e2'), 'login deleted');
select pg_temp.assert(not exists (select 1 from profiles where id = '00000000-0000-0000-0000-0000000000e2')
  and not exists (select 1 from user_word_state where user_id = '00000000-0000-0000-0000-0000000000e2')
  and not exists (select 1 from challenge_answers where user_id = '00000000-0000-0000-0000-0000000000e2')
  and not exists (select 1 from friendships where '00000000-0000-0000-0000-0000000000e2' in (requester_id, addressee_id)), 'all personal data deleted');
select pg_temp.assert(not exists (select 1 from notifications where title like '%Yuri%' or body like '%Yuri%'), 'name removed from notifications');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.fails($q$ select delete_my_account() $q$, 'the only admin cannot lock everyone out');
reset role;
do $$ begin raise notice 'ALL ACCOUNT TESTS PASSED'; end $$;
