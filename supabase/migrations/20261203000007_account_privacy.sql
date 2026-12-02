-- =====================================================================
-- Account & privacy: password reset with the admin's help, forced change of
-- temporary passwords, data export and account deletion.
-- Safe to run more than once.
-- =====================================================================
create table if not exists public.password_reset_requests (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.password_reset_requests enable row level security;
revoke all on public.password_reset_requests from anon, authenticated;

-- readable only by its owner (own preferences), not writable by clients (no column grant)
alter table public.user_preferences add column if not exists must_change_password boolean not null default false;

-- Choosing a new password lifts the "must change" flag and closes an open request.
create or replace function public.handle_password_changed() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.encrypted_password is distinct from old.encrypted_password then
    update user_preferences set must_change_password = false where user_id = new.id;
    delete from password_reset_requests where user_id = new.id;
  end if;
  return new;
end $$;
drop trigger if exists on_auth_password_changed on auth.users;
create trigger on_auth_password_changed after update of encrypted_password on auth.users
  for each row execute function public.handle_password_changed();

-- Called from the login screen without a session. Never reveals whether the account exists.
create or replace function public.request_password_reset(p_email text) returns void
language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if char_length(coalesce(p_email, '')) not between 3 and 254 then return; end if;
  if (select count(*) from password_reset_requests where created_at > now() - interval '1 hour') >= 50 then return; end if;
  select p.id into v_user from profiles p join auth.users u on u.id = p.id
   where lower(u.email) = lower(trim(p_email)) and p.status = 'approved' and not p.is_admin;
  if v_user is null then return; end if;
  insert into password_reset_requests (user_id) values (v_user) on conflict do nothing;
  if found then
    insert into notifications (user_id, kind, title, body, link)
      select id, 'password', '🔑 Password reset: ' || _display_name(v_user), 'Check that it is really them before you help.', '/admin'
      from profiles where is_admin and status = 'approved';
  end if;
end $$;

create or replace function public.admin_password_requests() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('user_id', p.id, 'display_name', p.display_name, 'username', p.username,
      'email', u.email, 'created_at', r.created_at) order by r.created_at)
    from password_reset_requests r join profiles p on p.id = r.user_id join auth.users u on u.id = p.id), '[]'::jsonb);
end $$;

create or replace function public.admin_dismiss_password_request(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  delete from password_reset_requests where user_id = p_user;
end $$;

-- Sets a random temporary password, signs the user out everywhere and returns the password once.
-- The user has to choose their own password right after logging in.
create or replace function public.admin_reset_password(p_user uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  -- no characters that are easy to confuse
  c_alphabet constant text := 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_pw text := '';
  i int;
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  if p_user = auth.uid() or exists (select 1 from profiles where id = p_user and is_admin) then
    raise exception 'Admin passwords cannot be reset here.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'User not found' using errcode = 'P0001'; end if;
  v_bytes := gen_random_bytes(14);
  for i in 0 .. 13 loop
    v_pw := v_pw || substr(c_alphabet, 1 + get_byte(v_bytes, i) % char_length(c_alphabet), 1);
  end loop;
  update auth.users set encrypted_password = crypt(v_pw, gen_salt('bf', 10)), updated_at = now() where id = p_user;
  delete from auth.sessions where user_id = p_user;
  update user_preferences set must_change_password = true where user_id = p_user;  -- after the trigger above
  return v_pw;
end $$;

-- ---------------------------------------------------------------- GDPR: export (Art. 15, 20) and erasure (Art. 17)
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
    'notifications', coalesce((select jsonb_agg(to_jsonb(n)) from notifications n where user_id = u), '[]'));
end $$;

-- Deletes the login and, through cascades, everything tied to it. Words the player added stay
-- without their name. Notifications that mention them by name are removed as well.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare
  u uuid := auth.uid();
  v_name text;
begin
  if u is null then raise exception 'not authorized' using errcode = '42501'; end if;
  if exists (select 1 from profiles where id = u and is_admin)
     and not exists (select 1 from profiles where id <> u and is_admin and status = 'approved') then
    raise exception 'You are the only admin. The account can be deleted in the Supabase dashboard.' using errcode = 'P0001';
  end if;
  select display_name into v_name from profiles where id = u;
  if char_length(v_name) >= 2 then
    delete from notifications where position(v_name in title) > 0 or position(v_name in coalesce(body, '')) > 0;
  end if;
  delete from auth.users where id = u;
end $$;

revoke execute on function public.handle_password_changed(), public.request_password_reset(text), public.admin_password_requests(),
  public.admin_dismiss_password_request(uuid), public.admin_reset_password(uuid), public.export_my_data(), public.delete_my_account()
from public, anon, authenticated;
grant execute on function public.request_password_reset(text) to anon, authenticated;
grant execute on function public.admin_password_requests(), public.admin_dismiss_password_request(uuid),
  public.admin_reset_password(uuid), public.export_my_data(), public.delete_my_account() to authenticated;

notify pgrst, 'reload schema';
