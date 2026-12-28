// Typed wrappers around Supabase tables and RPCs. All game-critical writes go
// through SECURITY DEFINER RPCs; the client never writes scores/XP/streaks.
import { supabase } from './supabase'
import type {
  AdminUser, FriendsData, UserSearchResult, UserStatus,
  Achievement, ActivityKind, AnswerResult, AppNotification, DailyChallenge, Dashboard, DuelReviewItem,
  DuelState, MatchHistoryItem, Preferences, Profile, Punishment, PunishmentCase, StartDuelResult,
  StatsOverview, UserAchievement, Vocab, WordState, WordSuggestion, WordType, Article, Level,
  Challenge, ChallengeAnswer, ChallengeDetail, CustomQuestion, BlockedUser, ContentReport, HomeExtras, PasswordRequest, ReportTarget, Usage, WeeklyRecap, WordFix, WordReport, WordSocial,
  YearChallenge, Certificate, PlayerProfile, Note, SurvivalBoard,
} from './types'

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw error
  return data as T
}

function unwrap<T>(res: { data: T | null; error: unknown }): T {
  if (res.error) throw res.error
  return res.data as T
}

export const api = {
  // ------------------------------------------------------------ dashboard
  dashboard: () => rpc<Dashboard>('get_dashboard'),
  profiles: async () => unwrap(await supabase.from('profiles').select('*').order('created_at')) as Profile[],
  updateProfile: async (id: string, patch: Partial<Pick<Profile, 'display_name' | 'avatar_emoji' | 'avatar_color' | 'username'>>) =>
    unwrap(await supabase.from('profiles').update(patch).eq('id', id).select().single()) as Profile,

  // ------------------------------------------------------------ vocabulary
  vocabulary: async () =>
    unwrap(
      await supabase.from('vocabulary').select('*, contributor:profiles!vocabulary_contributed_by_fkey(display_name)').order('created_at', { ascending: false }).limit(2000),
    ).map((v: Vocab & { contributor: { display_name: string } | null }) => ({
      ...v,
      contributor_name: v.contributor?.display_name ?? null,
    })) as Vocab[],
  myWordStates: async () =>
    unwrap(await supabase.from('user_word_state').select('*')) as (WordState & { vocab_id: string })[],
  addWord: (w: {
    german: string; english: string; word_type: WordType; article: Article | null; plural: string | null
    example_de: string | null; example_en: string | null; category: string; level: Level
    pronunciation?: string | null; ai_assisted?: boolean
  }) =>
    rpc<Vocab>('add_word', {
      p_german: w.german, p_english: w.english, p_word_type: w.word_type, p_article: w.article,
      p_plural: w.plural, p_example_de: w.example_de, p_example_en: w.example_en,
      p_category: w.category, p_level: w.level, p_pronunciation: w.pronunciation ?? null,
      p_ai_assisted: w.ai_assisted ?? false,
    }),
  updateWord: async (id: string, patch: Partial<Vocab>) => {
    const allowed = (({ german, english, word_type, article, plural, example_de, example_en, category, level, pronunciation }) =>
      ({ german, english, word_type, article, plural, example_de, example_en, category, level, pronunciation }))(patch as Vocab)
    const clean = Object.fromEntries(Object.entries(allowed).filter(([, v]) => v !== undefined))
    return unwrap(await supabase.from('vocabulary').update(clean).eq('id', id).select().single()) as Vocab
  },
  deleteWord: async (id: string) => {
    const { error } = await supabase.from('vocabulary').delete().eq('id', id)
    if (error) throw error
  },
  importWords: (rows: Record<string, string>[]) => rpc<{ inserted: number; skipped: number }>('import_words', { p_rows: rows }),
  suggestWord: async (word: string): Promise<WordSuggestion> => {
    const { data, error } = await supabase.functions.invoke('suggest-word', { body: { word } })
    if (error) {
      // FunctionsHttpError carries the JSON body in context
      const ctx = (error as { context?: Response }).context
      if (ctx && typeof ctx.json === 'function') {
        const body = await ctx.json().catch(() => null)
        if (body?.error) throw new Error(body.error)
      }
      throw new Error('AI suggestions are unavailable right now.')
    }
    return (data as { suggestion: WordSuggestion }).suggestion
  },
  setWordFlags: async (vocabId: string, userId: string, patch: Partial<Pick<WordState, 'is_favourite' | 'is_difficult' | 'note'>>) => {
    // ensure a state row exists (record_review creates it); fall back to a neutral review-less upsert via RPC
    const { data, error } = await supabase.from('user_word_state').update(patch).eq('vocab_id', vocabId).eq('user_id', userId).select()
    if (error) throw error
    if (!data || data.length === 0) {
      await rpc('ensure_word_state', { p_vocab: vocabId })
      unwrap(await supabase.from('user_word_state').update(patch).eq('vocab_id', vocabId).eq('user_id', userId).select())
    }
  },

  // ------------------------------------------------------------ learning
  reviewQueue: (limit = 20, scope: 'due' | 'difficult' | 'favourites' | 'new' | 'all' = 'due') =>
    rpc<Vocab[]>('get_review_queue', { p_limit: limit, p_scope: scope }),
  recordReview: (vocabId: string, grade: 0 | 1 | 2 | 3) => rpc<WordState>('record_review', { p_vocab: vocabId, p_grade: grade }),
  logActivity: (kind: ActivityKind, correct: boolean) => rpc<number>('log_activity', { p_kind: kind, p_correct: correct }),
  /** XP for winning a word game (10, or 15 for a great win; 100 a day). Returns the XP actually given. */
  gameXp: (game: string, great: boolean) => rpc<number>('award_game_xp', { p_game: game, p_great: great }),
  gameXpToday: () => rpc<{ earned: number; cap: number }>('get_game_xp_today'),
  survivalBoard: () => rpc<SurvivalBoard>('get_survival_board'),
  submitSurvival: (score: number, words: number) => rpc<SurvivalBoard>('submit_survival', { p_score: score, p_words: words }),
  wordOfTheDay: () => rpc<Vocab | null>('get_word_of_the_day'),
  challenges: () => rpc<DailyChallenge[]>('get_daily_challenges'),
  claimChallenge: (key: string) => rpc<number>('claim_daily_challenge', { p_key: key }),

  // ------------------------------------------------------------ duel
  duelState: () => rpc<DuelState>('get_duel_state'),
  startDuel: () => rpc<StartDuelResult>('start_duel'),
  answer: (position: number, answer: string) => rpc<AnswerResult>('submit_duel_answer', { p_position: position, p_answer: answer }),
  yearChallenge: () => rpc<YearChallenge | null>('get_year_challenge'),
  startYearChallenge: () => rpc<StartDuelResult>('start_year_challenge'),
  answerYearChallenge: (position: number, answer: string) =>
    rpc<AnswerResult>('submit_year_challenge_answer', { p_position: position, p_answer: answer }),
  certificates: () => rpc<Certificate[]>('get_my_certificates'),
  duelReview: (quizId: string) => rpc<DuelReviewItem[]>('get_duel_review', { p_quiz: quizId }),
  matchHistory: (limit = 60) => rpc<MatchHistoryItem[]>('get_match_history', { p_limit: limit }),

  // ------------------------------------------------------------ stats & achievements
  stats: () => rpc<StatsOverview>('get_stats_overview'),
  playerProfile: (userId: string) => rpc<PlayerProfile>('get_player_profile', { p_user: userId }),

  // ------------------------------------------------------------ notes (private to the owner, protected by RLS)
  notes: async () =>
    unwrap(await supabase.from('notes').select('*').order('pinned', { ascending: false }).order('updated_at', { ascending: false })) as Note[],
  addNote: async (n: Pick<Note, 'word'> & Partial<Pick<Note, 'meaning' | 'body' | 'vocab_id' | 'color' | 'pinned'>>) =>
    unwrap(await supabase.from('notes').insert(n).select().single()) as Note,
  updateNote: async (id: string, patch: Partial<Pick<Note, 'word' | 'meaning' | 'body' | 'color' | 'pinned'>>) =>
    unwrap(await supabase.from('notes').update(patch).eq('id', id).select().single()) as Note,
  deleteNote: async (id: string) => {
    const { error } = await supabase.from('notes').delete().eq('id', id)
    if (error) throw error
  },
  achievements: async () => unwrap(await supabase.from('achievements').select('*').order('sort_order')) as Achievement[],
  unlocked: async () => unwrap(await supabase.from('user_achievements').select('*')) as UserAchievement[],

  // ------------------------------------------------------------ punishments
  punishments: async () => unwrap(await supabase.from('punishments').select('*').order('created_at')) as Punishment[],
  addPunishment: async (p: { title: string; description?: string; emoji: string; created_by: string }) =>
    unwrap(await supabase.from('punishments').insert(p).select().single()) as Punishment,
  updatePunishment: async (id: string, patch: Partial<Pick<Punishment, 'title' | 'description' | 'emoji' | 'is_active'>>) =>
    unwrap(await supabase.from('punishments').update(patch).eq('id', id).select().single()) as Punishment,
  punishmentCases: async () =>
    unwrap(await supabase.from('punishment_cases').select('*').order('triggered_at', { ascending: false })) as PunishmentCase[],
  choosePunishment: (caseId: string, punishmentId: string) => rpc<void>('choose_punishment', { p_case: caseId, p_punishment: punishmentId }),
  acknowledgePunishment: (caseId: string) => rpc<void>('acknowledge_punishment', { p_case: caseId }),
  markPunishmentDone: (caseId: string) => rpc<void>('mark_punishment_done', { p_case: caseId }),
  approvePunishment: (caseId: string) => rpc<void>('approve_punishment', { p_case: caseId }),
  resetLossStreak: (caseId: string) => rpc<void>('reset_loss_streak', { p_case: caseId }),
  updateGameSettings: (lossThreshold: number) => rpc<void>('update_game_settings', { p_loss_threshold: lossThreshold }),

  // ------------------------------------------------------------ accounts, friends, admin
  myStatus: () => rpc<UserStatus | null>('my_status'),
  friends: () => rpc<FriendsData>('get_friends'),
  searchUsers: (q: string) => rpc<UserSearchResult[]>('search_users', { p_query: q }),
  sendFriendRequest: (userId: string) => rpc<void>('send_friend_request', { p_user: userId }),
  respondFriendRequest: (requestId: string, accept: boolean) => rpc<void>('respond_friend_request', { p_request: requestId, p_accept: accept }),
  removeFriend: (userId: string) => rpc<void>('remove_friend', { p_user: userId }),
  adminListUsers: () => rpc<AdminUser[]>('admin_list_users'),
  adminSetStatus: (userId: string, status: 'approved' | 'rejected' | 'blocked') => rpc<void>('admin_set_user_status', { p_user: userId, p_status: status }),

  // ------------------------------------------------------------ social
  homeExtras: () => rpc<HomeExtras>('get_home_extras'),
  weeklyRecap: (weeksAgo: number) => rpc<WeeklyRecap>('get_weekly_recap', { p_weeks_ago: weeksAgo }),
  useStreakFreeze: () => rpc<number>('use_streak_freeze'),
  claimTeamGoal: () => rpc<number>('claim_team_goal'),
  friendChallenges: () => rpc<Challenge[]>('get_challenges'),
  challenge: (id: string) => rpc<ChallengeDetail>('get_challenge', { p_id: id }),
  createCustomChallenge: (opponent: string, title: string, questions: CustomQuestion[]) =>
    rpc<string>('create_custom_challenge', { p_opponent: opponent, p_title: title, p_questions: questions }),
  createLiveChallenge: (opponent: string) => rpc<string>('create_live_challenge', { p_opponent: opponent }),
  respondChallenge: (id: string, accept: boolean) => rpc<void>('respond_challenge', { p_id: id, p_accept: accept }),
  cancelChallenge: (id: string) => rpc<void>('cancel_challenge', { p_id: id }),
  answerChallenge: (id: string, position: number, answer: string) =>
    rpc<ChallengeAnswer>('answer_challenge', { p_id: id, p_position: position, p_answer: answer }),
  setAnswerMessage: (kind: 'duel' | 'challenge', ref: string, position: number, message: string) =>
    rpc<void>('set_answer_message', { p_kind: kind, p_ref: ref, p_position: position, p_message: message }),
  wordSocial: (vocabId: string) => rpc<WordSocial>('get_word_social', { p_vocab: vocabId }),
  toggleReaction: (vocabId: string, emoji: string) => rpc<WordSocial>('toggle_reaction', { p_vocab: vocabId, p_emoji: emoji }),
  saveHint: (vocabId: string, body: string) => rpc<WordSocial>('save_hint', { p_vocab: vocabId, p_body: body }),
  toggleHintVote: (hintId: string) => rpc<WordSocial>('toggle_hint_vote', { p_hint: hintId }),
  reportWord: (vocabId: string) => rpc<WordSocial>('report_word', { p_vocab: vocabId }),
  suggestWordFix: (vocabId: string, f: { german: string; article: Article | null; plural: string | null; english: string; note?: string | null }) =>
    rpc<void>('suggest_word_fix', { p_vocab: vocabId, p_german: f.german, p_article: f.article, p_plural: f.plural, p_english: f.english, p_note: f.note ?? null }),
  wordFixes: () => rpc<WordFix[]>('get_word_fixes'),
  resolveWordFix: (fixId: string, accept: boolean) => rpc<void>('resolve_word_fix', { p_fix: fixId, p_accept: accept }),
  adminWordReports: () => rpc<WordReport[]>('admin_word_reports'),
  adminClearReports: (vocabId: string) => rpc<void>('admin_clear_reports', { p_vocab: vocabId }),

  logUsage: (seconds: number) => rpc<void>('log_usage', { p_seconds: seconds }),
  usage: () => rpc<Usage>('get_usage'),

  // ------------------------------------------------------------ safety
  blockUser: (userId: string) => rpc<void>('block_user', { p_user: userId }),
  unblockUser: (userId: string) => rpc<void>('unblock_user', { p_user: userId }),
  blockedUsers: () => rpc<BlockedUser[]>('get_blocked'),
  reportContent: (t: ReportTarget, reason: string) =>
    rpc<void>('report_content', { p_kind: t.kind, p_ref: t.ref ?? null, p_user: t.user ?? null, p_position: t.position ?? null, p_reason: reason.trim() || null }),
  adminContentReports: () => rpc<ContentReport[]>('admin_content_reports'),
  adminResolveReport: (id: string, remove: boolean) => rpc<void>('admin_resolve_report', { p_id: id, p_remove: remove }),

  // ------------------------------------------------------------ account & privacy
  requestPasswordReset: (email: string) => rpc<void>('request_password_reset', { p_email: email }),
  adminPasswordRequests: () => rpc<PasswordRequest[]>('admin_password_requests'),
  adminDismissPasswordRequest: (userId: string) => rpc<void>('admin_dismiss_password_request', { p_user: userId }),
  adminResetPassword: (userId: string) => rpc<string>('admin_reset_password', { p_user: userId }),
  exportMyData: () => rpc<Record<string, unknown>>('export_my_data'),
  deleteMyAccount: () => rpc<void>('delete_my_account'),

  // ------------------------------------------------------------ notifications & prefs
  notifications: async () =>
    unwrap(await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(50)) as AppNotification[],
  markNotificationsRead: async (ids: number[]) => {
    if (!ids.length) return
    const { error } = await supabase.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids)
    if (error) throw error
  },
  preferences: async (userId: string) =>
    unwrap(await supabase.from('user_preferences').select('*').eq('user_id', userId).single()) as Preferences,
  updatePreferences: async (userId: string, patch: Partial<Omit<Preferences, 'user_id'>>) =>
    unwrap(
      await supabase.from('user_preferences').update({ ...patch, updated_at: new Date().toISOString() }).eq('user_id', userId).select().single(),
    ) as Preferences,
}
