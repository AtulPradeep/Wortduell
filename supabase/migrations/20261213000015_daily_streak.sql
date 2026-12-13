-- Daily streak: consecutive days on which a player added their daily words AND finished the duel
-- (the duel only counts from the day enough words existed to play it — same rule as the penalties).
-- A streak freeze day keeps the streak alive without adding to it. Today counts once it is done;
-- until then the streak shows yesterday's run, so it is "at risk" rather than broken.
-- Shown for every player (Home circle, leaderboard, friends) with the last 7 days as dots.
-- Safe to run more than once.

-- First day the duel could be played (the 4th shared word was added), or null if not yet.
create or replace function public._duel_playable_from() returns date
language sql stable security definer set search_path = public as $$
  select d from (
    select coalesce(v.contribution_date, (v.created_at at time zone app_tz())::date) as d
      from vocabulary v where v.contributed_by is not null
     order by 1 offset greatest(public.min_duel_words() - 1, 0) limit 1) t
$$;

create or replace function public._day_done(p_user uuid, p_day date, p_goal int, p_playable date) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select words_added from daily_contributions
                    where user_id = p_user and contribution_date = p_day), 0) >= p_goal
     and (p_playable is null or p_day < p_playable
          or exists (select 1 from daily_quizzes q join quiz_attempts a on a.quiz_id = q.id
                      where q.quiz_date = p_day and a.user_id = p_user and a.finished_at is not null))
$$;

create or replace function public.daily_streak(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  v_goal     int;
  v_playable date := _duel_playable_from();
  v_start    date;
  v_day      date := app_today();
  v_count    int := 0;
begin
  select daily_word_goal into v_goal from app_settings where id;
  select (created_at at time zone app_tz())::date into v_start from profiles where id = p_user;
  if not _day_done(p_user, v_day, v_goal, v_playable) then v_day := v_day - 1; end if;
  while v_day >= coalesce(v_start, v_day) and v_count < 3660 loop
    if _day_done(p_user, v_day, v_goal, v_playable) then
      v_count := v_count + 1;
    elsif not exists (select 1 from streak_freezes where user_id = p_user and day = v_day) then
      exit;
    end if;
    v_day := v_day - 1;
  end loop;
  return v_count;
end $$;

-- Last 7 days, oldest first: 'done' | 'missed' | 'frozen' | 'open' (today, not done yet) | 'none' (before sign-up)
create or replace function public._last_days(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_goal     int;
  v_playable date := _duel_playable_from();
  v_start    date;
  v_out      jsonb := '[]'::jsonb;
  v_day      date;
  v_state    text;
begin
  select daily_word_goal into v_goal from app_settings where id;
  select (created_at at time zone app_tz())::date into v_start from profiles where id = p_user;
  for i in reverse 6 .. 0 loop
    v_day := app_today() - i;
    v_state := case
      when v_day < v_start then 'none'
      when _day_done(p_user, v_day, v_goal, v_playable) then 'done'
      when v_day = app_today() then 'open'
      when exists (select 1 from streak_freezes where user_id = p_user and day = v_day) then 'frozen'
      else 'missed' end;
    v_out := v_out || jsonb_build_object('day', v_day, 'state', v_state);
  end loop;
  return v_out;
end $$;

revoke execute on function public._duel_playable_from(), public._day_done(uuid, date, int, date),
  public.daily_streak(uuid), public._last_days(uuid) from public, anon, authenticated;

create or replace function public._player_summary(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'display_name', p.display_name, 'username', p.username, 'avatar_emoji', p.avatar_emoji,
    'avatar_color', p.avatar_color,
    'stats', to_jsonb(s),
    'learning_streak', learning_streak(p.id),
    'daily_streak', daily_streak(p.id),
    'last_days', _last_days(p.id),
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

create or replace function public.get_friends() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'friends', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'username', p.username, 'display_name', p.display_name, 'avatar_emoji', p.avatar_emoji,
        'xp', s.xp, 'current_streak', s.current_streak, 'daily_streak', daily_streak(p.id), 'since', f.responded_at) order by s.xp desc)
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
