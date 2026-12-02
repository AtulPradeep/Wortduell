-- End-to-end test of the server-side game logic (multi-user, friends, circle duels).
-- run.sh applies 00_auth_stub.sql + migrations, then this file with the word fixture
-- injected at @FIXTURE and the reset script at @RESET.
\set ON_ERROR_STOP 1
\set QUIET 1

create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', p::text, false); end $$;
-- answer every question of today's duel for a user; wrong at positions where pos % n = 0 (n=0: all right)
create or replace function pg_temp.play(p uuid, wrong_every int) returns int language plpgsql as $$
declare r record; res jsonb;
begin
  perform set_config('request.jwt.claim.sub', p::text, false);
  set local role authenticated;
  perform start_duel();
  reset role;
  for r in select q.position, k.correct_answer from quiz_questions q join quiz_question_keys k on k.question_id = q.id
           where q.quiz_id = (select id from daily_quizzes where quiz_date = app_today()) order by q.position loop
    set local role authenticated;
    res := submit_duel_answer(r.position, case when wrong_every > 0 and r.position % wrong_every = 0 then 'wrong' else r.correct_answer end);
    reset role;
  end loop;
  return (res->>'score')::int;
end $$;

-- ================================================================ sign-up & approval
-- a = Atul (first sign-up => admin), b = Sree, c = Chris, d = spammer
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'atul@example.com', '{"display_name":"Atul","username":"atul"}');
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000b', 'sree@example.com', '{"display_name":"Sreelakshmi","username":"sree"}'),
  ('00000000-0000-0000-0000-00000000000c', 'chris@example.com', '{"display_name":"Chris","username":"Chris!!"}'),
  ('00000000-0000-0000-0000-00000000000d', 'spam@example.com', '{"display_name":"Spam","username":"atul"}');

select pg_temp.assert((select is_admin and status = 'approved' from profiles where id = '00000000-0000-0000-0000-00000000000a'), 'first sign-up becomes approved admin');
select pg_temp.assert((select count(*) from profiles where status = 'approved' and approved_at is not null) = 4 and (select count(*) from profiles where is_admin) = 1, 'later sign-ups are active right away, but not admin');
-- locked accounts: the statuses still work when they are set
update profiles set status = 'pending' where not is_admin;
select pg_temp.assert((select username from profiles where id = '00000000-0000-0000-0000-00000000000c') = 'chris', 'username sanitised');
select pg_temp.assert((select username from profiles where id = '00000000-0000-0000-0000-00000000000d') <> 'atul', 'duplicate username gets a unique fallback');
select pg_temp.assert((select count(*) from notifications where user_id = '00000000-0000-0000-0000-00000000000a' and kind = 'signup') = 3, 'admin notified of sign-ups');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.assert(my_status() = 'pending', 'pending user sees own status');
do $$ begin
  perform get_dashboard();
  raise exception 'pending user should be blocked';
exception when insufficient_privilege then raise notice 'ok - pending user cannot use the app';
end $$;
do $$ begin
  perform admin_list_users();
  raise exception 'non-admin listing users';
exception when insufficient_privilege then raise notice 'ok - only admin can list users';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.assert(jsonb_array_length(admin_list_users()) = 4, 'admin lists all users');
select admin_set_user_status('00000000-0000-0000-0000-00000000000b', 'approved');
select admin_set_user_status('00000000-0000-0000-0000-00000000000c', 'approved');
select admin_set_user_status('00000000-0000-0000-0000-00000000000d', 'rejected');
do $$ begin
  perform admin_set_user_status('00000000-0000-0000-0000-00000000000a', 'blocked');
  raise exception 'admin blocking self';
exception when raise_exception then raise notice 'ok - admin cannot block self';
end $$;
reset role;
select pg_temp.assert((select count(*) from notifications where user_id = '00000000-0000-0000-0000-00000000000b' and kind = 'approved') = 1, 'approved user notified');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
set role authenticated;
select pg_temp.assert(not is_player(), 'rejected user is not a player');
select pg_temp.assert((select count(*) from vocabulary) = 0 and (select count(*) from profiles) = 1, 'rejected user sees nothing but own profile');
reset role;

-- ================================================================ friends
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.assert(jsonb_array_length(search_users('atu')) = 1, 'search by username prefix');
select pg_temp.assert(jsonb_array_length(search_users('chris@example.com')) = 1, 'search by exact e-mail');
select pg_temp.assert(jsonb_array_length(search_users('example.com')) = 0, 'partial e-mail does not leak users');
select pg_temp.assert(jsonb_array_length(search_users('spam')) = 0, 'rejected users are not searchable');
select send_friend_request('00000000-0000-0000-0000-00000000000a');
do $$ begin
  perform send_friend_request('00000000-0000-0000-0000-00000000000a');
  raise exception 'duplicate request';
exception when raise_exception then raise notice 'ok - duplicate friend request rejected';
end $$;
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.assert(jsonb_array_length(get_friends()->'incoming') = 1, 'incoming request listed');
select respond_friend_request((get_friends()->'incoming'->0->>'request_id')::uuid, true);
select pg_temp.assert(jsonb_array_length(get_friends()->'friends') = 1, 'request accepted => friends');
select send_friend_request('00000000-0000-0000-0000-00000000000c');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
-- c sends a request back instead of accepting => auto-accept
select send_friend_request('00000000-0000-0000-0000-00000000000a');
select pg_temp.assert(are_friends('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000c'), 'mutual request auto-accepts');
select pg_temp.assert(not are_friends('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c'), 'b and c are not friends');
-- privacy: c cannot read b's stats (not friends), can read a's
select pg_temp.assert((select count(*) from player_stats) = 2, 'stats visible only for self + friends');
reset role;

-- ================================================================ words
select pg_temp.assert((select count(*) from vocabulary) = 0, 'fresh install has no sample vocabulary');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.assert((get_duel_state()->>'status') = 'not_enough_words', 'duel reports not_enough_words with no player words');
reset role;
select pg_temp.assert((select count(*) from daily_quizzes) = 0, 'no quiz row created without words');

-- @FIXTURE (run.sh injects tests/fixture_words.sql here: ~105 words imported by player b)

insert into vocabulary (german, english, word_type, source) values ('Geisterwort', 'ghost word', 'other', 'import');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select add_word('Schmetterling','butterfly','noun','der','Schmetterlinge','Der Schmetterling ist bunt.','The butterfly is colourful.','animals','A2');
select add_word('Gurke','cucumber','noun','die','Gurken','Die Gurke ist grün.','The cucumber is green.','food','A1');
select add_word('rennen','to run','verb',null,null,'Wir rennen zum Bus.','We run to the bus.','verbs','A1');
select add_word('glücklich','happy','adjective',null,null,'Ich bin glücklich.','I am happy.','adjectives','A1');
do $$ begin
  perform add_word('hund','dog','noun','der',null,null,null,'animals','A1');
  raise exception 'duplicate should fail';
exception when unique_violation then raise notice 'ok - duplicate word rejected (case-insensitive)';
end $$;
select pg_temp.assert((add_word('Tasse','cup','noun',null,null,null,null,'home','A1')).article is null, 'noun without article accepted');
do $$ begin
  perform add_word('Gabel','fork','noun','die',null,null,null,'home','A1');
  raise exception '6th word should fail';
exception when raise_exception then raise notice 'ok - daily limit of 5 enforced';
end $$;
reset role;
select pg_temp.assert((select count(*) from notifications where kind = 'words_done' and user_id in ('00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000c')) = 2, 'friends notified when 5 words are done');
set role authenticated;

do $$ begin
  update player_stats set xp = 999999;
  raise exception 'stats update should fail';
exception when insufficient_privilege then raise notice 'ok - cannot write player_stats';
end $$;
do $$ begin
  perform * from quiz_question_keys;
  raise exception 'keys should be unreadable';
exception when insufficient_privilege then raise notice 'ok - quiz keys unreadable';
end $$;
do $$ begin
  insert into friendships (requester_id, addressee_id, status) values (auth.uid(), '00000000-0000-0000-0000-00000000000d', 'accepted');
  raise exception 'direct friendship insert should fail';
exception when insufficient_privilege then raise notice 'ok - friendships only via RPC';
end $$;
do $$ begin
  perform friend_ids('00000000-0000-0000-0000-00000000000b');
  raise exception 'friend graph should not be callable';
exception when insufficient_privilege then raise notice 'ok - friend graph helper not callable';
end $$;
select pg_temp.assert((record_review((select id from vocabulary where german = 'Hund'), 2)).interval_days = 1, 'SRS good -> 1 day');
select pg_temp.assert(not exists (select 1 from get_review_queue(300, 'all') x where x->>'german' = 'Geisterwort'), 'revision only uses player words');
reset role;

-- ================================================================ circle duel
-- circles: a = {a,b,c}, b = {b,a}, c = {c,a}
update player_stats set loss_counter = 4 where user_id = '00000000-0000-0000-0000-00000000000b';
select pg_temp.assert(pg_temp.play('00000000-0000-0000-0000-00000000000a', 0) = 250, 'a plays perfectly (250)');
select pg_temp.assert((select count(distinct qtype) from quiz_questions) >= 5, 'question types are varied');
select pg_temp.assert(not exists (select 1 from quiz_questions q join vocabulary v on v.id = q.vocab_id where v.contributed_by is null), 'duel only uses player words');
select pg_temp.assert((select count(*) from daily_results) = 0, 'a pending: friends have not played');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.assert((select x->>'score' from jsonb_array_elements(get_duel_state()->'circle') x where x->>'id' = '00000000-0000-0000-0000-00000000000a') is null, 'friend score hidden until you finish');
reset role;

select pg_temp.play('00000000-0000-0000-0000-00000000000b', 3);
select pg_temp.assert((select outcome from daily_results where user_id = '00000000-0000-0000-0000-00000000000b') = 'loss', 'b settled (circle {a,b} complete): loss');
select pg_temp.assert((select beaten_by from daily_results where user_id = '00000000-0000-0000-0000-00000000000b') = '00000000-0000-0000-0000-00000000000a', 'b beaten by a');
select pg_temp.assert(not exists (select 1 from daily_results where user_id = '00000000-0000-0000-0000-00000000000a'), 'a still pending (c has not played)');
select pg_temp.assert((select count(*) from punishment_cases where loser_id = '00000000-0000-0000-0000-00000000000b' and winner_id = '00000000-0000-0000-0000-00000000000a') = 1, 'punishment unlocked for b, chosen by a');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select pg_temp.assert((select x->>'score' from jsonb_array_elements(get_duel_state()->'circle') x where x->>'id' = '00000000-0000-0000-0000-00000000000a')::int = 250, 'friend score visible after you finish');
select pg_temp.assert(jsonb_array_length(get_duel_state()->'circle') = 2, 'b circle shows b + a only');
select pg_temp.assert((select count(*) from quiz_attempts where user_id = '00000000-0000-0000-0000-00000000000c') = 0, 'b cannot see non-friend c');
reset role;

select pg_temp.play('00000000-0000-0000-0000-00000000000c', 2);
select pg_temp.assert((select outcome from daily_results where user_id = '00000000-0000-0000-0000-00000000000a') = 'win', 'a wins once whole circle finished');
select pg_temp.assert((select rank from daily_results where user_id = '00000000-0000-0000-0000-00000000000c') = 2, 'c ranked 2 in own circle {c,a}');
select pg_temp.assert((select current_streak from player_stats where user_id = '00000000-0000-0000-0000-00000000000a') = 1, 'winner streak +1');
select pg_temp.assert((select losses from player_stats where user_id = '00000000-0000-0000-0000-00000000000c') = 1, 'c loss recorded');
select pg_temp.assert(exists (select 1 from user_achievements where key = 'perfect_quiz' and user_id = '00000000-0000-0000-0000-00000000000a'), 'perfect quiz achievement');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.assert(jsonb_array_length(get_match_history(10)) = 1, 'match history');
select pg_temp.assert(jsonb_array_length(get_stats_overview()->'players') = 3, 'stats: me + 2 friends');
select pg_temp.assert((select (x->>'wins')::int from jsonb_array_elements(get_stats_overview()->'head_to_head') x
                       where x->>'friend_id' = '00000000-0000-0000-0000-00000000000b') = 0, 'head-to-head only counts finished days');
select pg_temp.assert(jsonb_array_length(get_dashboard()->'friends') = 2, 'dashboard lists friends');
reset role;

-- ================================================================ punishments
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
select pg_temp.assert((select count(*) from punishment_cases) = 0, 'outsiders cannot see others'' punishment cases');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
do $$ begin
  perform choose_punishment((select id from punishment_cases), (select id from punishments limit 1));
  raise exception 'loser choosing should fail';
exception when insufficient_privilege then raise notice 'ok - loser cannot choose punishment';
end $$;
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select choose_punishment((select id from punishment_cases), (select id from punishments where title = 'Cook dinner'));
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
set role authenticated;
select acknowledge_punishment((select id from punishment_cases));
select mark_punishment_done((select id from punishment_cases));
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select approve_punishment((select id from punishment_cases));
reset role;
select pg_temp.assert((select loss_counter from player_stats where user_id = '00000000-0000-0000-0000-00000000000b') = 5, 'approval alone does NOT reset');
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select reset_loss_streak((select id from punishment_cases));
reset role;
select pg_temp.assert((select loss_counter from player_stats where user_id = '00000000-0000-0000-0000-00000000000b') = 0, 'explicit winner reset zeroes loss counter');

-- ================================================================ deadline / forfeit (yesterday: only c played)
insert into daily_quizzes (id, quiz_date) values ('11111111-1111-1111-1111-111111111111', app_today() - 1);
insert into quiz_attempts (quiz_id, user_id, finished_at, score) values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-00000000000c', now(), 50);
select settle_due_quizzes();
select pg_temp.assert((select outcome from daily_results where quiz_id = '11111111-1111-1111-1111-111111111111' and user_id = '00000000-0000-0000-0000-00000000000c') = 'win', 'lone finisher wins by forfeit');
select pg_temp.assert((select outcome from daily_results where quiz_id = '11111111-1111-1111-1111-111111111111' and user_id = '00000000-0000-0000-0000-00000000000a') = 'loss', 'friend who skipped loses by forfeit');
select pg_temp.assert((select outcome from daily_results where quiz_id = '11111111-1111-1111-1111-111111111111' and user_id = '00000000-0000-0000-0000-00000000000b') = 'none', 'b (circle {b,a}, nobody played) no result');
select pg_temp.assert((select status from daily_quizzes where id = '11111111-1111-1111-1111-111111111111') = 'settled', 'past quiz marked settled');

-- ================================================================ blocking
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select admin_set_user_status('00000000-0000-0000-0000-00000000000c', 'blocked');
select pg_temp.assert(jsonb_array_length(get_friends()->'friends') = 1, 'blocked user drops out of friend lists');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
set role authenticated;
select pg_temp.assert(not is_player(), 'blocked user locked out');
reset role;

-- ================================================================ reset script
-- @RESET
select pg_temp.assert((select count(*) from vocabulary where contributed_by is null) = 0, 'reset removes words without contributor');
select pg_temp.assert((select count(*) from vocabulary) > 100, 'reset keeps player words');
select pg_temp.assert((select sum(xp + wins + losses + loss_counter + current_streak) from player_stats) = 0, 'reset zeroes scores');
select pg_temp.assert((select count(*) from daily_quizzes) + (select count(*) from punishment_cases) + (select count(*) from user_achievements) + (select count(*) from daily_results) = 0, 'reset clears duels, results, punishments, achievements');
select pg_temp.assert((select count(*) from friendships) > 0, 'reset keeps friendships');

\echo ALL TESTS PASSED
