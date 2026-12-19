-- XP for winning the optional word games (Learn → Word games): 10 XP a win, 15 for a great win,
-- at most 100 game XP a day (app_settings.game_xp_cap). Game XP also counts toward the overall
-- daily XP cap. Wins less than 10 seconds apart earn nothing (stops scripted spam). Safe to run more than once.

alter table public.app_settings add column if not exists game_xp_cap int not null default 100 check (game_xp_cap between 0 and 10000);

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
  if p_game not in ('wortsuche', 'wortjagd', 'buchstabensalat', 'artikel_regen', 'wortpaare', 'blitz') then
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

-- how much game XP is left today (for the Word games page)
create or replace function public.get_game_xp_today() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_cap int;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select game_xp_cap into v_cap from app_settings where id;
  return jsonb_build_object(
    'earned', (select coalesce(sum(amount), 0) from xp_events where user_id = auth.uid() and event_date = app_today() and reason = 'game'),
    'cap', coalesce(v_cap, 100));
end $$;
revoke execute on function public.get_game_xp_today() from public, anon;
grant execute on function public.get_game_xp_today() to authenticated;
