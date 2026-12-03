// Grammar Academy: B1–C1 lessons. Each lesson is a short explanation, examples and a mixed practice set.
// Written for this app. Explanations are English, all example and exercise sentences German.
// In rules and tips, **text** is shown in bold.

export type AcademyLevel = 'B1' | 'B2' | 'C1'

export type AcademyExercise =
  /** gap fill: prompt contains ___ */
  | { kind: 'choice'; prompt: string; answer: string; options: string[]; why: string }
  /** build the sentence: tiles in the correct order; alts are other accepted orders (tiles joined by spaces, case and punctuation ignored) */
  | { kind: 'order'; en: string; tiles: string[]; alts?: string[]; why: string }
  /** pick the correct sentence */
  | { kind: 'spot'; answer: string; options: string[]; why: string }

export interface AcademyLesson {
  id: string
  level: AcademyLevel
  emoji: string
  title: string
  /** German name of the topic */
  de: string
  hook: string
  rules: string[]
  examples: { de: string; en: string }[]
  tip: string
  exercises: (AcademyExercise & { id: string })[]
}

const c = (prompt: string, answer: string, wrong: string[], why: string): AcademyExercise => ({ kind: 'choice', prompt, answer, options: [answer, ...wrong], why })
const o = (en: string, tiles: string, why: string, alts?: string[]): AcademyExercise => ({ kind: 'order', en, tiles: tiles.split('|'), alts, why })
const s = (answer: string, wrong: string[], why: string): AcademyExercise => ({ kind: 'spot', answer, options: [answer, ...wrong], why })
const ex = (pairs: [string, string][]) => pairs.map(([de, en]) => ({ de, en }))

type Draft = Omit<AcademyLesson, 'exercises'> & { exercises: AcademyExercise[] }

const LESSONS: Draft[] = [
  // ================================================================== B1
  {
    id: 'b1-nebensatz', level: 'B1', emoji: '🧲', title: 'Verb to the end', de: 'Nebensätze mit weil, dass, obwohl',
    hook: 'The #1 sign of B1 German: the verb jumps to the end.',
    rules: [
      'In a subordinate clause (after **weil, dass, obwohl, wenn, ob** …) the conjugated verb goes to the **end**.',
      'Separable verbs join up again at the end: …, weil er früh **aufsteht**.',
      'With two verbs, the conjugated one is last: …, dass ich das **machen muss**.',
      'If the subordinate clause comes first, the main clause starts with its verb: Weil es regnet, **bleibe** ich zu Hause.',
      '**denn** and **aber** are different: they keep normal word order.',
    ],
    examples: ex([
      ['Ich lerne Deutsch, weil ich in Berlin arbeiten möchte.', 'I’m learning German because I want to work in Berlin.'],
      ['Obwohl er müde war, ist er zur Party gegangen.', 'Although he was tired, he went to the party.'],
      ['Ich glaube, dass sie morgen anruft.', 'I think she’ll call tomorrow.'],
    ]),
    tip: 'Think of weil, dass and obwohl as magnets: they pull the verb to the very end. denn is not a magnet.',
    exercises: [
      c('Ich bleibe heute zu Hause, weil ___.', 'ich krank bin', ['ich bin krank', 'bin ich krank', 'krank ich bin'], 'After weil the conjugated verb goes to the end.'),
      c('Weil es regnet, ___ den Ausflug.', 'verschieben wir', ['wir verschieben', 'wir'], 'When the weil-clause comes first, the main clause starts with its verb: verb, comma, verb.'),
      c('Sie sagt, dass sie morgen früh ___.', 'aufsteht', ['steht auf', 'auf steht', 'aufstehen'], 'Separable verbs join together again at the end of a subordinate clause.'),
      c('Ich weiß nicht, ob ich das allein ___.', 'schaffen kann', ['kann schaffen', 'schaffe kann', 'können schaffen'], 'With a modal verb, the conjugated verb (kann) comes last.'),
      c('Er ist zur Arbeit gegangen, ___ er Fieber hatte.', 'obwohl', ['weil', 'denn', 'trotzdem'], 'Although = obwohl. trotzdem is an adverb and would need main-clause order.'),
      c('Ich lerne viel, ___ ich will die Prüfung bestehen.', 'denn', ['weil', 'dass', 'obwohl'], 'The second part has normal word order (ich will …), so it must be denn, not weil.'),
      o('I know that you are right.', 'Ich weiß,|dass|du|recht|hast.', 'dass sends the verb (hast) to the end.'),
      s('Obwohl es kalt war, sind wir schwimmen gegangen.', ['Obwohl es war kalt, sind wir schwimmen gegangen.', 'Obwohl es kalt war, wir sind schwimmen gegangen.'], 'Verb to the end in the obwohl-clause, then the main clause starts with its verb.'),
    ],
  },
  {
    id: 'b1-als-wenn', level: 'B1', emoji: '⏳', title: 'als, wenn or wann?', de: 'Temporale Nebensätze',
    hook: 'Three words for “when” — and Germans notice when you mix them up.',
    rules: [
      '**als**: one event or one period in the past. Als ich klein war, …',
      '**wenn**: now or in the future (when/if), and repeated events in the past (whenever).',
      '**wann**: questions, direct and indirect. Weißt du, **wann** der Zug kommt?',
      'All three send the verb to the end.',
    ],
    examples: ex([
      ['Als ich 18 war, bin ich nach Hamburg gezogen.', 'When I was 18, I moved to Hamburg.'],
      ['Wenn ich Zeit habe, rufe ich dich an.', 'When I have time, I’ll call you.'],
      ['Immer wenn wir in Italien waren, haben wir Pizza gegessen.', 'Whenever we were in Italy, we ate pizza.'],
      ['Ich weiß nicht, wann der Kurs beginnt.', 'I don’t know when the course starts.'],
    ]),
    tip: 'Once in the past → als. Again and again, or now and later → wenn. Asking → wann.',
    exercises: [
      c('___ ich ein Kind war, wohnten wir auf dem Land.', 'Als', ['Wenn', 'Wann', 'Ob'], 'One period in the past → als.'),
      c('___ es morgen regnet, bleiben wir zu Hause.', 'Wenn', ['Als', 'Wann', 'Ob'], 'A condition in the future → wenn.'),
      c('Kannst du mir sagen, ___ das Konzert anfängt?', 'wann', ['wenn', 'als', 'ob'], 'An indirect question about time → wann.'),
      c('Immer ___ ich Oma besuchte, backte sie Kuchen.', 'wenn', ['als', 'wann', 'dass'], 'Repeated events in the past (immer …) → wenn.'),
      c('___ wir in Rom ankamen, war es schon dunkel.', 'Als', ['Wenn', 'Wann', 'Immer wenn'], 'A single event in the past → als.'),
      o('When I have time, I read a book.', 'Wenn|ich|Zeit|habe,|lese|ich|ein Buch.', 'Verb at the end of the wenn-clause, then the main clause starts with its verb.', ['ich lese ein buch wenn ich zeit habe']),
      s('Als ich gestern nach Hause kam, war niemand da.', ['Wenn ich gestern nach Hause kam, war niemand da.', 'Als ich gestern nach Hause kam, niemand war da.'], 'One event yesterday → als, and the main clause starts with its verb.'),
    ],
  },
  {
    id: 'b1-relativ', level: 'B1', emoji: '🔗', title: 'Relative clauses', de: 'Relativsätze',
    hook: 'Describe people and things in one smooth sentence instead of two.',
    rules: [
      'A relative clause describes a noun: der Mann, **der** dort steht.',
      'Gender and number come from the noun. The **case** comes from its job inside the relative clause.',
      'The forms are like der/die/das, except Dativ plural **denen** and Genitiv **dessen / deren**.',
      'With a preposition, the preposition comes first: die Stadt, **in der** ich wohne.',
      'Verb at the end, commas around the clause.',
    ],
    examples: ex([
      ['Das ist der Kollege, der mir geholfen hat.', 'That’s the colleague who helped me.'],
      ['Das ist der Kollege, den ich gestern getroffen habe.', 'That’s the colleague I met yesterday.'],
      ['Das ist die Freundin, mit der ich in Urlaub fahre.', 'That’s the friend I’m going on holiday with.'],
      ['Die Kinder, denen ich Nachhilfe gebe, sind sehr nett.', 'The children I tutor are very nice.'],
    ]),
    tip: 'Ask two questions: which noun? (gender) and what does it do in the clause? (case). Er hilft mir → der. Ich treffe ihn → den.',
    exercises: [
      c('Der Film, ___ wir gestern gesehen haben, war super.', 'den', ['der', 'dem', 'dessen'], 'der Film is the object of sehen → Akkusativ den.'),
      c('Die Frau, ___ ich das Buch gegeben habe, ist meine Lehrerin.', 'der', ['die', 'den', 'deren'], 'geben + Dativ (ich habe ihr das Buch gegeben) → feminine Dativ der.'),
      c('Das sind die Nachbarn, ___ wir oft helfen.', 'denen', ['den', 'die', 'deren'], 'helfen takes the Dativ; plural → denen.'),
      c('Das ist der Mann, ___ Auto gestohlen wurde.', 'dessen', ['deren', 'dem', 'der'], 'Whose, for a masculine owner → dessen.'),
      c('Die Stadt, in ___ ich geboren bin, ist klein.', 'der', ['die', 'dem', 'denen'], 'in + Dativ (where?), feminine → in der.'),
      c('Das Hotel, ___ wir übernachtet haben, war günstig.', 'in dem', ['das', 'dem', 'in das'], 'übernachten in + Dativ, neuter → in dem.'),
      o('The book that I am reading is exciting.', 'Das Buch,|das|ich|lese,|ist|spannend.', 'Relative pronoun das (neuter, Akkusativ), verb lese at the end of the clause.'),
      s('Die Leute, mit denen ich arbeite, sind sehr nett.', ['Die Leute, mit die ich arbeite, sind sehr nett.', 'Die Leute, denen ich arbeite mit, sind sehr nett.'], 'Preposition first, then the Dativ plural form denen.'),
    ],
  },
  {
    id: 'b1-adjektiv', level: 'B1', emoji: '🎨', title: 'Adjective endings', de: 'Adjektivdeklination',
    hook: 'The ending tells everyone which case you mean. Get it right and you sound fluent.',
    rules: [
      'After **der/die/das** (and dieser, jeder): the ending is **-e** or **-en**. -e only in the nominative singular and the feminine/neuter Akkusativ; everything else -en.',
      'After **ein/kein/mein**: where the article has no ending (ein Mann, ein Kind), the adjective shows the gender: ein gut**er** Mann, ein klein**es** Kind.',
      'Without an article, the adjective takes the article’s ending: kalt**er** Kaffee, frisch**e** Milch, mit heiß**em** Wasser.',
      'Plural after die, keine, meine → always **-en**.',
    ],
    examples: ex([
      ['Der neue Kollege ist nett.', 'The new colleague is nice.'],
      ['Ich habe einen neuen Laptop gekauft.', 'I bought a new laptop.'],
      ['Mit dem neuen Handy mache ich bessere Fotos.', 'With the new phone I take better photos.'],
      ['Ich trinke gern kalten Tee.', 'I like drinking cold tea.'],
    ]),
    tip: 'Someone has to show the gender. If the article does (der, dem, den), the adjective relaxes with -e/-en. If the article is silent, the adjective does the work.',
    exercises: [
      c('Ich habe einen ___ Pullover gekauft.', 'warmen', ['warme', 'warmer', 'warmes'], 'Masculine Akkusativ after einen → -en.'),
      c('Das ist eine ___ Idee!', 'gute', ['guter', 'gutes', 'guten'], 'Feminine nominative after eine → -e.'),
      c('Wir wohnen in einem ___ Haus.', 'alten', ['altes', 'alte', 'alter'], 'Dativ after einem → -en.'),
      c('Er trinkt jeden Morgen ___ Kaffee.', 'schwarzen', ['schwarzer', 'schwarze', 'schwarzes'], 'No article, masculine Akkusativ → -en, like den.'),
      c('Das ist ein ___ Auto.', 'schnelles', ['schnelle', 'schneller', 'schnellen'], 'ein (neuter) has no ending, so the adjective shows it: -es.'),
      c('Ich mag die ___ Schuhe.', 'roten', ['rote', 'roter', 'rotes'], 'Plural after die → always -en.'),
      c('Mit ___ Grüßen', 'freundlichen', ['freundliche', 'freundlicher', 'freundlichem'], 'No article, Dativ plural → -en, like den.'),
      s('Sie hat einen kleinen Hund und eine große Katze.', ['Sie hat einen kleiner Hund und eine große Katze.', 'Sie hat einen kleinen Hund und eine großen Katze.'], 'einen kleinen (masculine Akkusativ), eine große (feminine Akkusativ).'),
    ],
  },
  {
    id: 'b1-reflexiv', level: 'B1', emoji: '🪞', title: 'Reflexive verbs', de: 'Reflexive Verben',
    hook: 'sich freuen, sich erholen, sich beeilen — everyday verbs you can’t avoid.',
    rules: [
      'Reflexive verbs need a pronoun that points back to the subject: ich freue **mich**.',
      'Akkusativ: **mich, dich, sich, uns, euch, sich**.',
      'If there is already an Akkusativ object, the pronoun becomes Dativ: ich wasche **mir** die Hände. Only ich and du change: **mir, dir**.',
      'The pronoun stays close to the verb: Ich habe **mich** gestern erkältet.',
    ],
    examples: ex([
      ['Ich freue mich auf das Wochenende.', 'I’m looking forward to the weekend.'],
      ['Kannst du dir das vorstellen?', 'Can you imagine that?'],
      ['Wir haben uns im Urlaub gut erholt.', 'We had a good rest on holiday.'],
      ['Ich putze mir die Zähne.', 'I brush my teeth.'],
    ]),
    tip: 'Doing something to your body or clothes with an object → mir/dir: Ich kämme mir die Haare.',
    exercises: [
      c('Ich interessiere ___ für Geschichte.', 'mich', ['mir', 'sich', 'mein'], 'sich interessieren für; ich → mich.'),
      c('Wasch ___ bitte die Hände!', 'dir', ['dich', 'sich', 'du'], 'die Hände is already the Akkusativ object, so the pronoun is Dativ: dir.'),
      c('Wir müssen ___ beeilen, der Zug fährt gleich.', 'uns', ['euch', 'sich', 'wir'], 'sich beeilen; wir → uns.'),
      c('Habt ihr ___ gut erholt?', 'euch', ['uns', 'sich', 'ihr'], 'ihr → euch.'),
      c('Ich kann ___ das nicht leisten.', 'mir', ['mich', 'sich', 'mein'], 'sich etwas leisten: das is the Akkusativ object → Dativ mir.'),
      c('Er hat ___ beim Fußball verletzt.', 'sich', ['ihn', 'ihm', 'er'], 'Third person reflexive is always sich.'),
      o('I am looking forward to the holidays.', 'Ich|freue|mich|auf|die Ferien.', 'sich freuen auf + Akkusativ = to look forward to.', ['auf die ferien freue ich mich']),
      s('Ich ziehe mir schnell eine Jacke an.', ['Ich ziehe mich schnell eine Jacke an.', 'Ich ziehe mir schnell eine Jacke.'], 'With an object (eine Jacke) → mir. anziehen is separable, so an goes to the end.'),
    ],
  },
  {
    id: 'b1-praepverben', level: 'B1', emoji: '🧩', title: 'Verbs with prepositions', de: 'Verben mit Präpositionen',
    hook: 'warten auf, denken an, Angst vor: learn them as one word and stop guessing.',
    rules: [
      'Many verbs have a fixed preposition: warten **auf** (Akk), denken **an** (Akk), träumen **von** (Dat), sich kümmern **um** (Akk), Angst haben **vor** (Dat).',
      'Learn verb + preposition + case together.',
      'For things, replace “preposition + it” with **da(r)-**: Ich warte **darauf**. Questions use **wo(r)-**: **Worauf** wartest du?',
      'For people, keep preposition + pronoun: Ich warte auf **ihn**. Auf **wen** wartest du?',
      'Add **-r-** before a vowel: dar-auf, wor-über.',
    ],
    examples: ex([
      ['Ich warte auf den Bus. – Ich warte auch darauf.', 'I’m waiting for the bus. – I’m waiting for it too.'],
      ['Worüber ärgerst du dich? – Über das Wetter.', 'What are you annoyed about? – The weather.'],
      ['Denkst du an deine Mutter? – Ja, ich denke oft an sie.', 'Are you thinking of your mother? – Yes, I often think of her.'],
      ['Ich freue mich darauf, dich zu sehen.', 'I’m looking forward to seeing you.'],
    ]),
    tip: 'Thing → da-/wo-. Person → preposition + person. “Worauf?” – “Darauf!”',
    exercises: [
      c('Ich warte schon seit einer Stunde ___ dich.', 'auf', ['für', 'an', 'um'], 'warten auf + Akkusativ. Never “für”!'),
      c('Sie träumt ___ einem Haus am Meer.', 'von', ['über', 'auf', 'an'], 'träumen von + Dativ.'),
      c('___ denkst du gerade? – An meinen Urlaub.', 'Woran', ['Wovon', 'Worauf', 'Was'], 'denken an + a thing → woran.'),
      c('Kümmerst du dich um die Rechnung? – Ja, ich kümmere mich ___.', 'darum', ['damit', 'davon', 'dafür'], 'sich kümmern um + a thing → darum.'),
      c('Hast du ___ deine Schwester gedacht? Sie hat heute Geburtstag!', 'an', ['auf', 'von', 'über'], 'denken an + Akkusativ.'),
      c('Ich habe Angst ___ der Prüfung.', 'vor', ['von', 'für', 'über'], 'Angst haben vor + Dativ.'),
      c('Er hat sich sehr ___ das Geschenk gefreut.', 'über', ['für', 'von', 'an'], 'sich freuen über = be happy about something you have. (auf = look forward to.)'),
      s('Ich interessiere mich sehr dafür.', ['Ich interessiere mich sehr für es.', 'Ich interessiere mich sehr dafor.'], 'For things use da(r)- + preposition: dafür.'),
    ],
  },
  {
    id: 'b1-konj2', level: 'B1', emoji: '💭', title: 'Wishes and politeness', de: 'Konjunktiv II (Gegenwart)',
    hook: 'würde, wäre, hätte, könnte — dream, give advice and ask politely.',
    rules: [
      'Use Konjunktiv II for **wishes, unreal conditions, advice and polite requests**.',
      'Most verbs: **würde + infinitive**: Ich würde gern reisen.',
      'Common verbs have their own forms: **wäre, hätte, könnte, müsste, dürfte, sollte, wüsste**.',
      'Unreal condition: Wenn ich Zeit **hätte**, **würde** ich mehr lesen.',
      'Polite: **Könnten** Sie mir helfen? **Hätten** Sie kurz Zeit?',
    ],
    examples: ex([
      ['Wenn ich reich wäre, würde ich eine Weltreise machen.', 'If I were rich, I’d travel the world.'],
      ['Ich hätte gern einen Kaffee.', 'I’d like a coffee.'],
      ['An deiner Stelle würde ich zum Arzt gehen.', 'If I were you, I’d see a doctor.'],
      ['Könnten Sie das bitte wiederholen?', 'Could you repeat that, please?'],
    ]),
    tip: 'sein, haben and the modal verbs don’t use würde: say wäre, hätte, könnte — not “würde sein”.',
    exercises: [
      c('Wenn ich mehr Zeit ___, würde ich Gitarre lernen.', 'hätte', ['habe', 'würde haben', 'hatte'], 'haben → hätte.'),
      c('___ Sie mir bitte das Salz geben?', 'Könnten', ['Können', 'Konnten', 'Wären'], 'Polite request → Könnten.'),
      c('An deiner Stelle ___ ich mehr schlafen.', 'würde', ['werde', 'wurde', 'wäre'], 'Advice → würde + infinitive.'),
      c('Wenn das Wetter schöner ___, könnten wir grillen.', 'wäre', ['ist', 'würde sein', 'war'], 'sein → wäre.'),
      c('Ich ___ gern ein Glas Wasser.', 'hätte', ['habe', 'hatte', 'würde'], 'Ordering politely: Ich hätte gern …'),
      c('Du ___ mal Urlaub machen – du siehst müde aus.', 'solltest', ['sollst', 'solltet', 'sollte'], 'Advice: du solltest. (sollte is the ich/er form.)'),
      o('If I were you, I would call him.', 'An deiner Stelle|würde|ich|ihn|anrufen.', 'würde in second position, infinitive at the end.', ['ich würde ihn an deiner stelle anrufen']),
      s('Wenn ich Flügel hätte, würde ich fliegen.', ['Wenn ich Flügel habe, würde ich fliegen.', 'Wenn ich Flügel hätte, ich würde fliegen.'], 'Unreal → hätte, and the main clause starts with its verb.'),
    ],
  },
  {
    id: 'b1-infinitiv', level: 'B1', emoji: '🎯', title: 'zu, um … zu, damit', de: 'Infinitivsätze und Finalsätze',
    hook: 'Say what you plan, try and want to achieve.',
    rules: [
      'Many verbs and phrases take **zu + infinitive**: Ich versuche, pünktlich **zu kommen**. Es ist schwer, Deutsch **zu lernen**.',
      'Separable verbs put zu in the middle: an**zu**rufen, auf**zu**stehen.',
      'Purpose, same subject: **um … zu**: Ich lerne Deutsch, **um** in Deutschland **zu** studieren.',
      'Purpose, different subjects: **damit** + verb at the end: Ich erkläre es langsam, **damit** du es **verstehst**.',
      'Modal verbs never take zu: Ich muss arbeiten.',
    ],
    examples: ex([
      ['Hast du Lust, ins Kino zu gehen?', 'Do you feel like going to the cinema?'],
      ['Vergiss nicht, die Tür abzuschließen!', 'Don’t forget to lock the door!'],
      ['Ich spare Geld, um ein Auto zu kaufen.', 'I’m saving money to buy a car.'],
      ['Ich spreche laut, damit mich alle hören.', 'I speak loudly so that everyone can hear me.'],
    ]),
    tip: 'Same person does both things → um … zu. Different people → damit.',
    exercises: [
      c('Ich habe vergessen, dich ___.', 'anzurufen', ['zu anrufen', 'anrufen', 'angerufen'], 'Separable verb: zu goes between the prefix and the verb.'),
      c('Ich gehe in die Bibliothek, ___ in Ruhe zu lernen.', 'um', ['damit', 'dass', 'für'], 'Same subject + zu-infinitive → um … zu.'),
      c('Ich gebe dir meine Nummer, ___ du mich anrufen kannst.', 'damit', ['um', 'dass zu', 'weil'], 'Different subjects (ich / du) → damit.'),
      c('Es macht Spaß, mit Freunden ___.', 'zu kochen', ['kochen', 'zukochen', 'gekocht'], 'Es macht Spaß, … + zu-infinitive.'),
      c('Ich kann heute leider nicht ___.', 'kommen', ['zu kommen', 'kommt', 'gekommen'], 'Modal verbs never take zu.'),
      c('Er hat keine Zeit, ___.', 'einkaufen zu gehen', ['zu einkaufen gehen', 'einkaufen gehen zu', 'zu gehen einkaufen'], 'zu stands right before the last infinitive: einkaufen zu gehen.'),
      o('I am learning German in order to work in Vienna.', 'Ich lerne Deutsch,|um|in Wien|zu|arbeiten.', 'um … zu frames the purpose; zu + infinitive at the end.'),
      s('Ich habe versucht, früher aufzustehen.', ['Ich habe versucht, früher zu aufstehen.', 'Ich habe versucht, früher aufstehen.'], 'aufstehen → aufzustehen.'),
    ],
  },

  // ================================================================== B2
  {
    id: 'b2-passiv', level: 'B2', emoji: '🏗️', title: 'The passive', de: 'Passiv',
    hook: 'News, instructions and offices all speak passive. Now you will too.',
    rules: [
      'The passive puts the action first, not the person: **werden + Partizip II**.',
      'Präsens: Das Haus **wird gebaut**. Präteritum: Das Haus **wurde gebaut**.',
      'Perfekt: Das Haus **ist gebaut worden** — worden, not geworden!',
      'With modal verbs: Das Haus **muss renoviert werden**.',
      'The doer, if needed: **von** + Dativ (person), **durch** + Akkusativ (means or cause).',
    ],
    examples: ex([
      ['In Deutschland wird viel Brot gegessen.', 'A lot of bread is eaten in Germany.'],
      ['Das Paket wurde gestern geliefert.', 'The parcel was delivered yesterday.'],
      ['Der Täter ist von der Polizei verhaftet worden.', 'The culprit has been arrested by the police.'],
      ['Die Rechnung muss bis Freitag bezahlt werden.', 'The bill must be paid by Friday.'],
    ]),
    tip: 'Passive Perfekt drops the ge-: ist … worden. “geworden” means “became”.',
    exercises: [
      c('Der Brief ___ gestern abgeschickt.', 'wurde', ['wird', 'ist', 'hat'], 'Past (gestern) → Präteritum passive: wurde + Partizip II.'),
      c('Die Fenster sind gestern geputzt ___.', 'worden', ['geworden', 'werden', 'wurde'], 'Passive Perfekt: sind … geputzt worden.'),
      c('Das Formular muss online ausgefüllt ___.', 'werden', ['worden', 'wird', 'sein'], 'Modal + passive: muss … ausgefüllt werden.'),
      c('Amerika wurde 1492 ___ Kolumbus entdeckt.', 'von', ['durch', 'mit', 'bei'], 'The doer is a person → von + Dativ.'),
      c('In diesem Restaurant ___ nur regionales Gemüse verwendet.', 'wird', ['werden', 'ist', 'hat'], 'Singular subject (Gemüse), present → wird.'),
      c('Die Straßen ___ wegen des Schnees gesperrt.', 'wurden', ['wurde', 'wird', 'worden'], 'Plural subject (die Straßen) → wurden.'),
      o('The car has to be repaired today.', 'Das Auto|muss|heute|repariert|werden.', 'Modal in second position, Partizip II + werden at the end.', ['heute muss das auto repariert werden']),
      s('Das Museum ist 1990 eröffnet worden.', ['Das Museum ist 1990 eröffnet geworden.', 'Das Museum hat 1990 eröffnet worden.'], 'Passive Perfekt: ist … worden.'),
    ],
  },
  {
    id: 'b2-passiversatz', level: 'B2', emoji: '🔧', title: 'Can be done', de: 'Zustandspassiv und Passiversatz',
    hook: 'Three elegant ways to say “can be done” — loved in B2 exams.',
    rules: [
      '**Zustandspassiv** describes the result: Die Tür **ist geschlossen** (it is closed) vs. Die Tür **wird geschlossen** (someone is closing it).',
      '**sein + zu + infinitive** = can or must be done: Die Aufgabe **ist** leicht **zu lösen**.',
      '**sich lassen + infinitive** = can be done: Das Problem **lässt sich** lösen.',
      'Adjectives in **-bar** = can be done: lösbar, machbar, essbar.',
      '**man** + active verb is often simpler: Hier spricht man Deutsch.',
    ],
    examples: ex([
      ['Das Geschäft ist sonntags geschlossen.', 'The shop is closed on Sundays.'],
      ['Diese Frage ist schwer zu beantworten.', 'This question is hard to answer.'],
      ['Das Fenster lässt sich nicht öffnen.', 'The window can’t be opened.'],
      ['Der Plan ist machbar.', 'The plan is doable.'],
    ]),
    tip: 'ist zu machen, lässt sich machen, ist machbar — three ways, one meaning.',
    exercises: [
      c('Das Problem lässt ___ leicht lösen.', 'sich', ['es', 'man', 'ihn'], 'sich lassen + infinitive = can be done.'),
      c('Die Rechnung ist innerhalb von 14 Tagen ___.', 'zu bezahlen', ['bezahlt', 'zu bezahlt', 'bezahlen'], 'sein + zu-infinitive = must be done.'),
      c('Dieser Pilz ist nicht ___ – er ist giftig!', 'essbar', ['essend', 'gegessen', 'essenbar'], '-bar adjective: essbar = edible.'),
      c('Keine Sorge, der Tisch ___ schon gedeckt.', 'ist', ['wird', 'wurde', 'worden'], 'The table is already laid — a state → sein + Partizip II.'),
      c('Das Wort ist kaum ___.', 'auszusprechen', ['zu aussprechen', 'ausgesprochen', 'aussprechen'], 'Separable verb: aus-zu-sprechen.'),
      c('Hier ___ man nicht rauchen.', 'darf', ['wird', 'lässt', 'ist'], 'man + modal verb: Hier darf man nicht rauchen.'),
      o('The task can be solved easily.', 'Die Aufgabe|ist|leicht|zu|lösen.', 'sein + zu + infinitive.'),
      s('Der Fehler lässt sich leicht korrigieren.', ['Der Fehler lässt leicht korrigieren.', 'Der Fehler lässt sich leicht zu korrigieren.'], 'sich lassen + infinitive, without zu.'),
    ],
  },
  {
    id: 'b2-plusquam', level: 'B2', emoji: '⏪', title: 'The past before the past', de: 'Plusquamperfekt, nachdem, bevor',
    hook: 'Tell stories in the right order, like a native.',
    rules: [
      'Plusquamperfekt = the past before the past: **hatte/war + Partizip II**: Ich **hatte** schon **gegessen**.',
      '**nachdem** (after): its clause is one step further back in time. Main clause Präteritum → nachdem-clause Plusquamperfekt.',
      'Main clause Präsens → nachdem-clause Perfekt.',
      '**bevor** (before) usually keeps the same tense in both parts. **sobald** = as soon as.',
    ],
    examples: ex([
      ['Nachdem wir gegessen hatten, gingen wir spazieren.', 'After we had eaten, we went for a walk.'],
      ['Als ich ankam, war der Zug schon abgefahren.', 'When I arrived, the train had already left.'],
      ['Bevor ich ins Bett gehe, lese ich noch.', 'Before I go to bed, I read a bit.'],
      ['Sobald ich Zeit habe, melde ich mich.', 'As soon as I have time, I’ll get in touch.'],
    ]),
    tip: 'nachdem steps one tense back: Präsens ↔ Perfekt, Präteritum ↔ Plusquamperfekt.',
    exercises: [
      c('Nachdem er die Prüfung bestanden ___, feierte er.', 'hatte', ['hat', 'hätte', 'war'], 'Main clause Präteritum (feierte) → Plusquamperfekt: hatte bestanden.'),
      c('Als wir ins Kino kamen, ___ der Film schon angefangen.', 'hatte', ['war', 'hat', 'wurde'], 'anfangen takes haben → hatte angefangen.'),
      c('Sie war müde, weil sie schlecht geschlafen ___.', 'hatte', ['war', 'hat', 'wäre'], 'The earlier event → Plusquamperfekt.'),
      c('Nachdem der Gast ___ war, räumten wir auf.', 'gegangen', ['gehen', 'ging', 'gegangen ist'], 'gehen takes sein → war gegangen.'),
      c('___ du losfährst, ruf mich bitte an!', 'Bevor', ['Nachdem', 'Seit', 'Als'], 'Before you leave → bevor.'),
      c('Nachdem ich die E-Mail gelesen habe, ___ ich sie.', 'beantworte', ['beantwortete', 'beantwortet hatte', 'habe beantwortet'], 'nachdem-clause in Perfekt → main clause in Präsens.'),
      o('After she had arrived, we had dinner.', 'Nachdem|sie|angekommen|war,|aßen|wir|zu Abend.', 'nachdem + Plusquamperfekt; the main clause (Präteritum) starts with its verb.'),
      s('Nachdem ich gefrühstückt hatte, fuhr ich zur Arbeit.', ['Nachdem ich gefrühstückt habe, fuhr ich zur Arbeit.', 'Nachdem ich frühstückte, fuhr ich zur Arbeit.'], 'Main clause Präteritum → nachdem-clause Plusquamperfekt.'),
    ],
  },
  {
    id: 'b2-konj2-verg', level: 'B2', emoji: '😩', title: 'If only I had …', de: 'Konjunktiv II der Vergangenheit',
    hook: 'Regret, missed chances and “I should have …”.',
    rules: [
      'Unreal past: **hätte/wäre + Partizip II**.',
      'Wenn ich das **gewusst hätte**, **wäre** ich früher **gekommen**.',
      'Verbs with sein in the Perfekt take **wäre**: wäre gegangen, wäre geblieben.',
      'With modal verbs: **hätte + infinitive + modal**: Ich **hätte** mehr **lernen sollen**.',
      'In a subordinate clause, hätte comes **before** both infinitives: …, dass ich mehr **hätte lernen sollen**.',
    ],
    examples: ex([
      ['Hätte ich den Wecker gehört, wäre ich nicht zu spät gekommen.', 'Had I heard the alarm, I wouldn’t have been late.'],
      ['Du hättest mich anrufen können!', 'You could have called me!'],
      ['Fast hätte ich den Termin vergessen.', 'I nearly forgot the appointment.'],
      ['Ich wäre gern mitgekommen.', 'I would have liked to come along.'],
    ]),
    tip: '“I should have …” = Ich hätte … sollen. “I could have …” = Ich hätte … können.',
    exercises: [
      c('Wenn ich früher aufgestanden ___, hätte ich den Bus erwischt.', 'wäre', ['hätte', 'würde', 'war'], 'aufstehen takes sein → wäre aufgestanden.'),
      c('Du ___ mir das sagen sollen!', 'hättest', ['hattest', 'würdest', 'wärst'], 'Should have = hättest … sollen.'),
      c('Ich ___ fast den Zug verpasst.', 'hätte', ['wäre', 'habe', 'würde'], 'verpassen takes haben → hätte fast verpasst.'),
      c('Wenn sie mehr trainiert hätte, ___ sie gewonnen.', 'hätte', ['wäre', 'würde', 'hat'], 'gewinnen takes haben.'),
      c('Wir ___ gern länger geblieben.', 'wären', ['hätten', 'würden', 'waren'], 'bleiben takes sein → wären geblieben.'),
      c('Es ist schade, dass du nicht ___.', 'hättest kommen können', ['kommen können hättest', 'hättest können kommen', 'kommen hättest können'], 'In a subordinate clause: hätte + infinitive + modal infinitive.'),
      o('I should have studied more.', 'Ich|hätte|mehr|lernen|sollen.', 'hätte + infinitive + sollen at the end.'),
      s('Wenn ich das gewusst hätte, wäre ich gekommen.', ['Wenn ich das gewusst wäre, hätte ich gekommen.', 'Wenn ich das wusste, wäre ich gekommen.'], 'wissen → hätte gewusst; kommen → wäre gekommen.'),
    ],
  },
  {
    id: 'b2-genitiv', level: 'B2', emoji: '🏛️', title: 'The genitive', de: 'Genitiv und Genitiv-Präpositionen',
    hook: 'wegen, trotz, während — the case that makes your writing sound educated.',
    rules: [
      'The Genitiv shows belonging: das Auto **des Mannes**, die Tasche **der Frau**.',
      'Articles: **des** (masculine/neuter), **der** (feminine/plural). Masculine and neuter nouns add **-s/-es**: des Vaters, des Hauses.',
      'Prepositions with Genitiv: **wegen, trotz, während, statt, innerhalb, außerhalb, aufgrund**.',
      'Adjectives after des/der end in **-en**: wegen des schlecht**en** Wetters.',
      'In speech, von + Dativ often replaces it. In writing and exams, use the Genitiv.',
    ],
    examples: ex([
      ['Das ist das Fahrrad meines Bruders.', 'That’s my brother’s bike.'],
      ['Wegen des Streiks fallen viele Züge aus.', 'Because of the strike, many trains are cancelled.'],
      ['Trotz des Regens sind wir gewandert.', 'Despite the rain, we went hiking.'],
      ['Bitte bezahlen Sie innerhalb einer Woche.', 'Please pay within a week.'],
    ]),
    tip: 'Genitiv check: des + -s on the noun. “wegen des Wetters” — both words have an s.',
    exercises: [
      c('Das ist das Büro ___ Chefs.', 'des', ['der', 'dem', 'den'], 'Masculine Genitiv → des Chefs.'),
      c('Trotz ___ Kälte gingen wir spazieren.', 'der', ['die', 'des', 'dem'], 'trotz + Genitiv, feminine → der Kälte.'),
      c('Während ___ Urlaubs habe ich viel gelesen.', 'des', ['dem', 'der', 'den'], 'während + Genitiv, masculine → des Urlaubs.'),
      c('Wegen des ___ Wetters bleiben wir drinnen.', 'schlechten', ['schlechte', 'schlechtes', 'schlechter'], 'Adjective after des → -en.'),
      c('Die Wünsche ___ Kinder sind wichtig.', 'der', ['des', 'den', 'die'], 'Plural Genitiv → der Kinder.'),
      c('Das Dach ___ Hauses ist kaputt.', 'des', ['der', 'das', 'dem'], 'Neuter Genitiv → des Hauses.'),
      o('Despite the rain, the concert took place.', 'Trotz|des Regens|fand|das Konzert|statt.', 'trotz + Genitiv; verb in second position.', ['das konzert fand trotz des regens statt']),
      s('Aufgrund des Streiks fällt der Unterricht aus.', ['Aufgrund dem Streik fällt der Unterricht aus.', 'Aufgrund des Streik fällt der Unterricht aus.'], 'aufgrund + Genitiv, with -s on the noun: des Streiks.'),
    ],
  },
  {
    id: 'b2-konnektoren', level: 'B2', emoji: '⚖️', title: 'Two-part connectors', de: 'Zweiteilige Konnektoren',
    hook: 'both … and, neither … nor, the more … the better. Instant B2 points.',
    rules: [
      '**sowohl … als auch** = both … and. **weder … noch** = neither … nor.',
      '**entweder … oder** = either … or. **nicht nur … sondern auch** = not only … but also.',
      '**zwar … aber** = admittedly … but.',
      '**je + comparative …, desto/umso + comparative**: the je-part has the verb at the end; after desto + comparative comes the verb.',
    ],
    examples: ex([
      ['Sie spricht sowohl Englisch als auch Spanisch.', 'She speaks both English and Spanish.'],
      ['Ich habe weder Zeit noch Lust.', 'I have neither the time nor the inclination.'],
      ['Je mehr ich übe, desto besser spreche ich.', 'The more I practise, the better I speak.'],
      ['Das Hotel war zwar teuer, aber sehr schön.', 'The hotel was expensive, but very nice.'],
    ]),
    tip: 'je … desto is a seesaw: verb at the end on the je-side, verb right after “desto + comparative”.',
    exercises: [
      c('Ich trinke ___ Kaffee noch Tee.', 'weder', ['entweder', 'sowohl', 'nicht'], 'weder … noch = neither … nor.'),
      c('Wir fahren entweder mit dem Zug ___ mit dem Auto.', 'oder', ['noch', 'als auch', 'aber'], 'entweder … oder.'),
      c('Er ist nicht nur intelligent, ___ auch sehr witzig.', 'sondern', ['aber', 'oder', 'sowie'], 'nicht nur … sondern auch.'),
      c('Je länger ich in Berlin wohne, ___ besser gefällt es mir.', 'desto', ['als', 'so', 'dass'], 'je … desto (or umso).'),
      c('Je früher wir losfahren, desto weniger Stau ___.', 'haben wir', ['wir haben', 'wir hatten', 'haben uns'], 'After desto + comparative comes the verb, then the subject.'),
      c('Die Wohnung ist ___ klein, aber sehr gemütlich.', 'zwar', ['weder', 'sowohl', 'entweder'], 'zwar … aber = admittedly … but.'),
      o('The more you read, the more you learn.', 'Je mehr|du|liest,|desto mehr|lernst|du.', 'je-clause: verb last; desto + comparative + verb.'),
      s('Sie kann sowohl kochen als auch backen.', ['Sie kann sowohl kochen als backen.', 'Sie kann sowohl kochen und auch backen.'], 'The pair is sowohl … als auch.'),
    ],
  },
  {
    id: 'b2-n-dekl', level: 'B2', emoji: '👨‍🎓', title: 'The n-declension', de: 'n-Deklination',
    hook: 'den Kollegen, dem Studenten, Herrn Müller — the endings most learners forget.',
    rules: [
      'Some masculine nouns add **-(e)n** in every case except the nominative singular: der Kollege → den/dem/des Kollege**n**.',
      'Typical: masculine nouns in **-e** for people and animals (der Junge, der Kunde, der Löwe) and foreign words in **-ent, -ant, -ist, -at, -oge** (der Student, der Praktikant, der Journalist, der Soldat, der Biologe).',
      'Also: der Mensch, der Nachbar, der Herr (den Herr**n**), der Bär.',
      'A few add **-ns** in the Genitiv: der Name → des Namens, der Gedanke → des Gedankens.',
    ],
    examples: ex([
      ['Ich habe den Kunden angerufen.', 'I called the customer.'],
      ['Kennst du den neuen Praktikanten?', 'Do you know the new intern?'],
      ['Ich habe mit dem Nachbarn gesprochen.', 'I spoke to the neighbour.'],
      ['Ich schreibe Herrn Müller eine E-Mail.', 'I’m writing Mr Müller an email.'],
    ]),
    tip: 'Masculine + person + -e / -ent / -ist → “n everywhere except der”.',
    exercises: [
      c('Ich habe gestern den ___ getroffen.', 'Studenten', ['Student', 'Studente', 'Studentes'], 'n-declension: den Studenten.'),
      c('Kannst du bitte ___ Meier anrufen?', 'Herrn', ['Herr', 'Herren', 'Herrs'], 'Herr in the Akkusativ → Herrn.'),
      c('Das Auto gehört dem ___.', 'Nachbarn', ['Nachbar', 'Nachbars', 'Nachbaren'], 'Dativ: dem Nachbarn.'),
      c('Wie ist die Adresse des ___?', 'Kunden', ['Kunde', 'Kundes', 'Kundens'], 'Genitiv: des Kunden, not -s.'),
      c('Ich kann mich an den ___ nicht erinnern.', 'Namen', ['Name', 'Namens', 'Namem'], 'Akkusativ: den Namen.'),
      c('Der Zoo hat einen neuen ___ bekommen.', 'Löwen', ['Löwe', 'Löwes', 'Löwer'], 'Akkusativ: einen Löwen.'),
      o('I helped the colleague.', 'Ich|habe|dem Kollegen|geholfen.', 'helfen + Dativ; n-declension: dem Kollegen.', ['dem kollegen habe ich geholfen']),
      s('Wir haben den Journalisten interviewt.', ['Wir haben den Journalist interviewt.', 'Wir haben dem Journalist interviewt.'], 'interviewen + Akkusativ → den Journalisten.'),
    ],
  },
  {
    id: 'b2-futur', level: 'B2', emoji: '🔮', title: 'Future and guesses', de: 'Futur I, Futur II und Vermutungen',
    hook: 'werden is not only for the future — Germans use it to guess.',
    rules: [
      '**Futur I** = werden + infinitive: Ich **werde** morgen **anrufen**. Often Präsens + a time word is enough.',
      'Futur I with **wohl** is a guess about now: Er **wird wohl** krank **sein**.',
      '**Futur II** = werden + Partizip II + haben/sein: a guess about the past, or something finished by a point in the future.',
      'Modal verbs for guesses: **müsste** (very likely), **dürfte** (probably), **könnte** (maybe).',
    ],
    examples: ex([
      ['Sie wird wohl noch im Büro sein.', 'She’s probably still at the office.'],
      ['Das wird der Postbote sein.', 'That’ll be the postman.'],
      ['Er wird den Termin vergessen haben.', 'He’s probably forgotten the appointment.'],
      ['Bis Freitag werde ich das erledigt haben.', 'I’ll have done it by Friday.'],
    ]),
    tip: 'werden + wohl = “probably”. A quick way to sound natural when guessing.',
    exercises: [
      c('Es klingelt. Das ___ wohl Paul sein.', 'wird', ['wurde', 'würde', 'ist'], 'A guess about now → wird wohl + infinitive.'),
      c('Er ist nicht gekommen. Er wird den Termin vergessen ___.', 'haben', ['sein', 'werden', 'gehabt'], 'Futur II with vergessen → vergessen haben.'),
      c('Sie wird schon nach Hause gegangen ___.', 'sein', ['haben', 'werden', 'gewesen'], 'gehen takes sein → gegangen sein.'),
      c('Bis Montag ___ ich den Bericht geschrieben haben.', 'werde', ['wurde', 'würde', 'bin'], 'Futur II: werde … geschrieben haben.'),
      c('Das Paket ___ morgen ankommen – sicher ist es aber nicht.', 'dürfte', ['darf', 'durfte', 'muss'], 'dürfte = probably.'),
      c('Ich ___ dir morgen Bescheid geben.', 'werde', ['werden', 'wurde', 'würde'], 'Futur I: ich werde + infinitive.'),
      o('He will probably be tired.', 'Er|wird|wohl|müde|sein.', 'werden + wohl, infinitive at the end.'),
      s('Sie wird den Zug verpasst haben.', ['Sie wird den Zug verpasst sein.', 'Sie wird den Zug verpassen haben.'], 'Futur II: Partizip II + haben.'),
    ],
  },
  {
    id: 'b2-partizip', level: 'B2', emoji: '🏃', title: 'Participles as adjectives', de: 'Partizip I und II als Adjektiv',
    hook: 'the sleeping baby, the stolen bike — shorter than a relative clause.',
    rules: [
      '**Partizip I** (infinitive + d): happening at the same time, active: das schlafen**d**e Kind.',
      '**Partizip II**: finished, or done to the noun: das gekocht**e** Ei, die verloren**e** Tasche.',
      'Both take normal adjective endings: mit dem lachend**en** Kind, ein gestohlen**es** Fahrrad.',
      'They replace relative clauses: der Zug, der gerade ankommt → der gerade **ankommende** Zug.',
    ],
    examples: ex([
      ['Vorsicht vor dem bellenden Hund!', 'Beware of the barking dog!'],
      ['Das reparierte Auto steht vor der Tür.', 'The repaired car is outside.'],
      ['Die steigenden Preise machen vielen Sorgen.', 'The rising prices worry many people.'],
      ['Ich suche meinen verlorenen Schlüssel.', 'I’m looking for my lost key.'],
    ]),
    tip: 'Is the noun doing it right now? Partizip I (-end). Was it done to the noun? Partizip II.',
    exercises: [
      c('Das ___ Baby wachte plötzlich auf.', 'schlafende', ['geschlafene', 'schlafend', 'schlafene'], 'The baby was sleeping (active) → Partizip I + -e.'),
      c('Wir essen heute ___ Kartoffeln.', 'gekochte', ['kochende', 'gekochten', 'kochte'], 'Boiled potatoes → Partizip II; no article, plural Akkusativ → -e.'),
      c('Die ___ Preise ärgern viele Menschen.', 'steigenden', ['gestiegene', 'steigende', 'steigend'], 'Still rising → Partizip I; plural after die → -en.'),
      c('Ich habe das ___ Fahrrad bei der Polizei gemeldet.', 'gestohlene', ['stehlende', 'gestohlenen', 'gestehlte'], 'Done to the bike → Partizip II; neuter Akkusativ after das → -e.'),
      c('Mit ___ Stimme erzählte sie die Geschichte.', 'zitternder', ['gezitterter', 'zitternde', 'zitterndem'], 'No article, feminine Dativ → -er.'),
      c('Der gerade ___ Zug hat Verspätung.', 'ankommende', ['angekommende', 'ankommend', 'angekommen'], 'The train arriving now → Partizip I: ankommend + -e.'),
      o('Beware of the barking dog!', 'Vorsicht|vor dem|bellenden|Hund!', 'vor + Dativ; Partizip I + -en.'),
      s('Der verletzte Spieler wurde ins Krankenhaus gebracht.', ['Der verletzende Spieler wurde ins Krankenhaus gebracht.', 'Der verletzt Spieler wurde ins Krankenhaus gebracht.'], 'He was injured (done to him) → Partizip II with an ending.'),
    ],
  },

  // ================================================================== C1
  {
    id: 'c1-konj1', level: 'C1', emoji: '📰', title: 'Reported speech', de: 'Konjunktiv I – indirekte Rede',
    hook: 'The grammar of the Tagesschau: report what others said, neutrally.',
    rules: [
      'News and formal texts report other people’s words with **Konjunktiv I**: Er sagt, er **sei** krank.',
      'Form: stem + **-e, -est, -e, -en, -et, -en**: er **habe**, er **komme**, er **könne**. sein: ich sei, du sei(e)st, er sei, wir seien, sie seien.',
      'If Konjunktiv I looks like the normal Präsens (often ich, wir, sie), use **Konjunktiv II**: Sie sagen, sie **hätten** keine Zeit.',
      'Past: **habe/sei + Partizip II**: Er sagt, er **sei** gestern **angekommen**.',
      'Future: **werde + infinitive**: Man **werde** die Preise erhöhen.',
    ],
    examples: ex([
      ['Der Minister erklärte, die Lage sei unter Kontrolle.', 'The minister said the situation was under control.'],
      ['Sie behauptet, sie habe nichts gewusst.', 'She claims she knew nothing.'],
      ['Die Firma teilte mit, man werde die Preise erhöhen.', 'The company announced it would raise prices.'],
      ['Die Zeugen sagten, sie hätten nichts gesehen.', 'The witnesses said they had seen nothing.'],
    ]),
    tip: 'Konjunktiv I means “according to them” — the reporter doesn’t vouch for it. Listen for “sei” and “habe” in the news.',
    exercises: [
      c('Er sagt, er ___ heute keine Zeit.', 'habe', ['hat', 'hatte', 'haben'], 'Konjunktiv I of haben (er) → habe.'),
      c('Die Polizei teilte mit, der Täter ___ geflohen.', 'sei', ['ist', 'seien', 'war'], 'sein → sei.'),
      c('Die Studenten sagen, sie ___ mehr Zeit.', 'hätten', ['haben', 'habe', 'hatten'], 'Konjunktiv I “haben” looks like the indicative, so Konjunktiv II hätten is used.'),
      c('Sie behauptet, sie ___ den Brief nie bekommen.', 'habe', ['hat', 'sei', 'hatte'], 'Past in Konjunktiv I: habe + Partizip II.'),
      c('Der Sprecher erklärte, man ___ das Problem bald lösen.', 'werde', ['wird', 'wurde', 'worden'], 'Future in reported speech → werde + infinitive.'),
      c('Er fragte, ob ich morgen kommen ___.', 'könne', ['kann', 'konnte', 'können'], 'Konjunktiv I of können (ich) → könne.'),
      c('Laut Zeitung ___ das Unternehmen 200 Stellen streichen.', 'wolle', ['will', 'wollen', 'gewollt'], 'A reported plan → Konjunktiv I wolle.'),
      s('Sie sagte, sie sei gestern beim Arzt gewesen.', ['Sie sagte, sie habe gestern beim Arzt gewesen.', 'Sie sagte, sie ist gestern beim Arzt gewesen sei.'], 'sein takes sein in the past → sei … gewesen.'),
    ],
  },
  {
    id: 'c1-nominal', level: 'C1', emoji: '📑', title: 'Formal noun style', de: 'Nominalisierung',
    hook: 'Turn clauses into compact nouns — the style of reports, papers and C1 essays.',
    rules: [
      'Formal German prefers **nouns** to verbs (Nominalstil).',
      'weil → **wegen/aufgrund** + Genitiv: Weil es stark regnete → **Wegen des starken Regens**.',
      'wenn/falls → **bei** + Dativ: Wenn es regnet → **Bei Regen**.',
      'obwohl → **trotz**; nachdem → **nach**; bevor → **vor**; während → **während**; um … zu → **zum/zur** + noun.',
      'The subject usually becomes a Genitiv: Die Preise steigen → der Anstieg **der Preise**.',
    ],
    examples: ex([
      ['Nach der Ankunft des Zuges fuhren wir ins Hotel.', 'After the train arrived, we went to the hotel.'],
      ['Bei Fragen wenden Sie sich bitte an uns.', 'If you have questions, please contact us.'],
      ['Trotz intensiver Bemühungen fand man keine Lösung.', 'Despite intensive efforts, no solution was found.'],
      ['Zur Verbesserung der Qualität wurden neue Tests eingeführt.', 'New tests were introduced to improve quality.'],
    ]),
    tip: 'Every connector has a preposition twin: weil–wegen, obwohl–trotz, wenn–bei, nachdem–nach, bevor–vor, um zu–zur.',
    exercises: [
      c('Obwohl das Wetter schlecht war … → ___ des schlechten Wetters …', 'Trotz', ['Wegen', 'Bei', 'Nach'], 'obwohl → trotz + Genitiv.'),
      c('Wenn es Probleme gibt … → ___ Problemen …', 'Bei', ['Wegen', 'Trotz', 'Nach'], 'wenn/falls → bei + Dativ.'),
      c('Nachdem er das Studium abgeschlossen hatte … → Nach ___ des Studiums …', 'dem Abschluss', ['der Abschluss', 'des Abschlusses', 'den Abschluss'], 'nach + Dativ; abschließen → der Abschluss.'),
      c('Um die Umwelt zu schützen … → ___ Schutz der Umwelt …', 'Zum', ['Zur', 'Beim', 'Vom'], 'um … zu → zum/zur; der Schutz → zum Schutz.'),
      c('Weil die Nachfrage gestiegen ist … → Wegen ___ Nachfrage …', 'der gestiegenen', ['die gestiegene', 'der gestiegene', 'dem gestiegenen'], 'wegen + Genitiv, feminine → der + adjective in -en.'),
      c('Bevor das Meeting beginnt … → ___ Beginn des Meetings …', 'Vor', ['Nach', 'Bei', 'Seit'], 'bevor → vor + Dativ.'),
      c('Während wir renovieren … → Während ___ Renovierung …', 'der', ['die', 'dem', 'des'], 'während + Genitiv, feminine → der Renovierung.'),
      s('Wegen der hohen Kosten wurde das Projekt gestoppt.', ['Wegen die hohen Kosten wurde das Projekt gestoppt.', 'Wegen der hohe Kosten wurde das Projekt gestoppt.'], 'wegen + Genitiv plural: der hohen Kosten.'),
    ],
  },
  {
    id: 'c1-partizipattribut', level: 'C1', emoji: '🥪', title: 'Packed noun phrases', de: 'Erweiterte Partizipialattribute',
    hook: 'die von vielen Experten seit Jahren geforderte Reform — read it, then write it.',
    rules: [
      'German packs a whole relative clause **between the article and the noun**: die **von vielen Experten seit Jahren geforderte** Reform.',
      'Order: article → extra information (who, when, how) → participle with ending → noun.',
      'Partizip I for active or ongoing (die **ständig steigenden** Preise), Partizip II for passive or finished (das **gestern reparierte** Auto).',
      '**zu + Partizip I** = must or can be done: die **zu lösende** Aufgabe.',
      'To read one: find the article, jump to the noun, then read the middle as a relative clause.',
    ],
    examples: ex([
      ['Die im letzten Jahr eröffnete Bibliothek ist sehr beliebt.', 'The library that opened last year is very popular.'],
      ['Der seit Stunden wartende Kunde wurde ungeduldig.', 'The customer, who had been waiting for hours, got impatient.'],
      ['Die von der Regierung beschlossenen Maßnahmen gelten ab Mai.', 'The measures decided by the government apply from May.'],
      ['Die noch zu klärenden Fragen besprechen wir morgen.', 'We’ll discuss the questions still to be clarified tomorrow.'],
    ]),
    tip: 'Article … noun is a sandwich. Find the bread first (die … Reform), then the filling.',
    exercises: [
      c('die Reform, die lange diskutiert wurde → die lange ___ Reform', 'diskutierte', ['diskutierende', 'diskutiert', 'zu diskutierende'], 'Passive and finished → Partizip II + -e.'),
      c('die Kinder, die im Garten spielen → die im Garten ___ Kinder', 'spielenden', ['gespielten', 'spielende', 'spielend'], 'Active, now → Partizip I; plural after die → -en.'),
      c('die Fragen, die noch geklärt werden müssen → die noch ___ Fragen', 'zu klärenden', ['geklärten', 'klärenden', 'zu geklärten'], 'Must be done → zu + Partizip I.'),
      c('der Mann, der seit Stunden wartet → der seit Stunden ___ Mann', 'wartende', ['gewartete', 'wartenden', 'wartend'], 'Partizip I; nominative after der → -e.'),
      c('ein Buch, das 1900 geschrieben wurde → ein 1900 ___ Buch', 'geschriebenes', ['geschriebene', 'schreibendes', 'geschrieben'], 'Partizip II; neuter after ein → -es.'),
      c('Wir sprachen mit dem ___ Kollegen.', 'neu eingestellten', ['neu eingestellte', 'neu einstellenden', 'neuen eingestellt'], 'Dativ after dem → -en; he was hired → Partizip II.'),
      o('The car repaired yesterday is running again.', 'Das|gestern|reparierte|Auto|fährt|wieder.', 'Article → extra information → participle → noun.'),
      s('Die von der Firma angebotenen Kurse sind kostenlos.', ['Die von der Firma anbietenden Kurse sind kostenlos.', 'Die angebotenen von der Firma Kurse sind kostenlos.'], 'The courses are offered (passive) → Partizip II, with the extra information before it.'),
    ],
  },
  {
    id: 'c1-partikeln', level: 'C1', emoji: '🧂', title: 'Flavour words', de: 'Modalpartikeln',
    hook: 'doch, mal, ja, halt — tiny words that make you sound native.',
    rules: [
      'Words like **doch, ja, mal, eben, halt, wohl, schon** don’t change the facts — they change the tone.',
      '**ja**: something obvious or surprising: Das ist **ja** interessant!',
      '**doch**: urging or contradicting: Komm **doch** mit! Das habe ich dir **doch** gesagt!',
      '**mal**: softens a request: Kannst du **mal** kommen?',
      '**eben/halt**: that’s just how it is. **wohl**: probably. **schon**: reassurance.',
      'Order: after pronouns, and **doch** before **mal**: Komm doch mal vorbei!',
    ],
    examples: ex([
      ['Mach doch mal eine Pause!', 'Why don’t you take a break!'],
      ['Das ist ja unglaublich!', 'That’s unbelievable!'],
      ['Dann nehmen wir eben den nächsten Zug.', 'Then we’ll just take the next train.'],
      ['Keine Sorge, das schaffst du schon.', 'Don’t worry, you’ll manage.'],
    ]),
    tip: 'Sound less like a textbook: add mal to requests and doch to suggestions.',
    exercises: [
      c('Kannst du ___ das Fenster aufmachen?', 'mal', ['ja', 'eben', 'wohl'], 'mal softens a request.'),
      c('Komm ___ mit, das wird lustig!', 'doch', ['ja', 'eben', 'wohl'], 'doch urges: “Come on, come along!”'),
      c('Du bist ___ ganz nass! Regnet es?', 'ja', ['mal', 'halt', 'eben'], 'ja shows surprise about something obvious.'),
      c('Der Bus ist weg. Dann gehen wir ___ zu Fuß.', 'halt', ['ja', 'mal', 'wohl'], 'halt/eben: there is no other option.'),
      c('Mach dir keine Sorgen, das klappt ___.', 'schon', ['mal', 'ja', 'halt'], 'schon reassures.'),
      c('Er antwortet nicht. Er schläft ___ schon.', 'wohl', ['mal', 'doch', 'halt'], 'wohl = probably.'),
      c('Ich habe es dir ___ gesagt!', 'doch', ['mal', 'wohl', 'eben mal'], 'doch reproaches: “I did tell you!”'),
      s('Komm doch mal vorbei!', ['Komm mal doch vorbei!', 'Komm vorbei doch mal!'], 'doch comes before mal, and both come before the separable prefix.'),
    ],
  },
  {
    id: 'c1-modal-subj', level: 'C1', emoji: '🕵️', title: 'Rumours and certainty', de: 'Subjektive Modalverben',
    hook: 'soll, will, muss, dürfte: say how sure you are and where you heard it.',
    rules: [
      'Modal verbs can show how sure the speaker is.',
      '**muss** = I’m sure: Er **muss** zu Hause sein, das Licht ist an.',
      '**dürfte** = probably. **kann/könnte** = maybe.',
      '**soll** = people say: Der Film **soll** gut sein.',
      '**will** = the person claims it (doubtful): Er **will** nichts gesehen haben.',
      'Past: modal + Partizip II + haben/sein: Er **muss** den Zug **verpasst haben**.',
    ],
    examples: ex([
      ['Sie muss krank sein, sonst wäre sie gekommen.', 'She must be ill, otherwise she would have come.'],
      ['Das Restaurant soll sehr gut sein.', 'The restaurant is supposed to be very good.'],
      ['Er will die Prüfung ohne Lernen bestanden haben.', 'He claims to have passed the exam without studying.'],
      ['Das dürfte etwa 50 Euro kosten.', 'That should cost about 50 euros.'],
    ]),
    tip: 'soll = others say. will = he says it about himself. Either way, the speaker doesn’t vouch for it.',
    exercises: [
      c('Der neue Film ___ sehr spannend sein – sagen alle.', 'soll', ['will', 'muss', 'darf'], 'soll = people say.'),
      c('Er ___ ein Prinz sein – aber das glaubt ihm niemand.', 'will', ['soll', 'muss', 'dürfte'], 'will = he claims it himself.'),
      c('Das Licht ist an, sie ___ zu Hause sein.', 'muss', ['soll', 'will', 'darf'], 'Strong evidence → muss.'),
      c('Es ___ etwa zwei Stunden dauern, schätze ich.', 'dürfte', ['darf', 'durfte', 'will'], 'dürfte = probably.'),
      c('Er muss den Schlüssel verloren ___.', 'haben', ['sein', 'gehabt', 'werden'], 'Past: muss + Partizip II + haben.'),
      c('Die Täter sollen ins Ausland geflohen ___.', 'sein', ['haben', 'werden', 'gewesen'], 'fliehen takes sein → geflohen sein.'),
      o('He claims to have seen nothing.', 'Er|will|nichts|gesehen|haben.', 'will + Partizip II + haben = he claims (doubtful).'),
      s('Sie soll sehr reich sein.', ['Sie soll sehr reich gewesen sein haben.', 'Sie soll sehr reich zu sein.'], 'A rumour → soll + infinitive.'),
    ],
  },
  {
    id: 'c1-nvv', level: 'C1', emoji: '🤝', title: 'Noun-verb pairs', de: 'Nomen-Verb-Verbindungen',
    hook: 'eine Entscheidung treffen, in Kraft treten — fixed pairs that formal German is built on.',
    rules: [
      'Formal German loves fixed **noun + verb** pairs. The noun carries the meaning; the verb is fixed.',
      '**eine Entscheidung treffen** (decide), **eine Frage stellen** (ask), **in Frage kommen** (be an option).',
      '**zur Verfügung stellen/stehen** (provide / be available), **Kritik üben an** (criticise), **in Kraft treten** (come into force).',
      '**Rücksicht nehmen auf** (be considerate), **zum Ausdruck bringen** (express), **Bescheid geben/sagen** (let someone know).',
      'The verb can’t be swapped: eine Entscheidung *treffen*, never *machen*.',
    ],
    examples: ex([
      ['Wir müssen bald eine Entscheidung treffen.', 'We have to make a decision soon.'],
      ['Das Gesetz tritt im Januar in Kraft.', 'The law comes into force in January.'],
      ['Diese Lösung kommt für uns nicht in Frage.', 'This solution is out of the question for us.'],
      ['Die Firma stellt allen Mitarbeitern Laptops zur Verfügung.', 'The company provides all employees with laptops.'],
    ]),
    tip: 'Learn them in pairs, like vocabulary: noun on one side, verb on the other.',
    exercises: [
      c('Wir müssen heute eine Entscheidung ___.', 'treffen', ['machen', 'tun', 'geben'], 'eine Entscheidung treffen.'),
      c('Darf ich Ihnen eine Frage ___?', 'stellen', ['fragen', 'machen', 'geben'], 'eine Frage stellen.'),
      c('Das neue Gesetz ___ morgen in Kraft.', 'tritt', ['kommt', 'geht', 'steht'], 'in Kraft treten.'),
      c('Bitte nehmen Sie ___ auf die anderen Gäste.', 'Rücksicht', ['Achtung', 'Respekt', 'Vorsicht'], 'Rücksicht nehmen auf.'),
      c('Die Opposition ___ scharfe Kritik an der Regierung.', 'übte', ['machte', 'gab', 'stellte'], 'Kritik üben an.'),
      c('Ein Umzug kommt für uns nicht in ___.', 'Frage', ['Sache', 'Antwort', 'Anspruch'], 'in Frage kommen.'),
      c('Für Rückfragen stehe ich Ihnen gern zur ___.', 'Verfügung', ['Hilfe', 'Auskunft', 'Bereitschaft'], 'zur Verfügung stehen.'),
      s('Bitte geben Sie mir bis Freitag Bescheid.', ['Bitte machen Sie mir bis Freitag Bescheid.', 'Bitte stellen Sie mir bis Freitag Bescheid.'], 'Bescheid geben (or sagen).'),
    ],
  },
  {
    id: 'c1-konnektoren', level: 'C1', emoji: '🧠', title: 'Advanced connectors', de: 'indem, sodass, ohne dass, es sei denn',
    hook: 'Link complex ideas precisely — the backbone of C1 writing.',
    rules: [
      '**indem** = by (doing): Man lernt, **indem** man übt.',
      '**sodass** = so that (result): Es regnete stark, **sodass** das Spiel ausfiel.',
      '**ohne … zu / ohne dass** = without. **statt … zu / statt dass** = instead of.',
      'Same subject → **zu**-infinitive; different subjects → **dass**.',
      '**wohingegen** = whereas. **sofern** = provided that.',
      '**es sei denn** = unless — followed by main-clause word order: …, es sei denn, es **regnet**.',
    ],
    examples: ex([
      ['Er verbessert sein Deutsch, indem er Podcasts hört.', 'He improves his German by listening to podcasts.'],
      ['Sie ging, ohne ein Wort zu sagen.', 'She left without saying a word.'],
      ['Wir fahren morgen, es sei denn, es schneit.', 'We’ll go tomorrow unless it snows.'],
      ['Sofern nichts dazwischenkommt, bin ich um acht da.', 'Provided nothing comes up, I’ll be there at eight.'],
    ]),
    tip: 'Same person → ohne/statt … zu. Different people → ohne dass / statt dass.',
    exercises: [
      c('Man kann Energie sparen, ___ man das Licht ausschaltet.', 'indem', ['sodass', 'damit', 'ohne dass'], 'By doing → indem.'),
      c('Er verließ den Raum, ___ sich zu verabschieden.', 'ohne', ['ohne dass', 'statt dass', 'indem'], 'Same subject + zu → ohne … zu.'),
      c('Es schneite stark, ___ alle Flüge gestrichen wurden.', 'sodass', ['indem', 'damit', 'obwohl'], 'A result → sodass.'),
      c('Wir grillen morgen, es sei denn, ___.', 'es regnet', ['regnet es', 'es regnen würde', 'es regnet nicht'], 'es sei denn is followed by main-clause word order.'),
      c('Mein Bruder ist sehr ordentlich, ___ ich eher chaotisch bin.', 'wohingegen', ['indem', 'sodass', 'sofern'], 'A contrast → wohingegen.'),
      c('___ zu lernen, sah er den ganzen Abend fern.', 'Statt', ['Ohne', 'Indem', 'Damit'], 'Instead of → statt … zu.'),
      c('Der Chef hat entschieden, ___ wir gefragt wurden.', 'ohne dass', ['ohne', 'indem', 'statt'], 'Different subjects → ohne dass.'),
      o('You learn a language by speaking it.', 'Man|lernt|eine Sprache,|indem|man|sie|spricht.', 'indem + verb at the end.'),
    ],
  },
  {
    id: 'c1-konditional', level: 'C1', emoji: '🎭', title: 'Without “wenn” · as if', de: 'Uneingeleitete Konditionalsätze, als ob',
    hook: 'Sollten Sie Fragen haben … — the polished style of letters and speeches.',
    rules: [
      'Drop **wenn** and start with the verb: **Hast** du Zeit, (dann) komm vorbei.',
      'Formal letters love **sollte**: **Sollten** Sie Fragen haben, melden Sie sich.',
      'Unreal past without wenn: **Hätte** ich das gewusst, wäre ich gekommen.',
      '**als ob** + Konjunktiv II, verb at the end: Er tut so, **als ob** er alles **wüsste**.',
      '**als** + Konjunktiv II, verb right after als: Er tut so, **als wüsste** er alles.',
    ],
    examples: ex([
      ['Sollte es Probleme geben, rufen Sie uns an.', 'Should there be any problems, call us.'],
      ['Wäre ich du, würde ich das Angebot annehmen.', 'If I were you, I’d take the offer.'],
      ['Sie sieht aus, als hätte sie die ganze Nacht nicht geschlafen.', 'She looks as if she hadn’t slept all night.'],
      ['Er redet, als ob er der Chef wäre.', 'He talks as if he were the boss.'],
    ]),
    tip: 'Verb first + comma = an invisible wenn. als ob → verb last; als alone → verb straight after als.',
    exercises: [
      c('___ Sie Fragen haben, wenden Sie sich an unser Team.', 'Sollten', ['Sollen', 'Wollten', 'Würden'], 'Formal condition without wenn → Sollten Sie …'),
      c('___ ich das gewusst, hätte ich dir geholfen.', 'Hätte', ['Wenn', 'Wäre', 'Hatte'], 'No wenn → start with the verb: Hätte ich das gewusst …'),
      c('Er tut so, als ob er krank ___.', 'wäre', ['ist', 'war', 'wird'], 'als ob + Konjunktiv II, verb at the end.'),
      c('Sie sieht aus, als ___ sie geweint.', 'hätte', ['hat', 'hatte', 'wäre'], 'als + Konjunktiv II directly after als; weinen takes haben.'),
      c('Wäre das Wetter besser, ___ wir an den See fahren.', 'könnten', ['können', 'wir könnten', 'konnten'], 'After the verb-first condition, the main clause starts with its verb.'),
      c('Er gibt Geld aus, als ___ er Millionär.', 'wäre', ['ist', 'war', 'würde'], 'als + Konjunktiv II directly after als.'),
      o('If I were you, I would accept the offer.', 'Wäre|ich|du,|würde|ich|das Angebot|annehmen.', 'Verb-first condition, then the main clause starts with its verb.'),
      s('Sollte der Zug Verspätung haben, nehmen wir ein Taxi.', ['Sollte der Zug Verspätung haben, wir nehmen ein Taxi.', 'Sollte der Zug Verspätung hat, nehmen wir ein Taxi.'], 'Verb-first condition; then the main clause starts with its verb.'),
    ],
  },
]

export const ACADEMY: AcademyLesson[] = LESSONS.map((l) => ({ ...l, exercises: l.exercises.map((e, i) => ({ ...e, id: `${l.id}-${i}` })) }))

export const ACADEMY_LEVELS: { level: AcademyLevel; title: string; desc: string; emoji: string }[] = [
  { level: 'B1', title: 'Independent', desc: 'Subordinate clauses, cases in action, wishes', emoji: '🥉' },
  { level: 'B2', title: 'Upper intermediate', desc: 'Passive, genitive, regrets and guesses', emoji: '🥈' },
  { level: 'C1', title: 'Advanced', desc: 'Formal style, reported speech, nuance', emoji: '🥇' },
]

const BY_ID = new Map(ACADEMY.map((l) => [l.id, l]))
export const lessonById = (id: string) => BY_ID.get(id)

/** "lessonId-index" → the exercise and its lesson */
export function exerciseById(exId: string) {
  const cut = exId.lastIndexOf('-')
  const lesson = BY_ID.get(exId.slice(0, cut))
  const exercise = lesson?.exercises[Number(exId.slice(cut + 1))]
  return lesson && exercise ? { lesson, exercise } : null
}
