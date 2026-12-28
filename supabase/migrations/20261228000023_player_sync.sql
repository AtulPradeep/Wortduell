-- Syncs progress that used to live only on one device (Grammar Academy, built-in
-- word practice, flagged words, "My mistakes") so it shows up on every device.
-- Run once in the Supabase SQL editor.

create table if not exists public.player_sync (
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  key        text not null check (key in ('academy', 'common_progress', 'common_flags', 'mistakes')),
  data       jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key),
  constraint player_sync_size check (pg_column_size(data) <= 2000000)
);

alter table public.player_sync enable row level security;
revoke all on public.player_sync from anon;
grant select, insert, update, delete on public.player_sync to authenticated;
drop policy if exists "own sync data" on public.player_sync;
create policy "own sync data" on public.player_sync for all
  using (public.is_player() and user_id = auth.uid())
  with check (public.is_player() and user_id = auth.uid());

-- owner is always the caller; updated_at is set by the server
create or replace function public._player_sync_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.user_id := auth.uid();
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists player_sync_guard on public.player_sync;
create trigger player_sync_guard before insert or update on public.player_sync
  for each row execute function public._player_sync_guard();

-- ---------------------------------------------------------------------
-- Data export now includes the synced device progress.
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
    'device_progress', coalesce((select jsonb_object_agg(s.key, s.data) from player_sync s where user_id = u), '{}'));
end $$;
