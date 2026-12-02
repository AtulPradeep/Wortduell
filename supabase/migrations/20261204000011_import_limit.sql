-- CSV import counts towards the daily limit (5 words per player and day), so it cannot be used to get around it.
-- Safe to run more than once.
create or replace function public.import_words(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  v_ins int := 0;
  v_skip int := 0;
  v_type text;
  v_goal int;
  v_count int;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if jsonb_array_length(p_rows) > 500 then raise exception 'Max 500 rows per import'; end if;
  -- imported words count towards the daily limit, like words added one by one
  select daily_word_goal into v_goal from app_settings where id;
  insert into daily_contributions (user_id, contribution_date) values (auth.uid(), app_today()) on conflict do nothing;
  select words_added into v_count from daily_contributions where user_id = auth.uid() and contribution_date = app_today() for update;
  if v_count >= v_goal then
    raise exception 'You already added your % words today. Come back tomorrow!', v_goal using errcode = 'P0001';
  end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if v_count + v_ins >= v_goal then v_skip := v_skip + 1; continue; end if;
    begin
      v_type := coalesce(nullif(r->>'word_type',''), 'other');
      if v_type not in ('noun','verb','adjective','adverb','phrase','preposition','pronoun','conjunction','other') then v_type := 'other'; end if;
      insert into vocabulary (german, english, word_type, article, plural, example_de, example_en,
                              category, level, pronunciation, contributed_by, source)
      values (trim(r->>'german'), trim(r->>'english'), v_type,
              case when lower(r->>'article') in ('der','die','das') then lower(r->>'article') end,
              nullif(trim(r->>'plural'),''), nullif(trim(r->>'example_de'),''), nullif(trim(r->>'example_en'),''),
              coalesce(nullif(lower(trim(r->>'category')),''), 'everyday'),
              case when upper(r->>'level') in ('A1','A2','B1','B2','C1','C2') then upper(r->>'level') else 'A1' end,
              nullif(trim(r->>'pronunciation'),''), auth.uid(), 'import')
      on conflict (german_key) do nothing;
      if found then v_ins := v_ins + 1; else v_skip := v_skip + 1; end if;
    exception when others then
      v_skip := v_skip + 1;
    end;
  end loop;
  update daily_contributions set words_added = words_added + v_ins,
         completed_at = case when words_added + v_ins >= v_goal then now() else completed_at end
   where user_id = auth.uid() and contribution_date = app_today();
  update player_stats set words_contributed = words_contributed + v_ins where user_id = auth.uid();
  return jsonb_build_object('inserted', v_ins, 'skipped', v_skip);
end $$;
