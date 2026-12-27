-- A streak freeze now costs 10% of the player's total XP (rounded up), at least 50 XP.
-- Everything else stays: offered the day after a missed day, for a streak of 2+ days, at most one a week.
-- Safe to run more than once.

create or replace function public._freeze_cost(p_xp int) returns int
language sql immutable as $$
  select greatest(50, ceil(coalesce(p_xp, 0) * 0.10))::int
$$;

create or replace function public._freeze_state(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_gap date := app_today() - 1;
  v_day date := app_today() - 2;
  v_lost int := 0;
  v_xp int;
  v_cost int;
  v_ok boolean;
begin
  while exists (select 1 from activity_log where user_id = p_user and activity_date = v_day)
     or exists (select 1 from streak_freezes where user_id = p_user and day = v_day) loop
    if exists (select 1 from activity_log where user_id = p_user and activity_date = v_day) then v_lost := v_lost + 1; end if;
    v_day := v_day - 1;
  end loop;
  select xp into v_xp from player_stats where user_id = p_user;
  v_cost := _freeze_cost(v_xp);
  v_ok := v_lost >= 2
    and not exists (select 1 from activity_log where user_id = p_user and activity_date = v_gap)
    and not exists (select 1 from streak_freezes where user_id = p_user and day = v_gap)
    and not exists (select 1 from streak_freezes where user_id = p_user and created_at > now() - interval '7 days');
  return jsonb_build_object('available', v_ok, 'affordable', coalesce(v_xp, 0) >= v_cost, 'streak', v_lost, 'cost', v_cost);
end $$;

create or replace function public.use_streak_freeze() returns int
language plpgsql security definer set search_path = public as $$
declare s jsonb;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform 1 from player_stats where user_id = auth.uid() for update;
  s := _freeze_state(auth.uid());
  if not (s->>'available')::boolean then raise exception 'There is no streak to save right now.' using errcode = 'P0001'; end if;
  if not (s->>'affordable')::boolean then
    raise exception 'You need % XP for a streak freeze.', s->>'cost' using errcode = 'P0001';
  end if;
  insert into streak_freezes (user_id, day) values (auth.uid(), app_today() - 1);
  perform _award_xp(auth.uid(), -(s->>'cost')::int, 'streak_freeze');
  return learning_streak(auth.uid());
end $$;

revoke execute on function public._freeze_cost(int), public._freeze_state(uuid) from public, anon, authenticated;
