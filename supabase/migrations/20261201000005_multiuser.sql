-- =====================================================================
-- Multi-user: sign-up with admin approval, usernames, friendships and
-- "circle" duels (everyone plays the same daily quiz; your result is
-- decided against your accepted friends).
-- =====================================================================

-- ---------------------------------------------------------------- profiles
alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists status text not null default 'pending';
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists approved_at timestamptz;
alter table public.profiles drop constraint if exists profiles_status_check;
alter table public.profiles add constraint profiles_status_check check (status in ('pending','approved','rejected','blocked'));

-- existing players (created under the 2-player model) are approved; oldest becomes admin
update public.profiles set status = 'approved', approved_at = coalesce(approved_at, now()) where status = 'pending';
update public.profiles p set username = sub.u from (
  select id, left(regexp_replace(lower(display_name), '[^a-z0-9_]', '', 'g'), 20) as u from public.profiles) sub
  where p.id = sub.id and p.username is null;
update public.profiles set username = 'user_' || left(replace(id::text, '-', ''), 8)
  where username is null or char_length(username) < 3;
update public.profiles set is_admin = true
  where id = (select id from public.profiles order by created_at limit 1)
    and not exists (select 1 from public.profiles where is_admin);

alter table public.profiles alter column username set not null;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$');
create unique index if not exists profiles_username_key on public.profiles (username);

alter table public.app_settings add column if not exists admin_email text;
grant update (display_name, avatar_emoji, avatar_color, username) on public.profiles to authenticated;

-- ---------------------------------------------------------------- helpers
create or replace function public.is_player() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved')
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved' and is_admin)
$$;

create or replace function public.my_status() returns text
language sql stable security definer set search_path = public as $$
  select status from profiles where id = auth.uid()
$$;

-- ---------------------------------------------------------------- friendships
create table if not exists public.friendships (
  id           uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
create unique index if not exists friendships_pair_key on public.friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
alter table public.friendships enable row level security;
revoke all on public.friendships from anon;
revoke insert, update, delete, truncate on public.friendships from authenticated;
drop policy if exists "own friendships" on public.friendships;
create policy "own friendships" on public.friendships for select
  using (public.is_player() and auth.uid() in (requester_id, addressee_id));

-- accepted friends who are approved (blocked users drop out of circles)
create or replace function public.friend_ids(p_user uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select case when f.requester_id = p_user then f.addressee_id else f.requester_id end
  from friendships f
  join profiles o on o.id = case when f.requester_id = p_user then f.addressee_id else f.requester_id end
  where f.status = 'accepted' and p_user in (f.requester_id, f.addressee_id) and o.status = 'approved'
$$;

create or replace function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from friend_ids(a) x where x = b)
$$;

create or replace function public.can_see(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_user = auth.uid() or public.is_admin() or public.are_friends(auth.uid(), p_user)
$$;

-- existing pair from the 2-player era become friends
insert into public.friendships (requester_id, addressee_id, status, responded_at)
select a.id, b.id, 'accepted', now()
from public.profiles a join public.profiles b on a.created_at < b.created_at
where (select count(*) from public.profiles) = 2
on conflict do nothing;

create or replace function public._notify_friends(p_user uuid, p_kind text, p_title text, p_body text, p_link text default null)
returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, body, link)
  select f, p_kind, p_title, p_body, p_link from friend_ids(p_user) f;
$$;

-- ---------------------------------------------------------------- sign-up
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_admin_email text;
  v_first boolean;
  v_username text;
  v_status text := 'pending';
  v_is_admin boolean := false;
begin
  select admin_email into v_admin_email from app_settings where id;
  v_first := not exists (select 1 from profiles);
  if (v_admin_email is not null and lower(new.email) = lower(v_admin_email)) or (v_admin_email is null and v_first) then
    v_status := 'approved';
    v_is_admin := true;
  end if;

  v_username := lower(coalesce(nullif(new.raw_user_meta_data ->> 'username', ''), split_part(new.email, '@', 1)));
  v_username := left(regexp_replace(v_username, '[^a-z0-9_]', '', 'g'), 20);
  if char_length(v_username) < 3 or exists (select 1 from profiles where username = v_username) then
    v_username := left(v_username, 12) || '_' || left(replace(new.id::text, '-', ''), 6);
    if char_length(v_username) < 3 then v_username := 'user_' || left(replace(new.id::text, '-', ''), 8); end if;
  end if;

  insert into profiles (id, display_name, avatar_emoji, username, status, is_admin, approved_at)
  values (
    new.id,
    left(coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), v_username), 40),
    coalesce(nullif(new.raw_user_meta_data ->> 'avatar_emoji', ''), '🦊'),
    v_username, v_status, v_is_admin, case when v_status = 'approved' then now() end
  );
  insert into user_preferences (user_id) values (new.id);
  insert into player_stats (user_id) values (new.id);

  if v_status = 'pending' then
    insert into notifications (user_id, kind, title, body, link)
    select id, 'signup', '🆕 New sign-up: ' || v_username, 'Waiting for your approval.', '/admin'
    from profiles where is_admin and status = 'approved';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------- admin
create or replace function public.admin_list_users() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_emoji', p.avatar_emoji,
      'email', u.email, 'status', p.status, 'is_admin', p.is_admin, 'created_at', p.created_at,
      'approved_at', p.approved_at, 'words', (select count(*) from vocabulary v where v.contributed_by = p.id)
    ) order by (p.status = 'pending') desc, p.created_at desc)
    from profiles p join auth.users u on u.id = p.id), '[]'::jsonb);
end $$;

create or replace function public.admin_set_user_status(p_user uuid, p_status text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_old text;
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  if p_status not in ('approved','rejected','blocked') then raise exception 'Invalid status'; end if;
  if p_user = auth.uid() then raise exception 'You cannot change your own status.' using errcode = 'P0001'; end if;
  select status into v_old from profiles where id = p_user for update;
  if v_old is null then raise exception 'User not found' using errcode = 'P0001'; end if;
  update profiles set status = p_status,
         approved_at = case when p_status = 'approved' then coalesce(approved_at, now()) else approved_at end
   where id = p_user;
  if p_status = 'approved' and v_old <> 'approved' then
    perform _notify(p_user, 'approved', '🎉 Willkommen bei Wortduell!', 'Your account was approved. Add friends to start dueling.', '/friends');
  end if;
end $$;

-- ---------------------------------------------------------------- friends RPCs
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
    where p.status = 'approved' and p.id <> auth.uid()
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
  if not exists (select 1 from profiles where id = p_user and status = 'approved') then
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

create or replace function public.respond_friend_request(p_request uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  f friendships;
begin
  select * into f from friendships where id = p_request for update;
  if f.id is null or f.addressee_id <> auth.uid() or not is_player() then
    raise exception 'Request not found.' using errcode = '42501';
  end if;
  if f.status <> 'pending' then raise exception 'Already answered.' using errcode = 'P0001'; end if;
  update friendships set status = case when p_accept then 'accepted' else 'declined' end, responded_at = now() where id = p_request;
  if p_accept then
    perform _notify(f.requester_id, 'friend', '🤝 ' || _display_name(auth.uid()) || ' accepted your friend request', 'You can now duel each other.', '/friends');
  end if;
end $$;

create or replace function public.remove_friend(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  delete from friendships
   where least(requester_id, addressee_id) = least(p_user, auth.uid())
     and greatest(requester_id, addressee_id) = greatest(p_user, auth.uid());
end $$;

create or replace function public.get_friends() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_emoji', p.avatar_emoji,
        'xp', s.xp, 'current_streak', s.current_streak, 'since', f.responded_at) order by s.xp desc)
      from friendships f
      join profiles p on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
      join player_stats s on s.user_id = p.id
      where f.status = 'accepted' and auth.uid() in (f.requester_id, f.addressee_id) and p.status = 'approved'), '[]'::jsonb),
    'incoming', coalesce((select jsonb_agg(jsonb_build_object(
        'request_id', f.id, 'id', p.id, 'username', p.username, 'display_name', p.display_name,
        'avatar_emoji', p.avatar_emoji, 'created_at', f.created_at) order by f.created_at desc)
      from friendships f join profiles p on p.id = f.requester_id
      where f.addressee_id = auth.uid() and f.status = 'pending' and p.status = 'approved'), '[]'::jsonb),
    'outgoing', coalesce((select jsonb_agg(jsonb_build_object(
        'request_id', f.id, 'id', p.id, 'username', p.username, 'display_name', p.display_name,
        'avatar_emoji', p.avatar_emoji, 'created_at', f.created_at) order by f.created_at desc)
      from friendships f join profiles p on p.id = f.addressee_id
      where f.requester_id = auth.uid() and f.status = 'pending'), '[]'::jsonb)
  );
end $$;

-- ---------------------------------------------------------------- per-user daily results
create table if not exists public.daily_results (
  quiz_id      uuid not null references public.daily_quizzes (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  outcome      text not null check (outcome in ('win','loss','draw','none')),
  reason       text,            -- score | time | forfeit | alone
  rank         int,
  participants int not null default 0,   -- circle members (incl. me) who finished
  beaten_by    uuid references public.profiles (id) on delete set null,
  score        int,
  settled_at   timestamptz not null default now(),
  primary key (quiz_id, user_id)
);
alter table public.daily_results enable row level security;
revoke all on public.daily_results from anon;
revoke insert, update, delete, truncate on public.daily_results from authenticated;
drop policy if exists "see results" on public.daily_results;
create policy "see results" on public.daily_results for select using (public.is_player() and public.can_see(user_id));

-- Decide one user's result for a quiz (idempotent). Pending until the whole
-- circle finished, or the Berlin deadline passed.
create or replace function public._settle_user(p_quiz uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  q daily_quizzes;
  v_circle uuid[];
  v_me quiz_attempts;
  v_top record;
  v_tied_top int;
  v_finished int;
  v_outcome text;
  v_reason text;
  v_beaten uuid;
  v_rank int;
  v_threshold int;
  v_loss_counter int;
  v_prev_loss_run int;
begin
  select * into q from daily_quizzes where id = p_quiz;
  if q.id is null then return; end if;
  if exists (select 1 from daily_results where quiz_id = p_quiz and user_id = p_user) then return; end if;
  if not exists (select 1 from profiles where id = p_user and status = 'approved') then return; end if;

  v_circle := array(select p_user union select f from friend_ids(p_user) f);
  select count(*) into v_finished from quiz_attempts
   where quiz_id = p_quiz and user_id = any (v_circle) and finished_at is not null;

  -- still pending today while somebody in the circle has not finished
  if q.quiz_date >= app_today() and v_finished < array_length(v_circle, 1) then return; end if;

  select * into v_me from quiz_attempts where quiz_id = p_quiz and user_id = p_user;

  if v_me.finished_at is null then
    if v_finished = 0 then
      v_outcome := 'none'; v_reason := 'nobody';
    else
      v_outcome := 'loss'; v_reason := 'forfeit';
      select user_id into v_beaten from quiz_attempts
       where quiz_id = p_quiz and user_id = any (v_circle) and finished_at is not null
       order by score desc, duration_ms asc limit 1;
    end if;
  elsif v_finished = 1 then
    -- only I played: with friends in my circle that is a win by forfeit (deadline passed); alone = no contest
    if array_length(v_circle, 1) > 1 then v_outcome := 'win'; v_reason := 'forfeit'; v_rank := 1;
    else v_outcome := 'none'; v_reason := 'alone'; end if;
  else
    select user_id, score, duration_ms into v_top from quiz_attempts
     where quiz_id = p_quiz and user_id = any (v_circle) and finished_at is not null
     order by score desc, duration_ms asc limit 1;
    select count(*) into v_tied_top from quiz_attempts
     where quiz_id = p_quiz and user_id = any (v_circle) and finished_at is not null
       and score = v_top.score and duration_ms = v_top.duration_ms;
    select 1 + count(*) into v_rank from quiz_attempts
     where quiz_id = p_quiz and user_id = any (v_circle) and finished_at is not null
       and (score > v_me.score or (score = v_me.score and duration_ms < v_me.duration_ms));
    if v_me.score = v_top.score and v_me.duration_ms = v_top.duration_ms then
      if v_tied_top > 1 then v_outcome := 'draw'; v_reason := 'draw';
      else
        v_outcome := 'win';
        v_reason := case when exists (select 1 from quiz_attempts where quiz_id = p_quiz and user_id = any (v_circle)
                     and finished_at is not null and user_id <> p_user and score = v_me.score) then 'time' else 'score' end;
      end if;
    else
      v_outcome := 'loss'; v_beaten := v_top.user_id;
      v_reason := case when v_me.score = v_top.score then 'time' else 'score' end;
    end if;
  end if;

  insert into daily_results (quiz_id, user_id, outcome, reason, rank, participants, beaten_by, score)
  values (p_quiz, p_user, v_outcome, v_reason, v_rank, v_finished, v_beaten, v_me.score)
  on conflict do nothing;
  if not found then return; end if;

  if v_outcome = 'win' then
    select current_loss_run into v_prev_loss_run from player_stats where user_id = p_user;
    update player_stats set wins = wins + 1, current_streak = current_streak + 1,
           longest_streak = greatest(longest_streak, current_streak + 1), current_loss_run = 0, updated_at = now()
     where user_id = p_user;
    perform _award_xp(p_user, 20, 'duel_win', q.quiz_date::text);
    perform _notify(p_user, 'duel_result', '🏆 You won today''s duel!',
      case v_reason when 'time' then 'Same top score — you were fastest.' else 'Best score in your circle. Streak +1!' end, '/duel');
    if v_prev_loss_run >= 3 then perform _unlock(p_user, 'comeback'); end if;
  elsif v_outcome = 'loss' then
    update player_stats set losses = losses + 1, current_streak = 0, loss_counter = loss_counter + 1,
           current_loss_run = current_loss_run + 1, updated_at = now()
     where user_id = p_user returning loss_counter into v_loss_counter;
    perform _notify(p_user, 'duel_result', '😤 ' || coalesce(_display_name(v_beaten), 'A friend') || ' won today''s duel',
      case v_reason when 'forfeit' then 'You did not play before midnight.' else 'Your winning streak was reset. Revenge tomorrow!' end, '/duel');
    select loss_threshold into v_threshold from app_settings where id;
    if v_beaten is not null and v_loss_counter >= v_threshold
       and not exists (select 1 from punishment_cases where loser_id = p_user and status not in ('approved','cancelled')) then
      insert into punishment_cases (loser_id, winner_id, losses_at_trigger) values (p_user, v_beaten, v_loss_counter);
      perform _notify(v_beaten, 'punishment', '⚖️ Punishment unlocked!',
        _display_name(p_user) || ' reached ' || v_loss_counter || ' losses. You beat them last — choose their punishment.', '/punishments');
      perform _notify(p_user, 'punishment', '😬 Uh oh — ' || v_loss_counter || ' losses',
        _display_name(v_beaten) || ' is choosing your punishment…', '/punishments');
    end if;
  elsif v_outcome = 'draw' then
    update player_stats set draws = draws + 1, current_loss_run = 0, updated_at = now() where user_id = p_user;
    perform _notify(p_user, 'duel_result', '🤝 Shared first place!', 'Same score and time. Your streak stays.', '/duel');
  end if;
  perform _check_achievements(p_user);
end $$;

-- Try to settle a user and everyone whose circle contains them.
create or replace function public._settle_circle(p_quiz uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  for r in select p_user union select f from friend_ids(p_user) f loop
    perform _settle_user(p_quiz, r);
  end loop;
end $$;

-- Kept for compatibility with older code paths: settle everyone for a quiz.
create or replace function public._settle_quiz(p_quiz uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r uuid;
  q daily_quizzes;
begin
  select * into q from daily_quizzes where id = p_quiz for update;
  if q.id is null or q.status = 'settled' then return; end if;
  for r in select id from profiles where status = 'approved' order by created_at loop
    perform _settle_user(p_quiz, r);
  end loop;
  if q.quiz_date < app_today() then
    update daily_quizzes set status = 'settled', settled_at = now() where id = p_quiz;
  end if;
end $$;

create or replace function public.settle_due_quizzes() returns int
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n int := 0;
begin
  if auth.uid() is not null and not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  for r in select id from daily_quizzes where status = 'open' and quiz_date < app_today() order by quiz_date loop
    perform _settle_quiz(r.id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- duel state
create or replace function public._circle_json(p_quiz uuid, p_user uuid, p_reveal boolean) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id, 'display_name', p.display_name, 'username', p.username, 'avatar_emoji', p.avatar_emoji,
      'is_me', p.id = p_user,
      'started', a.id is not null,
      'finished', a.finished_at is not null,
      'score', case when p.id = p_user or (p_reveal and a.finished_at is not null) then a.score end,
      'correct', case when p.id = p_user or (p_reveal and a.finished_at is not null) then a.correct_count end,
      'duration_ms', case when p.id = p_user or (p_reveal and a.finished_at is not null) then a.duration_ms end,
      'outcome', r.outcome)
    order by (a.finished_at is not null and (p.id = p_user or p_reveal)) desc, a.score desc nulls last, a.duration_ms asc nulls last, p.display_name), '[]'::jsonb)
  from profiles p
  left join quiz_attempts a on a.quiz_id = p_quiz and a.user_id = p.id
  left join daily_results r on r.quiz_id = p_quiz and r.user_id = p.id
  where p.id = p_user or p.id in (select f from friend_ids(p_user) f)
$$;

create or replace function public.get_duel_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_quiz uuid;
  q daily_quizzes;
  mine quiz_attempts;
  res daily_results;
  v_total int;
  v_reveal boolean;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform settle_due_quizzes();
  if not exists (select 1 from daily_quizzes where quiz_date = app_today())
     and (select count(*) from vocabulary where contributed_by is not null) < min_duel_words() then
    return jsonb_build_object('status', 'not_enough_words',
      'word_count', (select count(*) from vocabulary where contributed_by is not null),
      'min_words', min_duel_words(), 'quiz_date', app_today(),
      'friend_count', (select count(*) from friend_ids(v_uid)));
  end if;
  v_quiz := _ensure_today_quiz();
  perform _settle_circle(v_quiz, v_uid);
  select * into q from daily_quizzes where id = v_quiz;
  select count(*) into v_total from quiz_questions where quiz_id = v_quiz;
  select * into mine from quiz_attempts where quiz_id = v_quiz and user_id = v_uid;
  select * into res from daily_results where quiz_id = v_quiz and user_id = v_uid;
  v_reveal := mine.finished_at is not null or res.quiz_id is not null;

  return jsonb_build_object(
    'quiz_id', v_quiz,
    'quiz_date', q.quiz_date,
    'status', case when res.quiz_id is not null then 'settled' else 'open' end,
    'total_questions', v_total,
    'deadline', ((q.quiz_date + 1)::timestamp at time zone app_tz()),
    'friend_count', (select count(*) from friend_ids(v_uid)),
    'me', case when mine.id is null then null else jsonb_build_object(
        'started', true, 'finished', mine.finished_at is not null, 'position', mine.current_position,
        'score', mine.score, 'correct', mine.correct_count, 'duration_ms', mine.duration_ms,
        'speed_bonus', mine.speed_bonus_total, 'perfect_bonus', mine.perfect_bonus) end,
    'result', case when res.quiz_id is null then null else jsonb_build_object(
        'outcome', res.outcome, 'reason', res.reason, 'rank', res.rank, 'participants', res.participants,
        'beaten_by', res.beaten_by, 'beaten_by_name', _display_name(res.beaten_by)) end,
    'circle', _circle_json(v_quiz, v_uid, v_reveal)
  );
end $$;

create or replace function public.get_duel_review(p_quiz uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if not has_finished_quiz(p_quiz) then
    raise exception 'Finish the duel first.' using errcode = 'P0001';
  end if;
  return (
    select jsonb_agg(jsonb_build_object(
      'position', qq.position, 'qtype', qq.qtype, 'payload', qq.payload,
      'correct_answer', k.correct_answer, 'explanation', k.explanation,
      'answers', (select jsonb_object_agg(at.user_id, jsonb_build_object(
                    'given', an.given_answer, 'correct', an.is_correct,
                    'points', an.points + an.speed_bonus, 'time_ms', an.time_ms))
                  from quiz_answers an join quiz_attempts at on at.id = an.attempt_id
                  where an.question_id = qq.id and at.finished_at is not null
                    and (at.user_id = v_uid or are_friends(v_uid, at.user_id)))
    ) order by qq.position)
    from quiz_questions qq join quiz_question_keys k on k.question_id = qq.id
    where qq.quiz_id = p_quiz);
end $$;

create or replace function public.get_match_history(p_limit int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t) order by t.quiz_date desc) from (
      select q.id, q.quiz_date, r.outcome, r.reason, r.rank, r.participants, r.beaten_by,
             _display_name(r.beaten_by) as beaten_by_name,
             a.score, a.correct_count, a.duration_ms,
             (select max(x.score) from quiz_attempts x where x.quiz_id = q.id and x.finished_at is not null
                and (x.user_id = auth.uid() or are_friends(auth.uid(), x.user_id))) as top_score
      from daily_results r
      join daily_quizzes q on q.id = r.quiz_id
      left join quiz_attempts a on a.quiz_id = q.id and a.user_id = r.user_id
      where r.user_id = auth.uid()
      order by q.quiz_date desc limit least(p_limit, 365)) t), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------- summaries
create or replace function public._player_summary(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'display_name', p.display_name, 'username', p.username, 'avatar_emoji', p.avatar_emoji,
    'avatar_color', p.avatar_color,
    'stats', to_jsonb(s),
    'learning_streak', learning_streak(p.id),
    'words_learned', (select count(*) from user_word_state w where w.user_id = p.id and w.repetitions >= 1),
    'words_mastered', (select count(*) from user_word_state w where w.user_id = p.id and w.interval_days >= 21),
    'words_this_week', (select count(*) from vocabulary v where v.contributed_by = p.id and v.source = 'daily'
                          and v.contribution_date >= date_trunc('week', app_today())::date),
    'words_today', coalesce((select words_added from daily_contributions d where d.user_id = p.id and d.contribution_date = app_today()), 0),
    'reviews_today', (select count(*) from activity_log a where a.user_id = p.id and a.activity_date = app_today() and a.kind = 'review'),
    'xp_today', coalesce((select sum(amount) from xp_events x where x.user_id = p.id and x.event_date = app_today()), 0),
    'recent_results', coalesce((select jsonb_agg(r order by d desc) from (
        select q.quiz_date as d,
          case r.outcome when 'win' then 'W' when 'loss' then 'L' when 'draw' then 'D' else 'V' end as r
        from daily_results r join daily_quizzes q on q.id = r.quiz_id
        where r.user_id = p.id order by q.quiz_date desc limit 7) t), '[]'::jsonb)
  )
  from profiles p join player_stats s on s.user_id = p.id where p.id = p_user
$$;

create or replace function public.get_dashboard() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_quiz uuid;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform settle_due_quizzes();
  select id into v_quiz from daily_quizzes where quiz_date = app_today();
  if v_quiz is not null then perform _settle_circle(v_quiz, v_uid); end if;
  return jsonb_build_object(
    'today', app_today(),
    'settings', (select jsonb_build_object('loss_threshold', loss_threshold, 'daily_word_goal', daily_word_goal,
                        'quiz_length', quiz_length, 'timezone', timezone) from app_settings where id),
    'me', _player_summary(v_uid),
    'friends', coalesce((select jsonb_agg(_player_summary(f) order by (select xp from player_stats where user_id = f) desc)
                         from friend_ids(v_uid) f), '[]'::jsonb),
    'duel', case when v_quiz is null then null else jsonb_build_object(
        'quiz_id', v_quiz,
        'me_started', exists (select 1 from quiz_attempts a where a.quiz_id = v_quiz and a.user_id = v_uid),
        'me_finished', exists (select 1 from quiz_attempts a where a.quiz_id = v_quiz and a.user_id = v_uid and a.finished_at is not null),
        'friends_finished', (select count(*) from quiz_attempts a where a.quiz_id = v_quiz and a.finished_at is not null
                              and a.user_id in (select f from friend_ids(v_uid) f)),
        'result', (select jsonb_build_object('outcome', r.outcome, 'beaten_by_name', _display_name(r.beaten_by))
                   from daily_results r where r.quiz_id = v_quiz and r.user_id = v_uid)) end,
    'total_words', (select count(*) from vocabulary where contributed_by is not null),
    'min_duel_words', min_duel_words(),
    'friend_requests', (select count(*) from friendships where addressee_id = v_uid and status = 'pending'),
    'pending_approvals', case when is_admin() then (select count(*) from profiles where status = 'pending') else 0 end,
    'open_punishments', (select count(*) from punishment_cases where status not in ('approved','cancelled')
                          and (loser_id = v_uid or winner_id = v_uid)),
    'unread_notifications', (select count(*) from notifications where user_id = v_uid and read_at is null)
  );
end $$;

create or replace function public.get_stats_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ids uuid[];
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  v_ids := array(select v_uid union select f from friend_ids(v_uid) f);
  return jsonb_build_object(
    'players', (select jsonb_agg(_player_summary(id) order by (select xp from player_stats where user_id = id) desc)
                from unnest(v_ids) id),
    'weekly_xp', coalesce((select jsonb_agg(row_to_json(t) order by t.week) from (
        select date_trunc('week', event_date)::date as week, user_id, sum(amount)::int as xp
        from xp_events where event_date >= app_today() - 7 * 12 and user_id = any (v_ids)
        group by 1, 2) t), '[]'::jsonb),
    'daily_scores', coalesce((select jsonb_agg(row_to_json(t) order by t.quiz_date) from (
        select q.quiz_date, a.user_id, a.score, a.correct_count
        from quiz_attempts a join daily_quizzes q on q.id = a.quiz_id
        where a.finished_at is not null and a.user_id = any (v_ids) and q.quiz_date >= app_today() - 60
          and (q.quiz_date < app_today() or exists (select 1 from quiz_attempts m where m.quiz_id = q.id and m.user_id = v_uid and m.finished_at is not null))) t), '[]'::jsonb),
    'monthly_wins', coalesce((select jsonb_agg(row_to_json(t) order by t.month) from (
        select to_char(q.quiz_date, 'YYYY-MM') as month, r.user_id, count(*)::int as wins
        from daily_results r join daily_quizzes q on q.id = r.quiz_id
        where r.outcome = 'win' and r.user_id = any (v_ids)
        group by 1, 2) t), '[]'::jsonb),
    -- head-to-head vs each friend: days you both finished
    'head_to_head', coalesce((select jsonb_agg(jsonb_build_object(
        'friend_id', f,
        'wins',   (select count(*) from quiz_attempts a join quiz_attempts b on b.quiz_id = a.quiz_id and b.user_id = f
                   join daily_quizzes q on q.id = a.quiz_id
                   where a.user_id = v_uid and a.finished_at is not null and b.finished_at is not null and q.quiz_date < app_today()
                     and (a.score > b.score or (a.score = b.score and a.duration_ms < b.duration_ms))),
        'losses', (select count(*) from quiz_attempts a join quiz_attempts b on b.quiz_id = a.quiz_id and b.user_id = f
                   join daily_quizzes q on q.id = a.quiz_id
                   where a.user_id = v_uid and a.finished_at is not null and b.finished_at is not null and q.quiz_date < app_today()
                     and (a.score < b.score or (a.score = b.score and a.duration_ms > b.duration_ms))),
        'draws',  (select count(*) from quiz_attempts a join quiz_attempts b on b.quiz_id = a.quiz_id and b.user_id = f
                   join daily_quizzes q on q.id = a.quiz_id
                   where a.user_id = v_uid and a.finished_at is not null and b.finished_at is not null and q.quiz_date < app_today()
                     and a.score = b.score and a.duration_ms = b.duration_ms)))
      from friend_ids(v_uid) f), '[]'::jsonb)
  );
end $$;

create or replace function public.update_game_settings(p_loss_threshold int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Only the admin can change the rules.' using errcode = '42501'; end if;
  if p_loss_threshold not between 1 and 50 then raise exception 'Threshold must be between 1 and 50.'; end if;
  update app_settings set loss_threshold = p_loss_threshold, updated_at = now() where id;
end $$;

-- ---------------------------------------------------------------- privacy (RLS) for many users
drop policy if exists "players read profiles" on public.profiles;
create policy "players read profiles" on public.profiles for select using (
  id = auth.uid() or public.is_admin() or (public.is_player() and status = 'approved'));

drop policy if exists "players read stats" on public.player_stats;
create policy "players read stats" on public.player_stats for select using (public.is_player() and public.can_see(user_id));
drop policy if exists "players read contributions" on public.daily_contributions;
create policy "players read contributions" on public.daily_contributions for select using (public.is_player() and public.can_see(user_id));
drop policy if exists "players read xp" on public.xp_events;
create policy "players read xp" on public.xp_events for select using (public.is_player() and public.can_see(user_id));
drop policy if exists "players read activity" on public.activity_log;
create policy "players read activity" on public.activity_log for select using (public.is_player() and public.can_see(user_id));
drop policy if exists "players read unlocked" on public.user_achievements;
create policy "players read unlocked" on public.user_achievements for select using (public.is_player() and public.can_see(user_id));
drop policy if exists "players read cases" on public.punishment_cases;
create policy "players read cases" on public.punishment_cases for select using (
  public.is_player() and (auth.uid() in (loser_id, winner_id) or public.is_admin()));
drop policy if exists "read attempts" on public.quiz_attempts;
create policy "read attempts" on public.quiz_attempts for select using (
  public.is_player() and (user_id = auth.uid()
    or (public.are_friends(auth.uid(), user_id) and finished_at is not null and public.has_finished_quiz(quiz_id))));
drop policy if exists "read answers" on public.quiz_answers;
create policy "read answers" on public.quiz_answers for select using (
  public.is_player() and exists (select 1 from quiz_attempts a where a.id = quiz_answers.attempt_id
    and (a.user_id = auth.uid() or (public.are_friends(auth.uid(), a.user_id) and a.finished_at is not null and public.has_finished_quiz(a.quiz_id)))));
-- questions: visible once you started (or after the day is over)
drop policy if exists "players read questions" on public.quiz_questions;
create policy "players read questions" on public.quiz_questions for select using (
  public.is_player() and (
    exists (select 1 from daily_quizzes d where d.id = quiz_questions.quiz_id and d.quiz_date < public.app_today())
    or exists (select 1 from quiz_attempts a where a.quiz_id = quiz_questions.quiz_id and a.user_id = auth.uid())));

-- ---------------------------------------------------------------- privileges
revoke execute on function public._notify_friends(uuid, text, text, text, text), public._settle_user(uuid, uuid),
  public._settle_circle(uuid, uuid), public._circle_json(uuid, uuid, boolean), public.handle_new_user()
from public, anon, authenticated;
revoke execute on function public.friend_ids(uuid) from public, anon, authenticated;
grant execute on function public.is_admin(), public.my_status(), public.are_friends(uuid, uuid),
  public.can_see(uuid), public.admin_list_users(), public.admin_set_user_status(uuid, text), public.search_users(text),
  public.send_friend_request(uuid), public.respond_friend_request(uuid, boolean), public.remove_friend(uuid),
  public.get_friends()
to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.friendships, public.daily_results, public.profiles;
  end if;
end $$;


-- ---------------------------------------------------------------- notify friends instead of 'the opponent'
create or replace function public.add_word(
  p_german text, p_english text, p_word_type text, p_article text, p_plural text,
  p_example_de text, p_example_en text, p_category text, p_level text,
  p_pronunciation text default null, p_ai_assisted boolean default false
) returns public.vocabulary
language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_today date := app_today();
  v_goal  int;
  v_count int;
  v_row   vocabulary;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select daily_word_goal into v_goal from app_settings where id;

  insert into daily_contributions (user_id, contribution_date) values (v_uid, v_today)
    on conflict do nothing;
  select words_added into v_count from daily_contributions
    where user_id = v_uid and contribution_date = v_today for update;
  if v_count >= v_goal then
    raise exception 'You already added your % words today. Come back tomorrow!', v_goal using errcode = 'P0001';
  end if;

  if exists (select 1 from vocabulary where german_key = lower(regexp_replace(trim(p_german), '\s+', ' ', 'g'))) then
    raise exception '"%" is already in your shared vocabulary.', trim(p_german) using errcode = '23505';
  end if;

  insert into vocabulary (german, english, word_type, article, plural, example_de, example_en,
                          category, level, pronunciation, contributed_by, source, contribution_date, ai_assisted)
  values (trim(p_german), trim(p_english), coalesce(p_word_type, 'other'),
          case when p_word_type = 'noun' then p_article else null end,
          nullif(trim(p_plural), ''), nullif(trim(p_example_de), ''), nullif(trim(p_example_en), ''),
          coalesce(nullif(trim(lower(p_category)), ''), 'everyday'), coalesce(p_level, 'A1'),
          nullif(trim(p_pronunciation), ''), v_uid, 'daily', v_today, coalesce(p_ai_assisted, false))
  returning * into v_row;

  update daily_contributions
     set words_added = words_added + 1,
         completed_at = case when words_added + 1 >= v_goal then now() else completed_at end
   where user_id = v_uid and contribution_date = v_today;
  update player_stats set words_contributed = words_contributed + 1 where user_id = v_uid;
  insert into activity_log (user_id, kind) values (v_uid, 'word_added');
  perform _award_xp(v_uid, 5, 'word_added', v_row.id::text);

  if v_count + 1 = v_goal then
    perform _award_xp(v_uid, 15, 'daily_words_complete', v_today::text);
    perform _notify_friends(v_uid, 'words_done',
      _display_name(v_uid) || ' added all ' || v_goal || ' words today ✍️',
      'Your turn — check the new words and add yours.', '/vocabulary');
  end if;
  perform _check_achievements(v_uid);
  return v_row;
end $$;

create or replace function public.start_duel() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_quiz uuid;
  a quiz_attempts;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  v_quiz := _ensure_today_quiz();
  insert into quiz_attempts (quiz_id, user_id) values (v_quiz, v_uid) on conflict do nothing;
  if found then
    perform _notify_friends(v_uid, 'duel_started', '⚔️ ' || _display_name(v_uid) || ' started today''s duel', 'Don''t fall behind!', '/duel');
  end if;
  select * into a from quiz_attempts where quiz_id = v_quiz and user_id = v_uid;
  if a.finished_at is not null then
    return jsonb_build_object('finished', true, 'question', null);
  end if;
  return jsonb_build_object('finished', false, 'position', a.current_position,
    'total', (select count(*) from quiz_questions where quiz_id = v_quiz),
    'score', a.score, 'question', _current_question(a));
end $$;

create or replace function public.submit_duel_answer(p_position int, p_answer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_quiz uuid;
  a quiz_attempts;
  qq quiz_questions;
  k quiz_question_keys;
  v_total int;
  v_correct boolean;
  v_time int;
  v_points int := 0;
  v_speed int := 0;
  v_limit int;
  v_finished boolean := false;
  v_perfect int := 0;
  v_next jsonb := null;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  v_quiz := _ensure_today_quiz();
  -- serialize answers on this quiz so simultaneous finishes settle correctly
  perform 1 from daily_quizzes where id = v_quiz for update;
  select * into a from quiz_attempts where quiz_id = v_quiz and user_id = v_uid for update;
  if a is null then raise exception 'Start the duel first.' using errcode = 'P0001'; end if;
  if a.finished_at is not null then raise exception 'You already completed today''s duel.' using errcode = 'P0001'; end if;
  if p_position <> a.current_position then
    raise exception 'Question % was already answered.', p_position using errcode = 'P0001';
  end if;

  select * into qq from quiz_questions where quiz_id = v_quiz and position = p_position;
  select * into k from quiz_question_keys where question_id = qq.id;
  select count(*) into v_total from quiz_questions where quiz_id = v_quiz;

  if qq.qtype = 'typing' then
    v_correct := regexp_replace(norm_answer(p_answer), '^(der|die|das) ', '') = norm_answer(k.correct_answer);
    v_limit := 25000;
  elsif qq.qtype = 'sentence_order' then
    v_correct := norm_answer(p_answer) = norm_answer(k.correct_answer);
    v_limit := 25000;
  else
    v_correct := coalesce(p_answer, '') = k.correct_answer;
    v_limit := 10000;
  end if;

  v_time := least(600000, greatest(0, extract(epoch from (now() - coalesce(a.current_served_at, now()))) * 1000))::int;
  if v_correct then
    v_points := 10;
    if v_time <= v_limit then v_speed := 5; end if;
  end if;

  insert into quiz_answers (attempt_id, question_id, position, given_answer, is_correct, points, speed_bonus, time_ms)
    values (a.id, qq.id, p_position, left(p_answer, 300), v_correct, v_points, v_speed, v_time);

  -- per-user learning signal from the duel
  if qq.vocab_id is not null then
    insert into user_word_state (user_id, vocab_id) values (v_uid, qq.vocab_id) on conflict do nothing;
    update user_word_state set
      quiz_wrong = quiz_wrong + case when v_correct then 0 else 1 end,
      is_difficult = case when not v_correct and quiz_wrong + 1 >= 2 then true else is_difficult end
    where user_id = v_uid and vocab_id = qq.vocab_id;
  end if;

  update quiz_attempts set
    current_position  = current_position + 1,
    current_served_at = null,
    score             = score + v_points + v_speed,
    correct_count     = correct_count + case when v_correct then 1 else 0 end,
    speed_bonus_total = speed_bonus_total + v_speed,
    duration_ms       = duration_ms + v_time
  where id = a.id returning * into a;

  if a.current_position >= v_total then
    v_finished := true;
    if a.correct_count = v_total then v_perfect := 25; end if;
    update quiz_attempts set finished_at = now(), perfect_bonus = v_perfect, score = score + v_perfect
      where id = a.id returning * into a;
    update player_stats set
      duels_played = duels_played + 1,
      total_quiz_score = total_quiz_score + a.score,
      total_correct = total_correct + a.correct_count,
      total_answered = total_answered + v_total,
      perfect_quizzes = perfect_quizzes + case when v_perfect > 0 then 1 else 0 end
    where user_id = v_uid;
    perform _award_xp(v_uid, a.score, 'duel_score', v_quiz::text);
    insert into activity_log (user_id, kind, correct) values (v_uid, 'duel', true);
    perform _notify_friends(v_uid, 'duel_finished',
      '🏁 ' || _display_name(v_uid) || ' finished today''s duel',
      'Your turn! Can you beat their score?', '/duel');
    perform _settle_circle(v_quiz, v_uid);
    perform _check_achievements(v_uid);
  else
    v_next := _current_question(a);
  end if;

  return jsonb_build_object(
    'correct', v_correct, 'correct_answer', k.correct_answer, 'explanation', k.explanation,
    'points', v_points, 'speed_bonus', v_speed, 'time_ms', v_time,
    'score', a.score, 'finished', v_finished, 'perfect_bonus', v_perfect,
    'next_question', v_next, 'position', a.current_position, 'total', v_total);
end $$;

drop function if exists public.opponent_of(uuid);
