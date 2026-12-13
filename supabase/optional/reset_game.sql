-- Full game reset: wipes every score, duel, streak, punishment case, achievement,
-- notification and learning statistic. KEEPS: all users (and their approval status),
-- friendships, preferences,
-- the punishment catalogue, and every word the players added (sample words are removed).
-- Today's daily-word counters are kept so the 5-words-a-day limit stays honest.
begin;
delete from public.vocabulary where source = 'seed' or contributed_by is null;
delete from public.daily_quizzes;          -- cascades questions, keys, attempts, answers, daily results
delete from public.punishment_cases;
delete from public.challenges;             -- cascades questions, keys, players, answers
delete from public.streak_freezes;
delete from public.team_goal_claims;
delete from public.user_achievements;
delete from public.notifications;
delete from public.xp_events;
delete from public.daily_penalty_checks;
update public.app_settings set penalties_from = public.app_today() + 1 where id;   -- no penalties for days before the reset
delete from public.activity_log;
delete from public.daily_challenge_claims;
delete from public.word_of_day;
delete from public.user_word_state;        -- spaced-repetition progress starts fresh
update public.player_stats s set
  xp = 0, wins = 0, losses = 0, draws = 0, current_streak = 0, longest_streak = 0,
  loss_counter = 0, current_loss_run = 0, duels_played = 0, total_quiz_score = 0,
  total_correct = 0, total_answered = 0, perfect_quizzes = 0,
  words_contributed = (select count(*) from public.vocabulary v where v.contributed_by = s.user_id),
  updated_at = now();
commit;
