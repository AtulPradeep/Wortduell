import type { Level } from '../lib/types'

export type GrammarTopic =
  | 'Articles'
  | 'Akkusativ'
  | 'Dativ'
  | 'Wechselpräpositionen'
  | 'Conjugation'
  | 'Separable verbs'
  | 'Modal verbs'
  | 'Perfekt'
  | 'Word order'
  | 'Adjective endings'
  | 'Comparatives'
  | 'Reflexive verbs'
  | 'Konjunktiv II'
  | 'Passiv'
  | 'Relative pronouns'

export interface GrammarExercise {
  id: string
  level: Level
  topic: GrammarTopic
  prompt: string
  options: string[]
  answer: string
  explanation: string
}

export const GRAMMAR: GrammarExercise[] = [
  // ---------------------------------------------------------------- A1
  { id: 'g01', level: 'A1', topic: 'Articles', prompt: '___ Tisch ist neu.', options: ['Der', 'Die', 'Das'], answer: 'Der', explanation: 'Tisch is masculine: der Tisch.' },
  { id: 'g02', level: 'A1', topic: 'Articles', prompt: '___ Mädchen spielt im Park.', options: ['Der', 'Die', 'Das'], answer: 'Das', explanation: 'Nouns ending in -chen are always neuter: das Mädchen.' },
  { id: 'g03', level: 'A1', topic: 'Articles', prompt: '___ Zeitung liegt auf dem Sofa.', options: ['Der', 'Die', 'Das'], answer: 'Die', explanation: 'Nouns ending in -ung are feminine: die Zeitung.' },
  { id: 'g04', level: 'A1', topic: 'Conjugation', prompt: 'Du ___ sehr gut Deutsch.', options: ['sprichst', 'sprecht', 'sprechst', 'spreche'], answer: 'sprichst', explanation: 'sprechen changes e → i for du/er: du sprichst.' },
  { id: 'g05', level: 'A1', topic: 'Conjugation', prompt: 'Wir ___ heute Abend ins Kino.', options: ['gehen', 'geht', 'gehst', 'gehe'], answer: 'gehen', explanation: 'wir takes the infinitive form: wir gehen.' },
  { id: 'g06', level: 'A1', topic: 'Conjugation', prompt: 'Er ___ jeden Morgen Kaffee.', options: ['trinkt', 'trinkst', 'trinken', 'trink'], answer: 'trinkt', explanation: 'er/sie/es → stem + -t: er trinkt.' },
  { id: 'g07', level: 'A1', topic: 'Conjugation', prompt: '___ du müde?', options: ['Bist', 'Ist', 'Bin', 'Seid'], answer: 'Bist', explanation: 'sein: du bist.' },
  { id: 'g08', level: 'A1', topic: 'Akkusativ', prompt: 'Ich habe ___ Bruder.', options: ['einen', 'ein', 'einem', 'eine'], answer: 'einen', explanation: 'haben takes the accusative; masculine ein → einen.' },
  { id: 'g09', level: 'A1', topic: 'Akkusativ', prompt: 'Wir kaufen ___ Auto.', options: ['ein', 'einen', 'eine', 'einem'], answer: 'ein', explanation: 'Neuter accusative stays ein: ein Auto.' },
  { id: 'g10', level: 'A1', topic: 'Word order', prompt: 'Heute ___ ich keine Zeit.', options: ['habe', 'ich habe', 'haben', 'hat'], answer: 'habe', explanation: 'Verb-second rule: the verb comes right after the first element (Heute habe ich…).' },
  { id: 'g11', level: 'A1', topic: 'Separable verbs', prompt: 'Ich ___ morgen um sechs Uhr ___.', options: ['stehe … auf', 'aufstehe … —', 'stehe … an', 'auf … stehe'], answer: 'stehe … auf', explanation: 'aufstehen is separable: the prefix goes to the end (Ich stehe … auf).' },
  { id: 'g12', level: 'A1', topic: 'Modal verbs', prompt: 'Ich ___ heute nicht arbeiten.', options: ['muss', 'musst', 'müssen', 'müsse'], answer: 'muss', explanation: 'ich muss — modal verbs have no ending in ich/er form; the infinitive goes to the end.' },

  // ---------------------------------------------------------------- A2
  { id: 'g13', level: 'A2', topic: 'Dativ', prompt: 'Ich helfe ___ Mann.', options: ['dem', 'den', 'der', 'des'], answer: 'dem', explanation: 'helfen takes the dative; masculine der → dem.' },
  { id: 'g14', level: 'A2', topic: 'Dativ', prompt: 'Das Buch gehört ___ Frau.', options: ['der', 'die', 'den', 'dem'], answer: 'der', explanation: 'gehören + dative; feminine die → der.' },
  { id: 'g15', level: 'A2', topic: 'Dativ', prompt: 'Wir fahren mit ___ Zug nach Hamburg.', options: ['dem', 'den', 'der', 'das'], answer: 'dem', explanation: 'mit always takes the dative: mit dem Zug.' },
  { id: 'g16', level: 'A2', topic: 'Dativ', prompt: 'Ich gebe ___ Kindern Schokolade.', options: ['den', 'die', 'dem', 'der'], answer: 'den', explanation: 'Dative plural: den + noun with -n (den Kindern).' },
  { id: 'g17', level: 'A2', topic: 'Akkusativ', prompt: 'Das Geschenk ist für ___ Vater.', options: ['meinen', 'meinem', 'mein', 'meiner'], answer: 'meinen', explanation: 'für always takes the accusative: für meinen Vater.' },
  { id: 'g18', level: 'A2', topic: 'Wechselpräpositionen', prompt: 'Ich lege das Buch auf ___ Tisch.', options: ['den', 'dem', 'der', 'das'], answer: 'den', explanation: 'Movement (wohin?) → accusative: auf den Tisch.' },
  { id: 'g19', level: 'A2', topic: 'Wechselpräpositionen', prompt: 'Das Buch liegt auf ___ Tisch.', options: ['dem', 'den', 'der', 'das'], answer: 'dem', explanation: 'Location (wo?) → dative: auf dem Tisch.' },
  { id: 'g20', level: 'A2', topic: 'Wechselpräpositionen', prompt: 'Wir gehen in ___ Küche.', options: ['die', 'der', 'den', 'dem'], answer: 'die', explanation: 'Movement into → accusative; feminine stays die.' },
  { id: 'g21', level: 'A2', topic: 'Perfekt', prompt: 'Gestern ___ wir nach Berlin gefahren.', options: ['sind', 'haben', 'hat', 'ist'], answer: 'sind', explanation: 'fahren (movement) forms the Perfekt with sein.' },
  { id: 'g22', level: 'A2', topic: 'Perfekt', prompt: 'Ich ___ eine Pizza gegessen.', options: ['habe', 'bin', 'hat', 'ist'], answer: 'habe', explanation: 'essen forms the Perfekt with haben.' },
  { id: 'g23', level: 'A2', topic: 'Perfekt', prompt: 'Sie hat das Fenster ___.', options: ['geöffnet', 'geöffnen', 'öffnet', 'geöffnetet'], answer: 'geöffnet', explanation: 'Regular verb: ge- + stem + -(e)t → geöffnet.' },
  { id: 'g24', level: 'A2', topic: 'Perfekt', prompt: 'Wann ___ du aufgestanden?', options: ['bist', 'hast', 'ist', 'hat'], answer: 'bist', explanation: 'aufstehen (change of state/position) uses sein.' },
  { id: 'g25', level: 'A2', topic: 'Word order', prompt: 'Ich lerne Deutsch, weil ich in Deutschland ___.', options: ['wohne', 'wohnen', 'wohnt', 'ich wohne'], answer: 'wohne', explanation: 'weil sends the conjugated verb to the end of the clause.' },
  { id: 'g26', level: 'A2', topic: 'Word order', prompt: 'Ich weiß nicht, ob er heute ___.', options: ['kommt', 'kommen', 'kommst', 'er kommt'], answer: 'kommt', explanation: 'ob introduces a subordinate clause: verb at the end.' },
  { id: 'g27', level: 'A2', topic: 'Comparatives', prompt: 'Mein Bruder ist ___ als ich.', options: ['älter', 'alter', 'am ältesten', 'mehr alt'], answer: 'älter', explanation: 'alt → älter (umlaut + -er) + als.' },
  { id: 'g28', level: 'A2', topic: 'Comparatives', prompt: 'Ich trinke ___ Tee als Kaffee.', options: ['lieber', 'gerner', 'mehr gern', 'am liebsten'], answer: 'lieber', explanation: 'gern → lieber → am liebsten (irregular).' },
  { id: 'g29', level: 'A2', topic: 'Reflexive verbs', prompt: 'Ich freue ___ auf das Wochenende.', options: ['mich', 'mir', 'sich', 'dich'], answer: 'mich', explanation: 'sich freuen auf + accusative reflexive pronoun: ich freue mich.' },
  { id: 'g30', level: 'A2', topic: 'Modal verbs', prompt: '___ du mir bitte helfen?', options: ['Kannst', 'Kann', 'Könnt', 'Können'], answer: 'Kannst', explanation: 'können: du kannst.' },
  { id: 'g31', level: 'A2', topic: 'Separable verbs', prompt: 'Kannst du mich morgen ___?', options: ['anrufen', 'rufen an', 'anrufst', 'rufst an'], answer: 'anrufen', explanation: 'With a modal verb the separable verb stays together as an infinitive at the end.' },

  // ---------------------------------------------------------------- B1
  { id: 'g32', level: 'B1', topic: 'Adjective endings', prompt: 'Ich trinke einen ___ Kaffee.', options: ['heißen', 'heiße', 'heißer', 'heißes'], answer: 'heißen', explanation: 'Accusative masculine after ein-word → -en.' },
  { id: 'g33', level: 'B1', topic: 'Adjective endings', prompt: 'Das ist ein ___ Auto.', options: ['schnelles', 'schnelle', 'schneller', 'schnellen'], answer: 'schnelles', explanation: 'Neuter nominative after ein → -es (ein schnelles Auto).' },
  { id: 'g34', level: 'B1', topic: 'Adjective endings', prompt: 'Ich wohne in der ___ Wohnung.', options: ['neuen', 'neue', 'neuer', 'neues'], answer: 'neuen', explanation: 'Dative after a definite article → -en.' },
  { id: 'g35', level: 'B1', topic: 'Adjective endings', prompt: 'Die ___ Frau ist meine Lehrerin.', options: ['nette', 'netten', 'netter', 'nettes'], answer: 'nette', explanation: 'Nominative feminine after die → -e.' },
  { id: 'g36', level: 'B1', topic: 'Relative pronouns', prompt: 'Das ist der Mann, ___ ich gestern gesehen habe.', options: ['den', 'der', 'dem', 'dessen'], answer: 'den', explanation: 'He is the object of sehen → accusative masculine: den.' },
  { id: 'g37', level: 'B1', topic: 'Relative pronouns', prompt: 'Die Frau, ___ ich geholfen habe, war sehr dankbar.', options: ['der', 'die', 'den', 'deren'], answer: 'der', explanation: 'helfen takes the dative → feminine dative relative pronoun: der.' },
  { id: 'g38', level: 'B1', topic: 'Relative pronouns', prompt: 'Das Kind, ___ dort spielt, ist mein Neffe.', options: ['das', 'der', 'dem', 'den'], answer: 'das', explanation: 'Subject of the clause, neuter → das.' },
  { id: 'g39', level: 'B1', topic: 'Konjunktiv II', prompt: 'Wenn ich Zeit ___, würde ich mehr reisen.', options: ['hätte', 'habe', 'hatte', 'haben'], answer: 'hätte', explanation: 'Unreal condition → Konjunktiv II: hätte.' },
  { id: 'g40', level: 'B1', topic: 'Konjunktiv II', prompt: '___ Sie mir bitte das Salz geben?', options: ['Könnten', 'Können', 'Konnten', 'Könnt'], answer: 'Könnten', explanation: 'Polite request with Konjunktiv II: Könnten Sie…?' },
  { id: 'g41', level: 'B1', topic: 'Passiv', prompt: 'Das Haus ___ 1950 gebaut.', options: ['wurde', 'wird', 'würde', 'war'], answer: 'wurde', explanation: 'Past passive: wurde + Partizip II.' },
  { id: 'g42', level: 'B1', topic: 'Passiv', prompt: 'Hier ___ Deutsch gesprochen.', options: ['wird', 'ist', 'hat', 'werden'], answer: 'wird', explanation: 'Present passive: wird + Partizip II.' },
  { id: 'g43', level: 'B1', topic: 'Reflexive verbs', prompt: 'Ich putze ___ die Zähne.', options: ['mir', 'mich', 'sich', 'mein'], answer: 'mir', explanation: 'When there is another accusative object (die Zähne), the reflexive pronoun is dative: mir.' },
  { id: 'g44', level: 'B1', topic: 'Word order', prompt: 'Obwohl es regnet, ___ wir spazieren.', options: ['gehen', 'wir gehen', 'gehen wir nicht', 'geht'], answer: 'gehen', explanation: 'A subordinate clause in first position counts as one element; the main verb follows immediately (…, gehen wir spazieren).' },
  { id: 'g45', level: 'B1', topic: 'Dativ', prompt: 'Nach ___ Arbeit gehe ich einkaufen.', options: ['der', 'die', 'dem', 'den'], answer: 'der', explanation: 'nach always takes the dative; feminine → der.' },

  // ---------------------------------------------------------------- B2 / C1
  { id: 'g46', level: 'B2', topic: 'Relative pronouns', prompt: 'Der Kollege, ___ Auto kaputt ist, kommt heute mit dem Bus.', options: ['dessen', 'deren', 'dem', 'der'], answer: 'dessen', explanation: 'Possessive relative pronoun for a masculine noun: dessen.' },
  { id: 'g47', level: 'B2', topic: 'Passiv', prompt: 'Die Rechnung muss bis Freitag bezahlt ___.', options: ['werden', 'wird', 'worden', 'wurde'], answer: 'werden', explanation: 'Passive with a modal verb: Partizip II + werden (infinitive).' },
  { id: 'g48', level: 'B2', topic: 'Konjunktiv II', prompt: 'Ich ___ gern früher gekommen, aber der Zug hatte Verspätung.', options: ['wäre', 'hätte', 'würde', 'bin'], answer: 'wäre', explanation: 'Past Konjunktiv II with a sein-verb: wäre … gekommen.' },
  { id: 'g49', level: 'B2', topic: 'Adjective endings', prompt: 'Trotz des ___ Wetters sind wir gewandert.', options: ['schlechten', 'schlechtes', 'schlechte', 'schlechter'], answer: 'schlechten', explanation: 'trotz + genitive; after des the adjective ends in -en.' },
  { id: 'g50', level: 'B2', topic: 'Word order', prompt: 'Ich glaube, dass er morgen nicht ___ kann.', options: ['kommen', 'kommt', 'gekommen', 'zu kommen'], answer: 'kommen', explanation: 'In a dass-clause the modal goes last, preceded by the infinitive: kommen kann.' },
  { id: 'g51', level: 'C1', topic: 'Passiv', prompt: 'Der Vertrag ___ gestern unterschrieben worden.', options: ['ist', 'hat', 'wird', 'wurde'], answer: 'ist', explanation: 'Perfekt passive: ist + Partizip II + worden.' },
  { id: 'g52', level: 'C1', topic: 'Konjunktiv II', prompt: 'Er tut so, als ___ er alles.', options: ['wüsste', 'weiß', 'wusste', 'würde wissen'], answer: 'wüsste', explanation: 'als ob/als + Konjunktiv II for an unreal comparison; with als the verb comes right after: als wüsste er.' },
  { id: 'g53', level: 'C1', topic: 'Relative pronouns', prompt: 'Die Projekte, ___ Ergebnisse wir präsentieren, waren erfolgreich.', options: ['deren', 'dessen', 'die', 'denen'], answer: 'deren', explanation: 'Possessive relative pronoun for a plural noun: deren.' },
]

export const GRAMMAR_TOPICS = Array.from(new Set(GRAMMAR.map((g) => g.topic)))
