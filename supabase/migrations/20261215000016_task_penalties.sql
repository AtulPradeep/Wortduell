-- Missed daily tasks (Learn → Daily challenges) cost XP: −25 for each task not completed by midnight.
-- Listening and speaking are exempt (they need headphones / a microphone).
-- The duel task only counts on days the duel could be played (same rule as the other penalties).
-- These come on top of the −200 for missing the daily words or the duel.
-- Checked once per player and day, from tomorrow on (no back-penalties). Safe to run more than once.

alter table public.app_settings add column if not exists missed_task_penalty int not null default 25 check (missed_task_penalty between 0 and 1000);
alter table public.app_settings add column if not exists task_penalties_from date;
update public.app_settings set task_penalties_from = public.app_today() + 1 where id and task_penalties_from is null;

alter table public.daily_challenge_defs add column if not exists penalised boolean not null default true;
update public.daily_challenge_defs set penalised = kind not in ('listening', 'speaking');

-- Progress of one task on one day (same counting as the Learn page).
create or replace function public._challenge_progress(p_user uuid, p_day date, p_kind text) returns int
language sql stable security definer set search_path = public as $$
  select case p_kind
    when 'word_added' then coalesce((select words_added from daily_contributions where user_id = p_user and contribution_date = p_day), 0)
    else (select count(*) from activity_log where user_id = p_user and activity_date = p_day and kind = p_kind
            and (p_kind in ('review', 'duel', 'word_added') or correct))::int
  end
$$;
revoke execute on function public._challenge_progress(uuid, date, text) from public, anon, authenticated;

create or replace function public.get_daily_challenges() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := app_today();
  v_penalty int;
  v_playable date := _duel_playable_from();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select missed_task_penalty into v_penalty from app_settings where id;
  return (select jsonb_agg(jsonb_build_object(
      'key', d.key, 'title', d.title, 'icon', d.icon, 'target', d.target, 'xp_reward', d.xp_reward,
      'progress', least(d.target, _challenge_progress(v_uid, v_today, d.kind)),
      'claimed', exists (select 1 from daily_challenge_claims c where c.user_id = v_uid and c.challenge_date = v_today and c.key = d.key),
      -- XP lost after midnight if this task is still open (0 = no penalty)
      'penalty', case when d.penalised and (d.kind <> 'duel' or (v_playable is not null and v_playable <= v_today))
                      then coalesce(v_penalty, 0) else 0 end
    ) order by d.sort_order) from daily_challenge_defs d);
end $$;

-- ---------------------------------------------------------------- the check
create table if not exists public.daily_task_penalty_checks (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  missed     text[] not null default '{}',   -- keys of the missed tasks
  checked_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daily_task_penalty_checks enable row level security;
revoke all on public.daily_task_penalty_checks from anon, authenticated;

create or replace function public._apply_task_penalties() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_from     date;
  v_penalty  int;
  v_playable date := _duel_playable_from();
  v_lost     int;
  n          int := 0;
  r          record;
begin
  select task_penalties_from, missed_task_penalty into v_from, v_penalty from app_settings where id;
  if v_from is null or v_from >= app_today() or coalesce(v_penalty, 0) = 0 then return 0; end if;

  for r in
    insert into daily_task_penalty_checks (user_id, day, missed)
    select p.id, d.day,
           coalesce((select array_agg(c.key order by c.sort_order) from daily_challenge_defs c
                      where c.penalised
                        and (c.kind <> 'duel' or (v_playable is not null and v_playable <= d.day))
                        and _challenge_progress(p.id, d.day, c.kind) < c.target), '{}')
      from profiles p
      cross join lateral (
        select g::date as day from generate_series(
          greatest(v_from,
                   (p.created_at at time zone app_tz())::date + 1,
                   (select max(k.day) + 1 from daily_task_penalty_checks k where k.user_id = p.id))::timestamp,
          (app_today() - 1)::timestamp, interval '1 day') g) d
     where p.status = 'approved'
    on conflict do nothing
    returning user_id, day, missed
  loop
    if cardinality(r.missed) = 0 then continue; end if;
    v_lost := v_penalty * cardinality(r.missed);
    perform _award_xp(r.user_id, -v_lost, 'penalty_tasks', r.day::text);
    perform _notify(r.user_id, 'penalty', '💸 −' || v_lost || ' XP for daily tasks on ' || to_char(r.day, 'DD.MM.'),
      cardinality(r.missed) || ' of your daily tasks were not done (−' || v_penalty || ' XP each). Find them under Learn → Daily challenges.',
      '/learn');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public._apply_task_penalties() from public, anon, authenticated;

-- runs lazily on every dashboard / duel load (and from the optional cron job)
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
  perform _apply_daily_penalties();
  perform _apply_task_penalties();
  return n;
end $$;
