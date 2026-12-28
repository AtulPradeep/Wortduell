export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'
export const LEVELS: Level[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

export type WordType =
  | 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase' | 'preposition' | 'pronoun' | 'conjunction' | 'other'
export const WORD_TYPES: WordType[] = ['noun', 'verb', 'adjective', 'adverb', 'phrase', 'preposition', 'pronoun', 'conjunction', 'other']

export type Article = 'der' | 'die' | 'das'

export const CATEGORIES = [
  'everyday', 'food', 'home', 'work', 'travel', 'city', 'shopping', 'health', 'people',
  'nature', 'time', 'animals', 'verbs', 'adjectives', 'phrases', 'abstract', 'feelings', 'hobbies',
] as const

export type UserStatus = 'pending' | 'approved' | 'rejected' | 'blocked'

export interface Profile {
  id: string
  username: string
  status: UserStatus
  is_admin: boolean
  display_name: string
  avatar_emoji: string
  avatar_color: string
  created_at: string
}

export interface PlayerStats {
  user_id: string
  xp: number
  wins: number
  losses: number
  draws: number
  current_streak: number
  longest_streak: number
  loss_counter: number
  current_loss_run: number
  duels_played: number
  total_quiz_score: number
  total_correct: number
  total_answered: number
  perfect_quizzes: number
  words_contributed: number
}

export type ResultLetter = 'W' | 'L' | 'D' | 'V'

export interface DayMark {
  day: string
  state: 'done' | 'missed' | 'frozen' | 'open' | 'none'
}

export interface PlayerSummary {
  id: string
  username: string
  display_name: string
  avatar_emoji: string
  avatar_color: string
  stats: PlayerStats
  learning_streak: number
  /** days in a row with the daily words added and the duel played */
  daily_streak?: number
  last_days?: DayMark[]
  words_learned: number
  words_mastered: number
  words_this_week: number
  words_today: number
  reviews_today: number
  xp_today: number
  recent_results: ResultLetter[]
}

export interface Dashboard {
  today: string
  settings: { loss_threshold: number; daily_word_goal: number; quiz_length: number; timezone: string }
  me: PlayerSummary
  /** accepted friends (approved users only), sorted by XP */
  friends: PlayerSummary[]
  duel: {
    quiz_id: string
    me_started: boolean
    me_finished: boolean
    friends_finished: number
    result: { outcome: DuelOutcome; beaten_by_name: string | null } | null
  } | null
  total_words: number
  min_duel_words: number
  friend_requests: number
  pending_approvals: number
  open_punishments: number
  unread_notifications: number
}

export interface WordState {
  ease: number
  interval_days: number
  repetitions: number
  due_date: string
  lapses: number
  reviews: number
  correct: number
  quiz_wrong: number
  is_favourite: boolean
  is_difficult: boolean
  note: string | null
}

export interface Vocab {
  id: string
  german: string
  english: string
  word_type: WordType
  article: Article | null
  plural: string | null
  example_de: string | null
  example_en: string | null
  category: string
  level: Level
  pronunciation: string | null
  audio_url: string | null
  contributed_by: string | null
  source: 'daily' | 'import' | 'seed'
  contribution_date: string | null
  ai_assisted: boolean
  created_at: string
  contributor_name?: string | null
  state?: WordState | null
}

export type QType = 'de_en' | 'en_de' | 'article' | 'fill_blank' | 'listening' | 'sentence_order' | 'typing' | CustomQType

/** question types players can write themselves */
export type CustomQType = 'choice' | 'true_false' | 'fill_typed' | 'open' | 'sentence_order'

export interface QuestionPayload {
  prompt?: string
  tts?: string
  hint?: string
  instruction: string
  options?: string[]
  tokens?: string[]
}

export interface Question {
  id: string
  position: number
  qtype: QType
  payload: QuestionPayload
}

export type DuelOutcome = 'win' | 'loss' | 'draw' | 'none'

export interface CircleMember {
  id: string
  display_name: string
  username: string
  avatar_emoji: string
  is_me: boolean
  started: boolean
  finished: boolean
  /** revealed once you finished (or your result is settled); always present for yourself */
  score: number | null
  correct: number | null
  duration_ms: number | null
  outcome: DuelOutcome | null
}

export interface DuelState {
  quiz_id: string
  quiz_date: string
  /** 'open' = your result is pending; 'settled' = your result is decided; 'not_enough_words' = duel locked */
  status: 'open' | 'settled' | 'not_enough_words'
  word_count?: number
  min_words?: number
  friend_count: number
  total_questions: number
  deadline: string
  me: null | {
    started: boolean
    finished: boolean
    position: number
    score: number
    correct: number
    duration_ms: number
    speed_bonus: number
    perfect_bonus: number
  }
  result: null | {
    outcome: DuelOutcome
    reason: 'score' | 'time' | 'draw' | 'forfeit' | 'alone' | 'nobody' | null
    rank: number | null
    participants: number
    beaten_by: string | null
    beaten_by_name: string | null
  }
  /** you + your friends, best first */
  circle: CircleMember[]
}

export interface StartDuelResult {
  finished: boolean
  position?: number
  total?: number
  score?: number
  question: Question | null
}

export interface AnswerResult {
  correct: boolean
  correct_answer: string
  explanation: string | null
  points: number
  speed_bonus: number
  time_ms: number
  score: number
  finished: boolean
  perfect_bonus: number
  next_question: Question | null
  position: number
  total: number
}

export interface DuelReviewItem {
  position: number
  qtype: QType
  payload: QuestionPayload
  correct_answer: string
  explanation: string | null
  answers: Record<string, { given: string; correct: boolean; points: number; time_ms: number; message?: string | null }> | null
}

export interface MatchHistoryItem {
  id: string
  quiz_date: string
  outcome: DuelOutcome
  reason: string | null
  rank: number | null
  participants: number
  beaten_by: string | null
  beaten_by_name: string | null
  score: number | null
  correct_count: number | null
  duration_ms: number | null
  top_score: number | null
}

export interface Punishment {
  id: string
  title: string
  description: string | null
  emoji: string
  created_by: string | null
  is_active: boolean
  created_at: string
}

export type PunishmentStatus = 'awaiting_choice' | 'assigned' | 'acknowledged' | 'done_claimed' | 'approved' | 'cancelled'

export interface PunishmentCase {
  id: string
  loser_id: string
  winner_id: string
  status: PunishmentStatus
  punishment_id: string | null
  punishment_title: string | null
  punishment_emoji: string | null
  losses_at_trigger: number
  triggered_at: string
  chosen_at: string | null
  acknowledged_at: string | null
  done_at: string | null
  approved_at: string | null
  counter_reset: boolean
  counter_reset_at: string | null
}

export interface Achievement {
  key: string
  title: string
  description: string
  icon: string
  xp_reward: number
  sort_order: number
}

export interface UserAchievement {
  user_id: string
  key: string
  unlocked_at: string
}

export interface AppNotification {
  id: number
  user_id: string
  kind: string
  title: string
  body: string | null
  link: string | null
  read_at: string | null
  created_at: string
}

export interface DailyChallenge {
  key: string
  title: string
  icon: string
  target: number
  progress: number
  xp_reward: number
  claimed: boolean
  /** XP lost after midnight if still open (0 = no penalty, e.g. listening and speaking) */
  penalty?: number
}

export interface Preferences {
  user_id: string
  theme: 'system' | 'light' | 'dark'
  learning_level: Level
  german_only: boolean
  notifications_enabled: boolean
  reminder_morning: string | null
  reminder_afternoon: string | null
  reminder_evening: string | null
  /** whose words to show in lists, decks and practice */
  word_scope?: 'all' | 'friends'
  /** set when the admin gave this user a temporary password */
  must_change_password?: boolean
}

export interface StatsOverview {
  players: PlayerSummary[]
  weekly_xp: { week: string; user_id: string; xp: number }[]
  daily_scores: { quiz_date: string; user_id: string; score: number; correct_count: number }[]
  monthly_wins: { month: string; user_id: string; wins: number }[]
  head_to_head: { friend_id: string; wins: number; losses: number; draws: number }[]
}

export interface FriendUser {
  id: string
  username: string
  display_name: string
  avatar_emoji: string
  xp?: number
  current_streak?: number
  daily_streak?: number
  since?: string
  request_id?: string
  created_at?: string
}

export interface FriendsData {
  friends: FriendUser[]
  incoming: FriendUser[]
  outgoing: FriendUser[]
}

export interface UserSearchResult {
  id: string
  username: string
  display_name: string
  avatar_emoji: string
  friendship_status: 'pending' | 'accepted' | 'declined' | null
  requested_by_me: boolean | null
}

export interface AdminUser {
  id: string
  username: string
  display_name: string
  avatar_emoji: string
  email: string
  status: UserStatus
  is_admin: boolean
  created_at: string
  approved_at: string | null
  words: number
}

export interface WordSuggestion {
  german: string
  english: string
  word_type: WordType
  article: Article | null
  plural: string | null
  example_de: string
  example_en: string
  category: string
  level: Level
  pronunciation: string
  confidence: Record<'word_type' | 'article' | 'plural' | 'english', 'high' | 'medium' | 'low'>
  notes: string
}

export type ActivityKind = 'grammar' | 'sentence' | 'listening' | 'speaking'

// ------------------------------------------------------------ social
export interface MiniProfile {
  id: string
  display_name: string
  avatar_emoji: string
}

export interface Challenge {
  id: string
  kind: 'custom' | 'live'
  title: string | null
  status: 'pending' | 'active' | 'finished' | 'declined' | 'cancelled' | 'expired'
  winner_id: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
  creator: MiniProfile
  opponent: MiniProfile
  total: number
  players: { user_id: string; position: number; score: number; correct: number; duration_ms: number; finished: boolean }[]
}

export interface ChallengeReviewItem {
  position: number
  qtype: QType
  payload: QuestionPayload
  correct_answer: string
  explanation: string | null
  answers: Record<string, { given: string; correct: boolean; time_ms: number; message: string | null }> | null
}

export interface ChallengeDetail extends Challenge {
  server_now: string
  question: Question | null
  review: ChallengeReviewItem[] | null
}

export interface ChallengeAnswer {
  correct: boolean
  correct_answer: string
  explanation: string | null
  points: number
  speed_bonus: number
  score: number
  position: number
  total: number
  finished: boolean
  next_question: Question | null
}

export interface CustomQuestion {
  qtype: CustomQType
  prompt: string
  answer: string
  hint?: string
  options?: string[]
}

/** A correction someone suggested for a word; the person who added the word decides. */
export interface WordFix {
  id: string
  vocab_id: string
  created_at: string
  note: string | null
  by: string
  current: { german: string; article: Article | null; plural: string | null; english: string; word_type: WordType }
  proposed: { german: string; article: Article | null; plural: string | null; english: string }
}

export interface WordSocial {
  reactions: Record<string, number>
  mine: string[]
  reported: boolean
  hints: { id: string; body: string; author: string; mine: boolean; votes: number; voted: boolean }[]
}

export interface HomeExtras {
  open_challenges: number
  freeze: { available: boolean; affordable: boolean; streak: number; cost: number }
  team: { goal: number; done: number; mine: number; members: number; claimed: boolean; reward: number }
  trickiest: { german: string; english: string; author: string; mine: boolean; count: number } | null
}

export interface WeeklyRecap {
  from: string
  to: string
  players: { id: string; name: string; emoji: string; xp: number; wins: number; words: number; streak: number }[]
  hardest: { german: string; english: string; author: string | null; wrong: number } | null
}

export interface WordReport {
  vocab_id: string
  german: string
  english: string
  added_by: string | null
  reports: number
}

export interface PasswordRequest {
  user_id: string
  display_name: string
  username: string
  email: string
  created_at: string
}

export interface ReportTarget {
  kind: 'player' | 'hint' | 'duel_message' | 'challenge' | 'challenge_message'
  ref?: string
  user?: string
  position?: number
}

export interface ContentReport {
  id: string
  kind: ReportTarget['kind']
  snapshot: string
  reason: string | null
  created_at: string
  reporter: string
  reported: string
}

export interface BlockedUser extends MiniProfile {
  username: string
}

export interface Usage {
  today: number
  total: number
  days: { day: string; seconds: number }[]
}

export interface YearChallenge {
  id: string
  year: number
  title: string
  starts_at: string
  ends_at: string
  /** server clock, to count down correctly even if the phone's clock is off */
  server_now: string
  phase: 'upcoming' | 'live' | 'ended' | 'settled'
  question_count: number
  winner_xp: number
  participants: number
  me: { position: number; finished: boolean; score: number; correct: number } | null
  winner: { id: string; display_name: string; avatar_emoji: string } | null
  standings: { rank: number; display_name: string; avatar_emoji: string; score: number; correct: number; is_me: boolean }[] | null
}

export interface Certificate {
  id: string
  kind: 'champion' | 'participant'
  title: string
  event: string
  year: number
  rank: number
  participants: number
  score: number
  correct: number
  total: number
  serial: string
  issued_at: string
  held_on: string
  display_name: string
}

/** Full stats of one player (yourself or a friend), opened from the leaderboard. */
export interface PlayerProfile {
  player: PlayerSummary
  is_me: boolean
  joined: string
  champion_years: number[]
  achievements: number
  xp_30: number
  best_score: number | null
  avg_answer_ms: number | null
  words: {
    total: number
    days: number
    by_level: { key: string; n: number }[]
    by_type: { key: string; n: number }[]
    recent: { id: string; german: string; english: string; article: Article | null; date: string }[]
  }
  question_types: { qtype: string; answered: number; correct: number; avg_ms: number }[]
  most_missed: { id: string; german: string; english: string; article: Article | null; wrong: number; seen: number }[]
  practice: { kind: string; total: number; correct: number; graded: number }[]
  head_to_head: { wins: number; losses: number; draws: number } | null
}

export type NoteColor = 'yellow' | 'blue' | 'green' | 'pink' | 'purple'

export interface Note {
  id: string
  user_id: string
  word: string
  meaning: string | null
  body: string | null
  vocab_id: string | null
  color: NoteColor
  pinned: boolean
  created_at: string
  updated_at: string
}

/** This week's Survival top list (you and your friends). */
export interface SurvivalBoard {
  week: string
  best: number
  all_time: number
  top: { id: string; name: string; emoji: string; color: string; best: number; words: number; is_me: boolean }[]
}
