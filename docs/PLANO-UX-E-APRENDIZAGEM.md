# Línguas de Gato — plano de aprendizagem e produto

O objetivo é conseguir manter uma conversa espontânea, perceber inglês a velocidade natural e defender ideias complexas oralmente e por escrito. A app é pessoal. O indicador mais útil será conseguir repetir uma tarefa uma semana depois, com material novo e menos ajuda.

## Prioridades de desenvolvimento

Este é o ponto de partida para decidir o próximo trabalho. [Roadmap](ROADMAP.md) conserva os marcos anteriores e [Next phases](ROADMAP_NEXT_PHASES.md) reúne propostas de longo prazo. Os números das secções abaixo identificam áreas, não a ordem de execução.

**Entregas anteriores** — ditado contínuo (`93def71`) e revisão de Grammar (`f8d81f3`). Testes de lógica e percursos a 375 e 1280 px com voz simulada. A qualidade da voz em equipamento real e a melhoria após uma semana continuam por verificar.

| Ordem | Estado | Resultado esperado | Como fechar |
| --- | --- | --- | --- |
| 1 | Implementado | Voltar a testar uma dificuldade de gramática sete dias depois | Validar a transferência para outro contexto com material real. |
| 2 | Próxima validação | Fazer uma semana de prática de inglês | Seguir a rotina de seis dias e repetir no sétimo dia com outro tema. Registar o que saiu sem pistas e onde houve bloqueios, incluindo áudio real. |
| 3 | Validação parcial | Confirmar os percursos Pré-A1 e C2 | Com perfil novo, conseguir apresentar-se com apoio progressivamente menor. Em C2, terminar tarefas de Reading, Listening, Speaking, Writing e Grammar e verificar cada resultado no Progress uma única vez. |
| 4 | Planeado | Aplicar o treino ao uso espontâneo | Reescrever um trecho de Writing e usar a mesma estrutura numa conversa nova com o Milo. Distinguir uso correto, tentativa com erro e ausência de tentativa. |
| 5 | Planeado | Melhorar compreensão e vocabulário | Fechar as tarefas de Listening e Reading em “Próximas melhorias”. Rever as 10 000 entradas por amostragem antes dos marcos de 15 000 e 20 000 da secção 3. |
| 6 | Adiado | Conversa contínua e microfone | Manter a gravação e transcrição disponíveis. Deixar o diagnóstico de Speak para o fim do trabalho de inglês e aplicar o teste de dez trocas da secção 5. |
| 7 | Futuro | Ativar outra língua | Preparar os novos dados por idioma desde já. Só ativar o seletor depois de testar isolamento e recuperação de dados da secção 4. |

### Primeira semana Pré-A1

Em **Guided practice → Primeira semana** ou `/practice?mode=week`, praticar um diálogo por dia ao ritmo do aluno. Um perfil Pré-A1 recebe este bloco no início de um plano novo enquanto houver falas por concluir. O acesso direto preserva o nível atual. Não há bloqueio pelo calendário.

Cada dia inclui três falas, tradução, áudio do navegador e uma resposta a dizer em voz alta e depois escrever. O modelo completo dá lugar a pistas parciais e, a partir do quinto dia, a tentativas sem exemplo visível. No sétimo dia, apresentar uma nova personagem e depois tentar uma apresentação verdadeira em voz alta. O resumo permite repetir uma fala sem substituir o primeiro resultado.

O perfil local e a cópia de segurança guardam a sequência de resultados e se houve ajuda ou tentativa falhada na fala pendente. Não guardam as respostas desta atividade. A verificação escrita aceita um conjunto limitado de variantes. A fala e a pronúncia não são avaliadas.

**Verificação.** Testes de seleção do bloco, variantes de resposta, retoma, limites e contrato do perfil. Percurso de 21 falas em Chromium a 375 e 1280 px com voz simulada, incluindo recarregamento, repetição e ajuda. Falta experimentar com voz real e confirmar se, após sete dias, um principiante consegue apresentar-se sem apoio numa situação diferente.

### Ajustes de navegação e tempo de prática

A barra de transição fica fixa sobre a página. Em Chromium, ao atrasar a abertura de Grammar, a posição e a largura do conteúdo mantiveram-se a 375, 820 e 1280 px. O arranque e a geração de exercícios mantêm as animações anteriores.

Na prática guiada, **Tempo de prática** permite iniciar um relógio opcional de 1 a 180 minutos. **Ajustar tempo** altera a duração total e conserva o tempo estudado e o estado de pausa. No plano diário, altera apenas o bloco ativo e o total do dia. Verificar com um bloco de cinco minutos em pausa após dois minutos de estudo. Ao escolher doze minutos devem restar dez, ainda em pausa. Os testes do planeador cobrem também a preparação, os limites e a extensão após terminar o tempo.

O relógio livre termina ao sair da página ou concluir o ditado contínuo. O do plano diário fica guardado no navegador.

### Recomeçar ou recriar a prática guiada

A prática guiada permite começar outra vez sem apagar o que já foi aprendido, exceto quando o objetivo é reiniciar o curso.

- Numa frase, **Recomeçar frase** limpa a resposta, pistas e feedback e repõe o passo inicial (mostrar a frase ou ouvir o ditado). As revisões guardadas mantêm-se e a ajuda já usada nesta frase continua a contar para não a apresentar como recordação autónoma.
- Em **Opções de estudo**, **Recomeçar prática** limpa a ronda atual e as ajudas desta ronda; as datas de revisão mantêm-se. **Recomeçar estudo** pede confirmação e apaga as datas de revisão de todas as frases e as contagens do ditado contínuo deste curso. O nível, o objetivo, a avaliação por competência e os ditados de IA mantêm-se. Não existe anulação; um backup anterior pode restaurar o estado.
- No **ditado contínuo**, **Recomeçar** durante a sessão e **Recomeçar sessão** no resumo limpam as respostas e o resumo em memória e voltam a começar com o mesmo tema e voz. O relógio livre recomeça com a última duração ajustada; no plano diário, o bloco ativo regressa à duração total e fica a contar. As frases já corrigidas mantêm as suas revisões e contagens guardadas. **Novo ditado** no resumo volta à configuração para escolher outro tema, voz ou tempo.
- Ao ajustar o tempo antes de recomeçar, aplica-se a duração nova. O relógio livre continua a terminar ao sair da página ou ao concluir o ditado contínuo; o do plano diário fica guardado.

**Verificação.** Testes de lógica para `restartStudy` (revisões e contagens apagadas, plano e ditados de IA preservados) e para a fila reiniciada. Em Chromium a 1440 e 375 px: errar e recomeçar uma frase, responder e avançar, recomeçar a prática sem apagar revisões, cancelar e confirmar o recomeço do estudo, ajustar o tempo de 5 para 20 minutos e recomeçar uma sessão contínua (incluindo o relógio livre e o bloco diário), voltar a configurar outro ditado e verificar ausência de erros de consola e de overflow horizontal. A gravação de voz, a qualidade do áudio e a retenção numa semana com material real continuam por validar.

**Limitações.** O resumo do ditado contínuo não é guardado como histórico próprio; recomeçar limpa apenas os resultados dessa sessão em memória, mantendo as revisões e os totais diários já gravados. No plano diário, reiniciar o bloco repõe o tempo do bloco ativo, mas conserva os blocos concluídos. A próxima prioridade continua a ser a primeira semana Pré-A1.

### Entrega visual · navegação e esperas

Esta entrega antecipou uma revisão visual a pedido do utilizador.

- O ecrã inicial mostra o Milo desde a chegada do HTML e durante a verificação de sessão. A navegação entre páginas usa uma barra discreta nas transições mais lentas. Nenhuma espera artificial foi introduzida.
- A geração mostra a atividade em curso com uma barra indeterminada, o tempo decorrido onde disponível e a opção de cancelar. As animações respeitam a redução de movimento.
- O avatar abre o perfil, as definições, o tema e a saída. A prática guiada fica junto de Today. Os diálogos usam um fundo escurecido com desfoque. Mantêm a confirmação de saída e a proteção de trabalho por guardar.
- Verificação em Chromium a 375, 820 e 1280 px com pedidos atrasados de teste. Cobrir arranque, navegação, menu reduzido, mudança de tema, fecho por Escape e clique fora, geração e cancelamento em Grammar. A qualidade das respostas de IA e o desempenho em telemóvel físico continuam fora deste teste.

### Prioridade revista · aprender desde o zero e reter o que se pratica

O tempo perdido na preparação de blocos curtos motivou a alteração de prioridade. Já foi implementado o arranque por ação de estudo, a reposição do relógio e a extensão até três horas. O Milo pisca os olhos, inclina a cabeça quando escuta e mexe a boca ao falar, respeitando a redução de movimento. A animação representa o estado da conversa e não avalia a pronúncia.

**Verificação.** Testar os sete níveis e os orçamentos de 1 a 180 minutos. Em Chromium a 375 e 1280 px, abrir um plano de duas horas, praticar, pausar, reiniciar, abrir um ditado e uma conversa, escrever num bloco de cinco minutos e recuperar o tempo após expirar sem perder o texto. Manter a validação de uma semana com material real.

**Próximas entregas, por ordem.** Manter a aplicação pessoal e os dados locais. O objetivo é conseguir resolver situações novas sem ler respostas prontas. As entregas abaixo complementam a tabela anterior. O trabalho de Writing e Speaking mantém-se previsto.

1. **Primeira semana Pré-A1 · implementada, a validar com principiantes.** A próxima implementação é a transferência de Writing para Speaking.
2. **Retenção e transferência.** Levar uma dificuldade de Writing à segunda versão e depois a uma conversa com o Milo. Voltar à mesma estrutura após uma semana com palavras diferentes. Distinguir tentativa autónoma, ajuda, erro e ausência de evidência. Evitar XP e recompensas por mera presença.
3. **Pronúncia e ritmo.** Comparar um modelo de voz consistente com uma gravação local, escolher uma dificuldade de cada vez (vogais, sílaba tónica, redução ou ligação entre palavras) e experimentar numa frase inédita. Começar pela inteligibilidade e oferecer uma referência de sotaque a escolher. A transcrição por si só não mede sotaque. O diagnóstico do microfone em conversa contínua continua adiado.
4. **Percurso por língua.** Separar os objetivos, as explicações na língua de apoio, as vozes, os exemplos e as revisões. Validar o primeiro percurso completo em inglês antes de adaptar os conteúdos para espanhol ou francês. Não exigir uma infraestrutura multiutilizador.

### Auditoria dos percursos de Pré-A1 a C2

**Percurso inicial.** Selecionar Pré-A1 e, em Prática guiada → Ponto de partida, repetir, esconder e escrever três frases para cumprimentar, apresentar-se e agradecer. No Progress, voltar ao tema e tentar dizer as três frases seguidas sem ler. Em Pré-A1, A1 e A2, os geradores que começam em B1 oferecem uma ligação para praticar frases do nível escolhido noutro separador. A prática guiada é partilhada entre competências. Ainda não existe um curso completo de gramática ou escrita para principiantes.

**Perfil misto.** Antes, o Today podia propor cinema a alguém de C2 com Listening A1. Com a personalização ativa, as prioridades abaixo de B1 abrem frases desse nível, em ditado para Listening e Writing. O Progress permite voltar a essas filas. As revisões usam os identificadores originais das frases. O nível geral, o objetivo e o plano em curso ficam inalterados. Retomar trabalhos já guardados continua disponível.

**B1 a C2.** Em Progress → Practice by level, escolher o nível da tarefa e o período. Cada conjunto corrigido de Listening e Grammar, texto lido ou trabalhado em questionário, tentativa de Speaking guardada e tarefa de Writing submetida conta uma vez pelo respetivo identificador. O filtro não muda o perfil. Tarefas sem nível ficam fora desta contagem. Os totais gerais continuam a medir também tentativas repetidas. Estes números medem prática, sem atribuir um nível de proficiência.

**Verificado.** Testes de seleção de tarefas, preservação do nível, 126 identificadores distintos, intervalos e contagens. Chromium a 375 e 1280 px com perfis de teste, três frases iniciais, mudança pelos sete níveis, cinco registos de módulos C2 com dados sintéticos e passagem de C2 para ditado A1 com síntese simulada. Uma segunda ronda de gramática e um questionário sobre o mesmo texto não duplicaram a contagem.

**Ainda em aberto.** Completar o percurso de criação a submissão com material real nos cinco módulos a C2, avaliar a dificuldade e fazer a rotina semanal. Testar a pronúncia sem consultar o modelo. A seguir, aplicar a revisão diferida a uma segunda versão de Writing e a uma resposta espontânea ao Milo.

### Mistake Trainer · revisão de Grammar após sete dias

O Today e o treino personalizado mantêm as recomendações atuais. A revisão também funciona quando se abre um exercício diretamente em Grammar. O cartão opcional no Today apresenta a revisão mais antiga e estima dois minutos, fora do cronómetro. O plano em curso fica intacto.

1. Em **Grammar**, verificar uma ronda com pelo menos uma resposta. A primeira ronda não vazia após a atualização agenda uma revisão por conjunto, mesmo que esteja tudo certo. Repetir o exercício preserva a data e a pontuação de referência. Os exercícios antigos precisam de nova ronda porque o histórico anterior não separava respostas em branco.
2. Após 168 horas, abrir a revisão pelo **Today**, pelo exercício ou pelo **Progress**. **Generate review** pede ao Groq quatro perguntas de escolha múltipla, o mínimo do gerador. Seguem o tema e o nível. Por opção, pode seguir também um excerto da regra da primeira resposta marcada como errada pela chave original. As respostas pessoais ficam no dispositivo.
3. Guardar a primeira pergunta válida com enunciado distinto dos originais. A comparação ignora pontuação, maiúsculas e espaços. Não deteta paráfrases nem garante que a IA testou exatamente a mesma dificuldade. Sem ligação ou sem pergunta válida, a revisão continua pendente. É possível adiar ou retomar sem perder a pergunta guardada.
4. **Show rule** regista ajuda mesmo após recarregar. **Check answer** fixa a primeira escolha. **Progress → Mistake Trainer** mostra a pontuação inicial entre as perguntas respondidas e o resultado da revisão com ou sem ajuda. Não há segunda contagem nas rondas normais. Apagar o conjunto elimina também a revisão.

**Verificação técnica.** Os testes cobrem prazos, várias revisões, histórico vazio, compatibilidade do formato de backup, respostas em branco, pistas e bloqueio da escolha. No Chromium a 375 e 1280 px, o percurso foi testado com relógio adiantado, falha de rede e geração simulada desde Grammar ao Today e ao Progress.

**Próxima validação real.** Treinar uma estrutura num contexto de viagens e voltar a usá-la noutro contexto sete dias depois. Confirmar a relevância da pergunta do Groq e tentar uma frase espontânea com o Milo. Um acerto isolado de escolha múltipla dá evidência limitada. Registar as dificuldades em privado e escolher uma para a próxima semana.

### Ideias em espera

| Ideia | Quando vale a pena avançar |
| --- | --- |
| Ditado com lacunas e fala encadeada (*Connected Speech*) | Quando for possível distinguir palavras mal ouvidas de lapsos de escrita. Os totais diários atuais não chegam para inferir essa diferença. |
| Echo Mode | Depois de validar áudio real. Comparar a própria gravação local com o exemplo e permitir apagá-la. |
| Think in English e simulações do quotidiano | Experimentar perguntas espontâneas nas cenas existentes do Milo e observar se diminui a necessidade de ler respostas. |
| Weekly Coach | Quando houver comparações ao longo do tempo, sugerir uma prioridade semanal com evidência suficiente e assinalar semanas sem dados. |

### Como manter o plano

Antes de programar, escolher uma entrega e explicitar o teste que prova o seu valor. Uma ideia nova entra em espera. Se mudar a prioridade, registar o motivo e o destino da tarefa anterior. Falhas que impeçam estudar ou ponham dados em risco têm precedência.

No fim de cada entrega, atualizar o estado, os testes executados, o que ficou por validar e o próximo passo. Distinguir código implementado, publicação e aprendizagem observada. Manter resultados pessoais, gravações e respostas fora deste repositório público.

## Encontrar um nível de partida

**Today → Discover my level** abre uma avaliação opcional de inglês. A seleção de perguntas começa em B1 em cada área e pesquisa as bandas de A1 a C2. Duas respostas certas na mesma banda levam a uma banda superior quando disponível. Dois erros baixam o limite. Um empate pede uma terceira resposta. O resultado Pré-A1 significa que a amostra não confirmou A1.

O banco contém 72 itens originais. Cada percurso usa 4 a 9 perguntas por área. O áudio é sintetizado pelo navegador. A voz e a disponibilidade dependem do dispositivo. Pode saltar-se uma área sem lhe atribuir um nível. Writing e Speaking são tarefas de autoavaliação e não são corrigidas automaticamente. A sugestão geral usa a mediana inferior de pelo menos três áreas com perguntas. O teste é curto, reutiliza itens e não foi calibrado para certificar um nível.

Até confirmar, as escolhas ficam neste navegador, fora do backup. O rascunho de escrita não é gravado. Rever as respostas antes de guardar. O perfil confirmado entra nas preferências do backup, mantém o nível geral escolhido e as revisões e substitui a avaliação anterior. A opção em **Settings → Profile** permite desativar a personalização. Os geradores têm um mínimo de B1 e a conversa começa em A1. Quando não há trabalho prioritário, um novo plano de B1 ou superior pode começar por uma competência abaixo do nível geral. Um plano em curso não é alterado.

## Começar pelo tempo disponível

No **Today**, experimentar o plano sugerido de 15 minutos ou escolher entre 1 e 180 minutos. Nos dias difíceis, começar com cinco. Sem tarefas pendentes, uma sessão de quinze minutos combina cinco de prática guiada com dez de conversa. Com revisões, o plano dá prioridade às frases e palavras em atraso e aos objetivos do Milo. A partir de B1 pode retomar trabalho guardado e alternar escuta, leitura e escrita consoante o dia da semana. O plano é calculado no navegador sem pedidos de IA.

**Começar agora** abre o destino do primeiro bloco com o tempo intacto. A primeira ação de prática inicia a contagem. Exemplos incluem escrever no rascunho, responder em Grammar, iniciar uma conversa, ouvir uma frase ou interagir com o texto de leitura. Para ler em silêncio ou começar por uma atividade fora da app, usar **Iniciar tempo**. A contagem pausa ao mudar de página ou ocultar o separador. Depois de uma pausa, tocar em **Retomar tempo**. **Reiniciar tempo** repõe a última duração escolhida e deixa o bloco pronto para começar. Mantém o trabalho, os resultados e os blocos anteriores. O cronómetro opcional do editor de Writing continua a medir separadamente o tempo do rascunho.

Acima de uma hora, os principiantes alternam frases por tema, ditado e conversa. Os planos avançados intercalam também gramática e vocabulário com compreensão e produção. As durações são minutos de prática previstos, sem intervalos obrigatórios. O relógio não consegue identificar todas as interrupções dentro da mesma página. Pausar manualmente antes de voltar a escolher material sem sair da página.

**Concluir bloco** regista a tua confirmação. O fim do tempo e **Saltar bloco** não contam como conclusão. Volta ao Today para ajustar os minutos restantes. O plano diário fica neste navegador, fora do backup, e é renovado com a mudança de dia local. Os exercícios continuam a guardar os seus próprios resultados.

### Como o Today escolhe um treino

Depois das revisões, se ainda houver pelo menos cinco minutos e o perfil estiver entre B1 e C2, o plano pode incluir um treino dirigido. O motor procura dificuldades recorrentes nas recomendações ativas. São precisos pelo menos quatro erros em dois ou mais trabalhos e um erro nos últimos 60 dias. Uma área que já aparece como estando a melhorar fica de fora. As áreas de **My Focus** têm prioridade entre os padrões elegíveis.

O cartão mostra o tema, o número de erros e o número de trabalhos. Abre o gerador com o tema escolhido ou o material de leitura, escuta ou vocabulário relevante. A geração continua a depender da tua confirmação. O plano guarda apenas o destino, a categoria, contagens e a indicação de foco, sem exemplos das respostas. Ao ajustar o plano, temas concluídos ou saltados nesse dia ficam de fora do novo treino dirigido.

Quando sobra tempo para leitura, escrita ou escuta, o plano favorece os módulos com menos atividades registadas nos últimos sete dias, evitando repetir módulos já incluídos. Em caso de empate, a ordem roda com o dia da semana. A contagem mede atividade registada e não permite inferir fluência.

### Da gramática à conversa

Em **Speaking → Conversation practice → Free chat**, do B1 ao C2, o Milo pode sugerir uma conversa com base num padrão gramatical recorrente. As mesmas recomendações ativas do Today e as prioridades de My Focus determinam o tema. Há 15 temas com perguntas diferentes para B1–B2 e C1–C2. Se não existir um padrão elegível, a sugestão não aparece.

1. Escolher **Start with this topic** para praticar a estrutura na situação apresentada. **Start conversation** mantém a conversa livre. A sugestão não interfere com cenas específicas ou frases vindas da prática guiada.
2. Em **Review with Milo**, procurar a citação que justifica a avaliação. O servidor só aceita uma tentativa cuja citação aparece nas respostas recentes. A correção gramatical continua a ser uma apreciação da IA.
3. Em **Remember for next time**, confirmar a expressão e o objetivo para os guardar em My Vocabulary. Um novo objetivo volta para revisão ao fim de três dias. É possível retomar em **Saved goals** ou removê-lo.

A seleção ocorre no dispositivo. Dos dados usados para a sugestão, só o nome do tema acompanha as mensagens e a revisão. As memórias pessoais continuam a ter controlos separados. A conversa não altera automaticamente o nível ou o histórico de erros.

## Meta desta etapa · uma semana de prática

Em **Today → Escolher nível**, selecionar o ponto de partida e o objetivo. Para experimentar C1 → C2, usar uma frase diferente em cada um dos três primeiros dias. Ouvir, repetir, escrever sem olhar e usar a expressão numa situação nova com o Milo. No sétimo dia, tentar manter uma conversa de dois minutos sobre outro tema e usar duas das expressões sem consultar exemplos. Em Pré-A1, a meta inicial é cumprimentar, apresentar-se e agradecer sem ler. A autoavaliação pode ser alterada em **Settings → Profile**.

- A prática guiada inclui 126 frases. Cada nível tem 18, organizadas em seis temas de três frases. Em **Todos**, as revisões vencidas têm prioridade. Escolher um tema limita a fila e mostra um aviso se houver outras revisões pendentes.
- Em **Ditado**, ouve primeiro a velocidade normal, escreve o que ouviste e tenta repetir o ritmo. Há reprodução lenta, iniciais e exemplo completo. O áudio usa a voz do navegador. O ditado conta como prática com apoio. Em **Ler e recordar**, tenta recuperar a frase a partir do português antes de pedir pistas.
- O objetivo fica como referência pessoal e o nível atual determina as tarefas. As revisões de outros níveis ficam guardadas até regressares.
- A primeira exposição marca revisão para daí a 24 horas. Acertar à primeira numa revisão espaça a seguinte por 3, 7, 14 e depois 30 dias. Pedir ajuda ou falhar reinicia o intervalo. Treinar antes da data mantém o calendário.
- **Progress** mostra a recordação da frase-modelo na última revisão de cada frase. Traduções alternativas podem ser válidas. A aplicação não valida a produção livre, a pronúncia ou o nível a partir deste exercício.
- O plano e as datas ficam nas preferências locais incluídas no backup. O exercício não guarda o que escreves. A frase-modelo pode seguir como objetivo da conversa quando envias uma mensagem. Com memórias ativas, “Talk about my interests” prepara um pedido editável.
- Próximo passo pedagógico — validar transferência para situações novas com áudio de locutores diferentes e comparar a necessidade de pistas por competência.

### Criar ditados sem atualizar a aplicação

Em **Prática guiada → Novo ditado com IA**, descreve uma situação ou usa **Sugerir tema**. **Gerar ditado** envia o nível geral do curso e a situação ao Groq. Não incluas dados pessoais. A geração requer ligação e usa a quota do fornecedor. As 126 frases de base continuam disponíveis sem geração.

Cada conjunto traz três frases em inglês, uma tradução em português europeu e uma tarefa de aplicação por frase. A aplicação valida a estrutura, os limites de comprimento e as repetições, mas a tradução e a adequação ao nível podem falhar. Se o resultado for inválido ou repetir uma frase já disponível nesse nível, escolhe outra situação. A aplicação não repete o pedido automaticamente.

Ouve antes de escrever. Se falhares, a pista indica onde começa a diferença. Depois de acertares, repete a frase ao ritmo da voz e tenta usar a expressão numa conversa com o Milo. A voz depende do navegador. A correção avalia a transcrição escrita, sem avaliar a pronúncia.

O seletor **Tema** inclui os conjuntos guardados para o nível atual. O backup inclui as frases, a situação e as revisões. Podes guardar até 30 conjuntos por língua. Em **Gerir ditados**, remover um conjunto elimina também as datas de revisão dessas três frases.

### Ditado contínuo

Em **Prática guiada → Ditado → Ditado contínuo**, escolhe um tema ou mantém todos. Podes usar os exercícios base e os conjuntos de IA já guardados, sem novas gerações. Escolhe uma duração de 1 a 180 minutos. Se houver um bloco diário ativo, o ditado acompanha esse relógio, incluindo a pausa. O fim do tempo permite terminar a frase atual. O fim do conjunto pode ocorrer antes do tempo escolhido. O bloco diário continua a exigir confirmação.

A voz depende do dispositivo. Quando há vozes compatíveis, podes escolher uma antes de começar. A primeira reprodução é automática. Se o navegador a bloquear, usa **Ouvir** ou **Ver exemplo**. Depois de confirmar o texto, ouve outra vez e repete em voz alta. Não há captura de áudio nem avaliação de pronúncia.

O treino começa pelas revisões vencidas, depois pelas frases novas. Entre frases com prioridade equivalente, um acerto sem ajuda favorece uma frase mais longa e uma dificuldade favorece uma mais curta. O nível do perfil mantém-se. Cada frase que exigiu ajuda ou correção volta uma vez, idealmente após duas outras. O resumo permite levar as frases difíceis ao Milo.

**Progress → Continuous dictation** mostra os últimos sete dias em todos os níveis. Cada frase concluída conta uma vez por sessão. É permitido ouvir de novo à velocidade normal. Uma resposta errada, reprodução lenta, iniciais ou consulta do exemplo impedem a contagem como acerto à primeira. Acertar sem apoio na segunda volta conta como recuperação. Estas contagens são separadas da recordação autónoma das revisões normais. Guardam-se os totais de até 28 dias de prática, atribuídos à data local de início, sem transcrições do aluno. Sair da página encerra a sessão e preserva as contagens já guardadas.

### Antes de ativar outra língua

Manter planos e revisões separados por língua-alvo. Cada pacote precisa de identificadores permanentes, tarefas, áudio e validação de respostas. A língua de apoio (hoje português) e a da interface (hoje maioritariamente inglês) devem ter catálogos independentes. Permitir acompanhar a língua-alvo na interface por opção, mantendo instruções acessíveis a iniciantes. Antes de ativar o seletor, migrar os registos antigos para inglês, separar memórias e histórico por contexto, parametrizar prompts, validar fontes de dicionário e testar a troca de língua e o restauro de backups.

## O que mudou na experiência

- **Today** destaca a tarefa por terminar. Se não houver nenhuma, dá prioridade às revisões vencidas. A prática guiada e o acesso direto ao Milo estão disponíveis no Today.
- **Reading, Listening, Grammar e Writing** apresentam três passos e uma única ação de criação na primeira utilização. Retomar trabalho tem precedência sobre criar mais.
- **Speaking** distingue conversa livre de resposta gravada a um tema. No telemóvel há atalhos para conversar e consultar o dicionário.
- **Dictionary e Vocabulary** ligam a pesquisa à escolha do sentido, à coleção pessoal e aos packs. **Progress** permite alargar o período sem enfrentar uma lista de zeros. As secções de Progress e Settings ficam visíveis em ecrãs estreitos.

## 1. Transformar conversas em aprendizagem

Já disponível no Milo, em cinco situações e seis níveis de A1 a C2

- Cada combinação tem um objetivo próprio. A conversa usa as seis trocas mais recentes como contexto.
- “Não percebi” envia a fala atual do Milo para obter tradução em português europeu, uma versão inglesa simplificada e duas sugestões editáveis. Podes ouvir a versão simplificada mais devagar quando o navegador suporta voz.
- “Review with Milo” envia até seis trocas para revisão. Mostra até duas correções ou alternativas com excertos verificados nas mensagens do aluno. Tenta reformular antes de revelar a proposta. “Practise in chat” mantém a expressão à vista até a usares ou dispensares.
- A revisão é temporária e baseada em texto. Não avalia pronúncia. “End & clear” fecha a conversa sem pedir revisão.

### Memória pessoal opcional

Em “Use personal memory in this chat”, autorizar o uso das memórias nesta conversa. A opção começa desligada em cada sessão. O Milo pode propor um nome, idade, profissão ou estudos, passatempo e língua em aprendizagem. Rever as sugestões em “Remember about me”. É possível corrigir, ignorar ou confirmar cada valor. Há um valor por categoria. Uma idade guardada há pelo menos 365 dias precisa de nova confirmação.

“Manage memories” permite editar ou apagar dados antes de começar. Desligar a memória interrompe o envio do perfil. As mensagens da conversa atual continuam a fazer parte do contexto recente. Para começar sem esse contexto, terminar a conversa. Os backups locais incluem as memórias em texto simples. Apagar uma memória não altera ficheiros exportados anteriormente.

Para uso pessoal num navegador, manter IndexedDB. Se a sincronização automática entre dispositivos se tornar necessária, planear uma base de dados no servidor com autenticação, controlo de versões e propagação de alterações e eliminações. Até lá, transferir os dados através do backup.

### Memória pedagógica opcional

1. Em “Review with Milo”, abrir “Remember for next time”. Confirmar a expressão, tradução e exemplo que entram em My Vocabulary. Se houver uma correção com tema gramatical, é possível usar esse tema como objetivo em vez da expressão.
2. Três dias depois, Today assinala a revisão. Em “Saved goals”, escolher “Start with goal” para enviar o objetivo a Groq e criar uma oportunidade de prática. Uma conversa normal ignora os objetivos. É possível praticar antes da data.
3. Pedir a revisão. Só uma tentativa com excerto encontrado nas mensagens do aluno permite guardar um resultado. A avaliação é uma sugestão da IA e pode errar. Um objetivo sem tentativa identificada mantém a data anterior.
4. “Save result to Progress” guarda o resultado e a data localmente, uma vez por objetivo nessa conversa. Uma nova tentativa após dificuldade fica para amanhã. Um uso conseguido avança no calendário. Cada objetivo conserva os vinte resultados mais recentes. A revisão do significado em Vocabulary tem calendário próprio.
5. “Forget” elimina o objetivo e respetivos resultados. A ficha de vocabulário mantém-se. Apagar a ficha elimina também os objetivos associados. O backup inclui ambos. A conversa e o áudio ficam de fora.

Ainda falta medir duração com consentimento e testar a qualidade pedagógica em conversas reais, incluindo falsos positivos. A área Grammar começa em B1.

## 2. Fechar o ciclo nos outros módulos

### Listening e cinema

- **Film & series club** oferece nove sugestões com tarefas por nível. Escolher “Practise a scene” e ver 30–60 segundos num serviço a que tenhas acesso. O clube não inclui filmes nem controla leitores externos.
- **Shadowing** está disponível em sessões com legendas ou transcrição. Posicionar o leitor no início pretendido. Ouvir até 45 segundos, escolher uma fala, repeti-la em ciclo e esconder o texto. Desligar separadamente eventuais legendas integradas no vídeo.
- **Save an expression** guarda a expressão e o significado indicado em My Vocabulary. Para uma fala curta, “Use line and edit” permite selecionar apenas a expressão que interessa.
- **Talk with Milo** abre uma conversa sobre cinema. O título do clube e o resumo opcional ficam num rascunho editável. Só são enviados ao escolher enviar. O ficheiro e as legendas não são anexados à conversa. A atividade não avalia a pronúncia nem atribui uma classificação ao resumo.

### Próximas melhorias

| Módulo | Próxima melhoria | Como verificar |
| --- | --- | --- |
| Listening e cinema | Permitir guardar os tempos de uma cena e agendar nova audição sem legendas. | Resumir a cena sem apoio e comparar com o original. |
| Reading | Ligar uma expressão guardada a uma pergunta sobre a intenção do autor. | Explicar a expressão numa frase nova. |
| Writing e Grammar | Levar um erro recorrente a um exercício e a uma segunda versão do texto. | Comparar versões e procurar o mesmo erro uma semana depois. |
| Progress | Mostrar prática por competência, ajuda usada e erros que voltaram. | Concluir uma atividade C2 de cada módulo e verificar o registo sem duplicações. |

Em cada entrega, repetir o percurso com histórico vazio, histórico extenso, rascunho, falha da IA e armazenamento indisponível. Verificar teclado, foco ao fechar painéis, zoom de 200%, telemóvel real e tema claro e escuro. Exportar um backup antes de migrações.

## 3. Expandir o dicionário com controlo de qualidade

A versão 0.3.0 contém 10 000 entradas de vários níveis. Uma entrada pode ser uma expressão ou uma combinação de palavra e classe gramatical. Uma pesquisa sem filtro inclui vocabulário elementar. A ausência de etiqueta na Octanove deixa a entrada sem classificação.

- Corrigir primeiro traduções ambíguas e lacunas de palavras frequentes. Preservar identificadores, sentidos e atribuições. Testar os dois sentidos com palavras comuns e com *ubiquitous*, *nuance*, *gloss over* e *by and large*.
- Publicar 15 000 e depois 20 000. Em cada marco, executar as 15 verificações automáticas e rever 150 entradas novas com uma semente inédita. A partir de cinco erros graves, corrigir o padrão, reconstruir e sortear nova amostra.
- Reservar espaço para expressões, colocações e a lista avançada Octanove. Fixar a contagem de lemas únicos e reportar a cobertura separadamente da contagem de entradas. Apontar a 85–90% da lista. Só distribuir etiquetas A1–B2 com licença confirmada.
- Testar atualização da cache, pesquisa após carregamento sem rede e referências antigas guardadas no vocabulário.

## 4. Francês depois da validação do inglês

Separar idioma de estudo, apoio e interface. Centralizar textos e passar o contexto aos prompts, à seleção de voz e à transcrição. Versionar contratos, migrar os registos existentes para inglês e isolar revisões por língua. Validar fontes e packs franceses antes de ativar o seletor. Alternar entre línguas e restaurar um backup antigo sem misturar progresso é o teste final. Multiutilizador fica fora do percurso atual.

## 5. Conversar sem gerir a gravação

O reconhecimento do navegador pode terminar logo após tocar em Speak. A gravação com transcrição funciona no dispositivo do utilizador. A causa do encerramento continua por identificar.

1. Registar localmente a sequência de eventos de início, deteção de fala, erro e fim, o código de erro e a duração. Excluir áudio e transcrições do diagnóstico. Distinguir falta de permissão, ausência de voz, indisponibilidade do serviço e interrupção pela reprodução.
2. Criar uma alternativa de um gesto. Depois de autorização explícita para enviar áudio ao serviço de transcrição, tocar para começar e terminar por pausa ou botão. Permitir escolher entre envio automático e revisão prévia. Manter a opção de escrever.
3. Mostrar um estado de cada vez — a ouvir, a transcrever, a responder ou a falar. Oferecer cancelar e repetir. Não enviar silêncio, duplicar pedidos ou captar a voz do Milo. Desligar o microfone ao sair.
4. Só depois experimentar interrupções a meio da resposta e áudio contínuo. Medir latência e custo por dez minutos antes de escolher um serviço.

**Aceitação.** Fazer dez trocas no equipamento afetado sem copiar texto ou confirmar cada frase. Testar pausas longas, recusa de permissão, perda de rede, auscultadores e cancelamento. Confirmar que nenhuma gravação é enviada depois de cancelar antes do envio.

## Rotina experimental de seis dias

Reservar 20–30 minutos por dia. Começar com cinco minutos de revisão e terminar com uma frase dita sem ler.

1. Gravar uma resposta de dois minutos sobre um tema familiar.
2. Ouvir uma cena curta, imitar duas falas e resumi-la.
3. Ler um artigo e explicar o argumento sem consultar o texto.
4. Escrever uma opinião e rever um erro recorrente.
5. Conversar com o Milo e usar três expressões da semana.
6. Repetir a tarefa oral com uma pergunta diferente. Comparar pausas, clareza, precisão e necessidade de ajuda. Escolher uma dificuldade para a semana seguinte.

Uma vez por mês, usar uma tarefa externa com critérios do QECR para calibrar a autoavaliação. O número de entradas disponíveis e o tempo de estudo não certificam um nível.
