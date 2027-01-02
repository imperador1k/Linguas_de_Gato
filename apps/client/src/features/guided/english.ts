import { additionalLessons, type Lesson } from './topics';
import type { StudyLevel } from '@ldg/shared';

// IDs are permanent review keys. The cue stays visible during recall.
function task(id: string, cue: string, phrase: string, transfer: string): Lesson {
  return { id, cue, phrase, transfer, topic: 'core' };
}
const core = {
  'Pre-A1': [
    task('hello', 'Olá!', 'Hello!', 'Cumprimenta o Milo. Podes dizer “Hello, Milo!”'),
    task('name', 'Chamo-me Ana.', 'My name is Ana.', 'Apresenta-te com o teu nome. Troca Ana pelo teu nome.'),
    task('thanks', 'Obrigado!', 'Thank you!', 'Agradece ao Milo pelo nome.'),
  ],
  A1: [
    task(
      'repeat',
      'Podes repetir, por favor?',
      'Can you repeat that, please?',
      'Pede ao Milo para repetir algo mais devagar.',
    ),
    task('water', 'Queria água, por favor.', 'Water, please.', 'Pede um café em vez de água.'),
    task('from', 'Sou de Portugal.', "I'm from Portugal.", 'Diz de onde és e pergunta “And you?”'),
  ],
  A2: [
    task(
      'weekend',
      'O que fizeste no fim de semana?',
      'What did you do at the weekend?',
      'Conta uma coisa que fizeste e devolve a pergunta.',
    ),
    task('directions', 'Como chego à estação?', 'How do I get to the station?', 'Pede indicações para o hotel.'),
    task('prefer', 'Prefiro chá a café.', 'I prefer tea to coffee.', 'Compara duas atividades de que gostas.'),
  ],
  B1: [
    task(
      'catch',
      'Desculpa, não percebi a última parte.',
      "Sorry, I didn't catch the last part.",
      'Pede para esclarecerem uma hora ou um preço.',
    ),
    task(
      'plans',
      'Que tal irmos dar uma volta?',
      'How about going for a walk?',
      'Sugere outra atividade a um amigo.',
    ),
    task(
      'used',
      'Dantes ia de bicicleta para o trabalho.',
      'I used to cycle to work.',
      'Descreve um hábito que já não tens.',
    ),
  ],
  B2: [
    task(
      'point',
      'Percebo o que queres dizer, mas não estou convencido.',
      "I see your point, but I'm not convinced.",
      'Discorda de uma opinião sobre trabalhar em casa e explica porquê.',
    ),
    task(
      'slipped',
      'Passou-me completamente da cabeça.',
      'It completely slipped my mind.',
      'Pede desculpa por não teres telefonado. Propõe uma solução.',
    ),
    task(
      'depends',
      'Depende do que procuras.',
      "It depends on what you're looking for.",
      'Recomenda duas cidades para tipos de férias diferentes.',
    ),
  ],
  C1: [
    task(
      'fence',
      'Ainda estou indeciso quanto a isso.',
      "I'm still on the fence about it.",
      'Weigh up a job offer abroad. Explain what would tip the balance.',
    ),
    task(
      'gloss',
      'Não vamos passar por cima dos riscos.',
      "Let's not gloss over the risks.",
      'Challenge a rushed launch while keeping the team on side.',
    ),
    task(
      'fair',
      'Para ser justo, não o avisaram com muita antecedência.',
      "To be fair, he wasn't given much notice.",
      'Defend a colleague without excusing the mistake.',
    ),
  ],
  C2: [
    task(
      'grant',
      'Concedo-te isso, mas é uma questão diferente.',
      "I'll grant you that, but that's a separate issue.",
      'A friend says a good salary makes a job worthwhile. Concede a point, then reframe it.',
    ),
    task(
      'stretch',
      'Dizer que foi um sucesso talvez seja exagerar.',
      'Calling it a success might be a stretch.',
      'Qualify an enthusiastic claim about a new policy. Then say it more bluntly.',
    ),
    task(
      'hindsight',
      'É fácil dizer isso em retrospetiva.',
      "That's easy to say with hindsight.",
      'Respond to criticism of a past decision. Distinguish what was known then from what is clear now.',
    ),
  ],
} satisfies Record<StudyLevel, ReturnType<typeof task>[]>;

export const english: Record<StudyLevel, Lesson[]> = core;
for (const level of Object.keys(english) as StudyLevel[]) english[level].push(...additionalLessons(level));
