-- Survival game (Learn → Word games): one mistake ends the run. Keeps each player's best
-- score per week for a weekly top list among friends, and lets the learning statistics of
-- the Progress page sync between devices (player_sync key "stats").
-- Run once in the Supabase SQL editor. Safe to run more than once.

-- ---------------------------------------------------------------------
-- learning statistics sync between devices
-- ---------------------------------------------------------------------
alter table public.player_sync drop constraint if exists player_sync_key_check;
alter table public.player_sync add constraint player_sync_key_check
  check (key in ('academy', 'common_progress', 'common_flags', 'mistakes', 'stats'));

-- ---------------------------------------------------------------------
-- weekly survival scores
-- ---------------------------------------------------------------------
create table if not exists public.survival_scores (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  week       date not null,                     -- Monday of the week (Berlin time)
  best       int  not null default 0 check (best between 0 and 5000),
  words      int  not null default 0 check (words between 0 and 1000),  -- words answered in the best run
  runs       int  not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, week)
);
alter table public.survival_scores enable row level security;
revoke all on public.survival_scores from anon, authenticated;   -- only through the functions below

create or replace function public._survival_week() returns date
language sql stable set search_path = public as $$
  select (app_today() - ((extract(isodow from app_today())::int) - 1))::date
$$;

-- this week's top list: you and your friends
create or replace function public.get_survival_board() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  w date := _survival_week();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'week', w,
    'best', coalesce((select best from survival_scores where user_id = u and week = w), 0),
    'all_time', coalesce((select max(best) from survival_scores where user_id = u), 0),
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'emoji', p.avatar_emoji, 'color', p.avatar_color,
                                          'best', s.best, 'words', s.words, 'is_me', p.id = u) order by s.best desc, s.updated_at)
      from survival_scores s join profiles p on p.id = s.user_id
      where s.week = w and s.best > 0 and p.status = 'approved' and (s.user_id = u or s.user_id in (select friend_ids(u)))
    ), '[]'));
end $$;
revoke execute on function public.get_survival_board() from public, anon;
grant execute on function public.get_survival_board() to authenticated;

-- saves a finished run (keeps the best of the week) and returns the top list
create or replace function public.submit_survival(p_score int, p_words int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  w date := _survival_week();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  -- each word is worth 1 (A1) to 5 (C1) points
  if p_words is null or p_score is null or p_words < 0 or p_words > 1000 or p_score < 0 or p_score > p_words * 5 then
    raise exception 'invalid score';
  end if;
  insert into survival_scores as s (user_id, week, best, words, runs)
  values (u, w, p_score, p_words, 1)
  on conflict (user_id, week) do update
    set runs = s.runs + 1,
        words = case when excluded.best > s.best then excluded.words else s.words end,
        updated_at = case when excluded.best > s.best then now() else s.updated_at end,
        best = greatest(s.best, excluded.best);
  return get_survival_board();
end $$;
revoke execute on function public.submit_survival(int, int) from public, anon;
grant execute on function public.submit_survival(int, int) to authenticated;

-- ---------------------------------------------------------------------
-- survival wins earn game XP like the other games
-- ---------------------------------------------------------------------
create or replace function public.award_game_xp(p_game text, p_great boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := auth.uid();
  v_cap    int;
  v_today  int;
  v_amount int;
  v_before int;
  v_after  int;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_game not in ('wortsuche', 'wortjagd', 'buchstabensalat', 'artikel_regen', 'wortpaare', 'blitz', 'ueberleben') then
    raise exception 'invalid game';
  end if;

  perform 1 from player_stats where user_id = v_uid for update;   -- one award at a time per player
  if exists (select 1 from xp_events where user_id = v_uid and reason = 'game' and created_at > now() - interval '10 seconds') then
    return 0;
  end if;

  select game_xp_cap into v_cap from app_settings where id;
  select coalesce(sum(amount), 0) into v_today from xp_events
   where user_id = v_uid and event_date = app_today() and reason = 'game';
  v_amount := least(case when p_great then 15 else 10 end, greatest(0, coalesce(v_cap, 100) - v_today));
  if v_amount <= 0 then return 0; end if;

  select xp into v_before from player_stats where user_id = v_uid;
  perform _award_xp(v_uid, v_amount, 'game', p_game);
  select xp into v_after from player_stats where user_id = v_uid;
  return greatest(0, coalesce(v_after, 0) - coalesce(v_before, 0));
end $$;
revoke execute on function public.award_game_xp(text, boolean) from public, anon;
grant execute on function public.award_game_xp(text, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- data export includes the survival scores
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
    'year_challenge_attempts', coalesce((select jsonb_agg(to_jsonb(a)) from year_challenge_attempts a where user_id = u), '[]'),
    'survival_scores', coalesce((select jsonb_agg(to_jsonb(s)) from survival_scores s where user_id = u), '[]'),
    'device_progress', coalesce((select jsonb_object_agg(s.key, s.data) from player_sync s where user_id = u), '{}'));
end $$;
