import type { Level } from '../lib/types'

export type SentenceFocus =
  | 'word order'
  | 'verb conjugation'
  | 'articles'
  | 'Akkusativ'
  | 'Dativ'
  | 'prepositions'
  | 'adjective endings'

export interface SentenceItem {
  id: string
  level: Level
  focus: SentenceFocus
  english: string
  german: string
  alternatives?: string[]
  extraTokens?: string[]
}

export const SENTENCES: SentenceItem[] = [
  // A1
  { id: 's01', level: 'A1', focus: 'verb conjugation', english: 'I am learning German.', german: 'Ich lerne Deutsch.', extraTokens: ['lernt'] },
  { id: 's02', level: 'A1', focus: 'word order', english: 'Today I am going to work.', german: 'Heute gehe ich zur Arbeit.', alternatives: ['Ich gehe heute zur Arbeit.'], extraTokens: ['geht'] },
  { id: 's03', level: 'A1', focus: 'articles', english: 'The dog is playing in the garden.', german: 'Der Hund spielt im Garten.', extraTokens: ['Die'] },
  { id: 's04', level: 'A1', focus: 'Akkusativ', english: 'I have a brother.', german: 'Ich habe einen Bruder.', extraTokens: ['ein'] },
  { id: 's05', level: 'A1', focus: 'verb conjugation', english: 'Where do you live?', german: 'Wo wohnst du?', extraTokens: ['wohnt'] },
  { id: 's06', level: 'A1', focus: 'word order', english: 'Do you speak English?', german: 'Sprechen Sie Englisch?', extraTokens: ['Sprecht'] },
  { id: 's07', level: 'A1', focus: 'Akkusativ', english: 'We are buying a new car.', german: 'Wir kaufen ein neues Auto.', extraTokens: ['neuen'] },
  { id: 's08', level: 'A1', focus: 'verb conjugation', english: 'She drinks coffee every morning.', german: 'Sie trinkt jeden Morgen Kaffee.', alternatives: ['Jeden Morgen trinkt sie Kaffee.'], extraTokens: ['trinken'] },
  { id: 's09', level: 'A1', focus: 'word order', english: 'I get up at seven o\'clock.', german: 'Ich stehe um sieben Uhr auf.', alternatives: ['Um sieben Uhr stehe ich auf.'], extraTokens: ['an'] },
  { id: 's10', level: 'A1', focus: 'articles', english: 'The apartment has two rooms.', german: 'Die Wohnung hat zwei Zimmer.', extraTokens: ['Das'] },

  // A2
  { id: 's11', level: 'A2', focus: 'Dativ', english: 'I am helping my friend.', german: 'Ich helfe meinem Freund.', extraTokens: ['meinen'] },
  { id: 's12', level: 'A2', focus: 'Dativ', english: 'We travel by train.', german: 'Wir fahren mit dem Zug.', extraTokens: ['den'] },
  { id: 's13', level: 'A2', focus: 'prepositions', english: 'The book is lying on the table.', german: 'Das Buch liegt auf dem Tisch.', extraTokens: ['den'] },
  { id: 's14', level: 'A2', focus: 'prepositions', english: 'I put the book on the table.', german: 'Ich lege das Buch auf den Tisch.', extraTokens: ['dem'] },
  { id: 's15', level: 'A2', focus: 'word order', english: 'I am staying at home because I am ill.', german: 'Ich bleibe zu Hause, weil ich krank bin.', extraTokens: ['denn'] },
  { id: 's16', level: 'A2', focus: 'verb conjugation', english: 'Yesterday we went to the cinema.', german: 'Gestern sind wir ins Kino gegangen.', alternatives: ['Wir sind gestern ins Kino gegangen.'], extraTokens: ['haben'] },
  { id: 's17', level: 'A2', focus: 'verb conjugation', english: 'I have eaten a pizza.', german: 'Ich habe eine Pizza gegessen.', extraTokens: ['bin'] },
  { id: 's18', level: 'A2', focus: 'Dativ', english: 'The jacket belongs to my sister.', german: 'Die Jacke gehört meiner Schwester.', extraTokens: ['meine'] },
  { id: 's19', level: 'A2', focus: 'prepositions', english: 'After work I go shopping.', german: 'Nach der Arbeit gehe ich einkaufen.', alternatives: ['Ich gehe nach der Arbeit einkaufen.'], extraTokens: ['die'] },
  { id: 's20', level: 'A2', focus: 'word order', english: 'Can you help me?', german: 'Kannst du mir helfen?', extraTokens: ['mich'] },

  // B1
  { id: 's21', level: 'B1', focus: 'adjective endings', english: 'I am drinking a hot coffee.', german: 'Ich trinke einen heißen Kaffee.', extraTokens: ['heißer'] },
  { id: 's22', level: 'B1', focus: 'adjective endings', english: 'We live in a small apartment.', german: 'Wir wohnen in einer kleinen Wohnung.', extraTokens: ['kleine'] },
  { id: 's23', level: 'B1', focus: 'word order', english: 'I don\'t know whether he is coming today.', german: 'Ich weiß nicht, ob er heute kommt.', extraTokens: ['wenn'] },
  { id: 's24', level: 'B1', focus: 'word order', english: 'Although it is raining, we are going for a walk.', german: 'Obwohl es regnet, gehen wir spazieren.', alternatives: ['Wir gehen spazieren, obwohl es regnet.'], extraTokens: ['trotzdem'] },
  { id: 's25', level: 'B1', focus: 'Akkusativ', english: 'This is the man whom I saw yesterday.', german: 'Das ist der Mann, den ich gestern gesehen habe.', extraTokens: ['dem'] },
  { id: 's26', level: 'B1', focus: 'verb conjugation', english: 'If I had time, I would travel more.', german: 'Wenn ich Zeit hätte, würde ich mehr reisen.', alternatives: ['Ich würde mehr reisen, wenn ich Zeit hätte.'], extraTokens: ['habe'] },
  { id: 's27', level: 'B1', focus: 'Dativ', english: 'I am giving the children chocolate.', german: 'Ich gebe den Kindern Schokolade.', extraTokens: ['die'] },
  { id: 's28', level: 'B1', focus: 'prepositions', english: 'I am looking forward to the weekend.', german: 'Ich freue mich auf das Wochenende.', alternatives: ['Ich freue mich aufs Wochenende.'], extraTokens: ['über'] },

  // B2 / C1
  { id: 's29', level: 'B2', focus: 'word order', english: 'I believe that he can\'t come tomorrow.', german: 'Ich glaube, dass er morgen nicht kommen kann.', extraTokens: ['kann'] },
  { id: 's30', level: 'B2', focus: 'adjective endings', english: 'Despite the bad weather we went hiking.', german: 'Trotz des schlechten Wetters sind wir gewandert.', extraTokens: ['schlechte'] },
  { id: 's31', level: 'B2', focus: 'verb conjugation', english: 'The bill must be paid by Friday.', german: 'Die Rechnung muss bis Freitag bezahlt werden.', extraTokens: ['wird'] },
  { id: 's32', level: 'C1', focus: 'verb conjugation', english: 'The contract was signed yesterday.', german: 'Der Vertrag ist gestern unterschrieben worden.', alternatives: ['Der Vertrag wurde gestern unterschrieben.'], extraTokens: ['geworden'] },
]
