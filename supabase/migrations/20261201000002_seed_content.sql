-- Seed content: achievements, daily challenges and starter punishments.

insert into public.achievements (key, title, description, icon, xp_reward, sort_order) values
  ('first_words',        'First 5 Words',          'Contribute your first 5 German words.',            '✍️', 25,  1),
  ('first_win',          'First Blood',            'Win your first daily duel.',                       '⚔️', 25,  2),
  ('perfect_quiz',       'Perfect Quiz',           'Answer every duel question correctly.',            '💯', 50,  3),
  ('learning_streak_7',  '7-Day Learning Streak',  'Learn something 7 days in a row.',                 '🔥', 75,  4),
  ('win_streak_5',       'On Fire',                'Reach a 5-day winning streak.',                    '🌋', 75,  5),
  ('comeback',           'Comeback Champion',      'Win a duel after losing 3 or more in a row.',      '🦅', 75,  6),
  ('duel_wins_10',       '10 Daily Duel Wins',     'Win 10 daily duels.',                              '🏆', 100, 7),
  ('word_smith',         'Wortschmied',            'Contribute 50 words.',                             '⚒️', 100, 8),
  ('words_100',          '100 Words Learned',      'Review 100 different words successfully.',         '📚', 150, 9),
  ('grammar_master',     'Grammar Master',         'Answer 100 grammar questions correctly.',          '🧠', 150, 10),
  ('learning_streak_30', '30-Day Learning Challenge','Learn something 30 days in a row.',              '🗓️', 250, 11);

insert into public.daily_challenge_defs (key, title, icon, kind, target, xp_reward, sort_order) values
  ('add_words',  'Add your 5 new words',        '✍️', 'word_added', 5,  15, 1),
  ('review_10',  'Review 10 flashcards',        '🃏', 'review',     10, 20, 2),
  ('grammar_5',  'Get 5 grammar questions right','🧠', 'grammar',    5,  20, 3),
  ('translate_5','Translate 5 sentences',       '🧩', 'sentence',   5,  20, 4),
  ('listen_5',   'Identify 5 words by ear',     '🎧', 'listening',  5,  15, 5),
  ('speak_3',    'Pronounce 3 sentences',       '🎙️', 'speaking',   3,  15, 6),
  ('duel',       'Finish today''s duel',        '⚔️', 'duel',       1,  10, 7);

insert into public.punishments (title, description, emoji) values
  ('Cook dinner',                 'Cook dinner for the winner — their choice of dish.',  '🍝'),
  ('Buy a coffee',                'Buy the winner their favourite coffee.',             '☕'),
  ('Dishes for two days',         'All the dishes, two full days.',                     '🧽'),
  ('30-minute German lesson',     'Give a 30-minute German speaking lesson.',           '🗣️'),
  ('Organise a date night',       'Plan and organise a date night.',                    '🌙'),
  ('Buy a small gift',            'A small surprise gift for the winner.',              '🎁'),
  ('Prepare breakfast',           'Breakfast in bed (or at the table) for the winner.', '🥐');

-- No starter vocabulary: the shared collection only ever contains words the two
-- players add. (Built-in learning words live in the app bundle, src/content/common.)
