-- 1. Typing questions never depend on der/die/das: the answer already ignores a typed article, and now the stored
--    solution drops it too (for words that were saved as e.g. "die Fußball").
-- 2. The admin can edit any word directly.
-- Safe to run more than once.
create or replace function public._typing_key_without_article() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_type text;
begin
  if tg_table_name = 'quiz_question_keys' then
    select qtype into v_type from quiz_questions where id = new.question_id;
  else
    select qtype into v_type from challenge_questions where id = new.question_id;
  end if;
  if v_type = 'typing' then
    new.correct_answer := regexp_replace(new.correct_answer, '^\s*(der|die|das)\s+', '', 'i');
  end if;
  return new;
end $$;
revoke execute on function public._typing_key_without_article() from public, anon, authenticated;

drop trigger if exists typing_key_without_article on public.quiz_question_keys;
create trigger typing_key_without_article before insert or update of correct_answer on public.quiz_question_keys
  for each row execute function public._typing_key_without_article();
drop trigger if exists typing_key_without_article on public.challenge_question_keys;
create trigger typing_key_without_article before insert or update of correct_answer on public.challenge_question_keys
  for each row execute function public._typing_key_without_article();

-- fix questions that already exist (today's duel, running challenges)
update public.quiz_question_keys k set correct_answer = k.correct_answer
  from public.quiz_questions q where q.id = k.question_id and q.qtype = 'typing' and k.correct_answer ~* '^\s*(der|die|das)\s+';
update public.challenge_question_keys k set correct_answer = k.correct_answer
  from public.challenge_questions q where q.id = k.question_id and q.qtype = 'typing' and k.correct_answer ~* '^\s*(der|die|das)\s+';

drop policy if exists "admin updates word" on public.vocabulary;
create policy "admin updates word" on public.vocabulary for update
  using (public.is_admin()) with check (public.is_admin());
