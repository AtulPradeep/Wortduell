import type { Level } from '../lib/types'
import { COMMON_WORDS } from './common'

export interface SpeakingItem {
  id: string
  level: Level
  german: string
  english: string
}

export const SPEAKING: SpeakingItem[] = [
  { id: 'sp01', level: 'A1', german: 'Guten Morgen, wie geht es dir?', english: 'Good morning, how are you?' },
  { id: 'sp02', level: 'A1', german: 'Ich heiße Anna und komme aus Indien.', english: 'My name is Anna and I come from India.' },
  { id: 'sp03', level: 'A1', german: 'Ich hätte gern einen Kaffee, bitte.', english: 'I would like a coffee, please.' },
  { id: 'sp04', level: 'A1', german: 'Wo ist der Bahnhof?', english: 'Where is the train station?' },
  { id: 'sp05', level: 'A1', german: 'Das Wetter ist heute schön.', english: 'The weather is nice today.' },
  { id: 'sp06', level: 'A1', german: 'Wir wohnen in einer kleinen Wohnung.', english: 'We live in a small apartment.' },
  { id: 'sp07', level: 'A1', german: 'Kannst du das bitte wiederholen?', english: 'Can you repeat that, please?' },
  { id: 'sp08', level: 'A1', german: 'Die Rechnung, bitte.', english: 'The bill, please.' },
  { id: 'sp09', level: 'A2', german: 'Am Wochenende gehen wir oft spazieren.', english: 'At the weekend we often go for walks.' },
  { id: 'sp10', level: 'A2', german: 'Ich habe morgen einen Termin beim Arzt.', english: 'I have a doctor’s appointment tomorrow.' },
  { id: 'sp11', level: 'A2', german: 'Gestern sind wir mit dem Zug nach München gefahren.', english: 'Yesterday we took the train to Munich.' },
  { id: 'sp12', level: 'A2', german: 'Könnten Sie bitte langsamer sprechen?', english: 'Could you please speak more slowly?' },
  { id: 'sp13', level: 'A2', german: 'Ich freue mich auf den Urlaub.', english: 'I am looking forward to the holiday.' },
  { id: 'sp14', level: 'A2', german: 'Eichhörnchen sind süß.', english: 'Squirrels are cute.' },
  { id: 'sp15', level: 'B1', german: 'Ich lerne Deutsch, weil ich hier arbeiten möchte.', english: 'I am learning German because I want to work here.' },
  { id: 'sp16', level: 'B1', german: 'Wenn ich mehr Zeit hätte, würde ich öfter kochen.', english: 'If I had more time, I would cook more often.' },
  { id: 'sp17', level: 'B1', german: 'Obwohl es regnet, fahren wir mit dem Fahrrad.', english: 'Although it is raining, we are going by bike.' },
  { id: 'sp18', level: 'B1', german: 'Die Wohnung, die wir gestern gesehen haben, war sehr hell.', english: 'The apartment we saw yesterday was very bright.' },
  { id: 'sp19', level: 'B1', german: 'Fischers Fritz fischt frische Fische.', english: 'Fisherman Fritz fishes fresh fish (tongue twister).' },
  { id: 'sp20', level: 'B2', german: 'Es wäre schön, wenn wir uns bald wiedersehen würden.', english: 'It would be nice if we saw each other again soon.' },
  { id: 'sp21', level: 'B2', german: 'Die Besprechung wurde auf nächste Woche verschoben.', english: 'The meeting was postponed until next week.' },
  { id: 'sp22', level: 'B2', german: 'Trotz des schlechten Wetters war der Ausflug wunderbar.', english: 'Despite the bad weather, the trip was wonderful.' },
  { id: 'sp23', level: 'B2', german: 'Ich bin davon überzeugt, dass wir das schaffen.', english: 'I am convinced that we can manage it.' },
  { id: 'sp24', level: 'C1', german: 'Je mehr man übt, desto selbstverständlicher wird die Aussprache.', english: 'The more you practise, the more natural the pronunciation becomes.' },
  { id: 'sp25', level: 'C1', german: 'Hätte ich das gewusst, wäre ich früher gekommen.', english: 'Had I known that, I would have come earlier.' },
  { id: 'sp26', level: 'C1', german: 'Die Herausforderungen der Digitalisierung betreffen die gesamte Gesellschaft.', english: 'The challenges of digitalisation affect the whole of society.' },
  // ---------------------------------------------------------------- more
  { id: 'sp27', level: 'A1', german: 'Entschuldigung, wie spät ist es?', english: 'Excuse me, what time is it?' },
  { id: 'sp28', level: 'A1', german: 'Ich spreche ein bisschen Deutsch.', english: 'I speak a little German.' },
  { id: 'sp29', level: 'A1', german: 'Was kostet das Brot?', english: 'How much is the bread?' },
  { id: 'sp30', level: 'A1', german: 'Mein Bruder wohnt in Berlin.', english: 'My brother lives in Berlin.' },
  { id: 'sp31', level: 'A1', german: 'Ich trinke gern Tee mit Milch.', english: 'I like drinking tea with milk.' },
  { id: 'sp32', level: 'A1', german: 'Heute ist Montag und morgen ist Dienstag.', english: 'Today is Monday and tomorrow is Tuesday.' },
  { id: 'sp33', level: 'A1', german: 'Wie heißt du?', english: 'What is your name?' },
  { id: 'sp34', level: 'A1', german: 'Ich verstehe das nicht.', english: 'I do not understand that.' },
  { id: 'sp35', level: 'A1', german: 'Wir haben zwei Katzen und einen Hund.', english: 'We have two cats and a dog.' },
  { id: 'sp36', level: 'A1', german: 'Zwölf Züge fahren zügig nach Zürich.', english: 'Twelve trains travel swiftly to Zurich (tongue twister).' },
  { id: 'sp37', level: 'A1', german: 'Bis morgen, schönen Abend noch!', english: 'See you tomorrow, have a nice evening!' },
  { id: 'sp38', level: 'A2', german: 'Ich hätte gern ein Zimmer für zwei Nächte.', english: 'I would like a room for two nights.' },
  { id: 'sp39', level: 'A2', german: 'Wie komme ich am besten zum Flughafen?', english: 'What is the best way to the airport?' },
  { id: 'sp40', level: 'A2', german: 'Letzten Sommer haben wir am Meer gezeltet.', english: 'Last summer we camped by the sea.' },
  { id: 'sp41', level: 'A2', german: 'Mir ist kalt, kannst du das Fenster zumachen?', english: 'I am cold, can you close the window?' },
  { id: 'sp42', level: 'A2', german: 'Ich muss noch schnell einkaufen gehen.', english: 'I still have to go shopping quickly.' },
  { id: 'sp43', level: 'A2', german: 'Der Zug hat leider zwanzig Minuten Verspätung.', english: 'Unfortunately the train is twenty minutes late.' },
  { id: 'sp44', level: 'A2', german: 'Brautkleid bleibt Brautkleid und Blaukraut bleibt Blaukraut.', english: 'A wedding dress stays a wedding dress and red cabbage stays red cabbage (tongue twister).' },
  { id: 'sp45', level: 'A2', german: 'Kannst du mir bitte das Salz geben?', english: 'Can you pass me the salt, please?' },
  { id: 'sp46', level: 'A2', german: 'Am Sonntag schlafe ich immer lange.', english: 'On Sundays I always sleep in.' },
  { id: 'sp47', level: 'A2', german: 'Ich fühle mich heute nicht so gut.', english: 'I do not feel so well today.' },
  { id: 'sp48', level: 'B1', german: 'Ich würde gern einen Termin für nächste Woche vereinbaren.', english: 'I would like to make an appointment for next week.' },
  { id: 'sp49', level: 'B1', german: 'Seitdem ich hier wohne, fahre ich jeden Tag mit dem Rad.', english: 'Since I have lived here, I cycle every day.' },
  { id: 'sp50', level: 'B1', german: 'Könnten Sie mir erklären, wie das funktioniert?', english: 'Could you explain to me how that works?' },
  { id: 'sp51', level: 'B1', german: 'Ich bin mir nicht sicher, ob ich das schaffe.', english: 'I am not sure whether I can manage it.' },
  { id: 'sp52', level: 'B1', german: 'Nachdem wir gegessen hatten, gingen wir ins Kino.', english: 'After we had eaten, we went to the cinema.' },
  { id: 'sp53', level: 'B1', german: 'Es tut mir leid, dass ich zu spät gekommen bin.', english: 'I am sorry that I came late.' },
  { id: 'sp54', level: 'B1', german: 'Blaukraut bleibt Blaukraut und Brautkleid bleibt Brautkleid.', english: 'Red cabbage stays red cabbage and a wedding dress stays a wedding dress.' },
  { id: 'sp55', level: 'B1', german: 'Meiner Meinung nach sollten wir früher anfangen.', english: 'In my opinion we should start earlier.' },
  { id: 'sp56', level: 'B1', german: 'Ich interessiere mich sehr für Geschichte und Kunst.', english: 'I am very interested in history and art.' },
  { id: 'sp57', level: 'B2', german: 'Es hängt davon ab, wie viel Zeit wir zur Verfügung haben.', english: 'It depends on how much time we have available.' },
  { id: 'sp58', level: 'B2', german: 'Ich möchte mich über den schlechten Service beschweren.', english: 'I would like to complain about the poor service.' },
  { id: 'sp59', level: 'B2', german: 'Hätten wir früher gebucht, wäre es billiger gewesen.', english: 'Had we booked earlier, it would have been cheaper.' },
  { id: 'sp60', level: 'B2', german: 'Einerseits verstehe ich dich, andererseits sehe ich das anders.', english: 'On the one hand I understand you, on the other hand I see it differently.' },
  { id: 'sp61', level: 'B2', german: 'Der Vortrag, den ich gestern gehört habe, war äußerst spannend.', english: 'The talk I heard yesterday was extremely exciting.' },
  { id: 'sp62', level: 'B2', german: 'Wenn hinter Fliegen Fliegen fliegen, fliegen Fliegen Fliegen nach.', english: 'When flies fly behind flies, flies fly after flies (tongue twister).' },
  { id: 'sp63', level: 'B2', german: 'Sowohl die Mitarbeiter als auch die Kunden sind zufrieden.', english: 'Both the employees and the customers are satisfied.' },
  { id: 'sp64', level: 'C1', german: 'Angesichts der aktuellen Lage müssen wir unsere Strategie überdenken.', english: 'In view of the current situation we have to rethink our strategy.' },
  { id: 'sp65', level: 'C1', german: 'Es lässt sich nicht leugnen, dass der Klimawandel voranschreitet.', english: 'It cannot be denied that climate change is progressing.' },
  { id: 'sp66', level: 'C1', german: 'Die Ergebnisse der Untersuchung werfen zahlreiche Fragen auf.', english: 'The results of the investigation raise numerous questions.' },
  { id: 'sp67', level: 'C1', german: 'Der Potsdamer Postkutscher putzt den Potsdamer Postkutschkasten.', english: 'The Potsdam stagecoach driver cleans the Potsdam stagecoach box (tongue twister).' },
  { id: 'sp68', level: 'C1', german: 'Ungeachtet aller Bedenken wurde das Vorhaben umgesetzt.', english: 'Regardless of all concerns, the plan was carried out.' },
]

/** Example sentences from the built-in word bank, usable as extra speaking practice. */
export function wordBankSentences(level: Level): SpeakingItem[] {
  return COMMON_WORDS.filter((w) => {
    if (w.level !== level || !w.example_de || !w.example_en) return false
    const n = w.example_de.trim().split(/\s+/).length
    return n >= 4 && n <= 14
  }).map((w) => ({ id: `wb:${w.id}`, level, german: w.example_de!.trim(), english: w.example_en!.trim() }))
}
