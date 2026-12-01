-- Only words added by the two players exist in the database and are used for
-- daily revision and the duel. Built-in learning words live in the app bundle.

delete from public.vocabulary where source = 'seed' or contributed_by is null;

-- Minimum number of player words before a duel can be generated (MC needs 3 distractors)
create or replace function public.min_duel_words() returns int
language sql immutable as $$ select 4 $$;
grant execute on function public.min_duel_words() to authenticated;

create or replace function public._mc_options(p_correct text, p_field text, p_exclude uuid, p_type text default null, p_n int default 3)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare
  v_opts text[];
begin
  -- distractors: same word type preferred, then random; never the correct text
  select array_agg(x) into v_opts from (
    select x from (
      select distinct on (lower(x)) x, same_type from (
        select case p_field
                 when 'english' then english
                 when 'bare'    then german
                 else concat_ws(' ', article, german) end as x,
               (word_type = p_type) as same_type
        from vocabulary where id <> p_exclude and contributed_by is not null) c
      where lower(x) <> lower(p_correct)
      order by lower(x), same_type desc) d
    order by same_type desc, random() limit p_n) t;
  return (select jsonb_agg(o order by random()) from unnest(array_append(coalesce(v_opts, '{}'), p_correct)) o);
end $$;

create or replace function public._generate_quiz(p_quiz uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_len   int;
  v_types text[] := array['de_en','article','en_de','fill_blank','listening','sentence_order','typing',
                          'de_en','article','en_de','fill_blank','listening','sentence_order','en_de','de_en',
                          'typing','article','de_en','fill_blank','en_de','listening','sentence_order','de_en',
                          'en_de','article','typing','fill_blank','listening','de_en','en_de'];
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
             when 'article' then v.article is not null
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
      when 'article' then
        v_answer := w.article;
        v_payload := jsonb_build_object('prompt', w.german, 'hint', w.english, 'instruction', 'Which article?',
                     'options', '["der","die","das"]'::jsonb);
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
      when 'typing' then
        v_answer := w.german;
        v_payload := jsonb_build_object('prompt', w.english, 'instruction', 'Type the German word (no article needed)',
                     'hint', case when w.article is not null then 'noun' else w.word_type end);
    end case;

    insert into quiz_questions (quiz_id, position, qtype, payload, vocab_id)
      values (p_quiz, i - 1, v_type, v_payload, w.id) returning id into v_qid;
    insert into quiz_question_keys (question_id, correct_answer, explanation) values (v_qid, v_answer, v_expl);
  end loop;
end $$;

create or replace function public.get_review_queue(p_limit int default 20, p_scope text default 'due')
returns setof jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return query
  select to_jsonb(v) || jsonb_build_object(
           'state', to_jsonb(s),
           'contributor_name', p.display_name)
  from vocabulary v
  left join user_word_state s on s.vocab_id = v.id and s.user_id = v_uid
  left join profiles p on p.id = v.contributed_by
  where v.contributed_by is not null      -- only words the players added
    and case p_scope
          when 'due'       then (s.vocab_id is null or s.due_date <= app_today())
          when 'difficult' then (s.is_difficult or s.lapses >= 2 or s.quiz_wrong >= 2)
          when 'favourites' then coalesce(s.is_favourite, false)
          when 'new'       then s.vocab_id is null
          else true
        end
  order by
    (s.vocab_id is not null and s.due_date <= app_today()) desc,   -- overdue reviews first
    s.due_date nulls last,
    (v.contributed_by is not null) desc,                           -- your own words before seed words
    v.created_at desc
  limit greatest(1, least(p_limit, 200));
end $$;

create or replace function public.get_duel_state() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_opp uuid;
  v_quiz uuid;
  q daily_quizzes;
  mine quiz_attempts;
  theirs quiz_attempts;
  v_total int;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform settle_due_quizzes();
  v_opp := opponent_of(v_uid);
  -- not enough player words yet (and no duel generated today): report it instead of failing
  if not exists (select 1 from daily_quizzes where quiz_date = app_today())
     and (select count(*) from vocabulary where contributed_by is not null) < min_duel_words() then
    return jsonb_build_object('status', 'not_enough_words',
      'word_count', (select count(*) from vocabulary where contributed_by is not null),
      'min_words', min_duel_words(), 'quiz_date', app_today());
  end if;
  v_quiz := _ensure_today_quiz();
  select * into q from daily_quizzes where id = v_quiz;
  select count(*) into v_total from quiz_questions where quiz_id = v_quiz;
  select * into mine from quiz_attempts where quiz_id = v_quiz and user_id = v_uid;
  select * into theirs from quiz_attempts where quiz_id = v_quiz and user_id = v_opp;

  return jsonb_build_object(
    'quiz_id', v_quiz,
    'quiz_date', q.quiz_date,
    'status', q.status,
    'winner_id', q.winner_id,
    'is_draw', q.is_draw,
    'result_reason', q.result_reason,
    'total_questions', v_total,
    'deadline', ((q.quiz_date + 1)::timestamp at time zone app_tz()),
    'me', case when mine.id is null then null else jsonb_build_object(
        'started', true, 'finished', mine.finished_at is not null, 'position', mine.current_position,
        'score', mine.score, 'correct', mine.correct_count, 'duration_ms', mine.duration_ms,
        'speed_bonus', mine.speed_bonus_total, 'perfect_bonus', mine.perfect_bonus) end,
    'opponent', jsonb_build_object(
        'id', v_opp,
        'started', theirs.id is not null,
        'finished', coalesce(theirs.finished_at is not null, false),
        -- the opponent's score is only revealed once you finished (or the duel is settled)
        'score', case when (mine.finished_at is not null or q.status = 'settled') then theirs.score end,
        'correct', case when (mine.finished_at is not null or q.status = 'settled') then theirs.correct_count end,
        'duration_ms', case when (mine.finished_at is not null or q.status = 'settled') then theirs.duration_ms end)
  );
end $$;
