-- "Suggest a fix": a player proposes a correction (spelling, article, plural, meaning) for someone else's word.
-- The person who added the word (or the admin, for words without an owner) accepts or rejects it.
-- Safe to run more than once.
create table if not exists public.word_fixes (
  id           uuid primary key default gen_random_uuid(),
  vocab_id     uuid not null references public.vocabulary (id) on delete cascade,
  suggested_by uuid not null references public.profiles (id) on delete cascade,
  german       text not null check (length(german) between 1 and 80),
  article      text check (article in ('der','die','das')),
  plural       text check (length(plural) <= 80),
  english      text not null check (length(english) between 1 and 160),
  note         text check (length(note) <= 300),
  status       text not null default 'open' check (status in ('open','accepted','rejected')),
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);
-- one open suggestion per player and word (a new one replaces the old one)
create unique index if not exists word_fixes_one_open on public.word_fixes (vocab_id, suggested_by) where status = 'open';
create index if not exists word_fixes_vocab_idx on public.word_fixes (vocab_id) where status = 'open';

alter table public.word_fixes enable row level security;
-- no direct access: everything goes through the functions below

create or replace function public._can_resolve_fix(p_vocab uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from vocabulary v where v.id = p_vocab
                 and (v.contributed_by = auth.uid() or (v.contributed_by is null and is_admin())));
$$;

create or replace function public.suggest_word_fix(
  p_vocab uuid, p_german text, p_article text, p_plural text, p_english text, p_note text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  w vocabulary;
  v_german text := trim(regexp_replace(coalesce(p_german, ''), '\s+', ' ', 'g'));
  v_article text := case when lower(p_article) in ('der','die','das') then lower(p_article) end;
  v_plural text := nullif(trim(coalesce(p_plural, '')), '');
  v_english text := trim(coalesce(p_english, ''));
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into w from vocabulary where id = p_vocab;
  if w.id is null then raise exception 'This word was removed.' using errcode = 'P0001'; end if;
  if w.contributed_by = auth.uid() then raise exception 'This is your word — edit it directly.' using errcode = 'P0001'; end if;
  if w.contributed_by is not null and is_blocked(auth.uid(), w.contributed_by) then
    raise exception 'You cannot suggest a fix for this word.' using errcode = 'P0001';
  end if;
  if v_german = '' or v_english = '' then raise exception 'German and English are required.' using errcode = 'P0001'; end if;
  if length(v_german) > 80 or length(v_english) > 160 or length(coalesce(v_plural, '')) > 80 or length(coalesce(p_note, '')) > 300 then
    raise exception 'Too long.' using errcode = 'P0001';
  end if;
  if w.word_type <> 'noun' then v_article := null; v_plural := null; end if;
  if v_german = w.german and v_article is not distinct from w.article and v_plural is not distinct from w.plural and v_english = w.english then
    raise exception 'Change something first.' using errcode = 'P0001';
  end if;

  delete from word_fixes where vocab_id = p_vocab and suggested_by = auth.uid() and status = 'open';
  insert into word_fixes (vocab_id, suggested_by, german, article, plural, english, note)
  values (p_vocab, auth.uid(), v_german, v_article, v_plural, v_english, nullif(trim(coalesce(p_note, '')), ''));

  insert into notifications (user_id, kind, title, body, link)
  select r.id, 'word_fix',
         '✏️ ' || _display_name(auth.uid()) || ' suggests a fix: ' || concat_ws(' ', w.article, w.german),
         '→ ' || concat_ws(' ', v_article, v_german) || ' · ' || v_english,
         '/vocabulary/fixes'
    from profiles r
   where (r.id = w.contributed_by) or (w.contributed_by is null and r.is_admin and r.status = 'approved');
end $$;

-- Open suggestions for words the caller can resolve.
create or replace function public.get_word_fixes() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', f.id, 'vocab_id', v.id, 'created_at', f.created_at, 'note', f.note,
      'by', _display_name(f.suggested_by),
      'current', jsonb_build_object('german', v.german, 'article', v.article, 'plural', v.plural, 'english', v.english, 'word_type', v.word_type),
      'proposed', jsonb_build_object('german', f.german, 'article', f.article, 'plural', f.plural, 'english', f.english)
    ) order by f.created_at desc)
    from word_fixes f join vocabulary v on v.id = f.vocab_id
    where f.status = 'open' and _can_resolve_fix(v.id)
      and not (v.contributed_by is not null and is_blocked(v.contributed_by, f.suggested_by))
  ), '[]'::jsonb);
end $$;

create or replace function public.resolve_word_fix(p_fix uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  f word_fixes;
  w vocabulary;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select * into f from word_fixes where id = p_fix and status = 'open' for update;
  if f.id is null then raise exception 'This suggestion is no longer open.' using errcode = 'P0001'; end if;
  if not _can_resolve_fix(f.vocab_id) then raise exception 'Only the person who added the word can decide.' using errcode = '42501'; end if;
  select * into w from vocabulary where id = f.vocab_id;

  if p_accept then
    if lower(f.german) <> w.german_key and exists (select 1 from vocabulary where german_key = lower(f.german) and id <> w.id) then
      raise exception '"%" is already in your shared vocabulary.', f.german using errcode = '23505';
    end if;
    update vocabulary set german = f.german, english = f.english,
           article = case when word_type = 'noun' then coalesce(f.article, article) end,
           plural = case when word_type = 'noun' then f.plural end
     where id = w.id;
    -- the same mistake is fixed for everyone who reported or suggested it
    update word_fixes set status = 'rejected', resolved_at = now() where vocab_id = w.id and status = 'open' and id <> f.id;
    update word_reports set resolved_at = now() where vocab_id = w.id and resolved_at is null;
  end if;
  update word_fixes set status = case when p_accept then 'accepted' else 'rejected' end, resolved_at = now() where id = f.id;

  insert into notifications (user_id, kind, title, body, link)
  values (f.suggested_by, 'word_fix',
          case when p_accept then '✅ Your fix was accepted: ' || concat_ws(' ', f.article, f.german)
               else 'Your fix for ' || concat_ws(' ', w.article, w.german) || ' was not accepted' end,
          null, '/vocabulary');
end $$;

-- the data export includes your suggested fixes (same function as before, one key added)
create or replace function public.export_my_data() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare u uuid := auth.uid();
begin
  if u is null or not exists (select 1 from profiles where id = u) then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'exported_at', now(),
    'account', (select jsonb_build_object('email', email, 'metadata', raw_user_meta_data) from auth.users where id = u),
    'profile', (select to_jsonb(p) from profiles p where id = u),
    'preferences', (select to_jsonb(p) from user_preferences p where user_id = u),
    'stats', (select to_jsonb(s) from player_stats s where user_id = u),
    'words', coalesce((select jsonb_agg(to_jsonb(v)) from vocabulary v where contributed_by = u), '[]'),
    'learning_progress', coalesce((select jsonb_agg(to_jsonb(s)) from user_word_state s where user_id = u), '[]'),
    'daily_contributions', coalesce((select jsonb_agg(to_jsonb(d)) from daily_contributions d where user_id = u), '[]'),
    'xp', coalesce((select jsonb_agg(to_jsonb(x)) from xp_events x where user_id = u), '[]'),
    'activity', coalesce((select jsonb_agg(to_jsonb(a)) from activity_log a where user_id = u), '[]'),
    'duels', coalesce((select jsonb_agg(to_jsonb(a)) from quiz_attempts a where user_id = u), '[]'),
    'duel_answers', coalesce((select jsonb_agg(to_jsonb(an)) from quiz_answers an join quiz_attempts a on a.id = an.attempt_id where a.user_id = u), '[]'),
    'duel_results', coalesce((select jsonb_agg(to_jsonb(r)) from daily_results r where user_id = u), '[]'),
    'achievements', coalesce((select jsonb_agg(to_jsonb(a)) from user_achievements a where user_id = u), '[]'),
    'challenge_claims', coalesce((select jsonb_agg(to_jsonb(c)) from daily_challenge_claims c where user_id = u), '[]'),
    'friendships', coalesce((select jsonb_agg(to_jsonb(f)) from friendships f where u in (requester_id, addressee_id)), '[]'),
    'punishments_created', coalesce((select jsonb_agg(to_jsonb(p)) from punishments p where created_by = u), '[]'),
    'punishment_cases', coalesce((select jsonb_agg(to_jsonb(c)) from punishment_cases c where u in (loser_id, winner_id)), '[]'),
    'challenges', coalesce((select jsonb_agg(to_jsonb(c)) from challenges c where u in (creator_id, opponent_id)), '[]'),
    'challenge_questions_written', coalesce((select jsonb_agg(to_jsonb(q) || jsonb_build_object('correct_answer', k.correct_answer))
        from challenge_questions q join challenges c on c.id = q.challenge_id join challenge_question_keys k on k.question_id = q.id
        where c.creator_id = u and c.kind = 'custom'), '[]'),
    'challenge_results', coalesce((select jsonb_agg(to_jsonb(p)) from challenge_players p where user_id = u), '[]'),
    'challenge_answers', coalesce((select jsonb_agg(to_jsonb(a)) from challenge_answers a where user_id = u), '[]'),
    'stumps', coalesce((select jsonb_agg(to_jsonb(s)) from stumps s where u in (author_id, victim_id) and settled_at is not null), '[]'),
    'reactions', coalesce((select jsonb_agg(to_jsonb(r)) from word_reactions r where user_id = u), '[]'),
    'hints', coalesce((select jsonb_agg(to_jsonb(h)) from word_hints h where author_id = u), '[]'),
    'hint_votes', coalesce((select jsonb_agg(to_jsonb(v)) from word_hint_votes v where user_id = u), '[]'),
    'reports', coalesce((select jsonb_agg(to_jsonb(r)) from word_reports r where reporter_id = u), '[]'),
    'word_fixes_suggested', coalesce((select jsonb_agg(to_jsonb(f)) from word_fixes f where suggested_by = u), '[]'),
    'streak_freezes', coalesce((select jsonb_agg(to_jsonb(s)) from streak_freezes s where user_id = u), '[]'),
    'team_goals', coalesce((select jsonb_agg(to_jsonb(t)) from team_goal_claims t where user_id = u), '[]'),
    'usage_time', coalesce((select jsonb_agg(to_jsonb(d)) from usage_days d where user_id = u), '[]'),
    'blocked_users', coalesce((select jsonb_agg(to_jsonb(b)) from user_blocks b where blocker_id = u), '[]'),
    'content_reports', coalesce((select jsonb_agg(to_jsonb(r) - 'reporter_id') from content_reports r where reporter_id = u), '[]'),
    'notifications', coalesce((select jsonb_agg(to_jsonb(n)) from notifications n where user_id = u), '[]'));
end $$;

revoke execute on function public._can_resolve_fix(uuid), public.suggest_word_fix(uuid, text, text, text, text, text),
  public.get_word_fixes(), public.resolve_word_fix(uuid, boolean) from public, anon, authenticated;
grant execute on function public.suggest_word_fix(uuid, text, text, text, text, text), public.get_word_fixes(),
  public.resolve_word_fix(uuid, boolean) to authenticated;
