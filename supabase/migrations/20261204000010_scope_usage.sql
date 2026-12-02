-- =====================================================================
-- Each player chooses whose words they see; time spent in the app.
-- Safe to run more than once.
-- =====================================================================
alter table public.user_preferences add column if not exists word_scope text not null default 'all' check (word_scope in ('all','friends'));
grant update (word_scope) on public.user_preferences to authenticated;

create table if not exists public.usage_days (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day     date not null,
  seconds int  not null default 0,
  last_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.usage_days enable row level security;
revoke all on public.usage_days from anon, authenticated;

-- Adds active seconds. Never more than really passed since the last call, so several open tabs count once.
create or replace function public.log_usage(p_seconds int) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_add int := least(120, greatest(0, coalesce(p_seconds, 0)));
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if v_add = 0 then return; end if;
  insert into usage_days as u (user_id, day, seconds) values (auth.uid(), app_today(), v_add)
  on conflict (user_id, day) do update
    set seconds = least(86400, u.seconds + least(v_add, extract(epoch from now() - u.last_at)::int)), last_at = now();
end $$;

-- own time only: today, the last 7 days (oldest first) and in total
create or replace function public.get_usage() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'today', coalesce((select seconds from usage_days where user_id = auth.uid() and day = app_today()), 0),
    'total', coalesce((select sum(seconds) from usage_days where user_id = auth.uid()), 0),
    'days', (select jsonb_agg(jsonb_build_object('day', d::date, 'seconds', coalesce(u.seconds, 0)) order by d)
             from generate_series(app_today() - 6, app_today(), interval '1 day') d
             left join usage_days u on u.user_id = auth.uid() and u.day = d::date));
end $$;

-- same as before, but respects the player's choice of words
create or replace function public.get_review_queue(p_limit int default 20, p_scope text default 'due')
returns setof jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_friends_only boolean;
  v_ids uuid[];
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select word_scope = 'friends' into v_friends_only from user_preferences where user_id = v_uid;
  v_ids := array(select v_uid union select f from friend_ids(v_uid) f);
  return query
  select to_jsonb(v) || jsonb_build_object(
           'state', to_jsonb(s),
           'contributor_name', p.display_name)
  from vocabulary v
  left join user_word_state s on s.vocab_id = v.id and s.user_id = v_uid
  left join profiles p on p.id = v.contributed_by
  where v.contributed_by is not null      -- only words the players added
    and (not coalesce(v_friends_only, false) or v.contributed_by = any (v_ids))
    and case p_scope
          when 'due'       then (s.vocab_id is null or s.due_date <= app_today())
          when 'difficult' then (s.is_difficult or s.lapses >= 2 or s.quiz_wrong >= 2)
          when 'favourites' then coalesce(s.is_favourite, false)
          when 'new'       then s.vocab_id is null
          else true
        end
  order by
    (s.vocab_id is not null and s.due_date <= app_today()) desc,   -- overdue reviews first
    s.due_date nulls last,
    (v.contributed_by is not null) desc,                           -- your own words before seed words
    v.created_at desc
  limit greatest(1, least(p_limit, 200));
end $$;

-- same as before, plus usage time
create or replace function public._cleanup() returns void
language plpgsql security definer set search_path = public as $$
begin
  update app_settings set last_cleanup = app_today() where id and last_cleanup is distinct from app_today();
  if not found then return; end if;
  delete from notifications where created_at < now() - interval '90 days';
  delete from content_reports where resolved_at < now() - interval '180 days';
  delete from word_reports where resolved_at < now() - interval '180 days';
  delete from password_reset_requests where created_at < now() - interval '30 days';
  delete from activity_log where activity_date < app_today() - 730;
  delete from usage_days where day < app_today() - 730;
end $$;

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
    'streak_freezes', coalesce((select jsonb_agg(to_jsonb(s)) from streak_freezes s where user_id = u), '[]'),
    'team_goals', coalesce((select jsonb_agg(to_jsonb(t)) from team_goal_claims t where user_id = u), '[]'),
    'usage_time', coalesce((select jsonb_agg(to_jsonb(d)) from usage_days d where user_id = u), '[]'),
    'blocked_users', coalesce((select jsonb_agg(to_jsonb(b)) from user_blocks b where blocker_id = u), '[]'),
    'content_reports', coalesce((select jsonb_agg(to_jsonb(r) - 'reporter_id') from content_reports r where reporter_id = u), '[]'),
    'notifications', coalesce((select jsonb_agg(to_jsonb(n)) from notifications n where user_id = u), '[]'));
end $$;

revoke execute on function public.log_usage(int), public.get_usage() from public, anon, authenticated;
grant execute on function public.log_usage(int), public.get_usage() to authenticated;

notify pgrst, 'reload schema';
