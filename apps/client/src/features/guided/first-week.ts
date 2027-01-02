import { phraseKey, type Course, type LanguageCode } from '@ldg/shared';

export type Week = NonNullable<Course['firstWeek']>;
export type Turn = { line: string; meaning: string; cue: string; translation: string; answers: string[] };
type Scene = { title: string; name: string; turns: [Turn, Turn, Turn] };
const hello = (line: string, meaning: string): Turn => ({
  line,
  meaning,
  translation: 'Olá!',
  cue: 'Responde com um olá.',
  answers: ['Hello!', 'Hi!', 'Hey!', 'Good morning!'],
});
const name = (person: string, line = "What's your name?", meaning = 'Como te chamas?'): Turn => ({
  line,
  meaning,
  translation: 'Chamo-me ' + person + '.',
  cue: 'Apresenta-te como ' + person + ' numa frase.',
  answers: [
    'My name is ' + person + '.',
    "I'm " + person + '.',
    'I am ' + person + '.',
    "My name's " + person + '.',
  ],
});
const thanks = (line: string, meaning: string): Turn => ({
  line,
  meaning,
  translation: 'Obrigado ou obrigada!',
  cue: 'Agradece.',
  answers: ['Thank you!', 'Thanks!', 'Thank you very much!', 'Thanks a lot!'],
});
const repeat = (line: string, meaning: string): Turn => ({
  line,
  meaning,
  translation: 'Podes repetir, por favor?',
  cue: 'Pede para repetir, por favor.',
  answers: [
    'Can you repeat that, please?',
    'Please repeat that.',
    'Can you repeat, please?',
    'Could you repeat that, please?',
    'Can you please repeat that?',
    'Could you please repeat that?',
    'Again, please?',
    'Please say that again.',
    'Can you say that again, please?',
  ],
});
const origin = (place: string): Turn => ({
  line: 'Where are you from?',
  meaning: 'De onde és?',
  translation: 'Sou de ' + place + '.',
  cue: 'Diz que és de ' + place + '.',
  answers: ["I'm from " + place + '.', 'I am from ' + place + '.', 'I come from ' + place + '.'],
});
const english: Scene[] = [
  {
    title: 'Na primeira aula',
    name: 'Milo',
    turns: [
      hello("Hi! I'm Milo.", 'Olá! Sou o Milo.'),
      name('Ana'),
      thanks('Here is your book.', 'Aqui tens o teu livro.'),
    ],
  },
  {
    title: 'Na receção do hotel',
    name: 'Sam',
    turns: [
      name('Tom', 'Hello! What’s your name?', 'Olá! Como te chamas?'),
      repeat('Your room is number six.', 'O teu quarto é o número seis.'),
      thanks('Room six.', 'Quarto seis.'),
    ],
  },
  {
    title: 'Na estação',
    name: 'Jo',
    turns: [
      hello('Good morning!', 'Bom dia!'),
      repeat('The train leaves at two.', 'O comboio parte às duas.'),
      thanks('At two.', 'Às duas.'),
    ],
  },
  {
    title: 'Num intercâmbio',
    name: 'Alex',
    turns: [
      name('Eva', "I'm Alex. And you?", 'Sou o Alex. E tu?'),
      origin('Portugal'),
      thanks('Welcome to London!', 'Bem-vinda a Londres!'),
    ],
  },
  {
    title: 'No clube de leitura',
    name: 'Kim',
    turns: [
      name('Leo', "Hi, I'm Kim. What's your name?", 'Olá, sou a Kim. Como te chamas?'),
      repeat('We meet on Fridays.', 'Encontramo-nos às sextas.'),
      thanks('Every Friday.', 'Todas as sextas.'),
    ],
  },
  {
    title: 'Numa visita guiada',
    name: 'Ben',
    turns: [
      origin('Portugal'),
      repeat('We start at ten.', 'Começamos às dez.'),
      thanks('Ten o’clock.', 'Dez horas.'),
    ],
  },
  {
    title: 'Uma nova colega',
    name: 'Zoe',
    turns: [
      hello('Hi there!', 'Olá!'),
      name('Rita', "I'm Zoe. And you?", 'Sou a Zoe. E tu?'),
      origin('Porto'),
    ],
  },
];
const packs: Partial<Record<LanguageCode, Scene[]>> = { en: english };
export const scenesFor = (language: LanguageCode) => packs[language];

export function matches(turn: Turn, value: string) {
  return turn.answers.some((answer) => phraseKey(answer) === phraseKey(value));
}
export function recordTurn(week: Week | undefined, index: number, help: boolean): Week {
  const results = week?.results ?? [];
  if (index !== results.length || index >= 21) throw new Error('Stale first week step');
  return { results: [...results, help || week?.assisted ? 'help' : index < 12 ? 'guided' : 'solo'] };
}
