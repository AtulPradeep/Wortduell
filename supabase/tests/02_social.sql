-- Social features: challenges, messages, stumps, reactions, hints, reports, streak freeze, team goal, recap.
-- Runs after 01_game_flow.sql (needs the player words it leaves behind) with its own users x, y, z.
\set ON_ERROR_STOP 1
\set QUIET 1
create or replace function pg_temp.assert(cond boolean, msg text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'ASSERTION FAILED: %', msg; end if; raise notice 'ok - %', msg; end $$;
create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', p::text, false); end $$;
-- expects the statement to fail for the current role
create or replace function pg_temp.fails(p_sql text, msg text) returns void language plpgsql as $$
begin
  begin execute p_sql; exception when others then raise notice 'ok - % (%)', msg, sqlerrm; return; end;
  raise exception 'ASSERTION FAILED: should have failed: %', msg;
end $$;

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'x@example.com', '{"display_name":"Xena","username":"xena"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'y@example.com', '{"display_name":"Yuri","username":"yuri"}'),
  ('00000000-0000-0000-0000-0000000000e3', 'z@example.com', '{"display_name":"Zoe","username":"zoey"}');
update profiles set status = 'approved' where id in ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-0000000000e3');
insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e2','accepted');
create temp table ctx (k text primary key, v uuid);
grant all on ctx to authenticated;

-- ================================================================ custom exam
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.fails($q$ select create_custom_challenge('00000000-0000-0000-0000-0000000000e3', 'x', '[]') $q$, 'cannot challenge a non-friend');
select pg_temp.fails($q$ select create_custom_challenge('00000000-0000-0000-0000-0000000000e2', 'x', '[{"qtype":"open","prompt":"a","answer":"b"}]') $q$, 'exactly 5 questions');
select pg_temp.fails($q$ select create_custom_challenge('00000000-0000-0000-0000-0000000000e2', 'x', null) $q$, 'null questions rejected');
select pg_temp.fails($q$ select create_custom_challenge('00000000-0000-0000-0000-0000000000e2', 'x', '[{"qtype":"choice","prompt":"a","answer":"b","options":["x","y"]},{},{},{},{}]') $q$, 'answer must be one of the options');
select pg_temp.fails($q$ select create_custom_challenge('00000000-0000-0000-0000-0000000000e2', 'x', '[{"qtype":"fill_typed","prompt":"no gap","answer":"b"},{},{},{},{}]') $q$, 'fill-in needs a gap');
insert into ctx select 'custom', create_custom_challenge('00000000-0000-0000-0000-0000000000e2', 'Beat this', '[
  {"qtype":"choice","prompt":"Capital of Germany?","answer":"Berlin","options":["Berlin","Bonn","Wien"]},
  {"qtype":"true_false","prompt":"Haus is neuter","answer":"True"},
  {"qtype":"fill_typed","prompt":"Ich ___ nach Hause","answer":"gehe; laufe"},
  {"qtype":"open","prompt":"Say cucumber","answer":"die Gurke"},
  {"qtype":"sentence_order","prompt":"I am happy","answer":"Ich bin sehr glücklich"}]');
select pg_temp.assert(jsonb_array_length(get_challenge((select v from ctx where k='custom'))->'review') = 5, 'author sees own questions');
select pg_temp.fails($q$ select respond_challenge((select v from ctx where k='custom'), true) $q$, 'author cannot accept for the friend');
select pg_temp.fails($q$ select * from challenge_question_keys $q$, 'answer keys unreadable');
select pg_temp.fails($q$ select * from challenge_questions $q$, 'questions unreadable directly');
select pg_temp.fails($q$ update challenge_players set score = 99 $q$, 'scores not writable');
select pg_temp.fails($q$ update challenges set winner_id = auth.uid() $q$, 'winner not writable');
select pg_temp.fails($q$ select _award_xp(auth.uid(), 500, 'x', null) $q$, 'internal XP helper not callable');
select pg_temp.fails($q$ select _finish_challenge((select v from ctx where k='custom')) $q$, 'internal finish not callable');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select pg_temp.fails($q$ select get_challenge((select v from ctx where k='custom')) $q$, 'outsider cannot open the challenge');
select pg_temp.assert((select count(*) from challenges) = 0, 'outsider sees no challenges');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select pg_temp.assert(get_challenge((select v from ctx where k='custom'))->'review' = 'null'::jsonb, 'no answers before finishing');
select pg_temp.assert(get_challenge((select v from ctx where k='custom'))->'question' = 'null'::jsonb, 'no question before accepting');
select pg_temp.fails($q$ select answer_challenge((select v from ctx where k='custom'), 0, 'Berlin') $q$, 'cannot answer before accepting');
select respond_challenge((select v from ctx where k='custom'), true);
select pg_temp.assert(get_challenge((select v from ctx where k='custom'))->'question'->>'qtype' = 'choice', 'first question served');
select pg_temp.assert((get_challenge((select v from ctx where k='custom'))->'question')::text not like '%correct%', 'served question carries no answer');
select pg_temp.assert((answer_challenge((select v from ctx where k='custom'), 0, 'Berlin')->>'correct')::boolean, 'choice graded');
select pg_temp.fails($q$ select answer_challenge((select v from ctx where k='custom'), 0, 'Berlin') $q$, 'no second attempt at a question');
select pg_temp.assert(not (answer_challenge((select v from ctx where k='custom'), 1, 'False')->>'correct')::boolean, 'wrong true/false');
select pg_temp.fails($q$ select set_answer_message('challenge', (select v from ctx where k='custom'), 1, 'I knew it!') $q$, 'messages only after finishing');
select pg_temp.assert((answer_challenge((select v from ctx where k='custom'), 2, ' LAUFE ')->>'correct')::boolean, 'alternative typed answer accepted');
select pg_temp.assert((answer_challenge((select v from ctx where k='custom'), 3, 'Die gurke!')->>'correct')::boolean, 'typed answer is lenient');
select pg_temp.assert((answer_challenge((select v from ctx where k='custom'), 4, 'Ich bin sehr gluecklich')->>'finished')::boolean, 'exam finished');
select set_answer_message('challenge', (select v from ctx where k='custom'), 1, 'I knew it!');
select pg_temp.fails($q$ select set_answer_message('challenge', (select v from ctx where k='custom'), 0, 'hm') $q$, 'no message on a correct answer');
reset role;
select pg_temp.assert((select status = 'finished' and winner_id = '00000000-0000-0000-0000-0000000000e2' from challenges where id = (select v from ctx where k='custom')), '4 of 5 beats the challenge');
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e2') = 0, 'custom exams give no XP');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.assert(get_challenge((select v from ctx where k='custom'))->'review'->1->'answers'->'00000000-0000-0000-0000-0000000000e2'->>'message' = 'I knew it!', 'author reads the message');
select pg_temp.fails($q$ select set_answer_message('challenge', (select v from ctx where k='custom'), 1, 'hijack') $q$, 'cannot write on someone else''s answer');

-- ================================================================ live duel
insert into ctx select 'live', create_live_challenge('00000000-0000-0000-0000-0000000000e2');
select pg_temp.fails($q$ select create_live_challenge('00000000-0000-0000-0000-0000000000e2') $q$, 'one open live duel per pair');
reset role;
select pg_temp.assert((select count(*) from challenge_questions where challenge_id = (select v from ctx where k='live')) = 5, 'live duel has 5 questions');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select respond_challenge((select v from ctx where k='live'), true);
select pg_temp.assert(get_challenge((select v from ctx where k='live'))->'started_at' = 'null'::jsonb, 'does not start while only one player is there');
select pg_temp.fails($q$ select answer_challenge((select v from ctx where k='live'), 0, 'x') $q$, 'no answers before the start');
reset role;
update challenge_players set seen_at = now() - interval '1 minute' where challenge_id = (select v from ctx where k='live');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.assert(get_challenge((select v from ctx where k='live'))->'started_at' = 'null'::jsonb, 'a player who left does not count as present');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select pg_temp.assert((get_challenge((select v from ctx where k='live'))->>'started_at') is not null, 'starts once both are there');
select pg_temp.assert(get_challenge((select v from ctx where k='live'))->'question' = 'null'::jsonb, 'countdown: no question yet');
reset role;
update challenges set started_at = now() - interval '1 second' where id = (select v from ctx where k='live');
do $$
declare u uuid; r record; a text; res jsonb;
begin
  foreach u in array array['00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e2']::uuid[] loop
    perform set_config('request.jwt.claim.sub', u::text, false);
    perform get_challenge((select v from ctx where k='live'));
    for r in select q.position, k.correct_answer from challenge_questions q join challenge_question_keys k on k.question_id = q.id
             where q.challenge_id = (select v from ctx where k='live') order by q.position loop
      a := case when u::text like '%e2' and r.position < 2 then '???' else r.correct_answer end;
      set local role authenticated;
      res := answer_challenge((select v from ctx where k='live'), r.position, a);
      reset role;
    end loop;
  end loop;
end $$;
select pg_temp.assert((select winner_id from challenges where id = (select v from ctx where k='live')) = '00000000-0000-0000-0000-0000000000e1', 'higher live score wins');
select pg_temp.assert((select sum(amount) from xp_events where user_id = '00000000-0000-0000-0000-0000000000e1' and reason = 'live_win') = 10, 'live win gives 10 XP');
-- abandoned live duel
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
insert into ctx select 'live2', create_live_challenge('00000000-0000-0000-0000-0000000000e2');
reset role;
update challenges set created_at = now() - interval '47 hours' where id = (select v from ctx where k='live2');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select pg_temp.assert(get_challenge((select v from ctx where k='live2'))->>'status' = 'pending', 'live invite still open after 47 hours');
reset role;
update challenges set created_at = now() - interval '49 hours' where id = (select v from ctx where k='live2');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select pg_temp.assert(get_challenge((select v from ctx where k='live2'))->>'status' = 'expired', 'live invite expires');
select pg_temp.fails($q$ select respond_challenge((select v from ctx where k='live2'), true) $q$, 'expired invite cannot be accepted');
insert into ctx select 'live3', create_live_challenge('00000000-0000-0000-0000-0000000000e1');
reset role;
update challenges set status = 'active', started_at = now() - interval '6 minutes' where id = (select v from ctx where k='live3');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.assert(get_challenge((select v from ctx where k='live3'))->>'status' = 'finished' and get_challenge((select v from ctx where k='live3'))->'winner_id' = 'null'::jsonb, 'abandoned live duel ends without a winner');
reset role;

-- ================================================================ stumps + duel messages
update vocabulary set contributed_by = '00000000-0000-0000-0000-0000000000e1' where contributed_by is not null;
create or replace function pg_temp.play_n(p uuid, n_wrong int) returns void language plpgsql as $$
declare r record;
begin
  perform set_config('request.jwt.claim.sub', p::text, false);
  set local role authenticated; perform start_duel(); reset role;
  for r in select q.position, k.correct_answer from quiz_questions q join quiz_question_keys k on k.question_id = q.id
           where q.quiz_id = (select id from daily_quizzes where quiz_date = app_today()) order by q.position loop
    set local role authenticated;
    perform submit_duel_answer(r.position, case when r.position < n_wrong then 'wrong' else r.correct_answer end);
    reset role;
  end loop;
end $$;
select pg_temp.play_n('00000000-0000-0000-0000-0000000000e2', 8);
select pg_temp.assert((select count(*) from stumps where author_id = '00000000-0000-0000-0000-0000000000e1' and settled_at is null) = 8, 'stumps recorded');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select get_home_extras();
reset role;
select pg_temp.assert(not exists (select 1 from notifications where kind = 'stump'), 'author is not spoiled before playing');
select pg_temp.assert(not exists (select 1 from xp_events where reason = 'stump'), 'no stump XP before the author played');
insert into word_reports (vocab_id, reporter_id)
  select vocab_id, r from (select vocab_id from stumps order by vocab_id limit 1) s,
  unnest(array['00000000-0000-0000-0000-0000000000e2','00000000-0000-0000-0000-0000000000e3']::uuid[]) r;
select pg_temp.play_n('00000000-0000-0000-0000-0000000000e1', 0);
select pg_temp.assert((select sum(amount) from xp_events where reason = 'stump' and user_id = '00000000-0000-0000-0000-0000000000e1') = 30, 'stump XP capped at 30 a day');
select pg_temp.assert((select count(*) from notifications where kind = 'stump') = 7, 'a word with 2 reports earns nothing');
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select set_answer_message('duel', (select id from daily_quizzes where quiz_date = app_today()), 0, 'I knew it!');
select pg_temp.fails($q$ select set_answer_message('duel', (select id from daily_quizzes where quiz_date = app_today()), 14, 'x') $q$, 'no duel message on a correct answer');
select pg_temp.fails($q$ update quiz_answers set message = 'x' $q$, 'messages only via RPC');
select pg_temp.assert(get_home_extras()->'trickiest'->>'author' = 'Xena', 'trickiest word names its author');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.assert(get_duel_review((select id from daily_quizzes where quiz_date = app_today()))->0->'answers'->'00000000-0000-0000-0000-0000000000e2'->>'message' = 'I knew it!', 'friend reads duel message in the review');
reset role;

-- ================================================================ reactions, hints, reports
insert into ctx select 'word', id from vocabulary where german = 'Gurke';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e2');
set role authenticated;
select pg_temp.assert((toggle_reaction((select v from ctx where k='word'), '🔥')->'reactions'->>'🔥')::int = 1, 'reaction added');
select pg_temp.assert(toggle_reaction((select v from ctx where k='word'), '🔥')->'reactions' = '{}'::jsonb, 'reaction removed');
select pg_temp.fails($q$ select toggle_reaction((select v from ctx where k='word'), '💩') $q$, 'only the four reactions');
select pg_temp.assert(jsonb_array_length(save_hint((select v from ctx where k='word'), 'Sounds like gherkin')->'hints') = 1, 'hint saved');
select pg_temp.assert(jsonb_array_length(save_hint((select v from ctx where k='word'), 'Green gherkin')->'hints') = 1, 'one hint per player');
select pg_temp.fails($q$ select toggle_hint_vote((get_word_social((select v from ctx where k='word'))->'hints'->0->>'id')::uuid) $q$, 'no vote for own hint');
select pg_temp.assert((report_word((select v from ctx where k='word'))->>'reported')::boolean, 'word reported');
select pg_temp.fails($q$ select admin_word_reports() $q$, 'only admins see reports');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.assert((toggle_hint_vote((get_word_social((select v from ctx where k='word'))->'hints'->0->>'id')::uuid)->'hints'->0->>'votes')::int = 1, 'hint vote');
select pg_temp.fails($q$ select report_word((select v from ctx where k='word')) $q$, 'cannot report own word');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
select pg_temp.assert(jsonb_array_length(admin_word_reports()) >= 1, 'admin sees reports');
select admin_clear_reports((select v from ctx where k='word'));
reset role;

-- ================================================================ streak freeze
delete from activity_log where user_id = '00000000-0000-0000-0000-0000000000e3';
insert into activity_log (user_id, kind, activity_date) select '00000000-0000-0000-0000-0000000000e3', 'review', app_today() - d from generate_series(2, 5) d;
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select pg_temp.assert(learning_streak('00000000-0000-0000-0000-0000000000e3') = 0, 'missed day breaks the streak');
select pg_temp.fails($q$ select use_streak_freeze() $q$, 'freeze needs 50 XP');
reset role;
update player_stats set xp = 60 where user_id = '00000000-0000-0000-0000-0000000000e3';
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e3');
set role authenticated;
select pg_temp.assert(use_streak_freeze() = 4, 'freeze restores the streak');
select pg_temp.fails($q$ select use_streak_freeze() $q$, 'no second freeze');
reset role;
select pg_temp.assert((select xp from player_stats where user_id = '00000000-0000-0000-0000-0000000000e3') = 10, 'freeze costs 50 XP');
select pg_temp.assert(_freeze_cost(60) = 50 and _freeze_cost(0) = 50, 'a freeze costs at least 50 XP');
select pg_temp.assert(_freeze_cost(2000) = 200 and _freeze_cost(1234) = 124, 'a freeze costs 10% of the XP, rounded up');
update player_stats set xp = 3000 where user_id = '00000000-0000-0000-0000-0000000000e3';
select pg_temp.assert((_freeze_state('00000000-0000-0000-0000-0000000000e3') ->> 'cost')::int = 300, 'Home shows the 10% price');
update player_stats set xp = 10 where user_id = '00000000-0000-0000-0000-0000000000e3';

-- ================================================================ team goal & recap
select pg_temp.as_user('00000000-0000-0000-0000-0000000000e1');
set role authenticated;
select pg_temp.fails($q$ select claim_team_goal() $q$, 'team goal not reached');
reset role;
insert into user_word_state (user_id, vocab_id, repetitions, last_reviewed_at)
  select u, id, 1, now() from (select id from vocabulary limit 60) v,
  unnest(array['00000000-0000-0000-0000-0000000000e1','00000000-0000-0000-0000-0000000000e2']::uuid[]) u
  on conflict (user_id, vocab_id) do update set repetitions = 1, last_reviewed_at = now();
set role authenticated;
select pg_temp.assert((get_home_extras()->'team'->>'done')::int >= 100, 'team goal sums the circle');
select pg_temp.assert(claim_team_goal() = 25, 'team reward claimed');
select pg_temp.fails($q$ select claim_team_goal() $q$, 'only once a week');
select pg_temp.assert(jsonb_array_length(get_weekly_recap(0)->'players') = 2, 'recap covers me and my friend');
select pg_temp.assert(get_weekly_recap(0)->'hardest'->>'author' = 'Xena', 'recap names the hardest word');
select pg_temp.assert(get_weekly_recap(1)->'hardest' = 'null'::jsonb, 'empty week has no hardest word');
reset role;
set role anon;
select pg_temp.fails($q$ select get_challenges() $q$, 'anonymous cannot call RPCs');
reset role;
do $$ begin raise notice 'ALL SOCIAL TESTS PASSED'; end $$;
