-- =====================================================================
-- Safety: blocking players, reporting content, limited storage time.
-- Safe to run more than once.
-- =====================================================================
create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

create table if not exists public.content_reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  kind        text not null check (kind in ('player','hint','duel_message','challenge','challenge_message')),
  ref         uuid,
  position    int,
  snapshot    text not null,   -- what was reported, taken by the server
  reason      text check (char_length(reason) <= 300),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index if not exists content_reports_once on public.content_reports
  (reporter_id, reported_id, kind, coalesce(ref, reporter_id), coalesce(position, -1)) where resolved_at is null;

alter table public.user_blocks enable row level security;
alter table public.content_reports enable row level security;
revoke all on public.user_blocks, public.content_reports from anon, authenticated;
alter table public.app_settings add column if not exists last_cleanup date;

-- blocked in either direction
create or replace function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from user_blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- ---------------------------------------------------------------- blocking
create or replace function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_user = auth.uid() or not exists (select 1 from profiles where id = p_user) then raise exception 'User not found.' using errcode = 'P0001'; end if;
  insert into user_blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
  perform remove_friend(p_user);
  update challenges set status = 'cancelled', finished_at = now()
   where status in ('pending','active') and auth.uid() in (creator_id, opponent_id) and p_user in (creator_id, opponent_id);
end $$;

create or replace function public.unblock_user(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  delete from user_blocks where blocker_id = auth.uid() and blocked_id = p_user;
end $$;

create or replace function public.get_blocked() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'display_name', p.display_name, 'username', p.username, 'avatar_emoji', p.avatar_emoji) order by p.display_name)
    from user_blocks b join profiles p on p.id = b.blocked_id where b.blocker_id = auth.uid()), '[]'::jsonb);
end $$;

-- same as before, without blocked players
create or replace function public.search_users(p_query text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  q text := lower(trim(p_query));
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if char_length(q) < 2 then return '[]'::jsonb; end if;
  return coalesce((select jsonb_agg(row_to_json(t)) from (
    select p.id, p.username, p.display_name, p.avatar_emoji,
      (select f.status from friendships f where least(f.requester_id, f.addressee_id) = least(p.id, auth.uid())
                                         and greatest(f.requester_id, f.addressee_id) = greatest(p.id, auth.uid())) as friendship_status,
      (select f.requester_id = auth.uid() from friendships f where least(f.requester_id, f.addressee_id) = least(p.id, auth.uid())
                                         and greatest(f.requester_id, f.addressee_id) = greatest(p.id, auth.uid())) as requested_by_me
    from profiles p join auth.users u on u.id = p.id
    where p.status = 'approved' and p.id <> auth.uid() and not is_blocked(p.id, auth.uid())
      and (p.username like q || '%' or lower(p.display_name) like '%' || q || '%' or lower(u.email) = q)  -- e-mail: exact match only
    order by (p.username = q) desc, p.username
    limit 20) t), '[]'::jsonb);
end $$;

create or replace function public.send_friend_request(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  f friendships;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'You cannot add yourself.' using errcode = 'P0001'; end if;
  if not exists (select 1 from profiles where id = p_user and status = 'approved') or is_blocked(p_user, auth.uid()) then
    raise exception 'User not found.' using errcode = 'P0001';
  end if;
  select * into f from friendships
   where least(requester_id, addressee_id) = least(p_user, auth.uid())
     and greatest(requester_id, addressee_id) = greatest(p_user, auth.uid()) for update;
  if f.id is not null then
    if f.status = 'accepted' then raise exception 'You are already friends.' using errcode = 'P0001'; end if;
    if f.status = 'pending' and f.addressee_id = auth.uid() then
      -- they already asked me: accept
      update friendships set status = 'accepted', responded_at = now() where id = f.id;
      perform _notify(p_user, 'friend', '🤝 ' || _display_name(auth.uid()) || ' accepted your friend request', 'You can now duel each other.', '/friends');
      return;
    end if;
    if f.status = 'pending' then raise exception 'Request already sent.' using errcode = 'P0001'; end if;
    -- declined before: allow a fresh request
    update friendships set requester_id = auth.uid(), addressee_id = p_user, status = 'pending', created_at = now(), responded_at = null where id = f.id;
  else
    insert into friendships (requester_id, addressee_id) values (auth.uid(), p_user);
  end if;
  perform _notify(p_user, 'friend', '👋 Friend request from ' || _display_name(auth.uid()), 'Accept to duel each other.', '/friends');
end $$;

create or replace function public.get_word_social(p_vocab uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'reactions', coalesce((select jsonb_object_agg(emoji, n) from (
        select emoji, count(*) as n from word_reactions where vocab_id = p_vocab group by emoji) t), '{}'::jsonb),
    'mine', coalesce((select jsonb_agg(emoji) from word_reactions where vocab_id = p_vocab and user_id = auth.uid()), '[]'::jsonb),
    'reported', exists (select 1 from word_reports where vocab_id = p_vocab and reporter_id = auth.uid()),
    'hints', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'body', h.body, 'author', p.display_name, 'mine', h.author_id = auth.uid(),
        'votes', h.votes, 'voted', exists (select 1 from word_hint_votes v where v.hint_id = h.id and v.user_id = auth.uid()))
        order by h.votes desc, h.created_at)
      from (select x.*, (select count(*) from word_hint_votes v where v.hint_id = x.id) as votes from word_hints x where x.vocab_id = p_vocab and not is_blocked(x.author_id, auth.uid())) h
      join profiles p on p.id = h.author_id), '[]'::jsonb));
end $$;

-- ---------------------------------------------------------------- reporting
-- duel_message: p_ref = quiz id, challenge / challenge_message: p_ref = challenge id, hint: p_ref = hint id
create or replace function public.report_content(p_kind text, p_ref uuid default null, p_user uuid default null, p_position int default null, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_reported uuid;
  v_snapshot text;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if (select count(*) from content_reports where reporter_id = v_uid and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You sent a lot of reports today. Try again tomorrow.' using errcode = 'P0001';
  end if;
  if p_kind = 'player' then
    select id, display_name || ' (@' || username || ')' into v_reported, v_snapshot from profiles where id = p_user;
  elsif p_kind = 'hint' then
    select author_id, body into v_reported, v_snapshot from word_hints where id = p_ref;
  elsif p_kind = 'duel_message' and has_finished_quiz(p_ref) and are_friends(v_uid, p_user) then
    select a.user_id, an.message into v_reported, v_snapshot from quiz_answers an join quiz_attempts a on a.id = an.attempt_id
     where a.quiz_id = p_ref and a.user_id = p_user and an.position = p_position and an.message is not null;
  elsif p_kind = 'challenge_message' and in_challenge(p_ref) then
    select user_id, message into v_reported, v_snapshot from challenge_answers
     where challenge_id = p_ref and user_id = p_user and position = p_position and message is not null;
  elsif p_kind = 'challenge' then
    select c.creator_id, left(coalesce(c.title || E'\n', '') || (select string_agg(q.payload->>'prompt', E'\n' order by q.position) from challenge_questions q where q.challenge_id = c.id), 2000)
      into v_reported, v_snapshot from challenges c where c.id = p_ref and c.kind = 'custom' and c.opponent_id = v_uid;
  end if;
  if v_reported is null or v_reported = v_uid or coalesce(v_snapshot, '') = '' then
    raise exception 'This cannot be reported.' using errcode = 'P0001';
  end if;
  insert into content_reports (reporter_id, reported_id, kind, ref, position, snapshot, reason)
    values (v_uid, v_reported, p_kind, p_ref, p_position, v_snapshot, nullif(left(trim(p_reason), 300), '')) on conflict do nothing;
  if found then
    insert into notifications (user_id, kind, title, body, link)
      select id, 'report', '🚩 New report', 'Please check it.', '/admin' from profiles where is_admin and status = 'approved';
  end if;
end $$;

create or replace function public.admin_content_reports() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'kind', r.kind, 'snapshot', r.snapshot, 'reason', r.reason, 'created_at', r.created_at,
      'reporter', _display_name(r.reporter_id), 'reported', _display_name(r.reported_id)) order by r.created_at)
    from content_reports r where r.resolved_at is null), '[]'::jsonb);
end $$;

-- p_remove deletes the reported content (a player is blocked under Admin instead)
create or replace function public.admin_resolve_report(p_id uuid, p_remove boolean) returns void
language plpgsql security definer set search_path = public as $$
declare r content_reports;
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  select * into r from content_reports where id = p_id for update;
  if r.id is null then raise exception 'Report not found.' using errcode = 'P0001'; end if;
  if p_remove then
    if r.kind = 'hint' then delete from word_hints where id = r.ref;
    elsif r.kind = 'challenge' then delete from challenges where id = r.ref;
    elsif r.kind = 'challenge_message' then
      update challenge_answers set message = null where challenge_id = r.ref and user_id = r.reported_id and position = r.position;
    elsif r.kind = 'duel_message' then
      update quiz_answers an set message = null from quiz_attempts a
       where a.id = an.attempt_id and a.quiz_id = r.ref and a.user_id = r.reported_id and an.position = r.position;
    end if;
  end if;
  update content_reports set resolved_at = now() where id = p_id;
end $$;

-- ---------------------------------------------------------------- limited storage time (once a day)
-- notifications 90 days, settled reports 180 days, activity 2 years (learning streaks need the history)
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
end $$;

-- same as before, plus the daily cleanup
create or replace function public.get_home_extras() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform _cleanup();
  perform _settle_stumps(v_uid);
  return jsonb_build_object(
    'open_challenges', (select count(*) from challenges where status = 'pending' and opponent_id = v_uid
        and created_at > now() - case kind when 'live' then interval '48 hours' else interval '7 days' end),
    'freeze', _freeze_state(v_uid),
    'team', _team_goal(v_uid),
    -- only duels I can no longer be spoiled on
    'trickiest', (select jsonb_build_object('german', concat_ws(' ', v.article, v.german), 'english', v.english,
          'author', _display_name(s.author_id), 'mine', s.author_id = v_uid, 'count', count(*))
        from stumps s join vocabulary v on v.id = s.vocab_id join daily_quizzes q on q.id = s.quiz_id
        where q.quiz_date >= app_today() - 6
          and s.victim_id in (select v_uid union select f from friend_ids(v_uid) f)
          and s.author_id in (select v_uid union select f from friend_ids(v_uid) f)
          and (q.quiz_date < app_today() or has_finished_quiz(q.id))
          and (select count(*) from word_reports w where w.vocab_id = v.id and w.resolved_at is null) < 2
        group by v.id, v.article, v.german, v.english, s.author_id order by count(*) desc, v.german limit 1));
end $$;

-- same as before, plus blocks and reports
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
    'blocked_users', coalesce((select jsonb_agg(to_jsonb(b)) from user_blocks b where blocker_id = u), '[]'),
    'content_reports', coalesce((select jsonb_agg(to_jsonb(r) - 'reporter_id') from content_reports r where reporter_id = u), '[]'),
    'notifications', coalesce((select jsonb_agg(to_jsonb(n)) from notifications n where user_id = u), '[]'));
end $$;

revoke execute on function public.is_blocked(uuid, uuid), public.block_user(uuid), public.unblock_user(uuid), public.get_blocked(),
  public.report_content(text, uuid, uuid, int, text), public.admin_content_reports(), public.admin_resolve_report(uuid, boolean), public._cleanup()
from public, anon, authenticated;
grant execute on function public.block_user(uuid), public.unblock_user(uuid), public.get_blocked(),
  public.report_content(text, uuid, uuid, int, text), public.admin_content_reports(), public.admin_resolve_report(uuid, boolean)
to authenticated;

notify pgrst, 'reload schema';
