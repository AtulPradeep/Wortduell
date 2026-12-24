-- Restore Sreelakshmi's daily streak and the XP she lost for missing 23.12.2026.
-- Run in the Supabase SQL editor. Run STEP 1 by itself first and check the result.

-- ============================================================ STEP 1: look first (changes nothing)
select p.id, p.username, p.display_name, s.xp,
       daily_streak(p.id)    as daily_streak_now,
       learning_streak(p.id) as learning_streak_now,
       (select coalesce(jsonb_agg(jsonb_build_object('reason', x.reason, 'amount', x.amount)), '[]')
          from xp_events x
         where x.user_id = p.id and x.ref = '2026-12-23'
           and x.reason in ('penalty_words', 'penalty_duel', 'penalty_tasks')) as penalties_23_12,
       exists (select 1 from streak_freezes f where f.user_id = p.id and f.day = '2026-12-23') as already_frozen
  from profiles p join player_stats s on s.user_id = p.id
 where p.username ilike '%sreelakshmi%' or p.display_name ilike '%sreelakshmi%';

-- ============================================================ STEP 2: restore (one transaction)
-- If STEP 1 showed more than one person, replace the ilike match below with: p.id = '<her id>'
begin;

do $$
declare
  v_user   uuid;
  v_n      int;
  v_refund int;
begin
  select count(*), min(p.id::text)::uuid into v_n, v_user
    from profiles p
   where p.username ilike '%sreelakshmi%' or p.display_name ilike '%sreelakshmi%';
  if v_n <> 1 then raise exception 'Expected exactly 1 matching player, found %', v_n; end if;

  -- 1. Streak: a freeze on 23.12. bridges the gap (keeps the streak, does not add a day).
  --    created_at is set 8 days back so it does not use up her own "1 freeze per 7 days" allowance.
  insert into streak_freezes (user_id, day, created_at)
  values (v_user, '2026-12-23', now() - interval '8 days')
  on conflict do nothing;

  -- If the penalties have not run yet (they run lazily on app load), mark 23.12. as checked
  -- so they never apply. If they already ran, these do nothing and step 2 refunds them.
  insert into daily_penalty_checks (user_id, day, missed_words, missed_duel)
  values (v_user, '2026-12-23', false, false) on conflict do nothing;
  insert into daily_task_penalty_checks (user_id, day, missed)
  values (v_user, '2026-12-23', '{}') on conflict do nothing;

  -- 2. XP: give back every penalty for 23.12. (words −200, duel −200, missed tasks −25 each).
  --    Only once: skipped if a refund for that day already exists.
  if not exists (select 1 from xp_events where user_id = v_user and reason = 'penalty_refund' and ref = '2026-12-23') then
    select coalesce(-sum(amount), 0) into v_refund
      from xp_events
     where user_id = v_user and ref = '2026-12-23'
       and reason in ('penalty_words', 'penalty_duel', 'penalty_tasks');

    if v_refund > 0 then
      -- dated 23.12. so it does not count against today's 150 XP earning cap
      insert into xp_events (user_id, amount, reason, ref, event_date)
      values (v_user, v_refund, 'penalty_refund', '2026-12-23', '2026-12-23');
      update player_stats set xp = xp + v_refund, updated_at = now() where user_id = v_user;
    end if;
    raise notice 'Refunded % XP', v_refund;
  end if;
end $$;

-- check before committing: streak should be back, XP higher by the refund
select p.username, s.xp, daily_streak(p.id) as daily_streak, learning_streak(p.id) as learning_streak
  from profiles p join player_stats s on s.user_id = p.id
 where p.username ilike '%sreelakshmi%' or p.display_name ilike '%sreelakshmi%';

commit;   -- or: rollback;  if the numbers look wrong
