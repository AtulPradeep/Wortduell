import { lazy, Suspense, useEffect, useLayoutEffect } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { useAuth } from './stores/auth'
import { supabaseConfigured } from './lib/supabase'
import { AppShell } from './components/layout/AppShell'
import { Toaster } from './components/ui/Toaster'
import { UpdateBanner } from './components/UpdateBanner'
import { PageSkeleton } from './components/ui/States'
import Login from './pages/Login'
import SetupNeeded from './pages/SetupNeeded'
import AccountStatus from './pages/AccountStatus'
import NewPassword from './pages/NewPassword'
import AcceptTerms from './pages/AcceptTerms'
import { LEGAL_VERSION } from './lib/operator'
import type { LegalPage } from './pages/Legal'

const Legal = lazy(() => import('./pages/Legal'))
const Home = lazy(() => import('./pages/Home'))
const Learn = lazy(() => import('./pages/Learn'))
const Flashcards = lazy(() => import('./pages/Flashcards'))
const Grammar = lazy(() => import('./pages/Grammar'))
const Academy = lazy(() => import('./pages/Academy'))
const Mistakes = lazy(() => import('./pages/Mistakes'))
const AcademyLesson = lazy(() => import('./pages/AcademyLesson'))
const SentenceBuilder = lazy(() => import('./pages/SentenceBuilder'))
const Speaking = lazy(() => import('./pages/Speaking'))
const Talk = lazy(() => import('./pages/Talk'))
const WordGames = lazy(() => import('./pages/WordGames'))
const CommonWords = lazy(() => import('./pages/CommonWords'))
const WordCheck = lazy(() => import('./pages/WordCheck'))
const Friends = lazy(() => import('./pages/Friends'))
const Admin = lazy(() => import('./pages/Admin'))
const Duel = lazy(() => import('./pages/Duel'))
const DuelPlay = lazy(() => import('./pages/DuelPlay'))
const YearChallengePlay = lazy(() => import('./pages/YearChallengePlay'))
const Practice = lazy(() => import('./pages/Practice'))
const Vocabulary = lazy(() => import('./pages/Vocabulary'))
const WordDeck = lazy(() => import('./pages/WordDeck'))
const Challenges = lazy(() => import('./pages/Challenges'))
const ChallengeCreate = lazy(() => import('./pages/ChallengeCreate'))
const ChallengePlay = lazy(() => import('./pages/ChallengePlay'))
const Recap = lazy(() => import('./pages/Recap'))
const Guide = lazy(() => import('./pages/Guide'))
const AddWord = lazy(() => import('./pages/AddWord'))
const Profile = lazy(() => import('./pages/Profile'))
const Leaderboard = lazy(() => import('./pages/Leaderboard'))
const PlayerStats = lazy(() => import('./pages/PlayerStats'))
const Notes = lazy(() => import('./pages/Notes'))
const Progress = lazy(() => import('./pages/Progress'))
const Translate = lazy(() => import('./pages/Translate'))
const Punishments = lazy(() => import('./pages/Punishments'))
const Settings = lazy(() => import('./pages/Settings'))
const Notifications = lazy(() => import('./pages/Notifications'))

export default function App() {
  const { ready, session, me, prefs, error, init, loadPlayers } = useAuth()
  const { pathname } = useLocation()
  const navigation = useNavigationType()

  // new pages start at the top; going back keeps the browser's own position
  useLayoutEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0)
  }, [pathname, navigation])

  useEffect(() => {
    void init()
  }, [init])

  const legal = pathname.match(/^\/(impressum|datenschutz|nutzung)\/?$/)?.[1] as LegalPage | undefined
  if (legal)
    return (
      <Suspense fallback={<PageSkeleton />}>
        <Legal page={legal} />
      </Suspense>
    )
  if (!supabaseConfigured) return <SetupNeeded />
  if (!ready) return <PageSkeleton />

  return (
    <>
      <Toaster />
      <UpdateBanner />
      {!session ? (
        <Login />
      ) : !me ? (
        error ? <AccountStatus /> : <PageSkeleton />
      ) : me.status !== 'approved' ? (
        <AccountStatus />
      ) : session.user.user_metadata?.legal_version !== LEGAL_VERSION ? (
        <AcceptTerms />
      ) : prefs?.must_change_password ? (
        <NewPassword onDone={() => void loadPlayers()} />
      ) : (
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<Home />} />
              <Route path="learn" element={<Learn />} />
              <Route path="learn/flashcards" element={<Flashcards />} />
              <Route path="learn/grammar" element={<Grammar />} />
              <Route path="learn/talk" element={<Talk />} />
              <Route path="learn/games" element={<WordGames />} />
              <Route path="learn/academy" element={<Academy />} />
              <Route path="mistakes" element={<Mistakes />} />
              <Route path="progress" element={<Progress />} />
              <Route path="learn/academy/:id" element={<AcademyLesson />} />
              <Route path="learn/sentences" element={<SentenceBuilder />} />
              <Route path="learn/speaking" element={<Speaking />} />
              <Route path="learn/words" element={<CommonWords />} />
              <Route path="duel" element={<Duel />} />
              <Route path="duel/play" element={<DuelPlay />} />
              <Route path="year-challenge" element={<YearChallengePlay />} />
              <Route path="duel/practice" element={<Practice />} />
              <Route path="vocabulary" element={<Vocabulary />} />
              <Route path="vocabulary/add" element={<AddWord />} />
              <Route path="vocabulary/fixes" element={<WordCheck />} />
              <Route path="words" element={<WordDeck />} />
              <Route path="challenges" element={<Challenges />} />
              <Route path="challenges/new" element={<ChallengeCreate />} />
              <Route path="challenges/:id" element={<ChallengePlay />} />
              <Route path="recap" element={<Recap />} />
              <Route path="guide" element={<Guide />} />
              <Route path="profile" element={<Profile />} />
              <Route path="leaderboard" element={<Leaderboard />} />
              <Route path="player/:id" element={<PlayerStats />} />
              <Route path="notes" element={<Notes />} />
              <Route path="translate" element={<Translate />} />
              <Route path="punishments" element={<Punishments />} />
              <Route path="settings" element={<Settings />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="friends" element={<Friends />} />
              <Route path="admin" element={me.is_admin ? <Admin /> : <Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </Suspense>
      )}
    </>
  )
}
