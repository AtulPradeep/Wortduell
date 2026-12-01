-- Articles are optional when adding words (nouns may be saved without der/die/das).
-- The duel only asks article questions for words that have one.
alter table public.vocabulary drop constraint if exists vocabulary_noun_article;

create or replace function public.add_word(
  p_german text, p_english text, p_word_type text, p_article text, p_plural text,
  p_example_de text, p_example_en text, p_category text, p_level text,
  p_pronunciation text default null, p_ai_assisted boolean default false
) returns public.vocabulary
language plpgsql security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_today date := app_today();
  v_goal  int;
  v_count int;
  v_row   vocabulary;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select daily_word_goal into v_goal from app_settings where id;

  insert into daily_contributions (user_id, contribution_date) values (v_uid, v_today)
    on conflict do nothing;
  select words_added into v_count from daily_contributions
    where user_id = v_uid and contribution_date = v_today for update;
  if v_count >= v_goal then
    raise exception 'You already added your % words today. Come back tomorrow!', v_goal using errcode = 'P0001';
  end if;

  if exists (select 1 from vocabulary where german_key = lower(regexp_replace(trim(p_german), '\s+', ' ', 'g'))) then
    raise exception '"%" is already in your shared vocabulary.', trim(p_german) using errcode = '23505';
  end if;

  insert into vocabulary (german, english, word_type, article, plural, example_de, example_en,
                          category, level, pronunciation, contributed_by, source, contribution_date, ai_assisted)
  values (trim(p_german), trim(p_english), coalesce(p_word_type, 'other'),
          case when p_word_type = 'noun' then p_article else null end,
          nullif(trim(p_plural), ''), nullif(trim(p_example_de), ''), nullif(trim(p_example_en), ''),
          coalesce(nullif(trim(lower(p_category)), ''), 'everyday'), coalesce(p_level, 'A1'),
          nullif(trim(p_pronunciation), ''), v_uid, 'daily', v_today, coalesce(p_ai_assisted, false))
  returning * into v_row;

  update daily_contributions
     set words_added = words_added + 1,
         completed_at = case when words_added + 1 >= v_goal then now() else completed_at end
   where user_id = v_uid and contribution_date = v_today;
  update player_stats set words_contributed = words_contributed + 1 where user_id = v_uid;
  insert into activity_log (user_id, kind) values (v_uid, 'word_added');
  perform _award_xp(v_uid, 5, 'word_added', v_row.id::text);

  if v_count + 1 = v_goal then
    perform _award_xp(v_uid, 15, 'daily_words_complete', v_today::text);
    perform _notify(opponent_of(v_uid), 'words_done',
      _display_name(v_uid) || ' added all ' || v_goal || ' words today ✍️',
      'Your turn — check the new words and add yours.', '/vocabulary');
  end if;
  perform _check_achievements(v_uid);
  return v_row;
end $$;
