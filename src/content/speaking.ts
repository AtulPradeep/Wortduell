import type { Level } from '../lib/types'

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
]
