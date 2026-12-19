// Free-speaking practice to build confidence: personal questions with sentence
// starters, and short role-plays of everyday situations. No right or wrong answers.
import type { Level } from '../lib/types'

export interface TalkQuestion {
  id: string
  level: Level
  de: string
  en: string
  starters: string[]
  example: string
}

export const TALK_QUESTIONS: TalkQuestion[] = [
  // A1
  { id: 'q01', level: 'A1', de: 'Wie heißt du und woher kommst du?', en: 'What is your name and where are you from?', starters: ['Ich heiße …', 'Ich komme aus …', 'Ich wohne in …'], example: 'Ich heiße Sam. Ich komme aus Indien und wohne jetzt in Berlin.' },
  { id: 'q02', level: 'A1', de: 'Was isst du gern?', en: 'What do you like to eat?', starters: ['Ich esse gern …', 'Am liebsten esse ich …', 'Ich mag keinen / keine …'], example: 'Ich esse gern Pizza und Reis. Ich mag keine Pilze.' },
  { id: 'q03', level: 'A1', de: 'Was machst du am Wochenende?', en: 'What do you do at the weekend?', starters: ['Am Samstag …', 'Ich schlafe …', 'Ich treffe …'], example: 'Am Samstag schlafe ich lange. Am Sonntag treffe ich Freunde.' },
  { id: 'q04', level: 'A1', de: 'Beschreib deine Familie.', en: 'Describe your family.', starters: ['Ich habe …', 'Meine Mutter ist …', 'Mein Bruder heißt …'], example: 'Ich habe eine Schwester und einen Bruder. Meine Mutter ist Lehrerin.' },
  { id: 'q05', level: 'A1', de: 'Wie ist das Wetter heute?', en: 'What is the weather like today?', starters: ['Heute ist es …', 'Es regnet / Es schneit …', 'Ich finde das …'], example: 'Heute ist es kalt und es schneit. Ich finde das schön.' },
  { id: 'q06', level: 'A1', de: 'Was ist dein Lieblingstier und warum?', en: 'What is your favourite animal and why?', starters: ['Mein Lieblingstier ist …', 'Es ist …', 'Ich finde … süß.'], example: 'Mein Lieblingstier ist der Hund. Hunde sind lustig und treu.' },
  { id: 'q07', level: 'A1', de: 'Wie sieht dein Zimmer aus?', en: 'What does your room look like?', starters: ['Mein Zimmer ist …', 'Es gibt …', 'Ich habe …'], example: 'Mein Zimmer ist klein. Es gibt ein Bett, einen Tisch und viele Bücher.' },
  { id: 'q08', level: 'A1', de: 'Was trinkst du am Morgen?', en: 'What do you drink in the morning?', starters: ['Am Morgen trinke ich …', 'Ich trinke kein …', 'Mit Milch / ohne Zucker …'], example: 'Am Morgen trinke ich Tee mit Milch. Ich trinke keinen Kaffee.' },
  // A2
  { id: 'q09', level: 'A2', de: 'Was hast du gestern gemacht?', en: 'What did you do yesterday?', starters: ['Gestern habe ich …', 'Danach bin ich …', 'Am Abend …'], example: 'Gestern habe ich gearbeitet. Danach bin ich einkaufen gegangen und am Abend habe ich gekocht.' },
  { id: 'q10', level: 'A2', de: 'Erzähl von deinem letzten Urlaub.', en: 'Tell me about your last holiday.', starters: ['Ich war in …', 'Wir sind … gefahren.', 'Das Beste war …'], example: 'Ich war im Sommer in Spanien. Wir sind mit dem Zug gefahren. Das Beste war das Meer.' },
  { id: 'q11', level: 'A2', de: 'Wie sieht dein typischer Tag aus?', en: 'What does your typical day look like?', starters: ['Ich stehe um … auf.', 'Dann …', 'Nach der Arbeit …'], example: 'Ich stehe um sieben auf. Dann frühstücke ich und fahre zur Arbeit. Nach der Arbeit gehe ich spazieren.' },
  { id: 'q12', level: 'A2', de: 'Warum lernst du Deutsch?', en: 'Why are you learning German?', starters: ['Ich lerne Deutsch, weil …', 'Ich möchte …', 'Später will ich …'], example: 'Ich lerne Deutsch, weil ich in Deutschland lebe. Ich möchte mit meinen Nachbarn sprechen.' },
  { id: 'q13', level: 'A2', de: 'Was ist dein Lieblingsessen? Wie kocht man es?', en: 'What is your favourite dish? How do you cook it?', starters: ['Mein Lieblingsessen ist …', 'Zuerst …', 'Dann …'], example: 'Mein Lieblingsessen ist Curry. Zuerst schneidet man Zwiebeln, dann kocht man das Gemüse mit Gewürzen.' },
  { id: 'q14', level: 'A2', de: 'Was machst du, wenn du Stress hast?', en: 'What do you do when you are stressed?', starters: ['Wenn ich Stress habe, …', 'Das hilft mir, weil …', 'Manchmal …'], example: 'Wenn ich Stress habe, höre ich Musik oder gehe joggen. Das hilft mir, weil ich dann ruhiger bin.' },
  { id: 'q15', level: 'A2', de: 'Beschreib deine Stadt.', en: 'Describe your town.', starters: ['Meine Stadt ist …', 'Es gibt dort …', 'Mir gefällt …'], example: 'Meine Stadt ist nicht sehr groß. Es gibt dort einen schönen Park. Mir gefällt der Markt am Samstag.' },
  { id: 'q16', level: 'A2', de: 'Wie feierst du deinen Geburtstag?', en: 'How do you celebrate your birthday?', starters: ['An meinem Geburtstag …', 'Ich lade … ein.', 'Wir essen …'], example: 'An meinem Geburtstag lade ich Freunde ein. Wir essen Kuchen und tanzen.' },
  { id: 'q17', level: 'A2', de: 'Was machst du an Weihnachten?', en: 'What do you do at Christmas?', starters: ['An Weihnachten …', 'Wir essen …', 'Ich schenke …'], example: 'An Weihnachten besuche ich meine Familie. Wir essen zusammen und ich schenke meiner Mutter ein Buch.' },
  // B1
  { id: 'q18', level: 'B1', de: 'Was würdest du machen, wenn du eine Million Euro hättest?', en: 'What would you do if you had a million euros?', starters: ['Wenn ich … hätte, würde ich …', 'Zuerst würde ich …', 'Ich würde nie …'], example: 'Wenn ich eine Million hätte, würde ich zuerst meiner Familie helfen. Dann würde ich ein Jahr lang reisen.' },
  { id: 'q19', level: 'B1', de: 'Was gefällt dir an Deutschland und was nicht?', en: 'What do you like about Germany and what not?', starters: ['Mir gefällt, dass …', 'Was ich nicht so mag, ist …', 'Im Vergleich zu …'], example: 'Mir gefällt, dass die Züge überall hinfahren. Was ich nicht so mag, ist das graue Wetter im Winter.' },
  { id: 'q20', level: 'B1', de: 'Erzähl von einem Fehler, aus dem du gelernt hast.', en: 'Tell me about a mistake you learned from.', starters: ['Einmal habe ich …', 'Das war peinlich, weil …', 'Seitdem …'], example: 'Einmal habe ich meinen Pass vergessen und den Flug verpasst. Seitdem prüfe ich alles am Abend vorher.' },
  { id: 'q21', level: 'B1', de: 'Was ist dein Traumjob und warum?', en: 'What is your dream job and why?', starters: ['Mein Traumjob wäre …', 'Ich könnte dann …', 'Dafür müsste ich …'], example: 'Mein Traumjob wäre Koch. Ich könnte dann jeden Tag kreativ sein. Dafür müsste ich aber viel lernen.' },
  { id: 'q22', level: 'B1', de: 'Bist du eher ein Stadtmensch oder ein Landmensch?', en: 'Are you more of a city person or a country person?', starters: ['Ich bin eher …', 'Einerseits …, andererseits …', 'Für mich ist wichtig, dass …'], example: 'Ich bin eher ein Stadtmensch. Einerseits ist die Stadt laut, andererseits gibt es viele Möglichkeiten.' },
  { id: 'q23', level: 'B1', de: 'Welche App könntest du nicht aufgeben?', en: 'Which app could you not give up?', starters: ['Ich könnte nicht ohne … leben.', 'Ich benutze sie, um …', 'Ohne sie wäre …'], example: 'Ich könnte nicht ohne meine Karten-App leben. Ich benutze sie, um mich in neuen Städten zurechtzufinden.' },
  { id: 'q24', level: 'B1', de: 'Beschreib einen Menschen, der dich inspiriert.', en: 'Describe a person who inspires you.', starters: ['Mich inspiriert …', 'Er / Sie hat …', 'Ich bewundere, dass …'], example: 'Mich inspiriert meine Großmutter. Sie hat vier Kinder großgezogen und trotzdem studiert. Ich bewundere, dass sie nie aufgibt.' },
  // B2
  { id: 'q25', level: 'B2', de: 'Sollte man in der Stadt Autos verbieten?', en: 'Should cars be banned in cities?', starters: ['Meiner Meinung nach …', 'Ein wichtiges Argument ist …', 'Andererseits muss man bedenken, dass …'], example: 'Meiner Meinung nach sollte man Autos in der Innenstadt stark reduzieren. Andererseits muss man an Menschen denken, die nicht gut laufen können.' },
  { id: 'q26', level: 'B2', de: 'Wie hat das Internet unser Leben verändert?', en: 'How has the internet changed our lives?', starters: ['Durch das Internet …', 'Früher …, heute …', 'Ein Nachteil ist, dass …'], example: 'Durch das Internet können wir überall arbeiten. Früher hat man Briefe geschrieben, heute schreibt man Nachrichten. Ein Nachteil ist, dass wir weniger abschalten.' },
  { id: 'q27', level: 'B2', de: 'Was macht eine gute Freundschaft aus?', en: 'What makes a good friendship?', starters: ['Für mich zeichnet sich … dadurch aus, dass …', 'Entscheidend ist …', 'Ohne Vertrauen …'], example: 'Für mich zeichnet sich eine gute Freundschaft dadurch aus, dass man ehrlich sein kann. Ohne Vertrauen funktioniert es nicht.' },
  { id: 'q28', level: 'B2', de: 'Würdest du lieber in der Vergangenheit oder in der Zukunft leben?', en: 'Would you rather live in the past or the future?', starters: ['Ich würde lieber …', 'Das hätte den Vorteil, dass …', 'Allerdings …'], example: 'Ich würde lieber in der Zukunft leben. Das hätte den Vorteil, dass viele Krankheiten heilbar wären. Allerdings würde ich meine Familie vermissen.' },
  { id: 'q29', level: 'B2', de: 'Ist Homeoffice besser als das Büro?', en: 'Is working from home better than the office?', starters: ['Es kommt darauf an, …', 'Im Homeoffice …', 'Im Büro hingegen …'], example: 'Es kommt darauf an, was man arbeitet. Im Homeoffice spart man Zeit, im Büro hingegen hat man mehr Kontakt zu Kollegen.' },
  // C1
  { id: 'q30', level: 'C1', de: 'Welche Rolle sollte künstliche Intelligenz in der Bildung spielen?', en: 'What role should AI play in education?', starters: ['Ich bin der Ansicht, dass …', 'Es ist nicht von der Hand zu weisen, dass …', 'Letztendlich …'], example: 'Ich bin der Ansicht, dass KI ein nützliches Werkzeug sein kann. Es ist jedoch nicht von der Hand zu weisen, dass sie eigenständiges Denken nicht ersetzen darf.' },
  { id: 'q31', level: 'C1', de: 'Was bedeutet Heimat für dich?', en: 'What does home (Heimat) mean to you?', starters: ['Heimat ist für mich weniger … als vielmehr …', 'Gerade seit …', 'Insofern …'], example: 'Heimat ist für mich weniger ein Ort als vielmehr ein Gefühl. Gerade seit ich im Ausland lebe, merke ich, dass Menschen mir Heimat geben.' },
  { id: 'q32', level: 'C1', de: 'Sollte jeder ein Jahr soziale Arbeit leisten?', en: 'Should everyone do a year of social service?', starters: ['Auf den ersten Blick …', 'Bei genauerer Betrachtung …', 'Abschließend lässt sich sagen, dass …'], example: 'Auf den ersten Blick klingt das sinnvoll. Bei genauerer Betrachtung stellt sich aber die Frage, ob Zwang der richtige Weg ist.' },
]

export interface RoleTurn {
  them: string // what the other person says (spoken aloud)
  themEn: string
  you: string // one good thing you could answer
  youEn: string
}

export interface RolePlay {
  id: string
  level: Level
  icon: string
  title: string
  situation: string
  turns: RoleTurn[]
}

export const ROLE_PLAYS: RolePlay[] = [
  {
    id: 'rp-bakery', level: 'A1', icon: '🥐', title: 'At the bakery', situation: 'You want breakfast for two.',
    turns: [
      { them: 'Guten Morgen! Was darf es sein?', themEn: 'Good morning! What can I get you?', you: 'Guten Morgen! Ich hätte gern vier Brötchen, bitte.', youEn: 'Good morning! I would like four bread rolls, please.' },
      { them: 'Gerne. Noch etwas?', themEn: 'Sure. Anything else?', you: 'Ja, zwei Croissants und einen Kaffee.', youEn: 'Yes, two croissants and a coffee.' },
      { them: 'Zum Mitnehmen oder hier essen?', themEn: 'To take away or eat here?', you: 'Zum Mitnehmen, bitte.', youEn: 'To take away, please.' },
      { them: 'Das macht sieben Euro zwanzig.', themEn: 'That is seven euros twenty.', you: 'Kann ich mit Karte zahlen?', youEn: 'Can I pay by card?' },
      { them: 'Natürlich. Schönen Tag noch!', themEn: 'Of course. Have a nice day!', you: 'Danke, Ihnen auch! Tschüss!', youEn: 'Thanks, you too! Bye!' },
    ],
  },
  {
    id: 'rp-meet', level: 'A1', icon: '👋', title: 'Meeting someone new', situation: 'A neighbour says hello in the stairwell.',
    turns: [
      { them: 'Hallo! Sind Sie neu hier?', themEn: 'Hello! Are you new here?', you: 'Ja, ich wohne seit einer Woche hier.', youEn: 'Yes, I have lived here for a week.' },
      { them: 'Willkommen! Ich bin Frau Weber aus dem dritten Stock.', themEn: 'Welcome! I am Ms Weber from the third floor.', you: 'Freut mich! Ich heiße Alex.', youEn: 'Nice to meet you! My name is Alex.' },
      { them: 'Woher kommen Sie denn?', themEn: 'Where are you from?', you: 'Ich komme aus Indien.', youEn: 'I am from India.' },
      { them: 'Oh, toll! Und gefällt es Ihnen hier?', themEn: 'Oh, great! And do you like it here?', you: 'Ja, sehr! Die Gegend ist schön und ruhig.', youEn: 'Yes, very much! The area is nice and quiet.' },
    ],
  },
  {
    id: 'rp-way', level: 'A1', icon: '🗺️', title: 'Asking the way', situation: 'You are looking for the train station.',
    turns: [
      { them: 'Ja, bitte? Kann ich Ihnen helfen?', themEn: 'Yes? Can I help you?', you: 'Entschuldigung, wo ist der Bahnhof?', youEn: 'Excuse me, where is the train station?' },
      { them: 'Gehen Sie geradeaus und dann die zweite Straße links.', themEn: 'Go straight ahead and then take the second street on the left.', you: 'Geradeaus und dann links. Ist es weit?', youEn: 'Straight on and then left. Is it far?' },
      { them: 'Nein, nur fünf Minuten zu Fuß.', themEn: 'No, only five minutes on foot.', you: 'Super, vielen Dank!', youEn: 'Great, thank you very much!' },
    ],
  },
  {
    id: 'rp-cafe', level: 'A2', icon: '☕', title: 'In a café', situation: 'You meet a friend and order.',
    turns: [
      { them: 'Hallo, haben Sie schon gewählt?', themEn: 'Hello, have you decided?', you: 'Ja, ich nehme einen Cappuccino und ein Stück Apfelkuchen.', youEn: 'Yes, I will have a cappuccino and a piece of apple cake.' },
      { them: 'Mit Sahne?', themEn: 'With cream?', you: 'Nein danke, ohne Sahne.', youEn: 'No thanks, without cream.' },
      { them: 'Möchten Sie sonst noch etwas trinken?', themEn: 'Would you like anything else to drink?', you: 'Ein Glas Wasser, bitte.', youEn: 'A glass of water, please.' },
      { them: 'So, bitte schön. Zusammen oder getrennt?', themEn: 'Here you are. Together or separately?', you: 'Getrennt, bitte. Ich zahle den Cappuccino und den Kuchen.', youEn: 'Separately, please. I will pay for the cappuccino and the cake.' },
    ],
  },
  {
    id: 'rp-doctor', level: 'A2', icon: '🩺', title: 'At the doctor’s', situation: 'You have had a sore throat for three days.',
    turns: [
      { them: 'Guten Tag. Was fehlt Ihnen denn?', themEn: 'Hello. What seems to be the problem?', you: 'Ich habe seit drei Tagen Halsschmerzen.', youEn: 'I have had a sore throat for three days.' },
      { them: 'Haben Sie auch Fieber?', themEn: 'Do you also have a fever?', you: 'Ja, ein bisschen. Gestern hatte ich 38 Grad.', youEn: 'Yes, a little. Yesterday I had 38 degrees.' },
      { them: 'Ich schreibe Ihnen ein Medikament auf. Brauchen Sie eine Krankmeldung?', themEn: 'I will prescribe some medicine. Do you need a sick note?', you: 'Ja, bitte, für zwei Tage.', youEn: 'Yes, please, for two days.' },
      { them: 'Gute Besserung!', themEn: 'Get well soon!', you: 'Vielen Dank, auf Wiedersehen.', youEn: 'Thank you very much, goodbye.' },
    ],
  },
  {
    id: 'rp-phone', level: 'A2', icon: '📞', title: 'Booking an appointment', situation: 'You call the hairdresser.',
    turns: [
      { them: 'Salon Schnitt, guten Tag!', themEn: 'Salon Schnitt, hello!', you: 'Guten Tag, ich möchte gern einen Termin machen.', youEn: 'Hello, I would like to make an appointment.' },
      { them: 'Wann passt es Ihnen denn?', themEn: 'When would suit you?', you: 'Am Donnerstagnachmittag, wenn möglich.', youEn: 'On Thursday afternoon, if possible.' },
      { them: 'Um 15 Uhr wäre noch etwas frei.', themEn: 'There is still a slot at 3 pm.', you: 'Perfekt, 15 Uhr passt mir gut.', youEn: 'Perfect, 3 pm suits me well.' },
      { them: 'Wie ist Ihr Name, bitte?', themEn: 'What is your name, please?', you: 'Mein Name ist Patel. P-A-T-E-L.', youEn: 'My name is Patel. P-A-T-E-L.' },
    ],
  },
  {
    id: 'rp-flat', level: 'B1', icon: '🏠', title: 'Viewing a flat', situation: 'You are viewing a flat you might rent.',
    turns: [
      { them: 'Kommen Sie herein! Das ist das Wohnzimmer.', themEn: 'Come in! This is the living room.', you: 'Oh, das ist schön hell. Wie groß ist die Wohnung insgesamt?', youEn: 'Oh, it is nice and bright. How big is the flat in total?' },
      { them: 'Siebzig Quadratmeter, zwei Zimmer, Küche und Bad.', themEn: 'Seventy square metres, two rooms, kitchen and bathroom.', you: 'Und wie hoch sind die Nebenkosten ungefähr?', youEn: 'And roughly how high are the utility costs?' },
      { them: 'Etwa 200 Euro im Monat. Haben Sie noch Fragen?', themEn: 'About 200 euros a month. Any more questions?', you: 'Ja, ab wann wäre die Wohnung frei?', youEn: 'Yes, from when would the flat be available?' },
      { them: 'Ab dem ersten Februar. Wären Sie interessiert?', themEn: 'From the first of February. Would you be interested?', you: 'Auf jeden Fall. Welche Unterlagen brauchen Sie von mir?', youEn: 'Definitely. Which documents do you need from me?' },
    ],
  },
  {
    id: 'rp-complain', level: 'B1', icon: '🍝', title: 'Complaining politely', situation: 'Your food in a restaurant is cold.',
    turns: [
      { them: 'Ist alles in Ordnung bei Ihnen?', themEn: 'Is everything all right?', you: 'Leider nicht ganz. Meine Suppe ist kalt.', youEn: 'Unfortunately not quite. My soup is cold.' },
      { them: 'Oh, das tut mir leid! Soll ich sie wieder warm machen?', themEn: 'Oh, I am sorry! Shall I warm it up again?', you: 'Ja, das wäre nett. Und könnte ich bitte noch Brot bekommen?', youEn: 'Yes, that would be kind. And could I have some more bread, please?' },
      { them: 'Selbstverständlich. Der Kaffee geht dann aufs Haus.', themEn: 'Of course. The coffee is on the house then.', you: 'Das ist sehr freundlich, vielen Dank!', youEn: 'That is very kind, thank you very much!' },
    ],
  },
  {
    id: 'rp-smalltalk', level: 'B1', icon: '💬', title: 'Small talk at work', situation: 'A colleague chats with you in the kitchen.',
    turns: [
      { them: 'Na, wie war dein Wochenende?', themEn: 'So, how was your weekend?', you: 'Ganz entspannt! Ich war mit Freunden wandern. Und deins?', youEn: 'Very relaxed! I went hiking with friends. And yours?' },
      { them: 'Ich habe nur gearbeitet, leider. Wo wart ihr denn wandern?', themEn: 'I only worked, unfortunately. Where did you go hiking?', you: 'In der Sächsischen Schweiz. Die Aussicht war wirklich beeindruckend.', youEn: 'In Saxon Switzerland. The view was really impressive.' },
      { them: 'Da wollte ich schon immer mal hin!', themEn: 'I have always wanted to go there!', you: 'Dann solltest du unbedingt im Frühling fahren, da ist es am schönsten.', youEn: 'Then you should definitely go in spring, that is when it is most beautiful.' },
    ],
  },
  {
    id: 'rp-interview', level: 'B2', icon: '💼', title: 'Job interview', situation: 'You are interviewing for a job you want.',
    turns: [
      { them: 'Erzählen Sie doch bitte etwas über sich.', themEn: 'Please tell us a little about yourself.', you: 'Gern. Ich habe Informatik studiert und arbeite seit drei Jahren als Entwickler.', youEn: 'Gladly. I studied computer science and have worked as a developer for three years.' },
      { them: 'Warum möchten Sie bei uns arbeiten?', themEn: 'Why do you want to work for us?', you: 'Mich überzeugen Ihre Projekte, und ich möchte mich in diesem Bereich weiterentwickeln.', youEn: 'Your projects convince me, and I want to develop further in this field.' },
      { them: 'Was sind Ihre Stärken?', themEn: 'What are your strengths?', you: 'Ich arbeite strukturiert und behalte auch unter Zeitdruck den Überblick.', youEn: 'I work in a structured way and keep the overview even under time pressure.' },
      { them: 'Und Ihre Schwächen?', themEn: 'And your weaknesses?', you: 'Manchmal bin ich zu perfektionistisch, aber ich lerne, Prioritäten zu setzen.', youEn: 'Sometimes I am too perfectionist, but I am learning to set priorities.' },
      { them: 'Haben Sie noch Fragen an uns?', themEn: 'Do you have any questions for us?', you: 'Ja, wie sieht die Einarbeitung in den ersten Wochen aus?', youEn: 'Yes, what does onboarding look like in the first weeks?' },
    ],
  },
  {
    id: 'rp-discuss', level: 'B2', icon: '🗳️', title: 'Disagreeing politely', situation: 'A friend thinks learning languages is pointless now because of translation apps.',
    turns: [
      { them: 'Ehrlich gesagt, wozu noch Sprachen lernen? Es gibt doch Übersetzungs-Apps.', themEn: 'Honestly, why still learn languages? There are translation apps.', you: 'Da bin ich anderer Meinung. Eine App ersetzt kein echtes Gespräch.', youEn: 'I disagree. An app does not replace a real conversation.' },
      { them: 'Aber die Apps werden doch immer besser.', themEn: 'But the apps keep getting better.', you: 'Das stimmt schon, aber Humor und Gefühle gehen oft verloren.', youEn: 'That is true, but humour and feelings often get lost.' },
      { them: 'Hm, vielleicht hast du recht.', themEn: 'Hm, maybe you are right.', you: 'Außerdem lernt man durch eine Sprache auch die Kultur kennen.', youEn: 'Besides, through a language you also get to know the culture.' },
    ],
  },
  {
    id: 'rp-office', level: 'C1', icon: '🏛️', title: 'At the authorities', situation: 'Your residence permit renewal is delayed and you need it for a new job.',
    turns: [
      { them: 'Ihr Antrag ist leider noch in Bearbeitung.', themEn: 'Unfortunately your application is still being processed.', you: 'Das verstehe ich, allerdings beginne ich nächsten Monat eine neue Stelle und benötige den Nachweis dringend.', youEn: 'I understand, however I start a new job next month and urgently need the proof.' },
      { them: 'Da kann ich im Moment leider nicht viel machen.', themEn: 'I cannot do much about that at the moment.', you: 'Wäre es möglich, mir eine vorläufige Bescheinigung auszustellen?', youEn: 'Would it be possible to issue me a provisional certificate?' },
      { them: 'Dafür bräuchte ich eine Bestätigung Ihres Arbeitgebers.', themEn: 'For that I would need a confirmation from your employer.', you: 'Die kann ich Ihnen gern bis Ende der Woche nachreichen.', youEn: 'I am happy to submit that by the end of the week.' },
    ],
  },
]
