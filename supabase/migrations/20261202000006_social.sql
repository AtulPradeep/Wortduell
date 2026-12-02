-- =====================================================================
-- Social features: direct challenges (custom 5-question exams, live duels),
-- messages on wrong answers, "stump your friends", card reactions, memory
-- hints, word reports, streak freeze, team goal, weekly recap.
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------- tables
create table if not exists public.challenges (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('custom','live')),
  creator_id  uuid not null references public.profiles (id) on delete cascade,
  opponent_id uuid not null references public.profiles (id) on delete cascade,
  title       text check (char_length(title) <= 60),
  status      text not null default 'pending' check (status in ('pending','active','finished','declined','cancelled','expired')),
  winner_id   uuid references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  started_at  timestamptz,
  finished_at timestamptz,
  check (creator_id <> opponent_id)
);
create index if not exists challenges_creator_idx on public.challenges (creator_id, created_at desc);
create index if not exists challenges_opponent_idx on public.challenges (opponent_id, created_at desc);

create table if not exists public.challenge_questions (
  id           uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  position     int not null,
  qtype        text not null check (qtype in ('choice','true_false','fill_typed','open','sentence_order','de_en','en_de','article','typing')),
  payload      jsonb not null,
  unique (challenge_id, position)
);
-- answer keys: no policies and no privileges => invisible to clients
create table if not exists public.challenge_question_keys (
  question_id    uuid primary key references public.challenge_questions (id) on delete cascade,
  correct_answer text not null,
  explanation    text
);
create table if not exists public.challenge_players (
  challenge_id  uuid not null references public.challenges (id) on delete cascade,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  position      int not null default 0,
  score         int not null default 0,
  correct_count int not null default 0,
  duration_ms   bigint not null default 0,
  served_at     timestamptz,
  seen_at       timestamptz,   -- last time this player had the live duel open
  finished_at   timestamptz,
  primary key (challenge_id, user_id)
);
create table if not exists public.challenge_answers (
  challenge_id uuid not null,
  user_id      uuid not null,
  position     int not null,
  given_answer text,
  is_correct   boolean not null,
  time_ms      int not null,
  message      text check (char_length(message) <= 80),
  primary key (challenge_id, user_id, position),
  foreign key (challenge_id, user_id) references public.challenge_players (challenge_id, user_id) on delete cascade
);
alter table public.quiz_answers add column if not exists message text check (char_length(message) <= 80);

create table if not exists public.stumps (
  quiz_id    uuid not null references public.daily_quizzes (id) on delete cascade,
  vocab_id   uuid not null references public.vocabulary (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  victim_id  uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  primary key (quiz_id, vocab_id, victim_id)
);
create index if not exists stumps_author_idx on public.stumps (author_id) where settled_at is null;

create table if not exists public.word_reactions (
  vocab_id   uuid not null references public.vocabulary (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  emoji      text not null check (emoji in ('😂','🔥','🤯','🙋')),
  created_at timestamptz not null default now(),
  primary key (vocab_id, user_id, emoji)
);
create table if not exists public.word_hints (
  id         uuid primary key default gen_random_uuid(),
  vocab_id   uuid not null references public.vocabulary (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(trim(body)) between 2 and 140),
  created_at timestamptz not null default now(),
  unique (vocab_id, author_id)
);
create table if not exists public.word_hint_votes (
  hint_id uuid not null references public.word_hints (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (hint_id, user_id)
);
create table if not exists public.word_reports (
  vocab_id    uuid not null references public.vocabulary (id) on delete cascade,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  primary key (vocab_id, reporter_id)
);
create table if not exists public.streak_freezes (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
create table if not exists public.team_goal_claims (
  user_id uuid not null references public.profiles (id) on delete cascade,
  week    date not null,
  primary key (user_id, week)
);

-- ---------------------------------------------------------------- access: everything goes through RPCs
do $$
declare t text;
begin
  foreach t in array array['challenges','challenge_questions','challenge_question_keys','challenge_players','challenge_answers',
      'stumps','word_reactions','word_hints','word_hint_votes','word_reports','streak_freezes','team_goal_claims'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
-- participants may read these two (Realtime needs it to show live progress)
grant select on public.challenges, public.challenge_players to authenticated;

create or replace function public.in_challenge(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from challenges where id = p_id and auth.uid() in (creator_id, opponent_id))
$$;
drop policy if exists "own challenges" on public.challenges;
create policy "own challenges" on public.challenges for select
  using (public.is_player() and auth.uid() in (creator_id, opponent_id));
drop policy if exists "own challenge players" on public.challenge_players;
create policy "own challenge players" on public.challenge_players for select
  using (public.is_player() and public.in_challenge(challenge_id));

-- ---------------------------------------------------------------- challenges: lifecycle
create or replace function public._finish_challenge(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  c challenges;
  v_total int;
  v_correct int;
  v_winner uuid;
  v_top record;
  v_ties int;
  v_xp int;
begin
  select * into c from challenges where id = p_id for update;
  if c.id is null or c.status <> 'active' then return; end if;
  select count(*) into v_total from challenge_questions where challenge_id = p_id;

  if c.kind = 'custom' then
    select correct_count into v_correct from challenge_players where challenge_id = p_id and user_id = c.opponent_id;
    v_winner := case when v_correct * 2 > v_total then c.opponent_id else c.creator_id end;
  else
    -- more points wins; equal points => whoever finished, then whoever was faster
    select score, finished_at is not null as done, duration_ms into v_top from challenge_players where challenge_id = p_id
     order by score desc, (finished_at is not null) desc, duration_ms asc limit 1;
    select count(*) into v_ties from challenge_players where challenge_id = p_id
      and score = v_top.score and (finished_at is not null) = v_top.done and duration_ms = v_top.duration_ms;
    if v_ties = 1 and v_top.done then
      select user_id into v_winner from challenge_players where challenge_id = p_id
        and score = v_top.score and finished_at is not null and duration_ms = v_top.duration_ms;
    end if;
  end if;

  update challenges set status = 'finished', finished_at = now(), winner_id = v_winner where id = p_id;

  if c.kind = 'live' and v_winner is not null then
    select coalesce(sum(amount), 0) into v_xp from xp_events where user_id = v_winner and event_date = app_today() and reason = 'live_win';
    if v_xp < 30 then perform _award_xp(v_winner, 10, 'live_win', p_id::text); end if;
  end if;
  if c.kind = 'custom' then
    perform _notify(c.creator_id, 'challenge', '🎯 ' || _display_name(c.opponent_id) || ' finished your challenge',
      v_correct || ' of ' || v_total || ' correct.', '/challenges/' || p_id);
  end if;
end $$;

-- live invites last 48 hours (also when accepted but never started), custom ones 7 days;
-- a live duel ends 5 minutes after the start
create or replace function public._refresh_challenge(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c challenges;
begin
  select * into c from challenges where id = p_id for update;
  if c.status = 'pending' and c.created_at < now() - (case c.kind when 'live' then interval '48 hours' else interval '7 days' end) then
    update challenges set status = 'expired', finished_at = now() where id = p_id;
  elsif c.status = 'active' and c.started_at is null and c.created_at < now() - interval '48 hours' then
    update challenges set status = 'expired', finished_at = now() where id = p_id;
  elsif c.status = 'active' and c.started_at < now() - (case c.kind when 'live' then interval '5 minutes' else interval '7 days' end) then
    perform _finish_challenge(p_id);
  end if;
end $$;

create or replace function public._check_new_challenge(p_opponent uuid, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_opponent is null or not are_friends(auth.uid(), p_opponent) then
    raise exception 'You can only challenge friends.' using errcode = 'P0001';
  end if;
  perform pg_advisory_xact_lock(hashtext('challenge-' || auth.uid()::text));
  for r in select id from challenges where status in ('pending','active')
            and auth.uid() in (creator_id, opponent_id) and p_opponent in (creator_id, opponent_id) loop
    perform _refresh_challenge(r);
  end loop;
  if p_kind = 'live' and exists (select 1 from challenges where kind = 'live' and status in ('pending','active')
       and auth.uid() in (creator_id, opponent_id) and p_opponent in (creator_id, opponent_id)) then
    raise exception 'You already have an open live duel with this friend.' using errcode = 'P0001';
  end if;
  if p_kind = 'custom' and (select count(*) from challenges where kind = 'custom' and status in ('pending','active')
       and creator_id = auth.uid() and opponent_id = p_opponent) >= 3 then
    raise exception 'This friend still has 3 of your challenges to play.' using errcode = 'P0001';
  end if;
  if (select count(*) from challenges where creator_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'You sent a lot of challenges today. Try again tomorrow.' using errcode = 'P0001';
  end if;
end $$;

-- p_questions: exactly 5 of {qtype, prompt, answer, hint?, options?}
create or replace function public.create_custom_challenge(p_opponent uuid, p_title text, p_questions jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_qid uuid;
  q jsonb;
  i int := 0;
  v_type text;
  v_prompt text;
  v_answer text;
  v_hint text;
  v_opts text[];
  v_tokens text[];
  v_payload jsonb;
begin
  perform _check_new_challenge(p_opponent, 'custom');
  if jsonb_typeof(p_questions) is distinct from 'array' or jsonb_array_length(p_questions) <> 5 then
    raise exception 'A challenge needs exactly 5 questions.' using errcode = 'P0001';
  end if;
  insert into challenges (kind, creator_id, opponent_id, title)
    values ('custom', v_uid, p_opponent, nullif(left(trim(p_title), 60), '')) returning id into v_id;

  for q in select * from jsonb_array_elements(p_questions) loop
    v_type   := coalesce(q->>'qtype', '');
    v_prompt := trim(coalesce(q->>'prompt', ''));
    v_answer := regexp_replace(trim(coalesce(q->>'answer', '')), '\s+', ' ', 'g');
    v_hint   := nullif(left(trim(coalesce(q->>'hint', '')), 120), '');
    if v_type not in ('choice','true_false','fill_typed','open','sentence_order') then
      raise exception 'Question %: unknown type.', i + 1 using errcode = 'P0001';
    end if;
    if char_length(v_prompt) not between 1 and 200 then
      raise exception 'Question %: write a question (max 200 characters).', i + 1 using errcode = 'P0001';
    end if;
    if char_length(v_answer) not between 1 and 120 then
      raise exception 'Question %: add the correct answer (max 120 characters).', i + 1 using errcode = 'P0001';
    end if;
    v_payload := jsonb_build_object('prompt', v_prompt, 'hint', v_hint);

    if v_type = 'choice' then
      if jsonb_typeof(q->'options') is distinct from 'array' then
        raise exception 'Question %: add 2 to 4 options.', i + 1 using errcode = 'P0001';
      end if;
      v_opts := array(select distinct regexp_replace(trim(x), '\s+', ' ', 'g') from jsonb_array_elements_text(q->'options') x where trim(x) <> '');
      if cardinality(v_opts) not between 2 and 4 or cardinality(v_opts) <> jsonb_array_length(q->'options')
         or exists (select 1 from unnest(v_opts) o where char_length(o) > 80) then
        raise exception 'Question %: add 2 to 4 different options.', i + 1 using errcode = 'P0001';
      end if;
      if not v_answer = any (v_opts) then
        raise exception 'Question %: mark which option is correct.', i + 1 using errcode = 'P0001';
      end if;
      v_payload := v_payload || jsonb_build_object('instruction', 'Pick the right answer',
        'options', (select jsonb_agg(o order by random()) from unnest(v_opts) o));
    elsif v_type = 'true_false' then
      if v_answer not in ('True','False') then
        raise exception 'Question %: choose True or False.', i + 1 using errcode = 'P0001';
      end if;
      v_payload := v_payload || jsonb_build_object('instruction', 'True or false?', 'options', '["True","False"]'::jsonb);
    elsif v_type = 'fill_typed' then
      v_prompt := regexp_replace(v_prompt, '_{2,}', '_____', 'g');
      if position('_____' in v_prompt) = 0 then
        raise exception 'Question %: mark the gap with ___.', i + 1 using errcode = 'P0001';
      end if;
      v_payload := v_payload || jsonb_build_object('prompt', v_prompt, 'instruction', 'Fill in the missing word');
    elsif v_type = 'open' then
      v_payload := v_payload || jsonb_build_object('instruction', 'Type your answer');
    else
      v_tokens := regexp_split_to_array(v_answer, ' ');
      if cardinality(v_tokens) not between 3 and 12 then
        raise exception 'Question %: the sentence needs 3 to 12 words.', i + 1 using errcode = 'P0001';
      end if;
      v_payload := v_payload || jsonb_build_object('instruction', 'Put the words in order',
        'tokens', (select jsonb_agg(t order by random()) from unnest(v_tokens) t));
    end if;

    insert into challenge_questions (challenge_id, position, qtype, payload) values (v_id, i, v_type, v_payload) returning id into v_qid;
    insert into challenge_question_keys (question_id, correct_answer) values (v_qid, v_answer);
    i := i + 1;
  end loop;

  insert into challenge_players (challenge_id, user_id) values (v_id, p_opponent);
  perform _notify(p_opponent, 'challenge', '🎯 ' || _display_name(v_uid) || ' challenged you!',
    coalesce((select title from challenges where id = v_id), 'A 5-question exam made just for you.'), '/challenges/' || v_id);
  return v_id;
end $$;

create or replace function public._generate_live(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_types text[] := array['de_en','en_de','article','typing','de_en'];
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
    select * into w from vocabulary v where v.contributed_by is not null and not (v.id = any (v_used))
       and (v_type <> 'article' or v.article is not null) order by random() limit 1;
    if w.id is null and v_type = 'article' then
      v_type := 'de_en';
      select * into w from vocabulary v where v.contributed_by is not null and not (v.id = any (v_used)) order by random() limit 1;
    end if;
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
    elsif v_type = 'article' then
      v_answer := w.article;
      v_payload := jsonb_build_object('prompt', w.german, 'hint', w.english, 'instruction', 'Which article?', 'options', '["der","die","das"]'::jsonb);
    else
      v_answer := w.german;
      v_payload := jsonb_build_object('prompt', w.english, 'instruction', 'Type the German word (no article needed)',
        'hint', case when w.article is not null then 'noun' else w.word_type end);
    end if;
    insert into challenge_questions (challenge_id, position, qtype, payload) values (p_id, i - 1, v_type, v_payload) returning id into v_qid;
    insert into challenge_question_keys (question_id, correct_answer, explanation) values (v_qid, v_answer, v_full || ' = ' || w.english);
  end loop;
end $$;

create or replace function public.create_live_challenge(p_opponent uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform _check_new_challenge(p_opponent, 'live');
  if (select count(*) from vocabulary where contributed_by is not null) < 5 then
    raise exception 'Add at least 5 words together to play live.' using errcode = 'P0001';
  end if;
  insert into challenges (kind, creator_id, opponent_id) values ('live', auth.uid(), p_opponent) returning id into v_id;
  perform _generate_live(v_id);
  insert into challenge_players (challenge_id, user_id) values (v_id, auth.uid()), (v_id, p_opponent);
  perform _notify(p_opponent, 'challenge', '⚡ ' || _display_name(auth.uid()) || ' wants a live duel!',
    'The invite is open for 48 hours.', '/challenges/' || v_id);
  return v_id;
end $$;

create or replace function public.respond_challenge(p_id uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c challenges;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into c from challenges where id = p_id for update;
  if c.id is null or c.opponent_id <> auth.uid() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform _refresh_challenge(p_id);
  select * into c from challenges where id = p_id;
  if c.status <> 'pending' then raise exception 'This challenge is no longer open.' using errcode = 'P0001'; end if;
  if not are_friends(c.opponent_id, c.creator_id) then raise exception 'You are no longer friends.' using errcode = 'P0001'; end if;
  if p_accept then
    -- live duels start in get_challenge, once both players have them open
    update challenges set status = 'active', started_at = case when c.kind = 'custom' then now() end where id = p_id;
    if c.kind = 'live' then
      perform _notify(c.creator_id, 'challenge', '⚡ ' || _display_name(c.opponent_id) || ' accepted your live duel!', 'It starts when you both have it open.', '/challenges/' || p_id);
    end if;
  else
    update challenges set status = 'declined', finished_at = now() where id = p_id;
    perform _notify(c.creator_id, 'challenge', '🙅 ' || _display_name(c.opponent_id) || ' declined your challenge', 'Maybe next time.', '/challenges');
  end if;
end $$;

create or replace function public.cancel_challenge(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  update challenges set status = 'cancelled', finished_at = now()
   where id = p_id and creator_id = auth.uid()
     and (status = 'pending' or (kind = 'live' and status = 'active' and started_at is null));
  if not found then raise exception 'This challenge cannot be cancelled any more.' using errcode = 'P0001'; end if;
end $$;

-- ---------------------------------------------------------------- challenges: reading & playing
create or replace function public._challenge_json(c challenges) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', c.id, 'kind', c.kind, 'title', c.title, 'status', c.status, 'winner_id', c.winner_id,
    'created_at', c.created_at, 'started_at', c.started_at, 'finished_at', c.finished_at,
    'creator', (select jsonb_build_object('id', id, 'display_name', display_name, 'avatar_emoji', avatar_emoji) from profiles where id = c.creator_id),
    'opponent', (select jsonb_build_object('id', id, 'display_name', display_name, 'avatar_emoji', avatar_emoji) from profiles where id = c.opponent_id),
    'total', (select count(*) from challenge_questions where challenge_id = c.id),
    'players', coalesce((select jsonb_agg(jsonb_build_object('user_id', p.user_id, 'position', p.position, 'score', p.score,
        'correct', p.correct_count, 'duration_ms', p.duration_ms, 'finished', p.finished_at is not null))
      from challenge_players p where p.challenge_id = c.id), '[]'::jsonb))
$$;

create or replace function public.get_challenges() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r uuid;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  for r in select id from challenges where status in ('pending','active') and auth.uid() in (creator_id, opponent_id) loop
    perform _refresh_challenge(r);
  end loop;
  return coalesce((select jsonb_agg(_challenge_json(c) order by c.created_at desc)
    from (select * from challenges where auth.uid() in (creator_id, opponent_id)
            and status not in ('cancelled','declined','expired')
          order by created_at desc limit 50) c), '[]'::jsonb);
end $$;

create or replace function public._challenge_question(p_id uuid, p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  p challenge_players;
  q challenge_questions;
begin
  select * into p from challenge_players where challenge_id = p_id and user_id = p_user;
  if p.user_id is null or p.finished_at is not null then return null; end if;
  select * into q from challenge_questions where challenge_id = p_id and position = p.position;
  if q.id is null then return null; end if;
  update challenge_players set served_at = now() where challenge_id = p_id and user_id = p_user and served_at is null;
  return jsonb_build_object('id', q.id, 'position', q.position, 'qtype', q.qtype, 'payload', q.payload);
end $$;

create or replace function public.get_challenge(p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  c challenges;
  v_out jsonb;
begin
  if not is_player() or not in_challenge(p_id) then raise exception 'not authorized' using errcode = '42501'; end if;
  perform _refresh_challenge(p_id);
  select * into c from challenges where id = p_id;
  if c.kind = 'live' and c.status = 'active' and c.started_at is null then
    -- only every 3 seconds, so Realtime updates do not trigger each other
    update challenge_players set seen_at = now() where challenge_id = p_id and user_id = v_uid
      and (seen_at is null or seen_at < now() - interval '3 seconds');
    if not exists (select 1 from challenge_players where challenge_id = p_id and (seen_at is null or seen_at < now() - interval '12 seconds')) then
      update challenges set started_at = now() + interval '8 seconds' where id = p_id and started_at is null;
      select * into c from challenges where id = p_id;
    end if;
  end if;
  v_out := _challenge_json(c) || jsonb_build_object('server_now', now(), 'question', null, 'review', null);
  if c.status = 'active' and c.started_at <= now() then
    v_out := v_out || jsonb_build_object('question', _challenge_question(p_id, v_uid));
  end if;
  -- answers are shown once the whole challenge is over; the author may always see their own exam
  if c.status = 'finished' or (c.kind = 'custom' and c.creator_id = v_uid) then
    v_out := v_out || jsonb_build_object('review', (
      select jsonb_agg(jsonb_build_object('position', q.position, 'qtype', q.qtype, 'payload', q.payload,
          'correct_answer', k.correct_answer, 'explanation', k.explanation,
          'answers', case when c.status = 'finished' then (select jsonb_object_agg(a.user_id, jsonb_build_object(
              'given', a.given_answer, 'correct', a.is_correct, 'time_ms', a.time_ms, 'message', a.message))
            from challenge_answers a where a.challenge_id = p_id and a.position = q.position) end) order by q.position)
      from challenge_questions q join challenge_question_keys k on k.question_id = q.id where q.challenge_id = p_id));
  end if;
  return v_out;
end $$;

create or replace function public.answer_challenge(p_id uuid, p_position int, p_answer text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  c challenges;
  p challenge_players;
  q challenge_questions;
  k challenge_question_keys;
  v_total int;
  v_ok boolean;
  v_time int;
  v_given text := regexp_replace(trim(coalesce(p_answer, '')), '\s+', ' ', 'g');
  v_points int := 0;
  v_speed int := 0;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  -- lock the challenge so two simultaneous finishes settle correctly
  select * into c from challenges where id = p_id for update;
  select * into p from challenge_players where challenge_id = p_id and user_id = v_uid for update;
  if c.id is null or p.user_id is null then raise exception 'not authorized' using errcode = '42501'; end if;
  perform _refresh_challenge(p_id);
  select * into c from challenges where id = p_id;
  if c.status <> 'active' or c.started_at is null or c.started_at > now() or p.finished_at is not null then
    raise exception 'This challenge is not running.' using errcode = 'P0001';
  end if;
  if p_position <> p.position or p.served_at is null then
    raise exception 'Question % was already answered.', p_position using errcode = 'P0001';
  end if;
  select * into q from challenge_questions where challenge_id = p_id and position = p_position;
  select * into k from challenge_question_keys where question_id = q.id;
  select count(*) into v_total from challenge_questions where challenge_id = p_id;

  if q.qtype in ('fill_typed','open','typing','sentence_order') then
    -- several accepted answers may be separated by ";" in typed questions
    select bool_or(lower(v_given) = lower(trim(x))
        or (norm_answer(x) <> '' and norm_answer(v_given) = norm_answer(x))
        or (q.qtype = 'typing' and regexp_replace(norm_answer(v_given), '^(der|die|das) ', '') = norm_answer(x)))
      into v_ok
      from unnest(case when q.qtype in ('fill_typed','open') then string_to_array(k.correct_answer, ';') else array[k.correct_answer] end) x
     where trim(x) <> '';
    v_ok := coalesce(v_ok, false) and v_given <> '';
  else
    v_ok := v_given = k.correct_answer;
  end if;
  v_time := least(600000, greatest(0, extract(epoch from (now() - p.served_at)) * 1000))::int;
  if v_ok then
    v_points := 10;
    if c.kind = 'live' and v_time <= (case when q.qtype = 'typing' then 20000 else 8000 end) then v_speed := 5; end if;
  end if;

  insert into challenge_answers (challenge_id, user_id, position, given_answer, is_correct, time_ms)
    values (p_id, v_uid, p_position, left(v_given, 200), v_ok, v_time);
  update challenge_players set position = position + 1, served_at = null, score = score + v_points + v_speed,
      correct_count = correct_count + v_ok::int, duration_ms = duration_ms + v_time,
      finished_at = case when position + 1 >= v_total then now() end
   where challenge_id = p_id and user_id = v_uid returning * into p;

  if p.finished_at is not null and not exists (select 1 from challenge_players where challenge_id = p_id and finished_at is null) then
    perform _finish_challenge(p_id);
  end if;
  return jsonb_build_object('correct', v_ok, 'correct_answer', k.correct_answer, 'explanation', k.explanation,
    'points', v_points, 'speed_bonus', v_speed, 'score', p.score, 'position', p.position, 'total', v_total,
    'finished', p.finished_at is not null, 'next_question', case when p.finished_at is null then _challenge_question(p_id, v_uid) end);
end $$;

-- ---------------------------------------------------------------- "I knew it!" messages on wrong answers
-- p_kind 'duel' => p_ref is the quiz id; 'challenge' => p_ref is the challenge id
create or replace function public.set_answer_message(p_kind text, p_ref uuid, p_position int, p_message text) returns void
language plpgsql security definer set search_path = public as $$
declare v_msg text := nullif(left(trim(coalesce(p_message, '')), 80), '');
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_kind = 'duel' then
    update quiz_answers an set message = v_msg from quiz_attempts a
     where a.id = an.attempt_id and a.quiz_id = p_ref and a.user_id = auth.uid() and a.finished_at is not null
       and an.position = p_position and not an.is_correct;
  elsif p_kind = 'challenge' then
    update challenge_answers an set message = v_msg from challenge_players p
     where p.challenge_id = an.challenge_id and p.user_id = an.user_id and an.challenge_id = p_ref
       and an.user_id = auth.uid() and p.finished_at is not null and an.position = p_position and not an.is_correct;
  else
    raise exception 'unknown kind' using errcode = 'P0001';
  end if;
  if not found then raise exception 'You can only comment on your own wrong answers.' using errcode = 'P0001'; end if;
end $$;

-- ---------------------------------------------------------------- stump your friends
-- 5 XP per friend stumped, max 30 XP a day. Paid only once the author can no longer be
-- spoiled (finished that duel, or the day is over). Words with 2+ open reports earn nothing.
create or replace function public._settle_stumps(p_author uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_today int;
  v_xp int;
begin
  perform 1 from player_stats where user_id = p_author for update;
  for r in
    with done as (
      update stumps s set settled_at = now()
       where s.author_id = p_author and s.settled_at is null
         and exists (select 1 from quiz_attempts v where v.quiz_id = s.quiz_id and v.user_id = s.victim_id
                       and (v.finished_at is not null or (select quiz_date from daily_quizzes where id = s.quiz_id) < app_today()))
         and ((select quiz_date from daily_quizzes where id = s.quiz_id) < app_today()
              or exists (select 1 from quiz_attempts a where a.quiz_id = s.quiz_id and a.user_id = p_author and a.finished_at is not null))
      returning s.quiz_id, s.vocab_id, s.victim_id)
    select d.quiz_id, d.vocab_id, count(*)::int as n, min(v.german) as german,
           (select count(*) from word_reports w where w.vocab_id = d.vocab_id and w.resolved_at is null) as reports
    from done d join vocabulary v on v.id = d.vocab_id group by d.quiz_id, d.vocab_id
  loop
    if r.reports >= 2 then continue; end if;
    select coalesce(sum(amount), 0) into v_today from xp_events where user_id = p_author and event_date = app_today() and reason = 'stump';
    v_xp := least(r.n * 5, greatest(0, 30 - v_today));
    perform _award_xp(p_author, v_xp, 'stump', r.quiz_id::text);
    perform _notify(p_author, 'stump', '🧩 Your word "' || r.german || '" stumped ' || r.n || case r.n when 1 then ' friend' else ' friends' end,
      case when v_xp > 0 then '+' || v_xp || ' XP' else 'Daily stump XP reached.' end, '/words');
  end loop;
end $$;

-- same as before, plus recording stumps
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
    -- a friend's word stumped me (paid out later by _settle_stumps, so nothing is spoiled)
    if not v_correct then
      insert into stumps (quiz_id, vocab_id, author_id, victim_id)
      select v_quiz, v.id, v.contributed_by, v_uid from vocabulary v
       where v.id = qq.vocab_id and v.contributed_by <> v_uid and are_friends(v_uid, v.contributed_by)
      on conflict do nothing;
    end if;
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
    perform _settle_stumps(v_uid);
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

-- same as before, plus the message on each answer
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
                    'points', an.points + an.speed_bonus, 'time_ms', an.time_ms, 'message', an.message))
                  from quiz_answers an join quiz_attempts at on at.id = an.attempt_id
                  where an.question_id = qq.id and at.finished_at is not null
                    and (at.user_id = v_uid or are_friends(v_uid, at.user_id)))
    ) order by qq.position)
    from quiz_questions qq join quiz_question_keys k on k.question_id = qq.id
    where qq.quiz_id = p_quiz);
end $$;

-- ---------------------------------------------------------------- reactions, hints, reports
create or replace function public.get_word_social(p_vocab uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'reactions', coalesce((select jsonb_object_agg(emoji, n) from (
        select emoji, count(*) as n from word_reactions where vocab_id = p_vocab group by emoji) t), '{}'::jsonb),
    'mine', coalesce((select jsonb_agg(emoji) from word_reactions where vocab_id = p_vocab and user_id = auth.uid()), '[]'::jsonb),
    'reported', exists (select 1 from word_reports where vocab_id = p_vocab and reporter_id = auth.uid()),
    'hints', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'body', h.body, 'author', p.display_name, 'mine', h.author_id = auth.uid(),
        'votes', h.votes, 'voted', exists (select 1 from word_hint_votes v where v.hint_id = h.id and v.user_id = auth.uid()))
        order by h.votes desc, h.created_at)
      from (select x.*, (select count(*) from word_hint_votes v where v.hint_id = x.id) as votes from word_hints x where x.vocab_id = p_vocab) h
      join profiles p on p.id = h.author_id), '[]'::jsonb));
end $$;

create or replace function public.toggle_reaction(p_vocab uuid, p_emoji text) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  delete from word_reactions where vocab_id = p_vocab and user_id = auth.uid() and emoji = p_emoji;
  if not found then insert into word_reactions (vocab_id, user_id, emoji) values (p_vocab, auth.uid(), p_emoji); end if;
  return get_word_social(p_vocab);
end $$;

-- one hint per player and word; an empty text deletes it
create or replace function public.save_hint(p_vocab uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_body text := trim(coalesce(p_body, ''));
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if v_body = '' then
    delete from word_hints where vocab_id = p_vocab and author_id = auth.uid();
  else
    if char_length(v_body) not between 2 and 140 then raise exception 'A hint needs 2 to 140 characters.' using errcode = 'P0001'; end if;
    insert into word_hints as h (vocab_id, author_id, body) values (p_vocab, auth.uid(), v_body)
      on conflict (vocab_id, author_id) do update set body = excluded.body;
  end if;
  return get_word_social(p_vocab);
end $$;

create or replace function public.toggle_hint_vote(p_hint uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare h word_hints;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into h from word_hints where id = p_hint;
  if h.id is null then raise exception 'This hint was removed.' using errcode = 'P0001'; end if;
  if h.author_id = auth.uid() then raise exception 'You cannot vote for your own hint.' using errcode = 'P0001'; end if;
  delete from word_hint_votes where hint_id = p_hint and user_id = auth.uid();
  if not found then insert into word_hint_votes (hint_id, user_id) values (p_hint, auth.uid()); end if;
  return get_word_social(h.vocab_id);
end $$;

create or replace function public.report_word(p_vocab uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w vocabulary;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into w from vocabulary where id = p_vocab;
  if w.id is null or w.contributed_by = auth.uid() then raise exception 'You cannot report this word.' using errcode = 'P0001'; end if;
  insert into word_reports (vocab_id, reporter_id) values (p_vocab, auth.uid()) on conflict do nothing;
  if found then
    insert into notifications (user_id, kind, title, body, link)
      select id, 'report', '🚩 Word reported: ' || w.german, 'Check whether it is misspelled or unfair.', '/admin'
      from profiles where is_admin and status = 'approved';
  end if;
  return get_word_social(p_vocab);
end $$;

create or replace function public.admin_word_reports() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('vocab_id', v.id, 'german', concat_ws(' ', v.article, v.german), 'english', v.english,
      'added_by', p.display_name, 'reports', r.n) order by r.n desc)
    from (select vocab_id, count(*) as n from word_reports where resolved_at is null group by vocab_id) r
    join vocabulary v on v.id = r.vocab_id left join profiles p on p.id = v.contributed_by), '[]'::jsonb);
end $$;

create or replace function public.admin_clear_reports(p_vocab uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  update word_reports set resolved_at = now() where vocab_id = p_vocab and resolved_at is null;
end $$;

-- ---------------------------------------------------------------- streak freeze
-- A frozen day keeps the learning streak alive but does not add to it.
create or replace function public.learning_streak(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  v_day date := app_today();
  v_count int := 0;
begin
  if not exists (select 1 from activity_log where user_id = p_user and activity_date = v_day) then
    v_day := v_day - 1;
  end if;
  loop
    if exists (select 1 from activity_log where user_id = p_user and activity_date = v_day) then
      v_count := v_count + 1;
    elsif not exists (select 1 from streak_freezes where user_id = p_user and day = v_day) then
      exit;
    end if;
    v_day := v_day - 1;
  end loop;
  return v_count;
end $$;

create or replace function public._freeze_state(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_gap date := app_today() - 1;
  v_day date := app_today() - 2;
  v_lost int := 0;
  v_xp int;
  v_ok boolean;
begin
  while exists (select 1 from activity_log where user_id = p_user and activity_date = v_day)
     or exists (select 1 from streak_freezes where user_id = p_user and day = v_day) loop
    if exists (select 1 from activity_log where user_id = p_user and activity_date = v_day) then v_lost := v_lost + 1; end if;
    v_day := v_day - 1;
  end loop;
  select xp into v_xp from player_stats where user_id = p_user;
  v_ok := v_lost >= 2
    and not exists (select 1 from activity_log where user_id = p_user and activity_date = v_gap)
    and not exists (select 1 from streak_freezes where user_id = p_user and day = v_gap)
    and not exists (select 1 from streak_freezes where user_id = p_user and created_at > now() - interval '7 days');
  return jsonb_build_object('available', v_ok, 'affordable', coalesce(v_xp, 0) >= 50, 'streak', v_lost, 'cost', 50);
end $$;

create or replace function public.use_streak_freeze() returns int
language plpgsql security definer set search_path = public as $$
declare s jsonb;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform 1 from player_stats where user_id = auth.uid() for update;
  s := _freeze_state(auth.uid());
  if not (s->>'available')::boolean then raise exception 'There is no streak to save right now.' using errcode = 'P0001'; end if;
  if not (s->>'affordable')::boolean then raise exception 'You need 50 XP for a streak freeze.' using errcode = 'P0001'; end if;
  insert into streak_freezes (user_id, day) values (auth.uid(), app_today() - 1);
  perform _award_xp(auth.uid(), -50, 'streak_freeze');
  return learning_streak(auth.uid());
end $$;

-- ---------------------------------------------------------------- team goal: 100 words in a week
create or replace function public._week_words(p_user uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from user_word_state
   where user_id = p_user and repetitions >= 1
     and (last_reviewed_at at time zone app_tz())::date >= date_trunc('week', app_today())::date
$$;

create or replace function public._team_goal(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  with m as (select id, _week_words(id) as n from (select p_user as id union select f from friend_ids(p_user) f) x)
  select jsonb_build_object('goal', 100, 'done', coalesce(sum(n), 0), 'mine', coalesce(sum(n) filter (where id = p_user), 0),
    'members', count(*),
    'claimed', exists (select 1 from team_goal_claims where user_id = p_user and week = date_trunc('week', app_today())::date),
    'reward', 25) from m
$$;

create or replace function public.claim_team_goal() returns int
language plpgsql security definer set search_path = public as $$
declare g jsonb;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  g := _team_goal(auth.uid());
  if (g->>'done')::int < (g->>'goal')::int then raise exception 'The team goal is not reached yet.' using errcode = 'P0001'; end if;
  if (g->>'mine')::int = 0 then raise exception 'Learn at least one word this week to claim.' using errcode = 'P0001'; end if;
  insert into team_goal_claims (user_id, week) values (auth.uid(), date_trunc('week', app_today())::date) on conflict do nothing;
  if not found then raise exception 'You already claimed this week.' using errcode = 'P0001'; end if;
  perform _award_xp(auth.uid(), 25, 'team_goal');
  return 25;
end $$;

-- ---------------------------------------------------------------- home extras & weekly recap
create or replace function public.get_home_extras() returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform _settle_stumps(v_uid);
  return jsonb_build_object(
    'open_challenges', (select count(*) from challenges where status = 'pending' and opponent_id = v_uid
        and created_at > now() - case kind when 'live' then interval '48 hours' else interval '7 days' end),
    'freeze', _freeze_state(v_uid),
    'team', _team_goal(v_uid),
    -- only duels I can no longer be spoiled on
    'trickiest', (select jsonb_build_object('german', concat_ws(' ', v.article, v.german), 'english', v.english,
          'author', _display_name(s.author_id), 'mine', s.author_id = v_uid, 'count', count(*))
        from stumps s join vocabulary v on v.id = s.vocab_id join daily_quizzes q on q.id = s.quiz_id
        where q.quiz_date >= app_today() - 6
          and s.victim_id in (select v_uid union select f from friend_ids(v_uid) f)
          and s.author_id in (select v_uid union select f from friend_ids(v_uid) f)
          and (q.quiz_date < app_today() or has_finished_quiz(q.id))
          and (select count(*) from word_reports w where w.vocab_id = v.id and w.resolved_at is null) < 2
        group by v.id, v.article, v.german, v.english, s.author_id order by count(*) desc, v.german limit 1));
end $$;

-- p_weeks_ago 0 = this week so far, 1 = last week, ...
create or replace function public.get_weekly_recap(p_weeks_ago int default 1) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_from date := date_trunc('week', app_today())::date - 7 * least(12, greatest(0, coalesce(p_weeks_ago, 1)));
  v_to date;
  v_ids uuid[];
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  v_to := v_from + 6;
  v_ids := array(select v_uid union select f from friend_ids(v_uid) f);
  return jsonb_build_object('from', v_from, 'to', v_to,
    'players', coalesce((select jsonb_agg(t order by t.xp desc, t.name) from (
        select p.id, p.display_name as name, p.avatar_emoji as emoji,
          coalesce((select sum(amount) from xp_events x where x.user_id = p.id and x.event_date between v_from and v_to), 0)::int as xp,
          (select count(*) from daily_results r join daily_quizzes q on q.id = r.quiz_id
            where r.user_id = p.id and r.outcome = 'win' and q.quiz_date between v_from and v_to)::int as wins,
          (select coalesce(sum(words_added), 0) from daily_contributions d where d.user_id = p.id and d.contribution_date between v_from and v_to)::int as words,
          learning_streak(p.id) as streak
        from profiles p where p.id = any (v_ids)) t), '[]'::jsonb),
    'hardest', (select jsonb_build_object('german', concat_ws(' ', v.article, v.german), 'english', v.english,
          'author', _display_name(v.contributed_by), 'wrong', count(*))
        from quiz_answers an join quiz_attempts a on a.id = an.attempt_id join daily_quizzes q on q.id = a.quiz_id
        join quiz_questions qq on qq.id = an.question_id join vocabulary v on v.id = qq.vocab_id
        where not an.is_correct and a.user_id = any (v_ids) and q.quiz_date between v_from and v_to
          and (q.quiz_date < app_today() or has_finished_quiz(q.id))
        group by v.id order by count(*) desc, v.german limit 1));
end $$;

-- ---------------------------------------------------------------- privileges
revoke execute on function
  public.in_challenge(uuid), public._finish_challenge(uuid), public._refresh_challenge(uuid), public._check_new_challenge(uuid, text),
  public.create_custom_challenge(uuid, text, jsonb), public._generate_live(uuid), public.create_live_challenge(uuid),
  public.respond_challenge(uuid, boolean), public.cancel_challenge(uuid), public._challenge_json(public.challenges),
  public.get_challenges(), public._challenge_question(uuid, uuid), public.get_challenge(uuid), public.answer_challenge(uuid, int, text),
  public.set_answer_message(text, uuid, int, text), public._settle_stumps(uuid), public.get_word_social(uuid),
  public.toggle_reaction(uuid, text), public.save_hint(uuid, text), public.toggle_hint_vote(uuid), public.report_word(uuid),
  public.admin_word_reports(), public.admin_clear_reports(uuid), public._freeze_state(uuid), public.use_streak_freeze(),
  public._week_words(uuid), public._team_goal(uuid), public.claim_team_goal(), public.get_home_extras(), public.get_weekly_recap(int)
from public, anon, authenticated;
grant execute on function
  public.in_challenge(uuid), public.create_custom_challenge(uuid, text, jsonb), public.create_live_challenge(uuid),
  public.respond_challenge(uuid, boolean), public.cancel_challenge(uuid), public.get_challenges(), public.get_challenge(uuid),
  public.answer_challenge(uuid, int, text), public.set_answer_message(text, uuid, int, text), public.get_word_social(uuid),
  public.toggle_reaction(uuid, text), public.save_hint(uuid, text), public.toggle_hint_vote(uuid), public.report_word(uuid),
  public.admin_word_reports(), public.admin_clear_reports(uuid), public.use_streak_freeze(), public.claim_team_goal(),
  public.get_home_extras(), public.get_weekly_recap(int)
to authenticated;

do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['challenges','challenge_players'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

notify pgrst, 'reload schema';
