-- New Year Challenge: one 50-question test from the words the players added, the same questions for everyone.
-- Open from 28.12.2026 12:00 until midnight (app time zone). One try per player; answers can be resumed until the end.
-- Scoring as in the duel: 10 points per right answer, +5 when fast. Ties go to more right answers, then less time.
-- When it ends (checked lazily on every dashboard / duel load): the winner gets +500 XP (not capped) and the title
-- "Champion of the Year 2026". Everyone who answered at least one question gets a certificate.
-- Safe to run more than once.

-- ---------------------------------------------------------------- tables
create table if not exists public.year_challenges (
  id             uuid primary key default gen_random_uuid(),
  year           int  not null unique,
  title          text not null,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  question_count int  not null default 50 check (question_count between 5 and 100),
  winner_xp      int  not null default 500 check (winner_xp between 0 and 10000),
  status         text not null default 'open' check (status in ('open', 'settled')),
  winner_id      uuid references public.profiles (id) on delete set null,
  settled_at     timestamptz,
  created_at     timestamptz not null default now(),
  check (ends_at > starts_at)
);

create table if not exists public.year_challenge_questions (
  id           uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.year_challenges (id) on delete cascade,
  position     int  not null,
  qtype        text not null,
  payload      jsonb not null,   -- what the client may see (never the answer)
  vocab_id     uuid references public.vocabulary (id) on delete set null,
  unique (challenge_id, position)
);

create table if not exists public.year_challenge_keys (
  question_id    uuid primary key references public.year_challenge_questions (id) on delete cascade,
  correct_answer text not null,
  explanation    text
);

create table if not exists public.year_challenge_attempts (
  id                uuid primary key default gen_random_uuid(),
  challenge_id      uuid not null references public.year_challenges (id) on delete cascade,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  current_position  int not null default 0,
  current_served_at timestamptz,
  score             int not null default 0,
  correct_count     int not null default 0,
  speed_bonus_total int not null default 0,
  duration_ms       bigint not null default 0,
  unique (challenge_id, user_id)
);

create table if not exists public.year_challenge_answers (
  attempt_id   uuid not null references public.year_challenge_attempts (id) on delete cascade,
  position     int  not null,
  question_id  uuid not null references public.year_challenge_questions (id) on delete cascade,
  given_answer text,
  is_correct   boolean not null,
  points       int not null default 0,
  speed_bonus  int not null default 0,
  time_ms      int not null,
  answered_at  timestamptz not null default now(),
  primary key (attempt_id, position)
);

create table if not exists public.certificates (
  id           uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.year_challenges (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  kind         text not null check (kind in ('champion', 'participant')),
  title        text not null,
  rank         int  not null,
  participants int  not null,
  score        int  not null,
  correct      int  not null,
  total        int  not null,
  serial       text not null unique,
  issued_at    timestamptz not null default now(),
  unique (challenge_id, user_id)
);

-- only used through the functions below
alter table public.year_challenges          enable row level security;
alter table public.year_challenge_questions enable row level security;
alter table public.year_challenge_keys      enable row level security;
alter table public.year_challenge_attempts  enable row level security;
alter table public.year_challenge_answers   enable row level security;
alter table public.certificates             enable row level security;
revoke all on public.year_challenges, public.year_challenge_questions, public.year_challenge_keys,
  public.year_challenge_attempts, public.year_challenge_answers, public.certificates from anon, authenticated;

-- ---------------------------------------------------------------- questions
-- One question of the given type for a word (same wording as the daily duel).
create or replace function public._question_for(w vocabulary, p_type text,
  out payload jsonb, out answer text, out explanation text)
language plpgsql volatile security definer set search_path = public as $$
declare
  v_full text := concat_ws(' ', w.article, w.german);
begin
  explanation := v_full || ' = ' || w.english || coalesce(' · Plural: ' || w.plural, '');
  case p_type
    when 'de_en' then
      answer := w.english;
      payload := jsonb_build_object('prompt', v_full, 'tts', v_full, 'instruction', 'What does this mean?',
                 'options', _mc_options(w.english, 'english', w.id, w.word_type));
    when 'en_de' then
      answer := v_full;
      payload := jsonb_build_object('prompt', w.english, 'instruction', 'Choose the German word',
                 'options', _mc_options(v_full, 'german', w.id, w.word_type));
    when 'fill_blank' then
      answer := w.german;
      payload := jsonb_build_object('prompt',
                   regexp_replace(w.example_de, regexp_replace(w.german, '([.^$|?*+()\[\]{}\\])', '\\\1', 'g'), '_____', 'i'),
                   'hint', w.example_en, 'instruction', 'Fill in the missing word',
                   'options', _mc_options(w.german, 'bare', w.id, w.word_type));
      explanation := w.example_de;
    when 'listening' then
      answer := v_full;
      payload := jsonb_build_object('tts', v_full, 'instruction', 'Listen and pick the word you hear',
                 'options', _mc_options(v_full, 'german', w.id, w.word_type));
    when 'sentence_order' then
      answer := trim(regexp_replace(w.example_de, '\s+', ' ', 'g'));
      payload := jsonb_build_object('prompt', w.example_en, 'instruction', 'Build the German sentence',
                 'tokens', (select jsonb_agg(t order by random()) from unnest(regexp_split_to_array(answer, ' ')) t));
      explanation := answer;
    else  -- typing
      answer := w.german;
      payload := jsonb_build_object('prompt', w.english, 'instruction', 'Type the German word (no article needed)',
                 'hint', case when w.article is not null then 'noun' else w.word_type end);
  end case;
end $$;

-- Builds the questions once, from every word the players added. With fewer words than questions,
-- words come back in a second round (as a different question type where possible).
create or replace function public._generate_year_challenge(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_types text[] := array['de_en','en_de','typing','fill_blank','listening','sentence_order'];
  v_len   int;
  v_pool  uuid[];
  v_used  uuid[] := '{}';
  v_type  text;
  v_vid   uuid;
  w       vocabulary;
  q       record;
  v_qid   uuid;
  i       int;
begin
  select question_count into v_len from year_challenges where id = p_id;
  select array_agg(id order by random()) into v_pool from vocabulary where contributed_by is not null;
  if coalesce(array_length(v_pool, 1), 0) < public.min_duel_words() then
    raise exception 'Add at least % words together to unlock the duel.', public.min_duel_words() using errcode = 'P0001';
  end if;

  for i in 1 .. v_len loop
    v_type := v_types[(i - 1) % array_length(v_types, 1) + 1];
    if array_length(v_used, 1) >= array_length(v_pool, 1) then v_used := '{}'; end if;   -- next round

    select u.x into v_vid from unnest(v_pool) with ordinality as u(x, ord) join vocabulary v on v.id = u.x
     where not (u.x = any (v_used))
       and case v_type
             when 'fill_blank' then v.example_de is not null and position(lower(v.german) in lower(v.example_de)) > 0
             when 'sentence_order' then v.example_de is not null
                  and array_length(regexp_split_to_array(trim(v.example_de), '\s+'), 1) between 3 and 10
             else true end
     order by u.ord limit 1;
    if v_vid is null then
      v_type := case when i % 2 = 0 then 'en_de' else 'de_en' end;
      select u.x into v_vid from unnest(v_pool) with ordinality as u(x, ord)
       where not (u.x = any (v_used)) order by u.ord limit 1;
    end if;
    v_used := v_used || v_vid;
    select * into w from vocabulary where id = v_vid;
    select * into q from _question_for(w, v_type);

    insert into year_challenge_questions (challenge_id, position, qtype, payload, vocab_id)
      values (p_id, i - 1, v_type, q.payload, w.id) returning id into v_qid;
    insert into year_challenge_keys (question_id, correct_answer, explanation) values (v_qid, q.answer, q.explanation);
  end loop;
end $$;

create or replace function public._year_current_question(a year_challenge_attempts) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  qq year_challenge_questions;
begin
  select * into qq from year_challenge_questions where challenge_id = a.challenge_id and position = a.current_position;
  if qq is null then return null; end if;
  if a.current_served_at is null then   -- the speed clock starts the first time a question is shown
    update year_challenge_attempts set current_served_at = now() where id = a.id;
  end if;
  return jsonb_build_object('id', qq.id, 'position', qq.position, 'qtype', qq.qtype, 'payload', qq.payload);
end $$;

-- ---------------------------------------------------------------- result
-- Ranks everyone who answered at least one question, crowns the winner and hands out the certificates.
create or replace function public._settle_year_challenges() returns int
language plpgsql security definer set search_path = public as $$
declare
  c      year_challenges;
  r      record;
  v_n    int;
  v_win  text;
  n      int := 0;
begin
  for c in select * from year_challenges where status = 'open' and ends_at <= now() for update skip locked loop
    v_win := null;
    select count(*) into v_n from year_challenge_attempts where challenge_id = c.id and current_position > 0;
    for r in
      select a.user_id, a.score, a.correct_count, a.current_position,
             row_number() over (order by a.score desc, a.correct_count desc, a.duration_ms, a.started_at) as rank
        from year_challenge_attempts a
       where a.challenge_id = c.id and a.current_position > 0
       order by rank
    loop
      if r.rank = 1 then
        update year_challenges set winner_id = r.user_id where id = c.id;
        v_win := _display_name(r.user_id);
        -- straight into XP: the prize is not limited by the 150-a-day cap
        insert into xp_events (user_id, amount, reason, ref) values (r.user_id, c.winner_xp, 'year_champion', c.id::text);
        update player_stats set xp = xp + c.winner_xp, updated_at = now() where user_id = r.user_id;
      end if;
      insert into certificates (challenge_id, user_id, kind, title, rank, participants, score, correct, total, serial)
      values (c.id, r.user_id, case when r.rank = 1 then 'champion' else 'participant' end,
              case when r.rank = 1 then 'Champion of the Year ' || c.year else c.title end,
              r.rank, v_n, r.score, r.correct_count, c.question_count,
              'WD-' || c.year || '-' || lpad(r.rank::text, 3, '0') || '-' || upper(substr(md5(random()::text), 1, 4)))
      on conflict do nothing;
      if r.rank = 1 then
        perform _notify(r.user_id, 'year_challenge', '🏆 You are the Champion of the Year ' || c.year || '!',
          '+' || c.winner_xp || ' XP. Your certificate is on your profile.', '/profile');
      else
        perform _notify(r.user_id, 'year_challenge', '📜 Your ' || c.title || ' certificate',
          'You placed #' || r.rank || ' of ' || v_n || '. ' || v_win || ' is the Champion of the Year.', '/profile');
      end if;
    end loop;
    if v_win is not null then   -- everyone else hears who won
      insert into notifications (user_id, kind, title, body, link)
      select p.id, 'year_challenge', '🏆 ' || v_win || ' is the Champion of the Year ' || c.year, c.title || ' is over.', '/profile'
        from profiles p
       where p.status = 'approved'
         and not exists (select 1 from certificates k where k.challenge_id = c.id and k.user_id = p.id);
    end if;
    update year_challenges set status = 'settled', settled_at = now() where id = c.id;
    n := n + 1;
  end loop;
  return n;
end $$;

revoke execute on function public._question_for(vocabulary, text), public._generate_year_challenge(uuid),
  public._year_current_question(year_challenge_attempts), public._settle_year_challenges()
  from public, anon, authenticated;

-- ---------------------------------------------------------------- player functions
-- The challenge to show: the open one, or one that ended in the last 7 days (for the result).
create or replace function public.get_year_challenge() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c   year_challenges;
  a   year_challenge_attempts;
  v_phase text;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform _settle_year_challenges();
  select * into c from year_challenges
   where status = 'open' or settled_at > now() - interval '7 days'
   order by starts_at desc limit 1;
  if c is null then return null; end if;
  select * into a from year_challenge_attempts where challenge_id = c.id and user_id = auth.uid();
  v_phase := case when c.status = 'settled' then 'settled'
                  when now() < c.starts_at then 'upcoming'
                  when now() < c.ends_at then 'live'
                  else 'ended' end;
  return jsonb_build_object(
    'id', c.id, 'year', c.year, 'title', c.title, 'starts_at', c.starts_at, 'ends_at', c.ends_at,
    'server_now', now(), 'phase', v_phase,
    'question_count', c.question_count, 'winner_xp', c.winner_xp,
    'participants', (select count(*) from year_challenge_attempts x where x.challenge_id = c.id and x.current_position > 0),
    'me', case when a is null then null else jsonb_build_object(
            'position', a.current_position, 'finished', a.finished_at is not null,
            'score', a.score, 'correct', a.correct_count) end,
    'winner', case when c.winner_id is null then null else
      (select jsonb_build_object('id', p.id, 'display_name', p.display_name, 'avatar_emoji', p.avatar_emoji)
         from profiles p where p.id = c.winner_id) end,
    'standings', case when c.status <> 'settled' then null else coalesce((
      select jsonb_agg(jsonb_build_object('rank', k.rank, 'display_name', p.display_name, 'avatar_emoji', p.avatar_emoji,
               'score', k.score, 'correct', k.correct, 'is_me', k.user_id = auth.uid()) order by k.rank)
        from certificates k join profiles p on p.id = k.user_id
       where k.challenge_id = c.id and k.rank <= 10), '[]'::jsonb) end
  );
end $$;

create or replace function public.start_year_challenge() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  c year_challenges;
  a year_challenge_attempts;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into c from year_challenges where status = 'open' order by starts_at desc limit 1 for update;
  if c is null or now() >= c.ends_at then raise exception 'The New Year Challenge is over.' using errcode = 'P0001'; end if;
  if now() < c.starts_at then
    raise exception 'The New Year Challenge starts on % at %.',
      to_char(c.starts_at at time zone app_tz(), 'DD.MM.'), to_char(c.starts_at at time zone app_tz(), 'HH24:MI')
      using errcode = 'P0001';
  end if;
  if not exists (select 1 from year_challenge_questions where challenge_id = c.id) then
    perform _generate_year_challenge(c.id);
  end if;
  insert into year_challenge_attempts (challenge_id, user_id) values (c.id, v_uid) on conflict do nothing;
  select * into a from year_challenge_attempts where challenge_id = c.id and user_id = v_uid;
  if a.finished_at is not null then return jsonb_build_object('finished', true, 'question', null); end if;
  return jsonb_build_object('finished', false, 'position', a.current_position,
    'total', (select count(*) from year_challenge_questions where challenge_id = c.id),
    'score', a.score, 'question', _year_current_question(a));
end $$;

create or replace function public.submit_year_challenge_answer(p_position int, p_answer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  c  year_challenges;
  a  year_challenge_attempts;
  qq year_challenge_questions;
  k  year_challenge_keys;
  v_total   int;
  v_correct boolean;
  v_time    int;
  v_limit   int;
  v_points  int := 0;
  v_speed   int := 0;
  v_finished boolean := false;
  v_next    jsonb := null;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into c from year_challenges where status = 'open' order by starts_at desc limit 1;
  if c is null or now() >= c.ends_at then raise exception 'The New Year Challenge is over.' using errcode = 'P0001'; end if;
  select * into a from year_challenge_attempts where challenge_id = c.id and user_id = v_uid for update;
  if a is null then raise exception 'Start the challenge first.' using errcode = 'P0001'; end if;
  if a.finished_at is not null then raise exception 'You already completed the challenge.' using errcode = 'P0001'; end if;
  if p_position <> a.current_position then
    raise exception 'Question % was already answered.', p_position using errcode = 'P0001';
  end if;

  select * into qq from year_challenge_questions where challenge_id = c.id and position = p_position;
  select * into k from year_challenge_keys where question_id = qq.id;
  select count(*) into v_total from year_challenge_questions where challenge_id = c.id;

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

  insert into year_challenge_answers (attempt_id, position, question_id, given_answer, is_correct, points, speed_bonus, time_ms)
    values (a.id, p_position, qq.id, left(p_answer, 300), v_correct, v_points, v_speed, v_time);

  update year_challenge_attempts set
    current_position  = current_position + 1,
    current_served_at = null,
    score             = score + v_points + v_speed,
    correct_count     = correct_count + case when v_correct then 1 else 0 end,
    speed_bonus_total = speed_bonus_total + v_speed,
    duration_ms       = duration_ms + v_time,
    finished_at       = case when current_position + 1 >= v_total then now() end
  where id = a.id returning * into a;

  if a.finished_at is not null then
    v_finished := true;
  else
    v_next := _year_current_question(a);
  end if;

  return jsonb_build_object(
    'correct', v_correct, 'correct_answer', k.correct_answer, 'explanation', k.explanation,
    'points', v_points, 'speed_bonus', v_speed, 'time_ms', v_time,
    'score', a.score, 'finished', v_finished, 'perfect_bonus', 0,
    'next_question', v_next, 'position', a.current_position, 'total', v_total);
end $$;

create or replace function public.get_my_certificates() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', k.id, 'kind', k.kind, 'title', k.title, 'event', c.title, 'year', c.year,
             'rank', k.rank, 'participants', k.participants, 'score', k.score, 'correct', k.correct, 'total', k.total,
             'serial', k.serial, 'issued_at', k.issued_at, 'held_on', (c.starts_at at time zone app_tz())::date,
             'display_name', p.display_name) order by k.issued_at desc)
      from certificates k join year_challenges c on c.id = k.challenge_id join profiles p on p.id = k.user_id
     where k.user_id = auth.uid()), '[]'::jsonb);
end $$;

revoke execute on function public.get_year_challenge(), public.start_year_challenge(),
  public.submit_year_challenge_answer(int, text), public.get_my_certificates() from public, anon;
grant execute on function public.get_year_challenge(), public.start_year_challenge(),
  public.submit_year_challenge_answer(int, text), public.get_my_certificates() to authenticated;

-- ---------------------------------------------------------------- settle with the duels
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
  perform _settle_year_challenges();
  return n;
end $$;

-- ---------------------------------------------------------------- the 2026 challenge
do $$
declare v_id uuid;
begin
  insert into year_challenges (year, title, starts_at, ends_at)
  values (2026, 'New Year Challenge 2026',
          timestamp '2026-12-28 12:00' at time zone app_tz(),
          timestamp '2026-12-29 00:00' at time zone app_tz())
  on conflict (year) do nothing
  returning id into v_id;
  if v_id is not null then   -- announce it once
    insert into notifications (user_id, kind, title, body, link)
    select id, 'year_challenge', '🎆 New Year Challenge on 28.12. at 12:00',
           '50 questions from the words you all added. The winner gets 500 XP and the title Champion of the Year.', '/profile'
      from profiles where status = 'approved';
  end if;
end $$;
