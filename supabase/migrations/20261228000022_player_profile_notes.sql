-- Player stats page (opened from the leaderboard) and a private notes section.
-- Run once in the Supabase SQL editor.

-- ---------------------------------------------------------------------
-- Notes: important words with your own notes. Private: only the owner can read or change them.
-- ---------------------------------------------------------------------
create table if not exists public.notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  word       text not null check (char_length(trim(word)) between 1 and 120),
  meaning    text check (char_length(meaning) <= 300),
  body       text check (char_length(body) <= 2000),
  vocab_id   uuid references public.vocabulary (id) on delete set null,
  color      text not null default 'yellow' check (color in ('yellow', 'blue', 'green', 'pink', 'purple')),
  pinned     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_user_idx on public.notes (user_id, updated_at desc);

alter table public.notes enable row level security;
revoke all on public.notes from anon;
grant select, insert, update, delete on public.notes to authenticated;
drop policy if exists "own notes" on public.notes;
create policy "own notes" on public.notes for all
  using (public.is_player() and user_id = auth.uid())
  with check (public.is_player() and user_id = auth.uid());

-- owner and creation time cannot be changed; at most 2000 notes each
create or replace function public._notes_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
    if (select count(*) from notes where user_id = new.user_id) >= 2000 then
      raise exception 'You can keep up to 2000 notes.';
    end if;
  else
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  new.word := trim(new.word);
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public._notes_guard() from public, anon, authenticated;
drop trigger if exists notes_guard on public.notes;
create trigger notes_guard before insert or update on public.notes
  for each row execute function public._notes_guard();

-- ---------------------------------------------------------------------
-- Full stats of one player: yourself or a friend.
-- Friends only see duel answers of past days (never today's quiz).
-- ---------------------------------------------------------------------
create or replace function public.get_player_profile(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid  uuid := auth.uid();
  v_self boolean := p_user = auth.uid();
  v      jsonb;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if not exists (select 1 from profiles where id = p_user and status = 'approved') or not can_see(p_user) then
    raise exception 'You can only see the stats of your friends.' using errcode = '42501';
  end if;

  with ans as (
    select qq.qtype, qq.vocab_id, qa.is_correct, qa.time_ms
    from quiz_answers qa
    join quiz_attempts t on t.id = qa.attempt_id
    join quiz_questions qq on qq.id = qa.question_id
    join daily_quizzes d on d.id = t.quiz_id
    where t.user_id = p_user and (v_self or d.quiz_date < app_today())
    union all
    select yq.qtype, yq.vocab_id, ya.is_correct, ya.time_ms
    from year_challenge_answers ya
    join year_challenge_attempts t on t.id = ya.attempt_id
    join year_challenge_questions yq on yq.id = ya.question_id
    join year_challenges y on y.id = t.challenge_id
    where t.user_id = p_user and (v_self or y.ends_at <= now())
  ),
  missed as (
    select vocab_id, sum(wrong)::int as wrong, sum(seen)::int as seen from (
      select vocab_id, count(*) filter (where not is_correct) as wrong, count(*) as seen from ans where vocab_id is not null group by vocab_id
      union all
      select vocab_id, lapses, reviews from user_word_state where user_id = p_user and lapses > 0
    ) x group by vocab_id
  )
  select jsonb_build_object(
    'player', _player_summary(p_user),
    'is_me', v_self,
    'joined', (select created_at from profiles where id = p_user),
    'champion_years', coalesce((select jsonb_agg(y.year order by y.year) from certificates c join year_challenges y on y.id = c.challenge_id
                                where c.user_id = p_user and c.kind = 'champion'), '[]'::jsonb),
    'achievements', (select count(*) from user_achievements where user_id = p_user),
    'xp_30', coalesce((select sum(amount) from xp_events where user_id = p_user and event_date > app_today() - 30), 0),
    'best_score', (select max(t.score) from quiz_attempts t join daily_quizzes d on d.id = t.quiz_id
                   where t.user_id = p_user and t.finished_at is not null and (v_self or d.quiz_date < app_today())),
    'avg_answer_ms', (select round(avg(time_ms))::int from ans),
    'words', jsonb_build_object(
      'total', (select count(*) from vocabulary where contributed_by = p_user),
      'days', (select count(*) from daily_contributions where user_id = p_user and words_added > 0),
      'by_level', coalesce((select jsonb_agg(jsonb_build_object('key', level, 'n', n) order by level) from (
          select level, count(*)::int as n from vocabulary where contributed_by = p_user group by level) t), '[]'::jsonb),
      'by_type', coalesce((select jsonb_agg(jsonb_build_object('key', word_type, 'n', n) order by n desc) from (
          select word_type, count(*)::int as n from vocabulary where contributed_by = p_user group by word_type) t), '[]'::jsonb),
      'recent', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'german', german, 'english', english, 'article', article,
                                                              'date', coalesce(contribution_date, created_at::date)) order by created_at desc)
          from (select * from vocabulary where contributed_by = p_user order by created_at desc limit 8) t), '[]'::jsonb)
    ),
    'question_types', coalesce((select jsonb_agg(jsonb_build_object('qtype', qtype, 'answered', answered, 'correct', correct, 'avg_ms', avg_ms)
                                                order by (answered - correct) desc, answered desc) from (
        select qtype, count(*)::int as answered, count(*) filter (where is_correct)::int as correct, round(avg(time_ms))::int as avg_ms
        from ans group by qtype) t), '[]'::jsonb),
    'most_missed', coalesce((select jsonb_agg(jsonb_build_object('id', v.id, 'german', v.german, 'english', v.english, 'article', v.article,
                                                                 'wrong', m.wrong, 'seen', m.seen) order by m.wrong desc, v.german)
        from (select * from missed where wrong > 0 order by wrong desc limit 6) m join vocabulary v on v.id = m.vocab_id), '[]'::jsonb),
    'practice', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'total', total, 'correct', correct, 'graded', graded) order by total desc) from (
        select kind, count(*)::int as total, count(*) filter (where correct)::int as correct, count(correct)::int as graded
        from activity_log where user_id = p_user and kind not in ('word_added', 'duel') group by kind) t), '[]'::jsonb),
    'head_to_head', case when v_self then null else (
        select jsonb_build_object(
          'wins',   count(*) filter (where a.score > b.score or (a.score = b.score and a.duration_ms < b.duration_ms)),
          'losses', count(*) filter (where a.score < b.score or (a.score = b.score and a.duration_ms > b.duration_ms)),
          'draws',  count(*) filter (where a.score = b.score and a.duration_ms = b.duration_ms))
        from quiz_attempts a join quiz_attempts b on b.quiz_id = a.quiz_id and b.user_id = p_user
        join daily_quizzes q on q.id = a.quiz_id
        where a.user_id = v_uid and a.finished_at is not null and b.finished_at is not null and q.quiz_date < app_today()) end
  ) into v;
  return v;
end $$;

revoke execute on function public.get_player_profile(uuid) from public, anon;
grant execute on function public.get_player_profile(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Data export now includes notes, certificates and New Year Challenge attempts.
-- ---------------------------------------------------------------------
create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists (select 1 from profiles where id = u) then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('email', email, 'metadata', raw_user_meta_data) from auth.users where id = u),
    'profile', (select to_jsonb(p) from profiles p where id = u),
    'preferences', (select to_jsonb(p) from user_preferences p where user_id = u),
    'stats', (select to_jsonb(s) from player_stats s where user_id = u),
    'words', coalesce((select jsonb_agg(to_jsonb(v)) from vocabulary v where contributed_by = u), '[]'),
    'learning_progress', coalesce((select jsonb_agg(to_jsonb(s)) from user_word_state s where user_id = u), '[]'),
    'daily_contributions', coalesce((select jsonb_agg(to_jsonb(d)) from daily_contributions d where user_id = u), '[]'),
    'xp', coalesce((select jsonb_agg(to_jsonb(x)) from xp_events x where user_id = u), '[]'),
    'activity', coalesce((select jsonb_agg(to_jsonb(a)) from activity_log a where user_id = u), '[]'),
    'duels', coalesce((select jsonb_agg(to_jsonb(a)) from quiz_attempts a where user_id = u), '[]'),
    'duel_answers', coalesce((select jsonb_agg(to_jsonb(an)) from quiz_answers an join quiz_attempts a on a.id = an.attempt_id where a.user_id = u), '[]'),
    'duel_results', coalesce((select jsonb_agg(to_jsonb(r)) from daily_results r where user_id = u), '[]'),
    'achievements', coalesce((select jsonb_agg(to_jsonb(a)) from user_achievements a where user_id = u), '[]'),
    'challenge_claims', coalesce((select jsonb_agg(to_jsonb(c)) from daily_challenge_claims c where user_id = u), '[]'),
    'friendships', coalesce((select jsonb_agg(to_jsonb(f)) from friendships f where u in (requester_id, addressee_id)), '[]'),
    'punishments_created', coalesce((select jsonb_agg(to_jsonb(p)) from punishments p where created_by = u), '[]'),
    'punishment_cases', coalesce((select jsonb_agg(to_jsonb(c)) from punishment_cases c where u in (loser_id, winner_id)), '[]'),
    'challenges', coalesce((select jsonb_agg(to_jsonb(c)) from challenges c where u in (creator_id, opponent_id)), '[]'),
    'challenge_questions_written', coalesce((select jsonb_agg(to_jsonb(q) || jsonb_build_object('correct_answer', k.correct_answer))
        from challenge_questions q join challenges c on c.id = q.challenge_id join challenge_question_keys k on k.question_id = q.id
        where c.creator_id = u and c.kind = 'custom'), '[]'),
    'challenge_results', coalesce((select jsonb_agg(to_jsonb(p)) from challenge_players p where user_id = u), '[]'),
    'challenge_answers', coalesce((select jsonb_agg(to_jsonb(a)) from challenge_answers a where user_id = u), '[]'),
    'stumps', coalesce((select jsonb_agg(to_jsonb(s)) from stumps s where u in (author_id, victim_id) and settled_at is not null), '[]'),
    'reactions', coalesce((select jsonb_agg(to_jsonb(r)) from word_reactions r where user_id = u), '[]'),
    'hints', coalesce((select jsonb_agg(to_jsonb(h)) from word_hints h where author_id = u), '[]'),
    'hint_votes', coalesce((select jsonb_agg(to_jsonb(v)) from word_hint_votes v where user_id = u), '[]'),
    'reports', coalesce((select jsonb_agg(to_jsonb(r)) from word_reports r where reporter_id = u), '[]'),
    'word_fixes_suggested', coalesce((select jsonb_agg(to_jsonb(f)) from word_fixes f where suggested_by = u), '[]'),
    'streak_freezes', coalesce((select jsonb_agg(to_jsonb(s)) from streak_freezes s where user_id = u), '[]'),
    'team_goals', coalesce((select jsonb_agg(to_jsonb(t)) from team_goal_claims t where user_id = u), '[]'),
    'usage_time', coalesce((select jsonb_agg(to_jsonb(d)) from usage_days d where user_id = u), '[]'),
    'blocked_users', coalesce((select jsonb_agg(to_jsonb(b)) from user_blocks b where blocker_id = u), '[]'),
    'content_reports', coalesce((select jsonb_agg(to_jsonb(r) - 'reporter_id') from content_reports r where reporter_id = u), '[]'),
    'notifications', coalesce((select jsonb_agg(to_jsonb(n)) from notifications n where user_id = u), '[]'),
    'notes', coalesce((select jsonb_agg(to_jsonb(n)) from notes n where user_id = u), '[]'),
    'certificates', coalesce((select jsonb_agg(to_jsonb(c)) from certificates c where user_id = u), '[]'),
    'year_challenge_attempts', coalesce((select jsonb_agg(to_jsonb(a)) from year_challenge_attempts a where user_id = u), '[]'));
end $$;
