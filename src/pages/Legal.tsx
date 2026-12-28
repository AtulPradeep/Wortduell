import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { LEGAL_VERSION, operator, operatorComplete } from '../lib/operator'

// The legal texts are German on purpose, in both app languages.
export type LegalPage = 'impressum' | 'datenschutz' | 'nutzung'

const TITLE: Record<LegalPage, string> = {
  impressum: 'Impressum',
  datenschutz: 'Datenschutzerklärung',
  nutzung: 'Nutzungsbedingungen',
}

export default function Legal({ page }: { page: LegalPage }) {
  return (
    <div lang="de" className="mx-auto min-h-dvh w-full max-w-2xl px-4 pb-safe pt-safe">
      <header className="flex items-center gap-2 pb-3 pt-2">
        <Link to="/" aria-label="Zurück" className="-ml-2 grid size-11 shrink-0 place-items-center rounded-2xl text-ink-soft active:bg-sunken">
          <ChevronLeft className="size-7" />
        </Link>
        <h1 className="min-w-0 hyphens-auto break-words font-display text-2xl font-extrabold">{TITLE[page]}</h1>
      </header>
      {!operatorComplete && (
        <p className="mb-4 rounded-2xl bg-bad-soft p-4 font-bold text-bad">Die Angaben zum Betreiber fehlen noch. Diese Seite ist so nicht vollständig.</p>
      )}
      <article className="space-y-3 pb-10 leading-relaxed">
        {page === 'impressum' ? <Impressum /> : page === 'datenschutz' ? <Datenschutz /> : <Nutzung />}
      </article>
      <nav className="flex flex-wrap gap-x-4 gap-y-1 border-t border-line py-4 text-sm font-bold text-brand">
        {(Object.keys(TITLE) as LegalPage[]).filter((p) => p !== page).map((p) => (
          <Link key={p} to={`/${p}`} className="py-2">{TITLE[p]}</Link>
        ))}
      </nav>
    </div>
  )
}

function H({ children }: { children: ReactNode }) {
  return <h2 className="pt-4 font-display text-lg font-extrabold">{children}</h2>
}

function Ul({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1 pl-5">{children}</ul>
}

function Contact() {
  return (
    <p>
      {operator.name || '[Name fehlt]'}
      {(operator.address.length ? operator.address : ['[Anschrift fehlt]']).map((l) => (
        <span key={l} className="block">{l}</span>
      ))}
      <span className="block">E-Mail: {operator.email ? <a className="text-brand underline" href={`mailto:${operator.email}`}>{operator.email}</a> : '[E-Mail fehlt]'}</span>
    </p>
  )
}

function Impressum() {
  return (
    <>
      <H>Angaben gemäß § 5 DDG</H>
      <Contact />
      <H>Verantwortlich für den Inhalt</H>
      <p>{operator.name || '[Name fehlt]'}, Anschrift wie oben</p>
      <p>Wortduell ist ein privates, kostenloses Lernspiel ohne Werbung.</p>
      <H>Quellen</H>
      <Ul>
        <li>Lernwörter: Wiktionary (über kaikki.org, CC BY-SA 4.0), Tatoeba (CC BY 2.0 FR) und FrequencyWords (CC BY-SA 4.0), ausgewählt und gekürzt.</li>
        <li>
          Wörterbuch im Übersetzer: Ding-Wörterbuch Deutsch–Englisch, © 1995–2020 Frank Richter, TU Chemnitz,{' '}
          <a className="text-brand underline" href="https://dict.tu-chemnitz.de/" target="_blank" rel="noreferrer">dict.tu-chemnitz.de</a>, GNU General Public License Version 2 oder später.
          Umgewandelt in das Format der App; die umgewandelten Dateien liegen unter /dict/ und sind damit frei abrufbar.
        </li>
        <li>
          Beispielsätze: <a className="text-brand underline" href="https://tatoeba.org" target="_blank" rel="noreferrer">Tatoeba</a>, CC BY 2.0 FR, automatisch den Wörtern zugeordnet.
          Mit „Beispielsatz schreiben lassen“ erzeugte Sätze stammen von einer KI und können Fehler enthalten.
        </li>
        <li>Schriften: Nunito und Bricolage Grotesque (SIL Open Font License).</li>
      </Ul>
    </>
  )
}

function Datenschutz() {
  return (
    <>
      <p className="text-sm font-semibold text-ink-soft">Stand: {LEGAL_VERSION.split('-').reverse().join('.')}</p>
      <H>1. Verantwortlicher</H>
      <Contact />

      <H>2. Welche Daten wir verarbeiten</H>
      <Ul>
        <li><b>Konto:</b> E-Mail-Adresse, Passwort (nur als Hash), Name, Benutzername, Avatar, Zeitpunkt und Version der Zustimmung zu den Nutzungsbedingungen.</li>
        <li><b>Spiel und Lernen:</b> von dir hinzugefügte Wörter, Antworten, Punkte, Serien, Lernstand, Duelle, Herausforderungen, Nachrichten zu falschen Antworten, Reaktionen, Merkhilfen, Meldungen, Blockierungen, Strafen, Nutzungszeit pro Tag (nur für dich sichtbar).</li>
        <li><b>Kontakte in der App:</b> Freundschaften und Freundschaftsanfragen.</li>
        <li><b>Notizen:</b> Wörter, Bedeutungen und Texte, die du in deinen Notizen speicherst.</li>
        <li><b>Lernstand zum Abgleich zwischen deinen Geräten:</b> Fortschritt in der Grammatik-Akademie, Lernstand und Markierungen der eingebauten Wörter, deine gespeicherten Fehler („Meine Fehler“) und deine Lernstatistik (Antworten pro Tag, gelernte Wörter, Trefferquote pro Grammatikthema). Nur du kannst diese Daten sehen.</li>
        <li><b>Spiel „Überleben“:</b> deine beste Punktzahl pro Woche. Deine Freunde sehen sie in der Wochen-Bestenliste.</li>
        <li><b>Neujahrs-Challenge:</b> deine Antworten, Punkte, Platzierung und deine Urkunde.</li>
        <li><b>Einstellungen:</b> Sprache, Design, Lernniveau, Erinnerungszeiten.</li>
        <li><b>Technische Daten:</b> IP-Adresse, Zeitpunkt, aufgerufene Adresse, Browserangaben in Server-Protokollen.</li>
      </Ul>

      <H>3. Zwecke und Rechtsgrundlagen</H>
      <Ul>
        <li>Bereitstellung des Kontos und des Spiels: Vertrag (Art. 6 Abs. 1 lit. b DSGVO).</li>
        <li>Sicherheit, Fehlersuche, Schutz vor Missbrauch (einschließlich Server-Protokolle): berechtigtes Interesse an einem sicheren Betrieb (Art. 6 Abs. 1 lit. f DSGVO).</li>
        <li>Online-Übersetzung und KI-Vorschläge, die du selbst auslöst: Bereitstellung der von dir gewünschten Funktion (Art. 6 Abs. 1 lit. b DSGVO).</li>
        <li>Spracherkennung und Mitteilungen: deine Einwilligung (Art. 6 Abs. 1 lit. a DSGVO). Du kannst sie jederzeit für die Zukunft widerrufen, in den Einstellungen der App oder deines Browsers.</li>
      </Ul>
      <p>E-Mail-Adresse, Name, Benutzername und Passwort sind für das Konto erforderlich. Ohne sie kannst du die App nicht nutzen.</p>

      <H>4. Wer deine Daten sieht</H>
      <Ul>
        <li><b>Alle angemeldeten Spieler:</b> Name, Benutzername, Avatar, deine Wörter, Merkhilfen und die Anzahl der Reaktionen. Wer deine vollständige E-Mail-Adresse kennt, kann dich darüber finden.</li>
        <li><b>Deine Freunde:</b> zusätzlich Punkte, Serien, Duellergebnisse sowie Antworten und Nachrichten, sobald sie selbst gespielt haben, und deine Spielerstatistik (zum Beispiel Fehler je Fragetyp und deine häufigsten falschen Wörter aus vergangenen Duellen).</li>
        <li><b>Alle Spieler der Neujahrs-Challenge:</b> Name, Avatar, Punkte und Platz in der Rangliste der Challenge. Der Name des Champions des Jahres wird allen Spielern mitgeteilt und in seinem Profil angezeigt.</li>
        <li><b>Nur du:</b> deine Notizen, deine Urkunden und deine Nutzungszeit.</li>
        <li><b>Der Administrator:</b> zusätzlich E-Mail-Adresse, Kontostatus sowie Meldungen mit dem gemeldeten Inhalt und dem Namen der meldenden Person. Auf deine Anfrage setzt er ein vorläufiges Passwort, das du sofort ändern musst.</li>
      </Ul>

      <H>5. Dienstleister</H>
      <Ul>
        <li><b>Supabase</b> (Supabase, Inc.): Anmeldung, Datenbank und Live-Aktualisierung. Speicherort: {operator.dataRegion || '[Region fehlt]'}.</li>
        <li><b>Netlify</b> (Netlify, Inc., USA): Auslieferung der App. Dabei fallen technische Daten an. Netlify kann ein Skript für das Hinweisfeld „Powered by Netlify“ einbinden.</li>
        <li><b>MyMemory</b> (Translated srl, Italien): nur wenn du im Übersetzer auf „Online übersetzen“ tippst. Dann geht der eingegebene Text direkt von deinem Gerät an diesen Dienst, dabei auch deine IP-Adresse. Das eingebaute Wörterbuch funktioniert ohne ihn. Gib dort keine persönlichen Angaben ein.</li>
        <li><b>Anthropic</b> (Anthropic, PBC, USA): nur wenn du beim Hinzufügen eines Wortes einen KI-Vorschlag anforderst oder im Übersetzer „Beispielsatz schreiben lassen“ antippst. Übermittelt wird über unseren Server nur das Wort, nicht dein Name, deine E-Mail-Adresse oder deine IP-Adresse.</li>
      </Ul>
      <p>
        Das Wörterbuch und die Beispielsätze werden von unserem eigenen Angebot geladen (über Netlify). Dabei erfährt kein weiterer Anbieter, wonach du suchst.
      </p>
      <p>
        Einige Anbieter haben ihren Sitz in den USA, eine Verarbeitung dort ist daher möglich. Sie erfolgt nur, soweit die Voraussetzungen der Art. 44 ff. DSGVO
        erfüllt sind, etwa durch einen Angemessenheitsbeschluss oder Standardvertragsklauseln.
      </p>

      <H>6. Spracherkennung</H>
      <p>
        Die Sprechübung nutzt die Spracherkennung deines Browsers. Je nach Browser wird die Aufnahme dafür an dessen Anbieter (zum Beispiel Google oder Apple)
        übertragen. Das geschieht nur, wenn du vorher zustimmst. Wir selbst speichern keine Aufnahmen. Ohne Zustimmung kannst du dich selbst bewerten.
      </p>

      <H>7. Cookies und Speicherung auf deinem Gerät</H>
      <p>
        Wortduell setzt <b>keine Cookies</b> und nutzt <b>keine Werbung, kein Tracking und keine Analysedienste</b>. Deshalb gibt es auch kein Cookie-Banner.
        Im Speicher deines Browsers (Local Storage, Session Storage, Cache) legen wir nur ab, was für die von dir gewünschten Funktionen unbedingt erforderlich ist
        (§ 25 Abs. 2 Nr. 2 TDDDG). Diese Daten bleiben auf deinem Gerät und werden nicht an uns übertragen, soweit nicht anders angegeben:
      </p>
      <Ul>
        <li><b>Anmeldung:</b> deine Sitzung bei Supabase, damit du angemeldet bleibst (bis zur Abmeldung).</li>
        <li><b>Einstellungen:</b> Sprache, Design, Ton und Vibration, Vorlesen, Artikelfarben, Erinnerungen, Feuerwerk/Schneefall, Zustimmung zur Spracherkennung.</li>
        <li><b>Lernen:</b> Lernstand und Markierungen der eingebauten Wörter, gespeicherte Fehler, Fortschritt in Akademie und Spielen, zuletzt gesehene Grammatik- und Satzübungen (damit sich nichts wiederholt). Akademie-Fortschritt, Lernstand und Markierungen der eingebauten Wörter, gespeicherte Fehler und die Lernstatistik werden zusätzlich in deinem Konto gespeichert, damit du auf allen Geräten denselben Stand hast (siehe Abschnitt 2).</li>
        <li><b>Übersetzer:</b> deine letzten 10 Übersetzungen und von der KI geschriebene Beispielsätze (höchstens 300).</li>
        <li><b>App-Dateien und Wörterbuch:</b> die App selbst und bereits geladene Teile des Wörterbuchs, damit die App schnell startet und offline funktioniert.</li>
        <li><b>Begrüßung:</b> ein Hinweis für die laufende Sitzung, dass die Startanimation schon gezeigt wurde.</li>
      </Ul>
      <p>
        Du kannst diese Daten jederzeit löschen, indem du die Website-Daten in deinem Browser löschst oder die App entfernst. Danach musst du dich neu anmelden;
        der Lernstand der eingebauten Wörter geht dabei verloren. Schriften werden von unserem eigenen Angebot geladen, nicht von Google.
      </p>

      <H>8. Speicherdauer</H>
      <p>
        Mitteilungen löschen wir nach 90 Tagen, erledigte Meldungen nach 180 Tagen, das Lernprotokoll und die Nutzungszeit nach 2 Jahren. Die übrigen Daten bleiben gespeichert, bis du dein Konto löschst. Danach werden sie aus der laufenden Datenbank entfernt. Von dir hinzugefügte Wörter bleiben ohne
        Namen erhalten. In Sicherungskopien und Protokollen der Dienstleister können Daten noch für deren übliche Aufbewahrungszeit vorhanden sein.
      </p>

      <H>9. Deine Rechte</H>
      <p>
        Du hast das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung und Datenübertragbarkeit (Art. 15 bis 18 und 20 DSGVO). Unter
        Einstellungen → Datenschutz kannst du deine Daten herunterladen und dein Konto löschen.
      </p>
      <p>
        <b>Widerspruch:</b> Soweit wir Daten auf Grundlage berechtigter Interessen verarbeiten, kannst du aus Gründen, die sich aus deiner besonderen Situation ergeben,
        jederzeit widersprechen (Art. 21 DSGVO).
      </p>
      <p>Du kannst dich bei einer Datenschutz-Aufsichtsbehörde beschweren (Art. 77 DSGVO), zum Beispiel an deinem Wohnort.</p>
      <p>Eine automatisierte Entscheidungsfindung oder ein Profiling im Sinne von Art. 22 DSGVO findet nicht statt.</p>

      <H>10. Mindestalter</H>
      <p>Wortduell richtet sich an Personen ab 16 Jahren.</p>
    </>
  )
}

function Nutzung() {
  return (
    <>
      <p className="text-sm font-semibold text-ink-soft">Stand: {LEGAL_VERSION.split('-').reverse().join('.')}</p>
      <H>1. Das Angebot</H>
      <p>Wortduell ist ein kostenloses Spiel zum Deutschlernen. Ein Anspruch auf ständige Verfügbarkeit oder bestimmte Funktionen besteht nicht.</p>
      <H>2. Konto</H>
      <p>Du musst mindestens 16 Jahre alt sein. Jede Person kann sich registrieren; der Administrator kann Konten sperren. Halte dein Passwort geheim und nutze nur ein Konto.</p>
      <H>3. Deine Inhalte</H>
      <p>
        Für Wörter, Fragen, Nachrichten, Merkhilfen und Strafen bist du selbst verantwortlich. Nicht erlaubt sind rechtswidrige, beleidigende, diskriminierende, sexuelle oder
        bedrohende Inhalte, fremde personenbezogene Daten und Inhalte, an denen du keine Rechte hast. Du erlaubst uns, deine Inhalte in der App anzuzeigen.
      </p>
      <H>4. Fairness</H>
      <p>Betrug, automatisierte Nutzung und Angriffe auf die App sind nicht erlaubt. Strafen sind ein Spaß unter Freunden: Niemand ist verpflichtet, sie auszuführen.</p>
      <H>5. XP, Titel und Neujahrs-Challenge</H>
      <p>
        XP, Serien, Titel, Urkunden und Preise der Neujahrs-Challenge sind Spielwerte ohne Geldwert. Sie können nicht ausgezahlt, gekauft oder übertragen werden.
        An der Neujahrs-Challenge kann jede Person einmal teilnehmen; maßgeblich sind die gespeicherten Antworten. Bei Betrug oder technischen Fehlern können
        Ergebnisse, XP und Urkunden berichtigt oder entfernt werden. Urkunden sind Erinnerungen an ein Spiel, keine Bescheinigung über Sprachkenntnisse.
      </p>
      <H>6. Wörterbuch, Übersetzung und KI</H>
      <p>
        Übersetzungen, Wörterbucheinträge, Beispielsätze und KI-Vorschläge werden automatisch erstellt oder zugeordnet und können falsch oder unpassend sein.
        Prüfe sie, bevor du dich darauf verlässt. Für die Online-Übersetzung gelten zusätzlich die Bedingungen von MyMemory.
      </p>
      <H>7. Meldungen und Sperrung</H>
      <p>
        Wörter, Merkhilfen, Nachrichten, Prüfungen und Spieler kannst du in der App melden, Spieler auch blockieren. Anderes meldest du über die Kontaktadresse im Impressum. Bei Verstößen können Inhalte entfernt und Konten gesperrt werden. Gegen eine
        Sperrung kannst du dich über dieselbe Adresse wenden.
      </p>
      <H>8. Haftung</H>
      <p>
        Wir haften unbeschränkt bei Vorsatz und grober Fahrlässigkeit, bei Verletzung von Leben, Körper oder Gesundheit und nach dem Produkthaftungsgesetz. Bei einfacher Fahrlässigkeit
        haften wir nur für die Verletzung wesentlicher Vertragspflichten und begrenzt auf den vorhersehbaren, typischen Schaden. Lerninhalte können Fehler enthalten.
      </p>
      <H>9. Ende der Nutzung</H>
      <p>Du kannst dein Konto jederzeit in den Einstellungen löschen.</p>
      <H>10. Änderungen</H>
      <p>Wenn sich diese Bedingungen ändern, zeigen wir dir die neue Fassung beim nächsten Öffnen der App. Du kannst sie annehmen oder dein Konto löschen.</p>
      <H>11. Recht</H>
      <p>Es gilt deutsches Recht. Zwingende Verbraucherschutzvorschriften deines Wohnsitzlandes bleiben unberührt.</p>
    </>
  )
}
