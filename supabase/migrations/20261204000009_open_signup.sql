-- Everyone can join: new accounts are active right away, waiting ones are let in.
-- Blocked and rejected accounts stay locked out. Safe to run more than once.
-- same as before, without the approval step
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_admin_email text;
  v_first boolean;
  v_username text;
  v_status constant text := 'approved';
  v_is_admin boolean := false;
begin
  select admin_email into v_admin_email from app_settings where id;
  v_first := not exists (select 1 from profiles);
  if (v_admin_email is not null and lower(new.email) = lower(v_admin_email)) or (v_admin_email is null and v_first) then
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
    v_username, v_status, v_is_admin, now()
  );
  insert into user_preferences (user_id) values (new.id);
  insert into player_stats (user_id) values (new.id);

  if not v_is_admin then
    insert into notifications (user_id, kind, title, body, link)
    select id, 'signup', '🆕 New sign-up: ' || v_username, 'You can block accounts in the admin panel.', '/admin'
    from profiles where is_admin and status = 'approved';
  end if;
  return new;
end $$;

update public.profiles set status = 'approved', approved_at = coalesce(approved_at, now()) where status = 'pending';
