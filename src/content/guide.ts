import type { Lang } from '../lib/i18n'

export interface GuideSection {
  icon: string
  title: string
  items: string[]
  link?: { to: string; label: string }
}

const en: { start: GuideSection[]; features: GuideSection[]; improve: GuideSection[] } = {
  start: [
    { icon: '1️⃣', title: 'Set your level', items: ['Open Settings and choose A1 to C2. Grammar, sentences and speaking follow it.', 'Not sure? Start one level lower. Easy wins keep you going.'], link: { to: '/settings', label: 'Settings' } },
    { icon: '2️⃣', title: 'Add five words', items: ['Every day you can add up to 5 words you met in real life.', 'Add an example sentence: it makes the word usable in gap and sentence questions.'], link: { to: '/vocabulary/add', label: 'Add a word' } },
    { icon: '3️⃣', title: 'Find friends', items: ['Search by username and send a request. Friends play the daily duel against each other.'], link: { to: '/friends', label: 'Friends' } },
    { icon: '4️⃣', title: 'Play the daily duel', items: ['One quiz a day, the same for everyone, until midnight Berlin time.', 'Correct answers give 10 points, fast ones 5 more.'], link: { to: '/duel', label: 'Duel' } },
  ],
  features: [
    { icon: '🃏', title: 'Flashcards', items: ['Tap to flip. Swipe right if you knew it, left to practise again.', 'Cards return just before you would forget them.', '10,000 common words are built in, sorted by level and topic.'], link: { to: '/learn', label: 'Learn' } },
    { icon: '🚩', title: 'Flagged words', items: ['Tap the flag on a common word. It comes back at least every two days.'] },
    { icon: '👆', title: 'All words', items: ['Swipe through the words players added. React, save a memory hint or vote for the best one.', 'In Settings you choose words from all players or only from friends.'], link: { to: '/words', label: 'All words' } },
    { icon: '🎯', title: 'Challenges', items: ['Write 5 questions for a friend, or race them in a live duel (10 XP per win).', 'After mistakes you can leave a message like “I knew it!”.'], link: { to: '/challenges', label: 'Challenges' } },
    { icon: '🎓', title: 'Grammar Academy (B1–C1)', items: ['Opens at level 3, German Explorer (1,000 XP).', '25 lessons: read the rules and examples, then practise. A perfect run gives 3 stars.', 'Wrong answers go to the mistake gym. A daily mix keeps your streak going.'], link: { to: '/learn/academy', label: 'Grammar Academy' } },
    { icon: '🧠', title: 'Grammar, sentences, speaking', items: ['Short exercises for articles, cases and word order.', 'Build German sentences from English, or read aloud and check your pronunciation.'], link: { to: '/learn', label: 'Learn' } },
    { icon: '🏆', title: 'XP, levels and streaks', items: ['You earn XP for words, reviews, duels and exercises.', 'You can earn up to 150 XP a day. The top level, German Champion, needs 50,000 XP — about a year of daily play.', 'Every day you skip your 5 words costs 200 XP, and every duel you miss costs another 200 XP.', 'Every daily task under Learn → Daily challenges that is still open at midnight costs 25 XP. Listening and speaking are free.', 'Missed a day? A streak freeze costs 10% of your XP (at least 50) and works the day after.', 'Team goal: learn 100 words a week with your friends for 25 XP.'], link: { to: '/leaderboard', label: 'Leaderboard' } },
    { icon: '⚖️', title: 'Punishments', items: ['After several lost duels the winner picks a fun task. Nobody has to do it.'] },
    { icon: '🛡️', title: 'Safety and privacy', items: ['Report content or block players under Friends.', 'Change your password, download your data or delete your account in Settings.'], link: { to: '/settings', label: 'Settings' } },
  ],
  improve: [
    { icon: '⏱️', title: 'A little every day', items: ['15 minutes daily usually beat two hours once a week. Tie it to a habit, such as your morning coffee.'] },
    { icon: '🔁', title: 'Recall, do not reread', items: ['Say the answer before you flip the card. Trying to remember is what makes it stick.', 'Do due cards first, new words second.'] },
    { icon: '🎨', title: 'Learn nouns with their article', items: ['Never “Tisch”, always “der Tisch”, best with the plural: der Tisch, die Tische.', 'Endings help: -ung, -heit, -keit are die; -chen is das.'] },
    { icon: '💬', title: 'Whole phrases, not single words', items: ['Learn “auf jeden Fall” or “ich freue mich auf …” as one piece. You will speak faster.'] },
    { icon: '🗣️', title: 'Speak out loud', items: ['Read every example aloud. Repeat after the audio, then try without it.', 'Describe your day in five sentences, even alone.'] },
    { icon: '🎧', title: 'Listen a lot', items: ['Use slow news, podcasts or series with German subtitles. Understanding most of it is enough.'] },
    { icon: '✍️', title: 'Use new words the same day', items: ['Write one message or sentence with each of your five words.'] },
    { icon: '🧩', title: 'Love your mistakes', items: ['Review wrong answers after the duel and flag those words.', 'Pick one grammar topic a week instead of everything at once.'] },
    { icon: '📅', title: 'A good day in Wortduell (about 20 minutes)', items: ['Add 5 words (5 min)', 'Due cards (7 min)', 'Daily duel (4 min)', 'One grammar or speaking round (4 min)'] },
  ],
}

const de: typeof en = {
  start: [
    { icon: '1️⃣', title: 'Niveau einstellen', items: ['Wähle in den Einstellungen A1 bis C2. Grammatik, Sätze und Sprechen richten sich danach.', 'Unsicher? Fang ein Niveau tiefer an. Erfolge halten dich dran.'], link: { to: '/settings', label: 'Einstellungen' } },
    { icon: '2️⃣', title: 'Fünf Wörter hinzufügen', items: ['Jeden Tag kannst du bis zu 5 Wörter hinzufügen, die dir begegnet sind.', 'Gib einen Beispielsatz an: Dann kommt das Wort auch in Lücken- und Satzfragen vor.'], link: { to: '/vocabulary/add', label: 'Wort hinzufügen' } },
    { icon: '3️⃣', title: 'Freunde finden', items: ['Suche nach dem Benutzernamen und sende eine Anfrage. Freunde spielen das Tagesduell gegeneinander.'], link: { to: '/friends', label: 'Freunde' } },
    { icon: '4️⃣', title: 'Tagesduell spielen', items: ['Ein Quiz am Tag, für alle gleich, bis Mitternacht Berliner Zeit.', 'Richtige Antworten geben 10 Punkte, schnelle 5 dazu.'], link: { to: '/duel', label: 'Duell' } },
  ],
  features: [
    { icon: '🃏', title: 'Karteikarten', items: ['Tippen dreht die Karte um. Nach rechts wischen, wenn du es wusstest, nach links zum Üben.', 'Karten kommen zurück, kurz bevor du sie vergessen würdest.', '10.000 häufige Wörter sind eingebaut, nach Niveau und Thema sortiert.'], link: { to: '/learn', label: 'Lernen' } },
    { icon: '🚩', title: 'Markierte Wörter', items: ['Tippe bei einem häufigen Wort auf die Flagge. Es kommt spätestens alle zwei Tage wieder.'] },
    { icon: '👆', title: 'Alle Wörter', items: ['Wische durch die Wörter der Spieler. Reagiere, speichere eine Merkhilfe oder stimme für die beste.', 'In den Einstellungen wählst du Wörter von allen Spielern oder nur von Freunden.'], link: { to: '/words', label: 'Alle Wörter' } },
    { icon: '🎯', title: 'Herausforderungen', items: ['Schreib 5 Fragen für einen Freund oder spielt ein Live-Duell (10 XP pro Sieg).', 'Nach Fehlern kannst du eine Nachricht hinterlassen, zum Beispiel „Ich wusste es!“.'], link: { to: '/challenges', label: 'Herausforderungen' } },
    { icon: '🎓', title: 'Grammatik-Akademie (B1–C1)', items: ['Öffnet sich ab Level 3, Entdecker (1.000 XP).', '25 Lektionen: Regeln und Beispiele lesen, dann üben. Eine fehlerfreie Runde gibt 3 Sterne.', 'Falsche Antworten landen im Fehler-Training. Der Tages-Mix hält deine Serie am Leben.'], link: { to: '/learn/academy', label: 'Grammatik-Akademie' } },
    { icon: '🧠', title: 'Grammatik, Sätze, Sprechen', items: ['Kurze Übungen zu Artikeln, Fällen und Wortstellung.', 'Bilde deutsche Sätze aus dem Englischen oder lies laut vor und prüfe deine Aussprache.'], link: { to: '/learn', label: 'Lernen' } },
    { icon: '🏆', title: 'XP, Stufen und Serien', items: ['XP gibt es für Wörter, Wiederholungen, Duelle und Übungen.', 'Pro Tag gibt es höchstens 150 XP. Die höchste Stufe, Deutsch-Champion, braucht 50.000 XP – etwa ein Jahr tägliches Spielen.', 'Jeder Tag ohne deine 5 Wörter kostet 200 XP, jedes verpasste Duell weitere 200 XP.', 'Jede Tagesaufgabe unter Lernen → Tagesaufgaben, die um Mitternacht noch offen ist, kostet 25 XP. Hören und Sprechen sind ausgenommen.', 'Einen Tag verpasst? Die Serie lässt sich am nächsten Tag für 10 % deiner XP (mindestens 50) retten.', 'Teamziel: 100 Wörter pro Woche mit Freunden bringen 25 XP.'], link: { to: '/leaderboard', label: 'Rangliste' } },
    { icon: '⚖️', title: 'Strafen', items: ['Nach mehreren verlorenen Duellen wählt der Sieger eine lustige Aufgabe. Niemand muss sie machen.'] },
    { icon: '🛡️', title: 'Sicherheit und Datenschutz', items: ['Melde Inhalte oder blockiere Spieler unter Freunde.', 'Passwort ändern, Daten herunterladen oder Konto löschen: alles in den Einstellungen.'], link: { to: '/settings', label: 'Einstellungen' } },
  ],
  improve: [
    { icon: '⏱️', title: 'Jeden Tag ein bisschen', items: ['15 Minuten täglich bringen meist mehr als zwei Stunden einmal pro Woche. Verbinde es mit einer Gewohnheit, etwa dem Morgenkaffee.'] },
    { icon: '🔁', title: 'Erinnern statt wiederlesen', items: ['Sag die Antwort, bevor du umdrehst. Das Erinnern selbst macht das Wort fest.', 'Erst fällige Karten, dann neue Wörter.'] },
    { icon: '🎨', title: 'Nomen mit Artikel lernen', items: ['Nie „Tisch“, immer „der Tisch“, am besten mit Plural: der Tisch, die Tische.', 'Endungen helfen: -ung, -heit, -keit sind die; -chen ist das.'] },
    { icon: '💬', title: 'Ganze Wendungen statt Einzelwörter', items: ['Lerne „auf jeden Fall“ oder „ich freue mich auf …“ als Ganzes. So sprichst du schneller.'] },
    { icon: '🗣️', title: 'Laut sprechen', items: ['Lies jedes Beispiel laut. Sprich nach, dann ohne Ton.', 'Beschreibe deinen Tag in fünf Sätzen, auch allein.'] },
    { icon: '🎧', title: 'Viel hören', items: ['Langsame Nachrichten, Podcasts oder Serien mit deutschen Untertiteln. Es reicht, wenn du das meiste verstehst.'] },
    { icon: '✍️', title: 'Neue Wörter am selben Tag benutzen', items: ['Schreib mit jedem deiner fünf Wörter eine Nachricht oder einen Satz.'] },
    { icon: '🧩', title: 'Fehler sind Gold wert', items: ['Sieh dir nach dem Duell die falschen Antworten an und markiere diese Wörter.', 'Nimm dir ein Grammatikthema pro Woche vor statt alles auf einmal.'] },
    { icon: '📅', title: 'Ein guter Tag in Wortduell (etwa 20 Minuten)', items: ['5 Wörter hinzufügen (5 Min.)', 'Fällige Karten (7 Min.)', 'Tagesduell (4 Min.)', 'Eine Runde Grammatik oder Sprechen (4 Min.)'] },
  ],
}

export const GUIDE: Record<Lang, typeof en> = { en, de }
