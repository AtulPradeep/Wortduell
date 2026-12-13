-- 1. No der/die/das questions in the daily duel or live challenges.
-- 2. Earned XP is capped per day (app_settings.daily_xp_cap, 150) so the top level
--    (50,000 XP) takes about a year. Achievements and penalties are not capped.
--    Duel score XP is a third of the score.
-- 3. Missed days cost XP: −200 for not adding the daily words, −200 for not finishing
--    the duel. Checked once per player and day, from tomorrow on (no back-penalties).
-- Safe to run more than once.

alter table public.app_settings add column if not exists daily_xp_cap int not null default 150 check (daily_xp_cap between 10 and 10000);
alter table public.app_settings add column if not exists missed_day_penalty int not null default 200 check (missed_day_penalty between 0 and 5000);
alter table public.app_settings add column if not exists penalties_from date;
update public.app_settings set penalties_from = public.app_today() + 1 where id and penalties_from is null;

-- ---------------------------------------------------------------- daily XP cap
create or replace function public._award_xp(p_user uuid, p_amount int, p_reason text, p_ref text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_cap int;
  v_today int;
begin
  -- a duel scores ~150–250 points: a third of it becomes XP, so it cannot fill the whole day
  if p_reason = 'duel_score' and p_amount > 0 then p_amount := ceil(p_amount / 3.0)::int; end if;
  if p_amount > 0 and p_reason <> 'achievement' then
    select daily_xp_cap into v_cap from app_settings where id;
    perform 1 from player_stats where user_id = p_user for update;   -- serialise awards per player
    select coalesce(sum(amount), 0) into v_today from xp_events
     where user_id = p_user and event_date = app_today() and amount > 0 and reason <> 'achievement';
    p_amount := least(p_amount, greatest(0, coalesce(v_cap, 150) - v_today));
  end if;
  if p_amount = 0 then return; end if;
  insert into xp_events (user_id, amount, reason, ref) values (p_user, p_amount, p_reason, p_ref);
  update player_stats set xp = greatest(0, xp + p_amount), updated_at = now() where user_id = p_user;
end $$;

-- ---------------------------------------------------------------- missed-day penalties
create table if not exists public.daily_penalty_checks (
  user_id      uuid not null references public.profiles (id) on delete cascade,
  day          date not null,
  missed_words boolean not null,
  missed_duel  boolean not null,
  checked_at   timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.daily_penalty_checks enable row level security;
revoke all on public.daily_penalty_checks from anon, authenticated;

-- Checks every finished day not yet checked for every approved player (idempotent).
-- Days before the player signed up (and the sign-up day itself) are skipped.
-- The duel only counts when it could be played: enough shared words existed that day.
create or replace function public._apply_daily_penalties() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_from    date;
  v_goal    int;
  v_penalty int;
  v_lost    int;
  n         int := 0;
  r         record;
begin
  select penalties_from, daily_word_goal, missed_day_penalty into v_from, v_goal, v_penalty from app_settings where id;
  if v_from is null or v_from >= app_today() or v_penalty = 0 then return 0; end if;

  for r in
    insert into daily_penalty_checks (user_id, day, missed_words, missed_duel)
    select p.id, d.day,
           coalesce(c.words_added, 0) < v_goal,
           (select count(*) from vocabulary v where v.contributed_by is not null
               and coalesce(v.contribution_date, (v.created_at at time zone app_tz())::date) <= d.day) >= min_duel_words()
             and not exists (select 1 from daily_quizzes q join quiz_attempts a on a.quiz_id = q.id
                              where q.quiz_date = d.day and a.user_id = p.id and a.finished_at is not null)
      from profiles p
      cross join lateral (
        select g::date as day from generate_series(
          greatest(v_from,
                   (p.created_at at time zone app_tz())::date + 1,
                   (select max(k.day) + 1 from daily_penalty_checks k where k.user_id = p.id))::timestamp,
          (app_today() - 1)::timestamp, interval '1 day') g) d
      left join daily_contributions c on c.user_id = p.id and c.contribution_date = d.day
     where p.status = 'approved'
    on conflict do nothing
    returning user_id, day, missed_words, missed_duel
  loop
    v_lost := 0;
    if r.missed_words then
      perform _award_xp(r.user_id, -v_penalty, 'penalty_words', r.day::text);
      v_lost := v_lost + v_penalty;
    end if;
    if r.missed_duel then
      perform _award_xp(r.user_id, -v_penalty, 'penalty_duel', r.day::text);
      v_lost := v_lost + v_penalty;
    end if;
    if v_lost > 0 then
      perform _notify(r.user_id, 'penalty', '💸 −' || v_lost || ' XP for ' || to_char(r.day, 'DD.MM.'),
        case when r.missed_words and r.missed_duel then 'You missed your ' || v_goal || ' words and the duel.'
             when r.missed_words then 'You did not add your ' || v_goal || ' words.'
             else 'You did not play the duel.' end,
        case when r.missed_words then '/vocabulary' else '/duel' end);
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke execute on function public._apply_daily_penalties() from public, anon, authenticated;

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
  return n;
end $$;

-- ---------------------------------------------------------------- duel without article questions
create or replace function public._generate_quiz(p_quiz uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_len   int;
  v_types text[] := array['de_en','en_de','typing','fill_blank','listening','sentence_order',
                          'de_en','en_de','typing','fill_blank','listening','sentence_order',
                          'en_de','de_en','typing','fill_blank','de_en','en_de',
                          'listening','sentence_order','typing','de_en','en_de','fill_blank',
                          'listening','typing','de_en','en_de','sentence_order','typing'];
  v_pool  uuid[];
  v_used  uuid[] := '{}';
  v_type  text;
  v_vid   uuid;
  w       vocabulary;
  v_qid   uuid;
  v_payload jsonb;
  v_answer  text;
  v_expl    text;
  v_blank   text;
  v_tokens  text[];
  i int;
begin
  select quiz_length into v_len from app_settings where id;

  -- Weighted pool: recent contributions (last 3 days) > words someone struggles with > everything else
  select array_agg(id order by prio, rnd) into v_pool from (
    select v.id,
           case when v.contribution_date >= app_today() - 3 then 0
                when exists (select 1 from user_word_state s where s.vocab_id = v.id and (s.lapses >= 2 or s.quiz_wrong >= 1 or s.is_difficult)) then 1
                when v.contributed_by is not null then 2
                else 3 end as prio,
           random() as rnd
    from vocabulary v where v.contributed_by is not null) t;

  if coalesce(array_length(v_pool, 1), 0) < public.min_duel_words() then
    raise exception 'Add at least % words together to unlock the duel.', public.min_duel_words() using errcode = 'P0001';
  end if;

  for i in 1 .. v_len loop
    v_type := v_types[i];
    v_vid := null;

    -- pick the first unused word in priority order that suits the question type
    select x into v_vid from unnest(v_pool) with ordinality as u(x, ord)
      join vocabulary v on v.id = u.x
     where not (u.x = any (v_used))
       and case v_type
             when 'fill_blank' then v.example_de is not null and position(lower(v.german) in lower(v.example_de)) > 0
             when 'sentence_order' then v.example_de is not null
                  and array_length(regexp_split_to_array(trim(v.example_de), '\s+'), 1) between 3 and 10
             else true
           end
     order by u.ord limit 1;

    if v_vid is null then
      v_type := 'de_en';
      select x into v_vid from unnest(v_pool) with ordinality as u(x, ord)
       where not (u.x = any (v_used)) order by u.ord limit 1;
    end if;
    if v_vid is null then exit; end if;   -- ran out of words
    v_used := array_append(v_used, v_vid);
    select * into w from vocabulary where id = v_vid;

    v_expl := concat_ws(' ', w.article, w.german) || ' = ' || w.english
              || coalesce(' · Plural: ' || w.plural, '');

    case v_type
      when 'de_en' then
        v_answer := w.english;
        v_payload := jsonb_build_object('prompt', concat_ws(' ', w.article, w.german), 'tts', concat_ws(' ', w.article, w.german),
                     'instruction', 'What does this mean?', 'options', _mc_options(w.english, 'english', w.id, w.word_type));
      when 'en_de' then
        v_answer := concat_ws(' ', w.article, w.german);
        v_payload := jsonb_build_object('prompt', w.english, 'instruction', 'Choose the German word',
                     'options', _mc_options(v_answer, 'german', w.id, w.word_type));
      when 'fill_blank' then
        v_answer := w.german;
        v_blank := regexp_replace(w.example_de, regexp_replace(w.german, '([.^$|?*+()\[\]{}\\])', '\\\1', 'g'), '_____', 'i');
        v_payload := jsonb_build_object('prompt', v_blank, 'hint', w.example_en, 'instruction', 'Fill in the missing word',
                     'options', _mc_options(v_answer, 'bare', w.id, w.word_type));
        v_expl := w.example_de;
      when 'listening' then
        v_answer := concat_ws(' ', w.article, w.german);
        v_payload := jsonb_build_object('tts', concat_ws(' ', w.article, w.german), 'instruction', 'Listen and pick the word you hear',
                     'options', _mc_options(v_answer, 'german', w.id, w.word_type));
      when 'sentence_order' then
        v_answer := trim(regexp_replace(w.example_de, '\s+', ' ', 'g'));
        v_tokens := regexp_split_to_array(v_answer, ' ');
        v_payload := jsonb_build_object('prompt', w.example_en, 'instruction', 'Build the German sentence',
                     'tokens', (select jsonb_agg(t order by random()) from unnest(v_tokens) t));
        v_expl := v_answer;
      else  -- typing
        v_answer := w.german;
        v_payload := jsonb_build_object('prompt', w.english, 'instruction', 'Type the German word (no article needed)',
                     'hint', case when w.article is not null then 'noun' else w.word_type end);
    end case;

    insert into quiz_questions (quiz_id, position, qtype, payload, vocab_id)
      values (p_quiz, i - 1, v_type, v_payload, w.id) returning id into v_qid;
    insert into quiz_question_keys (question_id, correct_answer, explanation) values (v_qid, v_answer, v_expl);
  end loop;
end $$;

create or replace function public._generate_live(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_types text[] := array['de_en','en_de','typing','en_de','de_en'];
  v_used uuid[] := '{}';
  v_type text;
  w vocabulary;
  v_full text;
  v_answer text;
  v_payload jsonb;
  v_qid uuid;
  i int;
begin
  for i in 1 .. 5 loop
    v_type := v_types[i];
    select * into w from vocabulary v where v.contributed_by is not null and not (v.id = any (v_used)) order by random() limit 1;
    if w.id is null then exit; end if;
    v_used := v_used || w.id;
    v_full := concat_ws(' ', w.article, w.german);
    if v_type = 'de_en' then
      v_answer := w.english;
      v_payload := jsonb_build_object('prompt', v_full, 'tts', v_full, 'instruction', 'What does this mean?',
        'options', _mc_options(w.english, 'english', w.id, w.word_type));
    elsif v_type = 'en_de' then
      v_answer := v_full;
      v_payload := jsonb_build_object('prompt', w.english, 'instruction', 'Choose the German word',
        'options', _mc_options(v_full, 'german', w.id, w.word_type));
    else
      v_answer := w.german;
      v_payload := jsonb_build_object('prompt', w.english, 'instruction', 'Type the German word (no article needed)',
        'hint', case when w.article is not null then 'noun' else w.word_type end);
    end if;
    insert into challenge_questions (challenge_id, position, qtype, payload) values (p_id, i - 1, v_type, v_payload) returning id into v_qid;
    insert into challenge_question_keys (question_id, correct_answer, explanation) values (v_qid, v_answer, v_full || ' = ' || w.english);
  end loop;
end $$;

-- today's duel: swap article questions nobody has reached yet for typing questions
update public.quiz_questions q
   set qtype = 'typing',
       payload = jsonb_build_object('prompt', v.english, 'instruction', 'Type the German word (no article needed)', 'hint', 'noun')
  from public.vocabulary v, public.daily_quizzes dq
 where q.qtype = 'article' and v.id = q.vocab_id and dq.id = q.quiz_id and dq.quiz_date = public.app_today()
   and not exists (select 1 from public.quiz_attempts a where a.quiz_id = q.quiz_id and a.current_position >= q.position);
update public.quiz_question_keys k
   set correct_answer = v.german, explanation = concat_ws(' ', v.article, v.german) || ' = ' || v.english
  from public.quiz_questions q join public.vocabulary v on v.id = q.vocab_id
 where q.id = k.question_id and q.qtype = 'typing' and k.correct_answer in ('der', 'die', 'das');
