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
  | 'Personal pronouns'
  | 'Possessives'
  | 'Negation'
  | 'Question words'
  | 'Time prepositions'
  | 'Präteritum'
  | 'Plural'
  | 'Genitiv'
  | 'Verbs with prepositions'
  | 'zu + Infinitiv'
  | 'Connectors'
  | 'Futur & Plusquamperfekt'
  | 'Konjunktiv I'
  | 'n-Deklination'
  | 'Participles'

export interface GrammarExercise {
  id: string
  level: Level
  topic: GrammarTopic
  prompt: string
  options: string[]
  answer: string
  explanation: string
  /** English meaning of the full sentence. */
  english?: string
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

  // ---------------------------------------------------------------- more A1
  { id: 'g54', level: 'A1', topic: 'Personal pronouns', prompt: 'Das ist mein Freund. ___ heißt Tom.', options: ['Er', 'Sie', 'Es', 'Ihn'], answer: 'Er', explanation: 'der Freund → er.' },
  { id: 'g55', level: 'A1', topic: 'Personal pronouns', prompt: 'Wo ist die Lampe? ___ steht im Wohnzimmer.', options: ['Sie', 'Er', 'Es', 'Ihr'], answer: 'Sie', explanation: 'die Lampe → sie. The pronoun follows the grammatical gender.' },
  { id: 'g56', level: 'A1', topic: 'Personal pronouns', prompt: 'Das Auto ist alt, aber ___ fährt gut.', options: ['es', 'er', 'sie', 'das'], answer: 'es', explanation: 'das Auto → es.' },
  { id: 'g57', level: 'A1', topic: 'Possessives', prompt: 'Das ist ___ Tasche. (ich)', options: ['meine', 'mein', 'meinen', 'meiner'], answer: 'meine', explanation: 'die Tasche is feminine → meine.' },
  { id: 'g58', level: 'A1', topic: 'Possessives', prompt: 'Wie heißt ___ Hund? (du)', options: ['dein', 'deine', 'deinen', 'deinem'], answer: 'dein', explanation: 'der Hund, nominative → dein (no ending).' },
  { id: 'g59', level: 'A1', topic: 'Possessives', prompt: 'Anna besucht ___ Eltern.', options: ['ihre', 'seine', 'ihr', 'ihren'], answer: 'ihre', explanation: 'Anna → ihr-; plural accusative → ihre Eltern.' },
  { id: 'g60', level: 'A1', topic: 'Possessives', prompt: 'Tom sucht ___ Schlüssel.', options: ['seinen', 'sein', 'ihren', 'seine'], answer: 'seinen', explanation: 'Tom → sein-; der Schlüssel, accusative → seinen.' },
  { id: 'g61', level: 'A1', topic: 'Negation', prompt: 'Ich habe ___ Auto.', options: ['kein', 'nicht', 'keine', 'keinen'], answer: 'kein', explanation: 'Negate a noun with kein-; das Auto → kein Auto.' },
  { id: 'g62', level: 'A1', topic: 'Negation', prompt: 'Ich komme heute ___.', options: ['nicht', 'kein', 'keine', 'nichts'], answer: 'nicht', explanation: 'Negate a verb or the whole sentence with nicht.' },
  { id: 'g63', level: 'A1', topic: 'Negation', prompt: 'Er trinkt ___ Milch.', options: ['keine', 'kein', 'nicht', 'keinen'], answer: 'keine', explanation: 'die Milch → keine Milch.' },
  { id: 'g64', level: 'A1', topic: 'Negation', prompt: 'Wir haben ___ Zeit.', options: ['keine', 'nicht', 'kein', 'keinen'], answer: 'keine', explanation: 'die Zeit → keine Zeit.' },
  { id: 'g65', level: 'A1', topic: 'Question words', prompt: '___ wohnst du? – In Hamburg.', options: ['Wo', 'Wer', 'Was', 'Wann'], answer: 'Wo', explanation: 'Wo? asks for a place.' },
  { id: 'g66', level: 'A1', topic: 'Question words', prompt: '___ kommt der Bus? – Um acht Uhr.', options: ['Wann', 'Wo', 'Wie', 'Wer'], answer: 'Wann', explanation: 'Wann? asks for a time.' },
  { id: 'g67', level: 'A1', topic: 'Question words', prompt: '___ kostet das? – Zwei Euro.', options: ['Wie viel', 'Wie', 'Wo', 'Was für'], answer: 'Wie viel', explanation: 'Wie viel? asks for an amount or price.' },
  { id: 'g68', level: 'A1', topic: 'Question words', prompt: '___ kommst du? – Aus Italien.', options: ['Woher', 'Wohin', 'Wo', 'Wer'], answer: 'Woher', explanation: 'Woher? = from where.' },
  { id: 'g69', level: 'A1', topic: 'Question words', prompt: '___ fährst du im Sommer? – Nach Spanien.', options: ['Wohin', 'Woher', 'Wo', 'Wann'], answer: 'Wohin', explanation: 'Wohin? = where to.' },
  { id: 'g70', level: 'A1', topic: 'Conjugation', prompt: 'Sie ___ ein Buch. (she)', options: ['liest', 'lest', 'lesen', 'liesst'], answer: 'liest', explanation: 'lesen changes e → ie: sie liest.' },
  { id: 'g71', level: 'A1', topic: 'Conjugation', prompt: 'Ihr ___ aus Spanien, oder?', options: ['kommt', 'kommen', 'kommst', 'komme'], answer: 'kommt', explanation: 'ihr → stem + -t: ihr kommt.' },
  { id: 'g72', level: 'A1', topic: 'Conjugation', prompt: 'Ich ___ 25 Jahre alt.', options: ['bin', 'ist', 'habe', 'bist'], answer: 'bin', explanation: 'In German your age uses sein: ich bin 25.' },
  { id: 'g73', level: 'A1', topic: 'Conjugation', prompt: 'Was ___ du gern?', options: ['isst', 'esst', 'esse', 'essen'], answer: 'isst', explanation: 'essen changes e → i: du isst.' },
  { id: 'g74', level: 'A1', topic: 'Conjugation', prompt: 'Er ___ nach Hause.', options: ['fährt', 'fahrt', 'fahren', 'fährst'], answer: 'fährt', explanation: 'fahren gets an umlaut for du/er: er fährt.' },
  { id: 'g75', level: 'A1', topic: 'Conjugation', prompt: 'Wir ___ zwei Kinder.', options: ['haben', 'habt', 'hat', 'hast'], answer: 'haben', explanation: 'haben: wir haben.' },
  { id: 'g76', level: 'A1', topic: 'Modal verbs', prompt: 'Hier ___ man nicht rauchen.', options: ['darf', 'dürft', 'dürfen', 'darfst'], answer: 'darf', explanation: 'man takes the er/sie/es form: man darf.' },
  { id: 'g77', level: 'A1', topic: 'Modal verbs', prompt: 'Möchtest du einen Tee? – Ja, ich ___ gern einen.', options: ['möchte', 'möchtest', 'möchten', 'mag'], answer: 'möchte', explanation: 'ich möchte (no -e ending added).' },
  { id: 'g78', level: 'A1', topic: 'Modal verbs', prompt: 'Wir ___ morgen früh aufstehen.', options: ['müssen', 'muss', 'müsst', 'musst'], answer: 'müssen', explanation: 'wir müssen.' },
  { id: 'g79', level: 'A1', topic: 'Time prepositions', prompt: 'Der Kurs beginnt ___ Montag.', options: ['am', 'im', 'um', 'in'], answer: 'am', explanation: 'Days and dates take am.' },
  { id: 'g80', level: 'A1', topic: 'Time prepositions', prompt: 'Ich habe ___ Juli Geburtstag.', options: ['im', 'am', 'um', 'an'], answer: 'im', explanation: 'Months and seasons take im.' },
  { id: 'g81', level: 'A1', topic: 'Time prepositions', prompt: 'Wir treffen uns ___ 15 Uhr.', options: ['um', 'am', 'im', 'an'], answer: 'um', explanation: 'Clock times take um.' },
  { id: 'g82', level: 'A1', topic: 'Time prepositions', prompt: '___ Wochenende fahren wir weg.', options: ['Am', 'Im', 'Um', 'In'], answer: 'Am', explanation: 'am Wochenende.' },
  { id: 'g83', level: 'A1', topic: 'Separable verbs', prompt: 'Der Film ___ um 20 Uhr ___.', options: ['fängt … an', 'anfängt … —', 'fängt … auf', 'an … fängt'], answer: 'fängt … an', explanation: 'anfangen is separable: Der Film fängt … an.' },
  { id: 'g84', level: 'A1', topic: 'Separable verbs', prompt: 'Ich ___ im Supermarkt ___.', options: ['kaufe … ein', 'einkaufe … —', 'kaufe … an', 'ein … kaufe'], answer: 'kaufe … ein', explanation: 'einkaufen is separable: Ich kaufe … ein.' },
  { id: 'g85', level: 'A1', topic: 'Word order', prompt: 'Morgen ___ wir ins Museum.', options: ['gehen', 'wir gehen', 'geht', 'gehst'], answer: 'gehen', explanation: 'The verb is always in second position: Morgen gehen wir…' },

  // ---------------------------------------------------------------- more A2
  { id: 'g86', level: 'A2', topic: 'Präteritum', prompt: 'Als Kind ___ ich in Berlin.', options: ['wohnte', 'wohnt', 'gewohnt', 'wohnen'], answer: 'wohnte', explanation: 'Regular Präteritum: stem + -te → ich wohnte.' },
  { id: 'g87', level: 'A2', topic: 'Präteritum', prompt: 'Gestern ___ ich keine Zeit.', options: ['hatte', 'habe', 'hätte', 'hat'], answer: 'hatte', explanation: 'haben in the Präteritum: ich hatte.' },
  { id: 'g88', level: 'A2', topic: 'Präteritum', prompt: 'Wo ___ du gestern Abend?', options: ['warst', 'bist', 'wart', 'wärst'], answer: 'warst', explanation: 'sein in the Präteritum: du warst.' },
  { id: 'g89', level: 'A2', topic: 'Präteritum', prompt: 'Ich ___ nicht kommen, ich war krank.', options: ['konnte', 'kann', 'könnte', 'gekonnt'], answer: 'konnte', explanation: 'Modal verbs in the past usually use the Präteritum: ich konnte (no umlaut).' },
  { id: 'g90', level: 'A2', topic: 'Präteritum', prompt: 'Früher ___ er jeden Tag Fußball spielen.', options: ['wollte', 'will', 'wollt', 'wöllte'], answer: 'wollte', explanation: 'wollen → er wollte.' },
  { id: 'g91', level: 'A2', topic: 'Personal pronouns', prompt: 'Kannst du ___ helfen? (ich)', options: ['mir', 'mich', 'mein', 'ich'], answer: 'mir', explanation: 'helfen takes the dative: mir.' },
  { id: 'g92', level: 'A2', topic: 'Personal pronouns', prompt: 'Ich rufe ___ morgen an. (du)', options: ['dich', 'dir', 'du', 'dein'], answer: 'dich', explanation: 'anrufen takes the accusative: dich.' },
  { id: 'g93', level: 'A2', topic: 'Personal pronouns', prompt: 'Das Kleid gefällt ___. (sie, one woman)', options: ['ihr', 'sie', 'ihn', 'ihm'], answer: 'ihr', explanation: 'gefallen takes the dative; sie → ihr.' },
  { id: 'g94', level: 'A2', topic: 'Personal pronouns', prompt: 'Wir besuchen ___ am Sonntag. (er)', options: ['ihn', 'ihm', 'er', 'sein'], answer: 'ihn', explanation: 'besuchen takes the accusative; er → ihn.' },
  { id: 'g95', level: 'A2', topic: 'Personal pronouns', prompt: 'Ich schenke ___ ein Buch. (ihr, plural)', options: ['euch', 'ihr', 'eure', 'ihnen'], answer: 'euch', explanation: 'Dative of ihr (you all) is euch.' },
  { id: 'g96', level: 'A2', topic: 'Connectors', prompt: 'Ich bin müde, ___ ich habe schlecht geschlafen.', options: ['denn', 'weil', 'dass', 'ob'], answer: 'denn', explanation: 'denn keeps normal word order (verb second); weil would send the verb to the end.' },
  { id: 'g97', level: 'A2', topic: 'Connectors', prompt: 'Ich bleibe zu Hause, ___ ich krank bin.', options: ['weil', 'denn', 'aber', 'oder'], answer: 'weil', explanation: 'The verb is at the end (krank bin) → weil.' },
  { id: 'g98', level: 'A2', topic: 'Connectors', prompt: 'Ich hoffe, ___ du bald kommst.', options: ['dass', 'das', 'ob', 'denn'], answer: 'dass', explanation: 'dass (with ss) introduces a clause: Ich hoffe, dass…' },
  { id: 'g99', level: 'A2', topic: 'Word order', prompt: 'Wenn es regnet, ___ ich zu Hause.', options: ['bleibe', 'ich bleibe', 'bleiben', 'bleibt'], answer: 'bleibe', explanation: 'After a wenn-clause the main verb comes first: …, bleibe ich zu Hause.' },
  { id: 'g100', level: 'A2', topic: 'Word order', prompt: 'Ich weiß, dass du recht ___.', options: ['hast', 'haben', 'hat', 'du hast'], answer: 'hast', explanation: 'dass sends the conjugated verb to the end.' },
  { id: 'g101', level: 'A2', topic: 'Comparatives', prompt: 'Die Zugspitze ist der ___ Berg Deutschlands.', options: ['höchste', 'höhere', 'hochste', 'höchsten'], answer: 'höchste', explanation: 'hoch → höher → höchst-; nominative after der → höchste.' },
  { id: 'g102', level: 'A2', topic: 'Comparatives', prompt: 'Im Sommer ist es hier ___ wärmsten.', options: ['am', 'im', 'an', 'das'], answer: 'am', explanation: 'Superlative after a verb: am + -sten (am wärmsten).' },
  { id: 'g103', level: 'A2', topic: 'Comparatives', prompt: 'Mein Handy ist so teuer ___ deins.', options: ['wie', 'als', 'wenn', 'dann'], answer: 'wie', explanation: 'Equal: so … wie. Unequal: -er … als.' },
  { id: 'g104', level: 'A2', topic: 'Comparatives', prompt: 'Heute ist es ___ als gestern.', options: ['kälter', 'kalter', 'mehr kalt', 'am kältesten'], answer: 'kälter', explanation: 'kalt → kälter (with umlaut).' },
  { id: 'g105', level: 'A2', topic: 'Perfekt', prompt: 'Wir haben gestern Fußball ___.', options: ['gespielt', 'gespielen', 'spielt', 'gespielet'], answer: 'gespielt', explanation: 'Regular verb: ge- + spiel + -t.' },
  { id: 'g106', level: 'A2', topic: 'Perfekt', prompt: 'Er ist um sieben Uhr ___.', options: ['gekommen', 'gekommt', 'kommen', 'gekamen'], answer: 'gekommen', explanation: 'kommen is irregular: gekommen.' },
  { id: 'g107', level: 'A2', topic: 'Perfekt', prompt: 'Ich habe das Buch schon ___.', options: ['gelesen', 'gelest', 'gelasen', 'lesen'], answer: 'gelesen', explanation: 'lesen → gelesen.' },
  { id: 'g108', level: 'A2', topic: 'Perfekt', prompt: 'Sie ist nach Spanien ___.', options: ['geflogen', 'gefliegt', 'gefliegen', 'geflogt'], answer: 'geflogen', explanation: 'fliegen → ist geflogen.' },
  { id: 'g109', level: 'A2', topic: 'Perfekt', prompt: 'Hast du die Aufgabe ___?', options: ['verstanden', 'geverstanden', 'verstehen', 'verstandet'], answer: 'verstanden', explanation: 'Verbs with an inseparable prefix (ver-, be-, er-…) take no ge-.' },
  { id: 'g110', level: 'A2', topic: 'Perfekt', prompt: 'Ich habe dich gestern ___.', options: ['angerufen', 'geanrufen', 'angeruft', 'anrufen'], answer: 'angerufen', explanation: 'Separable verbs put ge- after the prefix: an-ge-rufen.' },
  { id: 'g111', level: 'A2', topic: 'Perfekt', prompt: 'Wir ___ den ganzen Tag zu Hause geblieben.', options: ['sind', 'haben', 'werden', 'hatten'], answer: 'sind', explanation: 'bleiben forms the Perfekt with sein.' },
  { id: 'g112', level: 'A2', topic: 'Reflexive verbs', prompt: 'Wir treffen ___ um acht.', options: ['uns', 'euch', 'sich', 'wir'], answer: 'uns', explanation: 'wir → uns.' },
  { id: 'g113', level: 'A2', topic: 'Reflexive verbs', prompt: 'Hast du ___ schon angezogen?', options: ['dich', 'dir', 'sich', 'mich'], answer: 'dich', explanation: 'sich anziehen, du → dich.' },
  { id: 'g114', level: 'A2', topic: 'Reflexive verbs', prompt: 'Die Kinder waschen ___ die Hände.', options: ['sich', 'ihnen', 'ihr', 'sie'], answer: 'sich', explanation: 'Third person reflexive is always sich.' },
  { id: 'g115', level: 'A2', topic: 'Dativ', prompt: 'Kannst du ___ Kollegin eine E-Mail schreiben?', options: ['der', 'die', 'den', 'dem'], answer: 'der', explanation: 'The receiver is in the dative; feminine → der.' },
  { id: 'g116', level: 'A2', topic: 'Dativ', prompt: 'Ich wohne seit drei ___ in Köln.', options: ['Jahren', 'Jahre', 'Jahr', 'Jahres'], answer: 'Jahren', explanation: 'seit + dative; dative plural adds -n: seit drei Jahren.' },
  { id: 'g117', level: 'A2', topic: 'Akkusativ', prompt: 'Wir gehen durch ___ Park.', options: ['den', 'dem', 'der', 'das'], answer: 'den', explanation: 'durch always takes the accusative.' },
  { id: 'g118', level: 'A2', topic: 'Akkusativ', prompt: 'Ohne ___ Brille sehe ich nichts.', options: ['meine', 'meiner', 'meinen', 'mein'], answer: 'meine', explanation: 'ohne + accusative; die Brille → meine.' },
  { id: 'g119', level: 'A2', topic: 'Modal verbs', prompt: 'Du ___ mehr Wasser trinken, sagt der Arzt.', options: ['sollst', 'soll', 'sollt', 'sollen'], answer: 'sollst', explanation: 'sollen = someone else says so; du sollst.' },
  { id: 'g120', level: 'A2', topic: 'Time prepositions', prompt: 'Ich lerne ___ einem Jahr Deutsch.', options: ['seit', 'vor', 'für', 'ab'], answer: 'seit', explanation: 'Something that started in the past and still goes on → seit.' },
  { id: 'g121', level: 'A2', topic: 'Time prepositions', prompt: 'Ich war ___ zwei Wochen in Wien.', options: ['vor', 'seit', 'in', 'um'], answer: 'vor', explanation: 'A finished point in the past → vor (ago).' },

  // ---------------------------------------------------------------- more B1
  { id: 'g122', level: 'B1', topic: 'Genitiv', prompt: 'Das ist das Auto ___ Nachbarn.', options: ['des', 'dem', 'den', 'der'], answer: 'des', explanation: 'Genitive masculine → des; Nachbar is an n-noun: des Nachbarn.' },
  { id: 'g123', level: 'B1', topic: 'Genitiv', prompt: 'Während ___ Sommers arbeite ich in einem Café.', options: ['des', 'dem', 'den', 'der'], answer: 'des', explanation: 'während + genitive: des Sommers.' },
  { id: 'g124', level: 'B1', topic: 'Genitiv', prompt: 'Wegen ___ Streiks fährt heute kein Zug.', options: ['des', 'dem', 'den', 'der'], answer: 'des', explanation: 'wegen + genitive: des Streiks.' },
  { id: 'g125', level: 'B1', topic: 'Genitiv', prompt: 'Das Ende ___ Geschichte war traurig.', options: ['der', 'die', 'des', 'dem'], answer: 'der', explanation: 'Genitive feminine → der.' },
  { id: 'g126', level: 'B1', topic: 'Verbs with prepositions', prompt: 'Ich warte ___ den Bus.', options: ['auf', 'für', 'an', 'mit'], answer: 'auf', explanation: 'warten auf + accusative.' },
  { id: 'g127', level: 'B1', topic: 'Verbs with prepositions', prompt: 'Sie interessiert sich ___ Kunst.', options: ['für', 'an', 'auf', 'über'], answer: 'für', explanation: 'sich interessieren für.' },
  { id: 'g128', level: 'B1', topic: 'Verbs with prepositions', prompt: 'Wir sprechen ___ das Problem.', options: ['über', 'von', 'auf', 'an'], answer: 'über', explanation: 'sprechen über + accusative.' },
  { id: 'g129', level: 'B1', topic: 'Verbs with prepositions', prompt: 'Er denkt oft ___ seine Familie.', options: ['an', 'auf', 'über', 'von'], answer: 'an', explanation: 'denken an + accusative.' },
  { id: 'g130', level: 'B1', topic: 'Verbs with prepositions', prompt: 'Ich habe Angst ___ Hunden.', options: ['vor', 'von', 'für', 'auf'], answer: 'vor', explanation: 'Angst haben vor + dative.' },
  { id: 'g131', level: 'B1', topic: 'Verbs with prepositions', prompt: 'Ich freue mich ___ dein Geschenk. (already received)', options: ['über', 'auf', 'für', 'an'], answer: 'über', explanation: 'sich freuen über = about something now/past; auf = looking forward to.' },
  { id: 'g132', level: 'B1', topic: 'Verbs with prepositions', prompt: '___ denkst du? – An meinen Urlaub.', options: ['Woran', 'Worauf', 'Worüber', 'Wovon'], answer: 'Woran', explanation: 'denken an → Woran?' },
  { id: 'g133', level: 'B1', topic: 'Verbs with prepositions', prompt: 'Freust du dich auf die Ferien? – Ja, ich freue mich sehr ___.', options: ['darauf', 'dafür', 'daran', 'davon'], answer: 'darauf', explanation: 'sich freuen auf → darauf.' },
  { id: 'g134', level: 'B1', topic: 'zu + Infinitiv', prompt: 'Ich habe keine Lust, heute ___.', options: ['zu kochen', 'kochen', 'kochen zu', 'gekocht'], answer: 'zu kochen', explanation: 'Lust haben + zu + infinitive.' },
  { id: 'g135', level: 'B1', topic: 'zu + Infinitiv', prompt: 'Vergiss nicht, die Tür ___.', options: ['abzuschließen', 'zu abschließen', 'abschließen zu', 'abschließen'], answer: 'abzuschließen', explanation: 'With separable verbs zu goes between prefix and stem: abzuschließen.' },
  { id: 'g136', level: 'B1', topic: 'zu + Infinitiv', prompt: 'Ich lerne Deutsch, ___ in Deutschland zu arbeiten.', options: ['um', 'damit', 'für', 'dass'], answer: 'um', explanation: 'Purpose with the same subject: um … zu.' },
  { id: 'g137', level: 'B1', topic: 'zu + Infinitiv', prompt: 'Ich spreche langsam, ___ du mich verstehst.', options: ['damit', 'um', 'zu', 'weil'], answer: 'damit', explanation: 'Purpose with a different subject: damit + clause.' },
  { id: 'g138', level: 'B1', topic: 'zu + Infinitiv', prompt: 'Es ist wichtig, genug ___.', options: ['zu schlafen', 'schlafen', 'schläft', 'geschlafen'], answer: 'zu schlafen', explanation: 'Es ist wichtig + zu + infinitive.' },
  { id: 'g139', level: 'B1', topic: 'Connectors', prompt: '___ ich nach Hause kam, war niemand da.', options: ['Als', 'Wenn', 'Wann', 'Ob'], answer: 'Als', explanation: 'A single event in the past → als.' },
  { id: 'g140', level: 'B1', topic: 'Connectors', prompt: 'Immer ___ ich in Urlaub fahre, nehme ich meine Kamera mit.', options: ['wenn', 'als', 'wann', 'ob'], answer: 'wenn', explanation: 'Repeated events (whenever) → wenn.' },
  { id: 'g141', level: 'B1', topic: 'Connectors', prompt: 'Ich frage mich, ___ das stimmt.', options: ['ob', 'wenn', 'dass', 'als'], answer: 'ob', explanation: 'Indirect yes/no question → ob.' },
  { id: 'g142', level: 'B1', topic: 'Connectors', prompt: 'Er ging zur Arbeit, ___ er krank war.', options: ['obwohl', 'weil', 'deshalb', 'trotzdem'], answer: 'obwohl', explanation: 'Contrast with verb at the end → obwohl.' },
  { id: 'g143', level: 'B1', topic: 'Connectors', prompt: 'Es regnet, ___ bleiben wir zu Hause.', options: ['deshalb', 'weil', 'denn', 'obwohl'], answer: 'deshalb', explanation: 'deshalb is an adverb: verb directly after it (deshalb bleiben wir).' },
  { id: 'g144', level: 'B1', topic: 'Futur & Plusquamperfekt', prompt: 'Nachdem wir gegessen ___, gingen wir spazieren.', options: ['hatten', 'haben', 'sind', 'waren'], answer: 'hatten', explanation: 'nachdem + Plusquamperfekt: hatten … gegessen.' },
  { id: 'g145', level: 'B1', topic: 'Futur & Plusquamperfekt', prompt: 'Morgen ___ es wahrscheinlich regnen.', options: ['wird', 'werdet', 'würde', 'ist'], answer: 'wird', explanation: 'Futur I: werden + infinitive.' },
  { id: 'g146', level: 'B1', topic: 'Futur & Plusquamperfekt', prompt: 'Als ich ankam, ___ der Zug schon abgefahren.', options: ['war', 'hatte', 'ist', 'wurde'], answer: 'war', explanation: 'Plusquamperfekt with a sein-verb: war … abgefahren.' },
  { id: 'g147', level: 'B1', topic: 'Passiv', prompt: 'Die Briefe ___ jeden Morgen gebracht.', options: ['werden', 'wird', 'sind', 'haben'], answer: 'werden', explanation: 'Plural subject → werden + Partizip II.' },
  { id: 'g148', level: 'B1', topic: 'Passiv', prompt: 'Das Fenster wurde gestern ___.', options: ['repariert', 'gerepariert', 'reparieren', 'repariere'], answer: 'repariert', explanation: 'Verbs in -ieren take no ge-: repariert.' },
  { id: 'g149', level: 'B1', topic: 'Adjective endings', prompt: 'Ich trinke gern ___ Tee.', options: ['heißen', 'heißer', 'heißes', 'heiße'], answer: 'heißen', explanation: 'No article, accusative masculine → -en.' },
  { id: 'g150', level: 'B1', topic: 'Adjective endings', prompt: 'Sie trägt ein ___ Kleid.', options: ['rotes', 'rote', 'roten', 'roter'], answer: 'rotes', explanation: 'Neuter accusative after ein → -es.' },
  { id: 'g151', level: 'B1', topic: 'Adjective endings', prompt: 'Mit ___ Freunden fahre ich ans Meer.', options: ['guten', 'gute', 'guter', 'gutem'], answer: 'guten', explanation: 'No article, dative plural → -en.' },
  { id: 'g152', level: 'B1', topic: 'Adjective endings', prompt: 'Ich wünsche dir einen ___ Tag!', options: ['schönen', 'schöner', 'schönes', 'schöne'], answer: 'schönen', explanation: 'Accusative masculine after einen → -en.' },
  { id: 'g153', level: 'B1', topic: 'Relative pronouns', prompt: 'Das ist die Stadt, in ___ ich geboren bin.', options: ['der', 'die', 'dem', 'denen'], answer: 'der', explanation: 'in + dative (wo?), feminine → der.' },
  { id: 'g154', level: 'B1', topic: 'Relative pronouns', prompt: 'Die Leute, mit ___ ich arbeite, sind nett.', options: ['denen', 'den', 'die', 'deren'], answer: 'denen', explanation: 'mit + dative plural relative pronoun → denen.' },
  { id: 'g155', level: 'B1', topic: 'Relative pronouns', prompt: 'Der Film, ___ wir gesehen haben, war langweilig.', options: ['den', 'der', 'dem', 'das'], answer: 'den', explanation: 'Object of sehen, masculine → den.' },
  { id: 'g156', level: 'B1', topic: 'Konjunktiv II', prompt: 'An deiner Stelle ___ ich zum Arzt gehen.', options: ['würde', 'werde', 'wurde', 'wäre'], answer: 'würde', explanation: 'Advice: an deiner Stelle würde ich…' },
  { id: 'g157', level: 'B1', topic: 'Konjunktiv II', prompt: 'Wenn ich reich ___, würde ich ein Haus kaufen.', options: ['wäre', 'bin', 'war', 'würde'], answer: 'wäre', explanation: 'sein in Konjunktiv II: wäre.' },
  { id: 'g158', level: 'B1', topic: 'Konjunktiv II', prompt: 'Du ___ mehr schlafen.', options: ['solltest', 'sollst', 'solltet', 'sollest'], answer: 'solltest', explanation: 'Polite advice: du solltest.' },

  // ---------------------------------------------------------------- more B2
  { id: 'g159', level: 'B2', topic: 'Konjunktiv I', prompt: 'Der Minister sagte, er ___ keine Zeit.', options: ['habe', 'hat', 'hätte', 'haben'], answer: 'habe', explanation: 'Reported speech → Konjunktiv I: er habe.' },
  { id: 'g160', level: 'B2', topic: 'Konjunktiv I', prompt: 'Sie behauptet, sie ___ krank gewesen.', options: ['sei', 'ist', 'wäre', 'war'], answer: 'sei', explanation: 'sein in Konjunktiv I: sie sei.' },
  { id: 'g161', level: 'B2', topic: 'Konjunktiv I', prompt: 'Er sagt, er ___ morgen.', options: ['komme', 'kommt', 'käme', 'kam'], answer: 'komme', explanation: 'Konjunktiv I: stem + -e → er komme.' },
  { id: 'g162', level: 'B2', topic: 'Genitiv', prompt: 'Trotz ___ Regens fand das Konzert statt.', options: ['des', 'dem', 'den', 'der'], answer: 'des', explanation: 'trotz + genitive: des Regens.' },
  { id: 'g163', level: 'B2', topic: 'Genitiv', prompt: 'Innerhalb ___ Woche müssen Sie antworten.', options: ['einer', 'eine', 'einem', 'eines'], answer: 'einer', explanation: 'innerhalb + genitive, feminine → einer.' },
  { id: 'g164', level: 'B2', topic: 'Genitiv', prompt: 'Statt ___ Autos nehme ich das Fahrrad.', options: ['des', 'dem', 'das', 'den'], answer: 'des', explanation: 'statt + genitive: des Autos.' },
  { id: 'g165', level: 'B2', topic: 'Genitiv', prompt: 'Die Meinung ___ Experten ist eindeutig.', options: ['der', 'die', 'den', 'des'], answer: 'der', explanation: 'Genitive plural → der Experten.' },
  { id: 'g166', level: 'B2', topic: 'Passiv', prompt: 'Das Problem lässt sich leicht ___.', options: ['lösen', 'gelöst', 'zu lösen', 'löst'], answer: 'lösen', explanation: 'sich lassen + infinitive is a passive alternative.' },
  { id: 'g167', level: 'B2', topic: 'Passiv', prompt: 'Diese Aufgabe ist bis morgen zu ___.', options: ['erledigen', 'erledigt', 'erledigend', 'erledigte'], answer: 'erledigen', explanation: 'sein + zu + infinitive = must be done.' },
  { id: 'g168', level: 'B2', topic: 'Passiv', prompt: 'Die Straße ist seit Montag ___.', options: ['gesperrt', 'sperren', 'gesperrt worden', 'sperrt'], answer: 'gesperrt', explanation: 'Zustandspassiv (a state): sein + Partizip II.' },
  { id: 'g169', level: 'B2', topic: 'Participles', prompt: 'Die ___ Kinder spielten im Garten.', options: ['lachenden', 'lachende', 'gelachten', 'lachend'], answer: 'lachenden', explanation: 'Partizip I as adjective (die … Kinder, plural) → -en.' },
  { id: 'g170', level: 'B2', topic: 'Participles', prompt: 'Die schon ___ Briefe liegen auf dem Tisch.', options: ['geschriebenen', 'schreibenden', 'geschrieben', 'geschriebene'], answer: 'geschriebenen', explanation: 'Partizip II (finished, passive) as adjective, plural after die → -en.' },
  { id: 'g171', level: 'B2', topic: 'Connectors', prompt: 'Ich spreche ___ Englisch als auch Spanisch.', options: ['sowohl', 'weder', 'entweder', 'zwar'], answer: 'sowohl', explanation: 'sowohl … als auch = both … and.' },
  { id: 'g172', level: 'B2', topic: 'Connectors', prompt: 'Er trinkt weder Kaffee ___ Tee.', options: ['noch', 'oder', 'und', 'als'], answer: 'noch', explanation: 'weder … noch = neither … nor.' },
  { id: 'g173', level: 'B2', topic: 'Connectors', prompt: '___ du kommst mit, oder du bleibst hier.', options: ['Entweder', 'Weder', 'Sowohl', 'Zwar'], answer: 'Entweder', explanation: 'entweder … oder = either … or.' },
  { id: 'g174', level: 'B2', topic: 'Connectors', prompt: 'Je länger ich warte, ___ nervöser werde ich.', options: ['desto', 'als', 'so', 'wie'], answer: 'desto', explanation: 'je … desto (or umso) + comparative.' },
  { id: 'g175', level: 'B2', topic: 'Connectors', prompt: 'Das Hotel war ___ teuer, aber sehr schön.', options: ['zwar', 'weder', 'sowohl', 'entweder'], answer: 'zwar', explanation: 'zwar … aber = admittedly … but.' },
  { id: 'g176', level: 'B2', topic: 'n-Deklination', prompt: 'Ich habe gestern mit dem ___ gesprochen.', options: ['Studenten', 'Student', 'Studentes', 'Studente'], answer: 'Studenten', explanation: 'n-noun: every case except nominative singular adds -(e)n.' },
  { id: 'g177', level: 'B2', topic: 'n-Deklination', prompt: 'Kennst du den neuen ___?', options: ['Kollegen', 'Kollege', 'Kolleges', 'Kollegens'], answer: 'Kollegen', explanation: 'n-noun in the accusative: den Kollegen.' },
  { id: 'g178', level: 'B2', topic: 'n-Deklination', prompt: 'Der Arzt hilft dem ___.', options: ['Patienten', 'Patient', 'Patients', 'Patiente'], answer: 'Patienten', explanation: 'n-noun in the dative: dem Patienten.' },
  { id: 'g179', level: 'B2', topic: 'Verbs with prepositions', prompt: 'Es kommt ___ an, wie viel Zeit wir haben.', options: ['darauf', 'davon', 'daran', 'dafür'], answer: 'darauf', explanation: 'ankommen auf → es kommt darauf an.' },
  { id: 'g180', level: 'B2', topic: 'Verbs with prepositions', prompt: 'Ich bin ___ überzeugt, dass es klappt.', options: ['davon', 'darauf', 'daran', 'dafür'], answer: 'davon', explanation: 'überzeugt sein von → davon.' },
  { id: 'g181', level: 'B2', topic: 'Verbs with prepositions', prompt: 'Sie hat sich ___ beschwert, dass es zu laut war.', options: ['darüber', 'davon', 'darauf', 'dafür'], answer: 'darüber', explanation: 'sich beschweren über → darüber.' },
  { id: 'g182', level: 'B2', topic: 'Verbs with prepositions', prompt: 'Das hängt vom Wetter ___.', options: ['ab', 'an', 'auf', 'aus'], answer: 'ab', explanation: 'abhängen von: Das hängt von … ab.' },
  { id: 'g184', level: 'B2', topic: 'Konjunktiv II', prompt: 'Wenn du mich gefragt ___, hätte ich dir geholfen.', options: ['hättest', 'wärst', 'hast', 'würdest'], answer: 'hättest', explanation: 'Past unreal condition: hätte(st) + Partizip II.' },

  // ---------------------------------------------------------------- more C1
  { id: 'g185', level: 'C1', topic: 'Konjunktiv II', prompt: 'Das Projekt hätte früher abgeschlossen werden ___.', options: ['müssen', 'gemusst', 'muss', 'müsste'], answer: 'müssen', explanation: 'Double infinitive: modal stays an infinitive (werden müssen).' },
  { id: 'g186', level: 'C1', topic: 'zu + Infinitiv', prompt: 'Er behauptet, das Geld nie bekommen zu ___.', options: ['haben', 'sein', 'hatten', 'gehabt'], answer: 'haben', explanation: 'Past infinitive with zu: bekommen zu haben.' },
  { id: 'g187', level: 'C1', topic: 'Genitiv', prompt: 'Ungeachtet ___ Kritik hielt er an seinem Plan fest.', options: ['der', 'die', 'dem', 'den'], answer: 'der', explanation: 'ungeachtet + genitive, feminine → der.' },
  { id: 'g188', level: 'C1', topic: 'Genitiv', prompt: 'Angesichts ___ steigenden Preise sparen viele Menschen.', options: ['der', 'die', 'den', 'des'], answer: 'der', explanation: 'angesichts + genitive plural → der.' },
  { id: 'g189', level: 'C1', topic: 'Genitiv', prompt: 'Aufgrund ___ hohen Nachfrage ist das Produkt ausverkauft.', options: ['der', 'die', 'dem', 'des'], answer: 'der', explanation: 'aufgrund + genitive, feminine → der.' },
  { id: 'g190', level: 'C1', topic: 'Konjunktiv I', prompt: 'Der Sprecher erklärte, man ___ die Lage im Griff.', options: ['habe', 'hat', 'hätte', 'haben'], answer: 'habe', explanation: 'Reported speech → Konjunktiv I: man habe.' },
  { id: 'g191', level: 'C1', topic: 'Konjunktiv I', prompt: 'Die Firma teilte mit, es ___ keine Entlassungen geben.', options: ['werde', 'wird', 'würde', 'wurde'], answer: 'werde', explanation: 'Future in reported speech: es werde … geben.' },
  { id: 'g192', level: 'C1', topic: 'Word order', prompt: 'Kaum ___ er angekommen, klingelte das Telefon.', options: ['war', 'hatte', 'ist', 'wurde'], answer: 'war', explanation: 'kaum + verb second; ankommen takes sein → kaum war er angekommen.' },
  { id: 'g193', level: 'C1', topic: 'Relative pronouns', prompt: 'Das ist alles, ___ ich weiß.', options: ['was', 'das', 'welches', 'dass'], answer: 'was', explanation: 'After alles, nichts, etwas, vieles → was.' },
  { id: 'g194', level: 'C1', topic: 'Relative pronouns', prompt: 'Das Beste, ___ du tun kannst, ist abzuwarten.', options: ['was', 'das', 'dass', 'welches'], answer: 'was', explanation: 'After a nominalised superlative → was.' },
  { id: 'g195', level: 'C1', topic: 'Relative pronouns', prompt: 'Er hat die Prüfung bestanden, ___ niemand erwartet hatte.', options: ['was', 'das', 'die', 'dass'], answer: 'was', explanation: 'was refers back to the whole clause.' },
  { id: 'g196', level: 'C1', topic: 'Passiv', prompt: 'Die Teilnehmer ___ gebeten, pünktlich zu sein.', options: ['werden', 'wird', 'haben', 'sein'], answer: 'werden', explanation: 'Present passive, plural: werden gebeten.' },
  { id: 'g197', level: 'C1', topic: 'Passiv', prompt: 'Es ___ bis spät in die Nacht gefeiert.', options: ['wurde', 'hatte', 'war', 'würden'], answer: 'wurde', explanation: 'Impersonal passive with es: es wurde gefeiert.' },
  { id: 'g198', level: 'C1', topic: 'Participles', prompt: 'Die von der Regierung ___ Maßnahmen sind umstritten.', options: ['beschlossenen', 'beschließenden', 'beschlossen', 'beschlossene'], answer: 'beschlossenen', explanation: 'Extended participle attribute: die von … beschlossenen Maßnahmen.' },
  { id: 'g199', level: 'C1', topic: 'Participles', prompt: 'Der seit Jahren ___ Konflikt scheint endlich gelöst.', options: ['andauernde', 'angedauerte', 'andauernden', 'andauernd'], answer: 'andauernde', explanation: 'Partizip I as attribute, nominative masculine after der → -e.' },
  { id: 'g200', level: 'C1', topic: 'Connectors', prompt: 'Er sprach so leise, ___ ihn niemand verstand.', options: ['dass', 'damit', 'als', 'ob'], answer: 'dass', explanation: 'so … dass = so … that (result).' },
  { id: 'g201', level: 'C1', topic: 'Connectors', prompt: '___ er sich auch bemühte, er schaffte es nicht.', options: ['So sehr', 'Obwohl', 'Trotzdem', 'Zwar'], answer: 'So sehr', explanation: 'so sehr … auch = however much.' },
  { id: 'g202', level: 'C1', topic: 'Connectors', prompt: 'Er hat nicht nur gelogen, ___ auch gestohlen.', options: ['sondern', 'aber', 'sowie', 'doch'], answer: 'sondern', explanation: 'nicht nur … sondern auch.' },
  { id: 'g203', level: 'C1', topic: 'Verbs with prepositions', prompt: 'Die Studie beruht ___ Daten aus zehn Ländern.', options: ['auf', 'an', 'von', 'mit'], answer: 'auf', explanation: 'beruhen auf + dative.' },
  { id: 'g204', level: 'C1', topic: 'Verbs with prepositions', prompt: 'Es mangelt ihm ___ Erfahrung.', options: ['an', 'von', 'bei', 'für'], answer: 'an', explanation: 'es mangelt jemandem an + dative.' },
]

export const GRAMMAR_TOPICS = Array.from(new Set(GRAMMAR.map((g) => g.topic)))
