import type { StudyLevel } from '@ldg/shared';

export const topics = {
  core: 'Ponto de partida',
  friends: 'Amigos e convites',
  travel: 'Viagens e transportes',
  work: 'Trabalho e estudos',
  fixes: 'Resolver problemas',
  reactions: 'Reações e opiniões',
} as const;
export type Topic = keyof typeof topics;
export type Selection = Topic | `ai-${string}`;
export type Lesson = { id: string; topic: Selection; label?:string; cue: string; phrase: string; transfer: string };
type Line = [key: string, cue: string, phrase: string, transfer: string];
type Collection = Record<Exclude<Topic, 'core'>, [Line, Line, Line]>;

// Keys are permanent. Reordering or editing a cue must never move a review to a different phrase.
const situations: Record<StudyLevel, Collection> = {
  'Pre-A1': {
    friends: [
      ['hi', 'Como estás?', 'How are you?', 'Pergunta ao Milo como está. Acrescenta o nome dele.'],
      ['good', 'Estou bem.', 'I’m fine.', 'Responde e agradece com “thanks”.'],
      ['bye', 'Até amanhã!', 'See you tomorrow!', 'Despede-te de um amigo pelo nome.'],
    ],
    travel: [
      ['taxi', 'Um táxi, por favor.', 'A taxi, please.', 'Pede um autocarro em vez de um táxi.'],
      ['stop', 'Aqui, por favor.', 'Here, please.', 'Indica onde queres sair e agradece.'],
      ['ticket', 'Um bilhete, por favor.', 'One ticket, please.', 'Pede dois bilhetes usando “two tickets”.'],
    ],
    work: [
      ['student', 'Sou estudante.', 'I’m a student.', 'Apresenta-te pelo nome e diz que és estudante.'],
      ['ready', 'Estou pronto.', 'I’m ready.', 'Diz que já estás pronto e pergunta “And you?”.'],
      ['pen', 'Uma caneta, por favor.', 'A pen, please.', 'Pede um livro usando “book”.'],
    ],
    fixes: [
      ['help', 'Socorro!', 'Help!', 'Pede ajuda chamando o Milo pelo nome.'],
      ['sorry', 'Desculpa.', 'I’m sorry.', 'Pede desculpa a um amigo pelo nome.'],
      ['slow', 'Mais devagar, por favor.', 'Slower, please.', 'Pede ao Milo para falar mais devagar e agradece.'],
    ],
    reactions: [
      ['yes', 'Sim, por favor.', 'Yes, please.', 'Aceita uma bebida e agradece.'],
      ['no', 'Não, obrigado.', 'No, thanks.', 'Recusa um café com simpatia.'],
      ['nice', 'Que bom!', 'That’s great!', 'Reage a uma boa notícia do Milo.'],
    ],
  },
  A1: {
    friends: [
      ['join', 'Queres vir?', 'Do you want to come?', 'Convida alguém para ir ao cinema contigo.'],
      ['free', 'Estás livre hoje?', 'Are you free today?', 'Pergunta se o Milo está livre amanhã.'],
      ['later', 'Até logo!', 'See you later!', 'Despede-te e diz o nome da pessoa.'],
    ],
    travel: [
      ['bus', 'Onde fica a paragem de autocarro?', 'Where is the bus stop?', 'Pergunta pela estação de comboios.'],
      ['fare', 'Quanto custa um bilhete?', 'How much is a ticket?', 'Pergunta o preço de um café.'],
      ['right', 'É este o meu comboio?', 'Is this my train?', 'Confirma se este é o teu autocarro.'],
    ],
    work: [
      ['study', 'Estudo inglês.', 'I study English.', 'Diz o que estudas e onde.'],
      ['start', 'Começo às nove.', 'I start at nine.', 'Indica a hora a que começas o teu dia.'],
      ['desk', 'Esta é a minha secretária.', 'This is my desk.', 'Apresenta um objeto que está na tua mesa.'],
    ],
    fixes: [
      ['lost', 'Estou perdido.', 'I’m lost.', 'Pede ajuda para chegar ao hotel.'],
      ['key', 'Não encontro a minha chave.', 'I can’t find my key.', 'Troca a chave pelo telemóvel.'],
      ['understand', 'Não percebo.', 'I don’t understand.', 'Diz que não percebeste e pede para repetir.'],
    ],
    reactions: [
      ['like', 'Gosto desta música.', 'I like this song.', 'Diz que gostas deste filme.'],
      ['sure', 'Não tenho a certeza.', 'I’m not sure.', 'Responde a um convite sobre o qual tens dúvidas.'],
      ['love', 'Adoro gatos.', 'I love cats.', 'Diz qual é o teu animal favorito.'],
    ],
  },
  A2: {
    friends: [
      ['coffee', 'Vamos tomar um café?', 'Shall we have a coffee?', 'Sugere um almoço no sábado.'],
      [
        'busy',
        'Estou ocupado nesta sexta-feira.',
        'I’m busy this Friday.',
        'Recusa um convite e propõe outro dia.',
      ],
      ['meet', 'Encontramo-nos às sete.', 'Let’s meet at seven.', 'Combina uma hora e um local.'],
    ],
    travel: [
      [
        'last',
        'A que horas sai o último comboio?',
        'What time does the last train leave?',
        'Pergunta pelo primeiro autocarro.',
      ],
      [
        'return',
        'Queria um bilhete de ida e volta para Londres.',
        'I’d like a return ticket to London.',
        'Compra um bilhete para outra cidade.',
      ],
      ['walk', 'Fica longe a pé?', 'Is it far on foot?', 'Pergunta se podes ir a pé até ao museu.'],
    ],
    work: [
      [
        'home',
        'Trabalho em casa duas vezes por semana.',
        'I work from home twice a week.',
        'Diz com que frequência estudas em casa.',
      ],
      ['spell', 'Como se soletra isso?', 'How do you spell that?', 'Pede a alguém para soletrar o apelido.'],
      [
        'finished',
        'Já acabei os trabalhos de casa.',
        'I’ve finished my homework.',
        'Conta ao Milo uma tarefa que já terminaste.',
      ],
    ],
    fixes: [
      [
        'wrong',
        'Acho que este é o saco errado.',
        'I think this is the wrong bag.',
        'Diz que recebeste a encomenda errada.',
      ],
      [
        'charge',
        'Posso carregar o telemóvel aqui?',
        'Can I charge my phone here?',
        'Pergunta onde podes carregar o portátil.',
      ],
      ['wait', 'Podes esperar um minuto?', 'Can you wait a minute?', 'Pede cinco minutos e explica porquê.'],
    ],
    reactions: [
      ['sounds', 'Parece divertido.', 'That sounds fun.', 'Aceita uma sugestão e pergunta a que horas começa.'],
      ['agree', 'Concordo contigo.', 'I agree with you.', 'Concorda e acrescenta uma razão.'],
      ['rather', 'Preferia ficar em casa.', 'I’d rather stay at home.', 'Diz que preferias sair.'],
    ],
  },
  B1: {
    friends: [
      [
        'catchup',
        'Temos de pôr a conversa em dia.',
        'We need to catch up.',
        'Escreve a um amigo que não vês há meses.',
      ],
      [
        'make',
        'Não vou conseguir ir esta noite.',
        'I can’t make it tonight.',
        'Cancela um encontro e sugere uma alternativa.',
      ],
      [
        'bring',
        'Importas-te que leve um amigo?',
        'Do you mind if I bring a friend?',
        'Pede autorização para levar o teu cão.',
      ],
    ],
    travel: [
      [
        'change',
        'Onde tenho de mudar de comboio?',
        'Where do I need to change trains?',
        'Confirma uma ligação de autocarro.',
      ],
      [
        'miss',
        'Acabei de perder a minha ligação.',
        'I’ve just missed my connection.',
        'Pede informações sobre o próximo voo.',
      ],
      [
        'stay',
        'Vou ficar três noites.',
        'I’m staying for three nights.',
        'Explica a duração e o motivo da viagem.',
      ],
    ],
    work: [
      [
        'due',
        'Quando é que tenho de entregar o relatório?',
        'When is the report due?',
        'Confirma a data de entrega de um projeto.',
      ],
      [
        'show',
        'Podes mostrar-me como isto funciona?',
        'Can you show me how this works?',
        'Pede ajuda com uma ferramenta nova.',
      ],
      [
        'break',
        'Que tal fazermos uma pausa curta?',
        'Why don’t we take a short break?',
        'Sugere uma pausa e combina o regresso.',
      ],
    ],
    fixes: [
      [
        'receipt',
        'Ainda tenho o recibo.',
        'I still have the receipt.',
        'Explica por que queres devolver um produto.',
      ],
      [
        'signal',
        'A chamada está a falhar.',
        'You’re breaking up.',
        'Explica o problema e sugere ligar mais tarde.',
      ],
      [
        'meant',
        'Não era isso que eu queria dizer.',
        'That’s not what I meant.',
        'Desfaz um mal-entendido com uma explicação curta.',
      ],
    ],
    reactions: [
      ['sense', 'Isso faz sentido.', 'That makes sense.', 'Mostra que percebeste e dá um exemplo.'],
      [
        'depends',
        'Depende do tempo que estiver.',
        'It depends on the weather.',
        'Explica dois planos para o fim de semana.',
      ],
      ['surprise', 'Não estava à espera disso.', 'I wasn’t expecting that.', 'Reage a uma mudança de planos.'],
    ],
  },
  B2: {
    friends: [
      [
        'rain',
        'Podemos deixar para outra altura?',
        'Can I take a rain check?',
        'Adia um jantar sem parecer desinteressado.',
      ],
      [
        'ages',
        'Já não nos vemos há imenso tempo.',
        'It’s been ages since we last met.',
        'Retoma contacto e pergunta pelas novidades.',
      ],
      [
        'drop',
        'Passa por cá quando quiseres.',
        'Feel free to drop by anytime.',
        'Convida um vizinho para uma visita informal.',
      ],
    ],
    travel: [
      [
        'stranded',
        'Ficámos retidos no aeroporto.',
        'We were stranded at the airport.',
        'Conta como resolveste um imprevisto numa viagem.',
      ],
      [
        'seat',
        'Importava-se de trocar de lugar comigo?',
        'Would you mind swapping seats with me?',
        'Pede uma troca de lugar e explica porquê.',
      ],
      [
        'cover',
        'O seguro cobre atrasos?',
        'Does the insurance cover delays?',
        'Pergunta se a perda de bagagem está coberta.',
      ],
    ],
    work: [
      [
        'loop',
        'Mantém-me a par, por favor.',
        'Please keep me in the loop.',
        'Pede atualizações sobre um projeto durante a tua ausência.',
      ],
      [
        'behind',
        'Estamos atrasados em relação ao plano.',
        'We’re running behind schedule.',
        'Explica o atraso e apresenta uma solução.',
      ],
      [
        'look',
        'Vou investigar isso e depois digo-te.',
        'I’ll look into it and get back to you.',
        'Responde a um cliente e indica quando terás novidades.',
      ],
    ],
    fixes: [
      [
        'mix',
        'Deve ter havido uma confusão.',
        'There must have been a mix-up.',
        'Sinaliza um erro de reserva sem atribuir culpas.',
      ],
      [
        'refund',
        'Gostaria de pedir um reembolso.',
        'I’d like to request a refund.',
        'Negoceia uma solução se recusarem o reembolso.',
      ],
      [
        'clear',
        'Ainda bem que esclarecemos isso.',
        'I’m glad we cleared that up.',
        'Fecha uma conversa difícil de forma cordial.',
      ],
    ],
    reactions: [
      [
        'kidding',
        'Estás a brincar comigo!',
        'You’ve got to be kidding me!',
        'Reage com surpresa entre amigos e depois de forma formal.',
      ],
      [
        'see',
        'Não tinha visto as coisas dessa forma.',
        'I hadn’t looked at it that way.',
        'Reconhece um argumento que mudou a tua opinião.',
      ],
      [
        'keen',
        'Não me agrada muito a ideia.',
        'I’m not too keen on the idea.',
        'Rejeita uma proposta com delicadeza e oferece uma alternativa.',
      ],
    ],
  },
  C1: {
    friends: [
      [
        'hold',
        'Não reorganizes os teus planos por minha causa.',
        'Don’t rearrange your plans on my account.',
        'Decline a favour warmly, then suggest an easier way to meet.',
      ],
      [
        'drift',
        'Com o tempo, fomos perdendo o contacto.',
        'We gradually drifted apart.',
        'Describe a friendship that faded without blaming anyone.',
      ],
      [
        'count',
        'Se ainda estiver de pé, contem comigo.',
        'If it’s still on, count me in.',
        'Accept a last-minute invitation and check the arrangements.',
      ],
    ],
    travel: [
      [
        'tight',
        'Vai ser por pouco.',
        'We’re cutting it fine.',
        'Warn a friend about a tight connection without sounding impatient.',
      ],
      [
        'detour',
        'Vale bem a pena fazer o desvio.',
        'It’s well worth the detour.',
        'Persuade a tired companion to visit a place off the main route.',
      ],
      [
        'honour',
        'Podem manter a tarifa original?',
        'Could you honour the original fare?',
        'Negotiate a booking change after a cancellation.',
      ],
    ],
    work: [
      [
        'flag',
        'Queria só chamar a atenção para um possível problema.',
        'I just wanted to flag a potential issue.',
        'Raise a concern in a meeting without derailing the discussion.',
      ],
      [
        'scope',
        'Isso fica fora do âmbito deste projeto.',
        'That falls outside the scope of this project.',
        'Set a boundary and offer a realistic alternative.',
      ],
      [
        'trade',
        'Há um compromisso entre rapidez e precisão.',
        'There’s a trade-off between speed and accuracy.',
        'Explain a trade-off to a client and recommend a course of action.',
      ],
    ],
    fixes: [
      [
        'bottom',
        'Vamos perceber o que realmente aconteceu.',
        'Let’s get to the bottom of this.',
        'Lead a discussion about a recurring fault without assigning blame.',
      ],
      [
        'overlook',
        'Talvez me tenha escapado alguma coisa.',
        'I may have overlooked something.',
        'Challenge a surprising bill while allowing for your own mistake.',
      ],
      [
        'middle',
        'Podemos encontrar um meio-termo?',
        'Could we meet halfway?',
        'Negotiate a deadline that works for both sides.',
      ],
    ],
    reactions: [
      [
        'grain',
        'Há um fundo de verdade nisso.',
        'There’s a grain of truth in that.',
        'Acknowledge part of a stereotype and explain its limits.',
      ],
      [
        'under',
        'Isso é dizer pouco.',
        'That’s an understatement.',
        'React to a friend describing a disastrous journey as slightly inconvenient.',
      ],
      [
        'read',
        'Eu não tiraria grandes conclusões daí.',
        'I wouldn’t read too much into it.',
        'Reassure a friend who is overanalysing a short text message.',
      ],
    ],
  },
  C2: {
    friends: [
      [
        'impose',
        'Longe de mim querer impor-me.',
        'I wouldn’t dream of imposing.',
        'Respond to an offer of accommodation, leaving room for a sincere invitation.',
      ],
      [
        'gesture',
        'Só a intenção já significa muito para mim.',
        'The thought alone means a great deal to me.',
        'Decline a lavish gift while making your gratitude unmistakable.',
      ],
      [
        'slight',
        'Não foi minha intenção desconsiderar-te.',
        'I meant no slight.',
        'Repair a friendship after an omission. Rephrase your apology in a more casual register.',
      ],
    ],
    travel: [
      [
        'likeness',
        'O quarto pouco se parecia com o anunciado.',
        'The room bore little resemblance to the one advertised.',
        'Describe a discrepancy in a formal complaint, then recount it to a friend.',
      ],
      [
        'liberty',
        'Tomei a liberdade de alterar o nosso itinerário.',
        'I took the liberty of revising our itinerary.',
        'Explain a unilateral change tactfully and invite objections.',
      ],
      [
        'owe',
        'A viagem teve mais de sorte do que de planeamento.',
        'The trip owed more to luck than to planning.',
        'Tell an anecdote in which an apparent triumph was really a lucky escape.',
      ],
    ],
    work: [
      [
        'remit',
        'Cabe-nos aconselhar, não decidir.',
        'Our remit is to advise, not to decide.',
        'Clarify the limits of your authority without evading responsibility.',
      ],
      [
        'hinges',
        'Tudo depende da interpretação dessa cláusula.',
        'It all hinges on how that clause is construed.',
        'Explain a contractual ambiguity in plain language to a colleague.',
      ],
      [
        'misgivings',
        'Apesar das minhas reservas, vou apoiar a proposta.',
        'For all my misgivings, I’ll back the proposal.',
        'Endorse an imperfect compromise while putting your reservations on record.',
      ],
    ],
    fixes: [
      [
        'purposes',
        'Parece-me que estamos a falar de coisas diferentes.',
        'I suspect we’re talking at cross purposes.',
        'Identify the unstated assumption behind a disagreement and reframe it.',
      ],
      [
        'redress',
        'Que vias de recurso tenho ao meu dispor?',
        'What avenues of redress are open to me?',
        'Escalate a complaint formally, then explain the same request to a friend.',
      ],
      [
        'moot',
        'Isso torna a questão em grande parte irrelevante.',
        'That renders the question largely moot.',
        'Explain how a change of circumstances has made an earlier dispute academic.',
      ],
    ],
    reactions: [
      [
        'timing',
        'A altura escolhida foi, no mínimo, infeliz.',
        'The timing was unfortunate, to put it mildly.',
        'Criticise a decision using understatement, then make the criticism explicit.',
      ],
      [
        'faint',
        'Foi um elogio tão morno que soou a crítica.',
        'It was a case of damning with faint praise.',
        'Invent an ambiguous compliment and explain why it might sting.',
      ],
      [
        'benefit',
        'Estou disposto a dar-lhe o benefício da dúvida.',
        'I’m inclined to give her the benefit of the doubt.',
        'Withhold judgement on a disputed claim while signalling your scepticism.',
      ],
    ],
  },
};

export function additionalLessons(level: StudyLevel): Lesson[] {
  const collection = situations[level];
  return (Object.keys(collection) as (keyof Collection)[]).flatMap((topic) =>
    collection[topic].map(([key, cue, phrase, transfer]) => ({
      id: level.toLowerCase() + '-' + topic + '-' + key,
      topic,
      cue,
      phrase,
      transfer,
    })),
  );
}
