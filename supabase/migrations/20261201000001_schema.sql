-- =====================================================================
-- Wortduell — core schema, RLS and server-authoritative game logic
-- =====================================================================
-- Principles
--  * Clients never write scores, XP, streaks, wins/losses or quiz keys.
--    All of that happens in SECURITY DEFINER functions below.
--  * Exactly two players. A profile is only created for e-mails listed
--    in app_settings.allowed_emails, and every policy requires is_player().
--  * "Today" is always computed in app_settings.timezone (Europe/Berlin).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Settings (singleton)
-- ---------------------------------------------------------------------
create table public.app_settings (
  id              boolean primary key default true check (id),
  timezone        text    not null default 'Europe/Berlin',
  loss_threshold  int     not null default 5 check (loss_threshold between 1 and 50),
  quiz_length     int     not null default 15 check (quiz_length between 5 and 30),
  daily_word_goal int     not null default 5 check (daily_word_goal between 1 and 20),
  allowed_emails  text[]  not null default '{}',
  updated_at      timestamptz not null default now()
);
insert into public.app_settings (id) values (true);

create or replace function public.app_tz() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select timezone from app_settings where id), 'Europe/Berlin')
$$;

create or replace function public.app_today() returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone public.app_tz())::date
$$;

-- ---------------------------------------------------------------------
-- Profiles & preferences
-- ---------------------------------------------------------------------
create table public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  display_name  text not null check (char_length(display_name) between 1 and 40),
  avatar_emoji  text not null default '🦊',
  avatar_color  text not null default 'violet',
  created_at    timestamptz not null default now()
);

create or replace function public.is_player() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid())
$$;

create or replace function public.opponent_of(p_uid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from profiles where id <> p_uid order by created_at limit 1
$$;

create table public.user_preferences (
  user_id               uuid primary key references public.profiles (id) on delete cascade,
  theme                 text not null default 'system' check (theme in ('system','light','dark')),
  learning_level        text not null default 'A1' check (learning_level in ('A1','A2','B1','B2','C1','C2')),
  german_only           boolean not null default false,
  notifications_enabled boolean not null default false,
  reminder_morning      time default '09:00',
  reminder_afternoon    time default '15:00',
  reminder_evening      time default '20:00',
  updated_at            timestamptz not null default now()
);

create table public.player_stats (
  user_id            uuid primary key references public.profiles (id) on delete cascade,
  xp                 int not null default 0,
  wins               int not null default 0,
  losses             int not null default 0,
  draws              int not null default 0,
  current_streak     int not null default 0,  -- winning streak
  longest_streak     int not null default 0,
  loss_counter       int not null default 0,  -- losses toward punishment; reset ONLY by winner approval
  current_loss_run   int not null default 0,  -- consecutive losses (for "comeback")
  duels_played       int not null default 0,
  total_quiz_score   int not null default 0,
  total_correct      int not null default 0,
  total_answered     int not null default 0,
  perfect_quizzes    int not null default 0,
  words_contributed  int not null default 0,
  updated_at         timestamptz not null default now()
);

-- New auth user -> profile, only for whitelisted e-mails, max two players.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_allowed text[];
begin
  select allowed_emails into v_allowed from app_settings where id;
  if lower(new.email) = any (select lower(unnest(v_allowed)))
     and (select count(*) from profiles) < 2 then
    insert into profiles (id, display_name, avatar_emoji)
    values (
      new.id,
      coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1)),
      coalesce(nullif(new.raw_user_meta_data ->> 'avatar_emoji', ''), '🦊')
    );
    insert into user_preferences (user_id) values (new.id);
    insert into player_stats (user_id) values (new.id);
  end if;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Vocabulary
-- ---------------------------------------------------------------------
create table public.vocabulary (
  id                uuid primary key default gen_random_uuid(),
  german            text not null check (char_length(trim(german)) between 1 and 80),
  english           text not null check (char_length(trim(english)) between 1 and 160),
  word_type         text not null default 'other'
                    check (word_type in ('noun','verb','adjective','adverb','phrase','preposition','pronoun','conjunction','other')),
  article           text check (article in ('der','die','das')),
  plural            text check (char_length(plural) <= 80),
  example_de        text check (char_length(example_de) <= 300),
  example_en        text check (char_length(example_en) <= 300),
  category          text not null default 'everyday' check (char_length(category) <= 40),
  level             text not null default 'A1' check (level in ('A1','A2','B1','B2','C1','C2')),
  pronunciation     text check (char_length(pronunciation) <= 80),
  audio_url         text check (char_length(audio_url) <= 500),
  contributed_by    uuid references public.profiles (id) on delete set null,
  source            text not null default 'daily' check (source in ('daily','import','seed')),
  contribution_date date,
  ai_assisted       boolean not null default false,
  german_key        text generated always as (lower(regexp_replace(trim(german), '\s+', ' ', 'g'))) stored,
  created_at        timestamptz not null default now(),
  constraint vocabulary_noun_article check (word_type <> 'noun' or article is not null or source = 'import'),
  constraint vocabulary_unique_word unique (german_key)
);
create index vocabulary_contributor_idx on public.vocabulary (contributed_by, contribution_date);
create index vocabulary_created_idx on public.vocabulary (created_at desc);

-- Counter of words added per user per day (never decremented, so deleting
-- and re-adding cannot farm XP or exceed the daily goal).
create table public.daily_contributions (
  user_id           uuid not null references public.profiles (id) on delete cascade,
  contribution_date date not null,
  words_added       int  not null default 0,
  completed_at      timestamptz,
  primary key (user_id, contribution_date)
);

-- Per-user learning state for each word (spaced repetition, favourites, notes)
create table public.user_word_state (
  user_id          uuid not null references public.profiles (id) on delete cascade,
  vocab_id         uuid not null references public.vocabulary (id) on delete cascade,
  ease             real not null default 2.5,
  interval_days    int  not null default 0,
  repetitions      int  not null default 0,
  due_date         date not null default public.app_today(),
  lapses           int  not null default 0,
  reviews          int  not null default 0,
  correct          int  not null default 0,
  quiz_wrong       int  not null default 0,
  last_reviewed_at timestamptz,
  is_favourite     boolean not null default false,
  is_difficult     boolean not null default false,
  note             text check (char_length(note) <= 1000),
  primary key (user_id, vocab_id)
);
create index user_word_state_due_idx on public.user_word_state (user_id, due_date);

-- ---------------------------------------------------------------------
-- XP ledger & activity log
-- ---------------------------------------------------------------------
create table public.xp_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  amount     int  not null,
  reason     text not null,
  ref        text,
  event_date date not null default public.app_today(),
  created_at timestamptz not null default now()
);
create index xp_events_user_date_idx on public.xp_events (user_id, event_date);

create table public.activity_log (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles (id) on delete cascade,
  kind          text not null check (kind in ('review','grammar','sentence','listening','speaking','word_added','duel')),
  correct       boolean,
  activity_date date not null default public.app_today(),
  created_at    timestamptz not null default now()
);
create index activity_log_user_date_idx on public.activity_log (user_id, activity_date, kind);

-- ---------------------------------------------------------------------
-- Daily duel
-- ---------------------------------------------------------------------
create table public.daily_quizzes (
  id             uuid primary key default gen_random_uuid(),
  quiz_date      date not null unique,
  status         text not null default 'open' check (status in ('open','settled')),
  winner_id      uuid references public.profiles (id) on delete set null,
  is_draw        boolean not null default false,
  result_reason  text check (result_reason in ('score','time','draw','forfeit','void')),
  settled_at     timestamptz,
  created_at     timestamptz not null default now()
);

create table public.quiz_questions (
  id        uuid primary key default gen_random_uuid(),
  quiz_id   uuid not null references public.daily_quizzes (id) on delete cascade,
  position  int  not null,
  qtype     text not null check (qtype in ('de_en','en_de','article','fill_blank','listening','sentence_order','typing')),
  payload   jsonb not null,   -- what the client may see (never the answer)
  vocab_id  uuid references public.vocabulary (id) on delete set null,
  unique (quiz_id, position)
);

-- Answer keys: RLS enabled with NO policies => invisible to clients.
create table public.quiz_question_keys (
  question_id    uuid primary key references public.quiz_questions (id) on delete cascade,
  correct_answer text not null,
  explanation    text
);

create table public.quiz_attempts (
  id                uuid primary key default gen_random_uuid(),
  quiz_id           uuid not null references public.daily_quizzes (id) on delete cascade,
  user_id           uuid not null references public.profiles (id) on delete cascade,
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  current_position  int not null default 0,
  current_served_at timestamptz,
  score             int not null default 0,
  correct_count     int not null default 0,
  speed_bonus_total int not null default 0,
  perfect_bonus     int not null default 0,
  duration_ms       bigint not null default 0,
  unique (quiz_id, user_id)
);

create table public.quiz_answers (
  id           bigint generated always as identity primary key,
  attempt_id   uuid not null references public.quiz_attempts (id) on delete cascade,
  question_id  uuid not null references public.quiz_questions (id) on delete cascade,
  position     int not null,
  given_answer text,
  is_correct   boolean not null,
  points       int not null default 0,
  speed_bonus  int not null default 0,
  time_ms      int not null,
  answered_at  timestamptz not null default now(),
  unique (attempt_id, position)
);

-- ---------------------------------------------------------------------
-- Punishments
-- ---------------------------------------------------------------------
create table public.punishments (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(trim(title)) between 2 and 120),
  description text check (char_length(description) <= 500),
  emoji       text not null default '🎯',
  created_by  uuid references public.profiles (id) on delete set null,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.punishment_cases (
  id                uuid primary key default gen_random_uuid(),
  loser_id          uuid not null references public.profiles (id) on delete cascade,
  winner_id         uuid not null references public.profiles (id) on delete cascade,
  status            text not null default 'awaiting_choice'
                    check (status in ('awaiting_choice','assigned','acknowledged','done_claimed','approved','cancelled')),
  punishment_id     uuid references public.punishments (id) on delete set null,
  punishment_title  text,
  punishment_emoji  text,
  losses_at_trigger int not null,
  triggered_at      timestamptz not null default now(),
  chosen_at         timestamptz,
  acknowledged_at   timestamptz,
  done_at           timestamptz,
  approved_at       timestamptz,
  counter_reset     boolean not null default false,
  counter_reset_at  timestamptz
);
create unique index punishment_cases_one_open_per_loser
  on public.punishment_cases (loser_id) where status not in ('approved','cancelled');

-- ---------------------------------------------------------------------
-- Achievements, notifications, challenges, word of the day
-- ---------------------------------------------------------------------
create table public.achievements (
  key         text primary key,
  title       text not null,
  description text not null,
  icon        text not null,
  xp_reward   int  not null default 50,
  sort_order  int  not null default 0
);

create table public.user_achievements (
  user_id     uuid not null references public.profiles (id) on delete cascade,
  key         text not null references public.achievements (key) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, key)
);

create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  kind       text not null,
  title      text not null,
  body       text,
  link       text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create table public.daily_challenge_defs (
  key        text primary key,
  title      text not null,
  icon       text not null,
  kind       text not null,   -- activity_log.kind or 'word_added'/'duel'
  target     int  not null,
  xp_reward  int  not null,
  sort_order int  not null default 0
);

create table public.daily_challenge_claims (
  user_id        uuid not null references public.profiles (id) on delete cascade,
  challenge_date date not null,
  key            text not null references public.daily_challenge_defs (key) on delete cascade,
  claimed_at     timestamptz not null default now(),
  primary key (user_id, challenge_date, key)
);

create table public.word_of_day (
  day      date primary key,
  vocab_id uuid references public.vocabulary (id) on delete set null
);

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table public.app_settings           enable row level security;
alter table public.profiles               enable row level security;
alter table public.user_preferences       enable row level security;
alter table public.player_stats           enable row level security;
alter table public.vocabulary             enable row level security;
alter table public.daily_contributions    enable row level security;
alter table public.user_word_state        enable row level security;
alter table public.xp_events              enable row level security;
alter table public.activity_log           enable row level security;
alter table public.daily_quizzes          enable row level security;
alter table public.quiz_questions         enable row level security;
alter table public.quiz_question_keys     enable row level security;
alter table public.quiz_attempts          enable row level security;
alter table public.quiz_answers           enable row level security;
alter table public.punishments            enable row level security;
alter table public.punishment_cases       enable row level security;
alter table public.achievements           enable row level security;
alter table public.user_achievements      enable row level security;
alter table public.notifications          enable row level security;
alter table public.daily_challenge_defs   enable row level security;
alter table public.daily_challenge_claims enable row level security;
alter table public.word_of_day            enable row level security;

-- Nothing for anonymous users, ever.
revoke all on all tables in schema public from anon;
revoke all on public.quiz_question_keys from authenticated;

-- Helper: has the current user finished this quiz?
create or replace function public.has_finished_quiz(p_quiz uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from quiz_attempts
                 where quiz_id = p_quiz and user_id = auth.uid() and finished_at is not null)
$$;

create or replace function public.quiz_is_settled(p_quiz uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from daily_quizzes where id = p_quiz and status = 'settled')
$$;

-- Shared read access (both players see each other's progress)
create policy "players read settings"       on public.app_settings         for select using (public.is_player());
create policy "players read profiles"       on public.profiles             for select using (public.is_player());
create policy "players read stats"          on public.player_stats         for select using (public.is_player());
create policy "players read vocabulary"     on public.vocabulary           for select using (public.is_player());
create policy "players read contributions"  on public.daily_contributions  for select using (public.is_player());
create policy "players read xp"             on public.xp_events            for select using (public.is_player());
create policy "players read activity"       on public.activity_log         for select using (public.is_player());
create policy "players read quizzes"        on public.daily_quizzes        for select using (public.is_player());
create policy "players read punishments"    on public.punishments          for select using (public.is_player());
create policy "players read cases"          on public.punishment_cases     for select using (public.is_player());
create policy "players read achievements"   on public.achievements         for select using (public.is_player());
create policy "players read unlocked"       on public.user_achievements    for select using (public.is_player());
create policy "players read challenge defs" on public.daily_challenge_defs for select using (public.is_player());
create policy "players read claims"         on public.daily_challenge_claims for select using (public.is_player());
create policy "players read wotd"           on public.word_of_day          for select using (public.is_player());

-- Questions (no answers in payload) are visible once a player has started
-- their attempt, or after settlement (history).
create policy "players read questions" on public.quiz_questions for select using (
  public.is_player() and (
    public.quiz_is_settled(quiz_id)
    or exists (select 1 from quiz_attempts a where a.quiz_id = quiz_questions.quiz_id and a.user_id = auth.uid())
  )
);

-- Attempts: own always; opponent's only after you finished or the duel settled.
create policy "read attempts" on public.quiz_attempts for select using (
  public.is_player() and (user_id = auth.uid() or public.has_finished_quiz(quiz_id) or public.quiz_is_settled(quiz_id))
);

create policy "read answers" on public.quiz_answers for select using (
  public.is_player() and exists (
    select 1 from quiz_attempts a where a.id = quiz_answers.attempt_id
      and (a.user_id = auth.uid() or public.quiz_is_settled(a.quiz_id))
  )
);

-- Own-only rows
create policy "own preferences read"   on public.user_preferences for select using (user_id = auth.uid());
create policy "own preferences update" on public.user_preferences for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own word state read"    on public.user_word_state  for select using (user_id = auth.uid());
create policy "own word state update"  on public.user_word_state  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own notifications read" on public.notifications    for select using (user_id = auth.uid());
create policy "own notifications update" on public.notifications  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own profile update"     on public.profiles         for update using (id = auth.uid()) with check (id = auth.uid());

-- Vocabulary edits by the contributor (insert goes through add_word RPC)
create policy "contributor updates word" on public.vocabulary for update
  using (public.is_player() and contributed_by = auth.uid())
  with check (contributed_by = auth.uid());
create policy "contributor deletes word" on public.vocabulary for delete
  using (public.is_player() and contributed_by = auth.uid());

-- Punishment catalogue: both can add; creator can edit/archive
create policy "players add punishments" on public.punishments for insert
  with check (public.is_player() and created_by = auth.uid());
create policy "creator edits punishment" on public.punishments for update
  using (public.is_player() and created_by = auth.uid()) with check (created_by = auth.uid());

-- Server-owned tables: no direct writes at all (defense in depth on top of RLS)
revoke insert, update, delete, truncate on
  public.app_settings, public.player_stats, public.daily_contributions, public.xp_events,
  public.activity_log, public.daily_quizzes, public.quiz_questions, public.quiz_attempts,
  public.quiz_answers, public.punishment_cases, public.achievements, public.user_achievements,
  public.daily_challenge_defs, public.daily_challenge_claims, public.word_of_day
from authenticated;
revoke insert, delete, truncate on public.profiles, public.user_preferences, public.user_word_state,
  public.notifications from authenticated;
revoke insert, truncate on public.vocabulary from authenticated;
revoke delete, truncate on public.punishments from authenticated;

-- Column-level write grants (RLS decides rows, grants decide columns)
revoke update on public.profiles, public.user_preferences, public.user_word_state,
                 public.notifications, public.vocabulary, public.punishments from authenticated;
revoke insert on public.punishments from authenticated;
grant update (display_name, avatar_emoji, avatar_color) on public.profiles to authenticated;
grant update (theme, learning_level, german_only, notifications_enabled,
              reminder_morning, reminder_afternoon, reminder_evening, updated_at)
  on public.user_preferences to authenticated;
grant update (is_favourite, is_difficult, note) on public.user_word_state to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant update (german, english, word_type, article, plural, example_de, example_en,
              category, level, pronunciation, audio_url) on public.vocabulary to authenticated;
grant insert (title, description, emoji, created_by) on public.punishments to authenticated;
grant update (title, description, emoji, is_active) on public.punishments to authenticated;

-- =====================================================================
-- Internal helpers (NOT callable by clients)
-- =====================================================================
create or replace function public.norm_answer(p text) returns text
language sql immutable as $$
  select trim(regexp_replace(
           regexp_replace(
             replace(replace(replace(replace(lower(coalesce(p, '')), 'ä', 'ae'), 'ö', 'oe'), 'ü', 'ue'), 'ß', 'ss'),
             '[[:punct:]]', '', 'g'),
           '\s+', ' ', 'g'))
$$;

create or replace function public._notify(p_user uuid, p_kind text, p_title text, p_body text, p_link text default null)
returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, kind, title, body, link) values (p_user, p_kind, p_title, p_body, p_link);
$$;

create or replace function public._award_xp(p_user uuid, p_amount int, p_reason text, p_ref text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_amount = 0 then return; end if;
  insert into xp_events (user_id, amount, reason, ref) values (p_user, p_amount, p_reason, p_ref);
  update player_stats set xp = greatest(0, xp + p_amount), updated_at = now() where user_id = p_user;
end $$;

create or replace function public._display_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select display_name from profiles where id = p_user
$$;

-- Consecutive days (ending today or yesterday) with any learning activity
create or replace function public.learning_streak(p_user uuid) returns int
language plpgsql stable security definer set search_path = public as $$
declare
  v_day date := app_today();
  v_count int := 0;
begin
  if not exists (select 1 from activity_log where user_id = p_user and activity_date = v_day) then
    v_day := v_day - 1;
  end if;
  while exists (select 1 from activity_log where user_id = p_user and activity_date = v_day) loop
    v_count := v_count + 1;
    v_day := v_day - 1;
  end loop;
  return v_count;
end $$;

create or replace function public._unlock(p_user uuid, p_key text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_ach achievements;
begin
  insert into user_achievements (user_id, key) values (p_user, p_key) on conflict do nothing;
  if found then
    select * into v_ach from achievements where key = p_key;
    perform _award_xp(p_user, v_ach.xp_reward, 'achievement', p_key);
    perform _notify(p_user, 'achievement', v_ach.icon || ' Achievement unlocked: ' || v_ach.title, v_ach.description, '/profile');
  end if;
end $$;

create or replace function public._check_achievements(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  s player_stats;
  v_learned int;
  v_grammar int;
  v_streak int;
begin
  select * into s from player_stats where user_id = p_user;
  if s is null then return; end if;
  select count(*) into v_learned from user_word_state where user_id = p_user and repetitions >= 1;
  select count(*) into v_grammar from activity_log where user_id = p_user and kind = 'grammar' and correct;
  v_streak := learning_streak(p_user);

  if s.words_contributed >= 5   then perform _unlock(p_user, 'first_words'); end if;
  if s.words_contributed >= 50  then perform _unlock(p_user, 'word_smith'); end if;
  if s.wins >= 1                then perform _unlock(p_user, 'first_win'); end if;
  if s.wins >= 10               then perform _unlock(p_user, 'duel_wins_10'); end if;
  if s.longest_streak >= 5      then perform _unlock(p_user, 'win_streak_5'); end if;
  if s.perfect_quizzes >= 1     then perform _unlock(p_user, 'perfect_quiz'); end if;
  if v_learned >= 100           then perform _unlock(p_user, 'words_100'); end if;
  if v_grammar >= 100           then perform _unlock(p_user, 'grammar_master'); end if;
  if v_streak >= 7              then perform _unlock(p_user, 'learning_streak_7'); end if;
  if v_streak >= 30             then perform _unlock(p_user, 'learning_streak_30'); end if;
end $$;

-- =====================================================================
-- Vocabulary RPCs
-- =====================================================================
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

  if p_word_type = 'noun' and p_article is null then
    raise exception 'Nouns need an article (der, die or das).' using errcode = 'P0001';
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

-- Bulk CSV import: shared collection, does not count toward daily goal / XP.
create or replace function public.import_words(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
  v_ins int := 0;
  v_skip int := 0;
  v_type text;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if jsonb_array_length(p_rows) > 500 then raise exception 'Max 500 rows per import'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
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
  return jsonb_build_object('inserted', v_ins, 'skipped', v_skip);
end $$;

-- =====================================================================
-- Spaced repetition (SM-2 variant). grade: 0 again, 1 hard, 2 good, 3 easy
-- =====================================================================
create or replace function public.record_review(p_vocab uuid, p_grade int) returns public.user_word_state
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  s user_word_state;
  v_today date := app_today();
  v_xp_today int;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_grade not between 0 and 3 then raise exception 'invalid grade'; end if;

  insert into user_word_state (user_id, vocab_id) values (v_uid, p_vocab) on conflict do nothing;
  select * into s from user_word_state where user_id = v_uid and vocab_id = p_vocab for update;

  s.reviews := s.reviews + 1;
  if p_grade = 0 then
    s.lapses := s.lapses + 1;
    s.repetitions := 0;
    s.interval_days := 0;
    s.ease := greatest(1.3, s.ease - 0.2);
    s.due_date := v_today;               -- comes back in this session/today
  else
    s.correct := s.correct + 1;
    s.repetitions := s.repetitions + 1;
    s.ease := greatest(1.3, s.ease + case p_grade when 1 then -0.15 when 2 then 0 else 0.15 end);
    s.interval_days := case
      when s.repetitions = 1 then case p_grade when 3 then 3 else 1 end
      when s.repetitions = 2 then case p_grade when 1 then 3 when 2 then 6 else 8 end
      else greatest(1, round(s.interval_days * s.ease * case p_grade when 1 then 0.6 when 3 then 1.3 else 1 end))::int
    end;
    s.due_date := v_today + s.interval_days;
  end if;
  s.last_reviewed_at := now();

  update user_word_state set
    ease = s.ease, interval_days = s.interval_days, repetitions = s.repetitions, due_date = s.due_date,
    lapses = s.lapses, reviews = s.reviews, correct = s.correct, last_reviewed_at = s.last_reviewed_at,
    is_difficult = case when s.lapses >= 3 then true else is_difficult end
  where user_id = v_uid and vocab_id = p_vocab;

  insert into activity_log (user_id, kind, correct) values (v_uid, 'review', p_grade > 0);
  select coalesce(sum(amount), 0) into v_xp_today from xp_events
    where user_id = v_uid and event_date = v_today and reason = 'review';
  if v_xp_today < 50 then perform _award_xp(v_uid, 1, 'review'); end if;

  select * into s from user_word_state where user_id = v_uid and vocab_id = p_vocab;
  return s;
end $$;

-- Creates the caller's state row for a word (so favourites/notes can be set before any review)
create or replace function public.ensure_word_state(p_vocab uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  insert into user_word_state (user_id, vocab_id) values (auth.uid(), p_vocab) on conflict do nothing;
end $$;

-- Flashcard deck: due words first, then new words, filtered by level.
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
  where case p_scope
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

-- =====================================================================
-- Activity logging for grammar / sentence / listening / speaking
-- =====================================================================
create or replace function public.log_activity(p_kind text, p_correct boolean) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
  v_xp int;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_kind not in ('grammar','sentence','listening','speaking') then raise exception 'invalid kind'; end if;
  select count(*) into v_count from activity_log
    where user_id = v_uid and activity_date = app_today() and kind = p_kind;
  if v_count >= 200 then return 0; end if;   -- anti-spam cap
  insert into activity_log (user_id, kind, correct) values (v_uid, p_kind, p_correct);
  select coalesce(sum(amount), 0) into v_xp from xp_events
    where user_id = v_uid and event_date = app_today() and reason = 'practice_' || p_kind;
  if p_correct and v_xp < 40 then
    perform _award_xp(v_uid, 2, 'practice_' || p_kind);
    return 2;
  end if;
  return 0;
end $$;

-- =====================================================================
-- Daily duel: generation
-- =====================================================================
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
        from vocabulary where id <> p_exclude) c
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
    from vocabulary v) t;

  if coalesce(array_length(v_pool, 1), 0) < 6 then
    raise exception 'Not enough vocabulary to build a duel (need at least 6 words).';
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

-- Returns today's quiz id, generating it exactly once (advisory lock + unique date).
create or replace function public._ensure_today_quiz() returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_today date := app_today();
  v_id uuid;
begin
  select id into v_id from daily_quizzes where quiz_date = v_today;
  if v_id is not null then return v_id; end if;
  perform pg_advisory_xact_lock(hashtext('wortduell-quiz-' || v_today::text));
  select id into v_id from daily_quizzes where quiz_date = v_today;
  if v_id is not null then return v_id; end if;
  insert into daily_quizzes (quiz_date) values (v_today) returning id into v_id;
  perform _generate_quiz(v_id);
  return v_id;
end $$;

-- =====================================================================
-- Daily duel: settlement
-- =====================================================================
create or replace function public._settle_quiz(p_quiz uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  q daily_quizzes;
  p1 uuid; p2 uuid;
  a1 quiz_attempts; a2 quiz_attempts;
  f1 boolean; f2 boolean;
  v_winner uuid; v_loser uuid;
  v_reason text;
  v_threshold int;
  v_loss_counter int;
  v_prev_loss_run int;
begin
  select * into q from daily_quizzes where id = p_quiz for update;
  if q is null or q.status = 'settled' then return; end if;

  select id into p1 from profiles order by created_at limit 1;
  select id into p2 from profiles order by created_at offset 1 limit 1;
  if p2 is null then return; end if;

  select * into a1 from quiz_attempts where quiz_id = p_quiz and user_id = p1;
  select * into a2 from quiz_attempts where quiz_id = p_quiz and user_id = p2;
  f1 := a1.finished_at is not null;
  f2 := a2.finished_at is not null;

  if f1 and f2 then
    if a1.score <> a2.score then
      v_reason := 'score';
      v_winner := case when a1.score > a2.score then p1 else p2 end;
    elsif a1.duration_ms <> a2.duration_ms then
      v_reason := 'time';
      v_winner := case when a1.duration_ms < a2.duration_ms then p1 else p2 end;
    else
      v_reason := 'draw';
    end if;
  elsif q.quiz_date < app_today() then          -- deadline (midnight Berlin) has passed
    if f1 or f2 then
      v_reason := 'forfeit';
      v_winner := case when f1 then p1 else p2 end;
    else
      v_reason := 'void';
    end if;
  else
    return;                                     -- still pending
  end if;

  update daily_quizzes set status = 'settled', settled_at = now(), result_reason = v_reason,
         winner_id = v_winner, is_draw = (v_reason = 'draw')
   where id = p_quiz;

  if v_reason = 'void' then return; end if;

  if v_reason = 'draw' then
    update player_stats set draws = draws + 1, current_loss_run = 0, updated_at = now() where user_id in (p1, p2);
    perform _notify(p1, 'duel_result', '🤝 It''s a draw!', 'Same score, same time. Streaks stay as they are.', '/duel');
    perform _notify(p2, 'duel_result', '🤝 It''s a draw!', 'Same score, same time. Streaks stay as they are.', '/duel');
    return;
  end if;

  v_loser := case when v_winner = p1 then p2 else p1 end;
  select current_loss_run into v_prev_loss_run from player_stats where user_id = v_winner;

  update player_stats set wins = wins + 1, current_streak = current_streak + 1,
         longest_streak = greatest(longest_streak, current_streak + 1), current_loss_run = 0, updated_at = now()
   where user_id = v_winner;
  update player_stats set losses = losses + 1, current_streak = 0, loss_counter = loss_counter + 1,
         current_loss_run = current_loss_run + 1, updated_at = now()
   where user_id = v_loser
   returning loss_counter into v_loss_counter;

  perform _award_xp(v_winner, 20, 'duel_win', q.quiz_date::text);
  perform _notify(v_winner, 'duel_result', '🏆 You won today''s duel!',
    case v_reason when 'time' then 'Same score — you were faster.' when 'forfeit' then _display_name(v_loser) || ' didn''t play in time.' else 'Great job. Your streak grows!' end, '/duel');
  perform _notify(v_loser, 'duel_result', '😤 ' || _display_name(v_winner) || ' won today''s duel',
    'Your winning streak was reset. Revenge tomorrow!', '/duel');

  if v_prev_loss_run >= 3 then perform _unlock(v_winner, 'comeback'); end if;

  -- Punishment unlock (never resets anything automatically)
  select loss_threshold into v_threshold from app_settings where id;
  if v_loss_counter >= v_threshold
     and not exists (select 1 from punishment_cases where loser_id = v_loser and status not in ('approved','cancelled')) then
    insert into punishment_cases (loser_id, winner_id, losses_at_trigger) values (v_loser, v_winner, v_loss_counter);
    perform _notify(v_winner, 'punishment', '⚖️ Punishment unlocked!',
      _display_name(v_loser) || ' reached ' || v_loss_counter || ' losses. Choose their punishment.', '/punishments');
    perform _notify(v_loser, 'punishment', '😬 Uh oh — ' || v_loss_counter || ' losses',
      _display_name(v_winner) || ' is choosing your punishment…', '/punishments');
  end if;

  perform _check_achievements(p1);
  perform _check_achievements(p2);
end $$;

-- Settle every past duel that is still open (idempotent; called on app load and by cron).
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
  return n;
end $$;

-- =====================================================================
-- Daily duel: playing
-- =====================================================================
create or replace function public._current_question(p_attempt quiz_attempts) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  qq quiz_questions;
begin
  select * into qq from quiz_questions where quiz_id = p_attempt.quiz_id and position = p_attempt.current_position;
  if qq is null then return null; end if;
  -- the speed clock starts the first time a question is served
  if p_attempt.current_served_at is null then
    update quiz_attempts set current_served_at = now() where id = p_attempt.id;
  end if;
  return jsonb_build_object('id', qq.id, 'position', qq.position, 'qtype', qq.qtype, 'payload', qq.payload);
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

create or replace function public.start_duel() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_quiz uuid;
  a quiz_attempts;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  v_quiz := _ensure_today_quiz();
  insert into quiz_attempts (quiz_id, user_id) values (v_quiz, v_uid) on conflict do nothing;
  if found then
    perform _notify(opponent_of(v_uid), 'duel_started', '⚔️ ' || _display_name(v_uid) || ' started today''s duel', 'Don''t fall behind!', '/duel');
  end if;
  select * into a from quiz_attempts where quiz_id = v_quiz and user_id = v_uid;
  if a.finished_at is not null then
    return jsonb_build_object('finished', true, 'question', null);
  end if;
  return jsonb_build_object('finished', false, 'position', a.current_position,
    'total', (select count(*) from quiz_questions where quiz_id = v_quiz),
    'score', a.score, 'question', _current_question(a));
end $$;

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
    perform _notify(opponent_of(v_uid), 'duel_finished',
      '🏁 ' || _display_name(v_uid) || ' finished today''s duel',
      'Your turn! Can you beat their score?', '/duel');
    perform _settle_quiz(v_quiz);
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

-- Review of a finished duel (own answers with keys; opponent's only once settled)
create or replace function public.get_duel_review(p_quiz uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if not (has_finished_quiz(p_quiz) or quiz_is_settled(p_quiz)) then
    raise exception 'Finish the duel first.' using errcode = 'P0001';
  end if;
  return (
    select jsonb_agg(jsonb_build_object(
      'position', qq.position, 'qtype', qq.qtype, 'payload', qq.payload,
      'correct_answer', k.correct_answer, 'explanation', k.explanation,
      'answers', (select jsonb_object_agg(at.user_id, jsonb_build_object(
                    'given', an.given_answer, 'correct', an.is_correct,
                    'points', an.points + an.speed_bonus, 'time_ms', an.time_ms))
                  from quiz_answers an join quiz_attempts at on at.id = an.attempt_id
                  where an.question_id = qq.id and (at.user_id = v_uid or quiz_is_settled(p_quiz)))
    ) order by qq.position)
    from quiz_questions qq join quiz_question_keys k on k.question_id = qq.id
    where qq.quiz_id = p_quiz);
end $$;

create or replace function public.get_match_history(p_limit int default 30) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t) order by t.quiz_date desc) from (
      select q.id, q.quiz_date, q.status, q.winner_id, q.is_draw, q.result_reason,
        (select jsonb_object_agg(a.user_id, jsonb_build_object('score', a.score, 'correct', a.correct_count,
                 'duration_ms', a.duration_ms, 'finished', a.finished_at is not null))
           from quiz_attempts a where a.quiz_id = q.id
            and (q.status = 'settled' or a.user_id = auth.uid())) as attempts
      from daily_quizzes q
      where q.quiz_date < app_today() or q.status = 'settled'
      order by q.quiz_date desc limit least(p_limit, 365)) t), '[]'::jsonb);
end $$;

-- =====================================================================
-- Punishment workflow
-- =====================================================================
create or replace function public.choose_punishment(p_case uuid, p_punishment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  c punishment_cases;
  p punishments;
begin
  select * into c from punishment_cases where id = p_case for update;
  if c is null or c.winner_id <> auth.uid() then raise exception 'Only the winner can choose the punishment.' using errcode = '42501'; end if;
  if c.status <> 'awaiting_choice' then raise exception 'A punishment was already chosen.' using errcode = 'P0001'; end if;
  select * into p from punishments where id = p_punishment and is_active;
  if p is null then raise exception 'Punishment not available.' using errcode = 'P0001'; end if;
  update punishment_cases set status = 'assigned', punishment_id = p.id, punishment_title = p.title,
         punishment_emoji = p.emoji, chosen_at = now() where id = p_case;
  perform _notify(c.loser_id, 'punishment', p.emoji || ' Your punishment: ' || p.title,
    _display_name(c.winner_id) || ' has spoken. Tap to acknowledge.', '/punishments');
end $$;

create or replace function public.acknowledge_punishment(p_case uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c punishment_cases;
begin
  select * into c from punishment_cases where id = p_case for update;
  if c is null or c.loser_id <> auth.uid() then raise exception 'Only the loser can acknowledge.' using errcode = '42501'; end if;
  if c.status <> 'assigned' then raise exception 'Nothing to acknowledge.' using errcode = 'P0001'; end if;
  update punishment_cases set status = 'acknowledged', acknowledged_at = now() where id = p_case;
  perform _notify(c.winner_id, 'punishment', '🫡 ' || _display_name(c.loser_id) || ' accepted the punishment', c.punishment_title, '/punishments');
end $$;

create or replace function public.mark_punishment_done(p_case uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c punishment_cases;
begin
  select * into c from punishment_cases where id = p_case for update;
  if c is null or c.loser_id <> auth.uid() then raise exception 'Only the loser can mark it done.' using errcode = '42501'; end if;
  if c.status <> 'acknowledged' then raise exception 'Acknowledge the punishment first.' using errcode = 'P0001'; end if;
  update punishment_cases set status = 'done_claimed', done_at = now() where id = p_case;
  perform _notify(c.winner_id, 'punishment', '✅ ' || _display_name(c.loser_id) || ' says the punishment is done',
    'Approve it if you are satisfied.', '/punishments');
end $$;

create or replace function public.approve_punishment(p_case uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c punishment_cases;
begin
  select * into c from punishment_cases where id = p_case for update;
  if c is null or c.winner_id <> auth.uid() then raise exception 'Only the winner can approve.' using errcode = '42501'; end if;
  if c.status <> 'done_claimed' then raise exception 'The punishment has not been marked as done.' using errcode = 'P0001'; end if;
  update punishment_cases set status = 'approved', approved_at = now() where id = p_case;
  perform _notify(c.loser_id, 'punishment', '🎉 Punishment approved', 'You are free… for now.', '/punishments');
end $$;

-- Explicit, winner-confirmed reset of the loser's loss streak. Never automatic.
create or replace function public.reset_loss_streak(p_case uuid) returns void
language plpgsql security definer set search_path = public as $$
declare c punishment_cases;
begin
  select * into c from punishment_cases where id = p_case for update;
  if c is null or c.winner_id <> auth.uid() then raise exception 'Only the winner can reset the loss streak.' using errcode = '42501'; end if;
  if c.status <> 'approved' then raise exception 'Approve the completed punishment first.' using errcode = 'P0001'; end if;
  if c.counter_reset then raise exception 'Already reset.' using errcode = 'P0001'; end if;
  update player_stats set loss_counter = 0, updated_at = now() where user_id = c.loser_id;
  update punishment_cases set counter_reset = true, counter_reset_at = now() where id = p_case;
  perform _notify(c.loser_id, 'punishment', '🧼 Clean slate', _display_name(c.winner_id) || ' reset your loss streak to 0.', '/punishments');
end $$;

create or replace function public.update_game_settings(p_loss_threshold int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  if p_loss_threshold not between 1 and 50 then raise exception 'Threshold must be between 1 and 50.'; end if;
  update app_settings set loss_threshold = p_loss_threshold, updated_at = now() where id;
  perform _notify(opponent_of(auth.uid()), 'settings', '⚙️ Rules changed',
    _display_name(auth.uid()) || ' set the punishment threshold to ' || p_loss_threshold || ' losses.', '/punishments');
end $$;

-- =====================================================================
-- Daily challenges, word of the day, dashboard, stats
-- =====================================================================
create or replace function public.get_daily_challenges() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := app_today();
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return (select jsonb_agg(jsonb_build_object(
      'key', d.key, 'title', d.title, 'icon', d.icon, 'target', d.target, 'xp_reward', d.xp_reward,
      'progress', least(d.target, case d.kind
          when 'word_added' then coalesce((select words_added from daily_contributions where user_id = v_uid and contribution_date = v_today), 0)
          else (select count(*) from activity_log where user_id = v_uid and activity_date = v_today and kind = d.kind
                  and (d.kind in ('review','duel','word_added') or correct))::int
        end),
      'claimed', exists (select 1 from daily_challenge_claims c where c.user_id = v_uid and c.challenge_date = v_today and c.key = d.key)
    ) order by d.sort_order) from daily_challenge_defs d);
end $$;

create or replace function public.claim_daily_challenge(p_key text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_ch jsonb;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select x into v_ch from jsonb_array_elements(get_daily_challenges()) x where x->>'key' = p_key;
  if v_ch is null then raise exception 'Unknown challenge'; end if;
  if (v_ch->>'claimed')::boolean then raise exception 'Already claimed today.' using errcode = 'P0001'; end if;
  if (v_ch->>'progress')::int < (v_ch->>'target')::int then raise exception 'Challenge not complete yet.' using errcode = 'P0001'; end if;
  insert into daily_challenge_claims (user_id, challenge_date, key) values (v_uid, app_today(), p_key);
  perform _award_xp(v_uid, (v_ch->>'xp_reward')::int, 'challenge', p_key);
  perform _check_achievements(v_uid);
  return (v_ch->>'xp_reward')::int;
end $$;

create or replace function public.get_word_of_the_day() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_today date := app_today();
  v_id uuid;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  select vocab_id into v_id from word_of_day where day = v_today;
  if v_id is null then
    -- prefer words never used as word of the day, deterministic per day
    select v.id into v_id from vocabulary v
      where not exists (select 1 from word_of_day w where w.vocab_id = v.id)
      order by md5(v.id::text || v_today::text) limit 1;
    if v_id is null then
      select id into v_id from vocabulary order by md5(id::text || v_today::text) limit 1;
    end if;
    insert into word_of_day (day, vocab_id) values (v_today, v_id)
      on conflict (day) do nothing;
    select vocab_id into v_id from word_of_day where day = v_today;
  end if;
  return (select to_jsonb(v) || jsonb_build_object('contributor_name', p.display_name)
          from vocabulary v left join profiles p on p.id = v.contributed_by where v.id = v_id);
end $$;

create or replace function public._player_summary(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'display_name', p.display_name, 'avatar_emoji', p.avatar_emoji, 'avatar_color', p.avatar_color,
    'stats', to_jsonb(s),
    'learning_streak', learning_streak(p.id),
    'words_learned', (select count(*) from user_word_state w where w.user_id = p.id and w.repetitions >= 1),
    'words_mastered', (select count(*) from user_word_state w where w.user_id = p.id and w.interval_days >= 21),
    'words_this_week', (select count(*) from vocabulary v where v.contributed_by = p.id and v.source = 'daily'
                          and v.contribution_date >= date_trunc('week', app_today())::date),
    'words_today', coalesce((select words_added from daily_contributions d where d.user_id = p.id and d.contribution_date = app_today()), 0),
    'reviews_today', (select count(*) from activity_log a where a.user_id = p.id and a.activity_date = app_today() and a.kind = 'review'),
    'xp_today', coalesce((select sum(amount) from xp_events x where x.user_id = p.id and x.event_date = app_today()), 0),
    'recent_results', coalesce((select jsonb_agg(r order by d desc) from (
        select q.quiz_date as d,
          case when q.result_reason = 'void' then 'V' when q.is_draw then 'D' when q.winner_id = p.id then 'W' else 'L' end as r
        from daily_quizzes q where q.status = 'settled' order by q.quiz_date desc limit 7) t), '[]'::jsonb)
  )
  from profiles p join player_stats s on s.user_id = p.id where p.id = p_user
$$;

create or replace function public.get_dashboard() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_opp uuid;
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  perform settle_due_quizzes();
  v_opp := opponent_of(v_uid);
  return jsonb_build_object(
    'today', app_today(),
    'settings', (select jsonb_build_object('loss_threshold', loss_threshold, 'daily_word_goal', daily_word_goal,
                        'quiz_length', quiz_length, 'timezone', timezone) from app_settings where id),
    'me', _player_summary(v_uid),
    'opponent', case when v_opp is null then null else _player_summary(v_opp) end,
    'duel', (select jsonb_build_object(
        'quiz_id', q.id, 'status', q.status, 'winner_id', q.winner_id, 'is_draw', q.is_draw,
        'me_finished', exists (select 1 from quiz_attempts a where a.quiz_id = q.id and a.user_id = v_uid and a.finished_at is not null),
        'me_started', exists (select 1 from quiz_attempts a where a.quiz_id = q.id and a.user_id = v_uid),
        'opponent_finished', exists (select 1 from quiz_attempts a where a.quiz_id = q.id and a.user_id = v_opp and a.finished_at is not null))
      from daily_quizzes q where q.quiz_date = app_today()),
    'open_punishments', (select count(*) from punishment_cases where status not in ('approved','cancelled')
                          and (loser_id = v_uid or winner_id = v_uid)),
    'unread_notifications', (select count(*) from notifications where user_id = v_uid and read_at is null)
  );
end $$;

create or replace function public.get_stats_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_player() then raise exception 'not authorized' using errcode = '42501'; end if;
  return jsonb_build_object(
    'players', (select jsonb_agg(_player_summary(id) order by created_at) from profiles),
    'weekly_xp', coalesce((select jsonb_agg(row_to_json(t) order by t.week) from (
        select date_trunc('week', event_date)::date as week, user_id, sum(amount)::int as xp
        from xp_events where event_date >= app_today() - 7 * 12
        group by 1, 2) t), '[]'::jsonb),
    'daily_scores', coalesce((select jsonb_agg(row_to_json(t) order by t.quiz_date) from (
        select q.quiz_date, a.user_id, a.score, a.correct_count
        from quiz_attempts a join daily_quizzes q on q.id = a.quiz_id
        where q.status = 'settled' and q.quiz_date >= app_today() - 60) t), '[]'::jsonb),
    'monthly_wins', coalesce((select jsonb_agg(row_to_json(t) order by t.month) from (
        select to_char(q.quiz_date, 'YYYY-MM') as month, q.winner_id as user_id, count(*)::int as wins
        from daily_quizzes q where q.status = 'settled' and q.winner_id is not null
        group by 1, 2) t), '[]'::jsonb)
  );
end $$;

-- =====================================================================
-- Function privileges: internal helpers are not callable via the API
-- =====================================================================
revoke execute on all functions in schema public from public, anon;
revoke execute on function
  public._notify(uuid, text, text, text, text),
  public._award_xp(uuid, int, text, text),
  public._unlock(uuid, text),
  public._check_achievements(uuid),
  public._mc_options(text, text, uuid, text, int),
  public._generate_quiz(uuid),
  public._ensure_today_quiz(),
  public._settle_quiz(uuid),
  public._current_question(public.quiz_attempts),
  public._player_summary(uuid),
  public._display_name(uuid),
  public.handle_new_user()
from authenticated;

grant execute on function
  public.app_today(), public.app_tz(), public.is_player(), public.opponent_of(uuid),
  public.has_finished_quiz(uuid), public.quiz_is_settled(uuid), public.learning_streak(uuid), public.norm_answer(text),
  public.add_word(text, text, text, text, text, text, text, text, text, text, boolean),
  public.import_words(jsonb), public.record_review(uuid, int), public.ensure_word_state(uuid), public.get_review_queue(int, text),
  public.log_activity(text, boolean), public.settle_due_quizzes(), public.get_duel_state(),
  public.start_duel(), public.submit_duel_answer(int, text), public.get_duel_review(uuid),
  public.get_match_history(int), public.choose_punishment(uuid, uuid), public.acknowledge_punishment(uuid),
  public.mark_punishment_done(uuid), public.approve_punishment(uuid), public.reset_loss_streak(uuid),
  public.update_game_settings(int), public.get_daily_challenges(), public.claim_daily_challenge(text),
  public.get_word_of_the_day(), public.get_dashboard(), public.get_stats_overview()
to authenticated;

-- =====================================================================
-- Realtime
-- =====================================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.notifications, public.daily_quizzes, public.quiz_attempts, public.player_stats,
      public.punishment_cases, public.vocabulary, public.daily_contributions;
  end if;
end $$;
