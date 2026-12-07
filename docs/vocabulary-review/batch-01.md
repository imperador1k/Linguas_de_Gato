# Revisão linguística — lote 1 (25 de 146 entradas novas)

Pacote: **Core English B1–B2 1.0.0** (`en-core-b1-b2`). Fonte editável: `tools/vocabulary-data/content/core-b1-b2.json`.

Este lote inclui só entradas novas da 1.0.0 (nenhuma das 49 do rascunho 0.1.0). Prioridade: falsos amigos, palavras que se confundem, phrasal verbs e expressões cuja tradução portuguesa pode ser ambígua.

**Estado: decisões aplicadas na versão 1.0.1** (fonte `tools/vocabulary-data/content/core-b1-b2.json`, pacote gerado com `build-pack`). As tabelas abaixo mostram o texto da **1.0.0**, tal como foi revisto; o resultado está na secção seguinte. As palavras já guardadas na coleção recebem o texto novo sem perder progresso.

## Decisões aplicadas (1.0.1)

| # | Entrada | Decisão | Resultado |
| --- | --- | --- | --- |
| 1 | claim | Manter | Sem alterações. |
| 2 | evidence | Alterar | Traduções: provas · indícios · evidências («dados» retirado). |
| 3 | relative | Manter | Sem alterações. |
| 4 | college | Dois sentidos | s1 (EUA, ID antigo): faculdade; nova definição e exemplo; `university` aceite. s2 (Reino Unido, novo): estabelecimento de ensino pós-secundário · instituição de formação; `university` não aceite. |
| 5 | notice | Alterar | Traduções: notar · reparar em · dar-se conta de. |
| 6 | assume | Corrigir definição | "to believe that something is true without having proof". |
| 7 | costume | Alterar | Traduções: disfarce · traje · fantasia. |
| 8 | sympathetic | Manter | Sem alterações. |
| 9 | comprehensive | Manter | Sem alterações. |
| 10 | resume | Novo exemplo | 2.º exemplo: "Normal train services resumed after the strike." |
| 11 | prejudice | Nova definição | "an unfair opinion or feeling about a person or group, especially one formed without enough knowledge or experience". |
| 12 | miserable | Alterar | Traduções: infeliz · muito triste · péssimo · desagradável («deprimido» retirado). Definição mantida (já cobre os dois usos). |
| 13 | earn | Alterar | Traduções: ganhar dinheiro · receber como pagamento · auferir. |
| 14 | steal | Manter | Sem alterações. |
| 15 | rob | Nova definição | "to take money or property illegally from a person or place, often by using force or threatening to do so; the object is the person or the place (compare 'steal')". A comparação com *steal* foi mantida. |
| 16 | miss | Manter | Sem alterações. |
| 17 | policy | Alterar | Traduções: política · regras · normas · orientações («medidas» retirado). |
| 18 | besides | Manter | Sem alterações; o sentido adverbial fica para uma revisão futura. |
| 19 | hardly | Manter | Sem alterações. |
| 20 | make sure | Alterar | Traduções: certificar-se de que · assegurar-se de que · garantir que · ter a certeza de que. |
| 21 | make a decision | Nova alternativa | `take a decision` aceite (sentido e contexto). O modelo não permite marcá-la como britânica. |
| 22 | instead | Alterar | Traduções: em vez disso · em alternativa. 2.º exemplo: "I didn't take a taxi; I walked instead." |
| 23 | sort out | Alterar | Traduções: + resolver · organizar. Novo exemplo: "I spent an hour sorting out the files on my desk." (aceita também organising/organizing). |
| 24 | find out | Alterar | Traduções: descobrir · ficar a saber · informar-se sobre. |
| 25 | end up | Nova definição | "to finally reach or be in a particular place or situation, often unexpectedly or without planning to". |

## Classificação das notas

| Classificação | Significado |
| --- | --- |
| Erro objetivo | Está errado ou induz em erro; deve ser corrigido. |
| Tradução correta, mas pouco natural | Não está errado, mas há uma forma mais natural em pt-PT ou mais precisa. |
| Alternativa válida que deveria ser aceite | Uma resposta correta que hoje seria marcada como errada. |
| Exemplo pouco natural | O exemplo funciona, mas não soa natural ou não mostra bem o sentido. |
| Preferência estilística (sem alteração necessária) | Observação; não exige mudança. |
| Sem problema detetado | Revisto, sem problema detetado. |

## Resumo

| Classificação | Notas |
| --- | ---: |
| Erro objetivo | 2 |
| Tradução correta, mas pouco natural | 8 |
| Alternativa válida que deveria ser aceite | 1 |
| Exemplo pouco natural | 1 |
| Preferência estilística (sem alteração necessária) | 11 |
| Sem problema detetado | 8 |

Entradas: *claim*, *evidence*, *relative*, *college*, *notice*, *assume*, *costume*, *sympathetic*, *comprehensive*, *resume*, *prejudice*, *miserable*, *earn*, *steal*, *rob*, *miss*, *policy*, *besides*, *hardly*, *make sure*, *make a decision*, *instead*, *sort out*, *find out*, *end up*.

## 1. claim

| Campo | Conteúdo |
| --- | --- |
| ID | `en:claim:verb` |
| English | claim |
| Level | B2 (estimativa) |
| POS | verb (verbo) |
| PT-PT | afirmar · alegar |
| Definition | to say that something is true, although others may not believe it (not 'make a complaint') |
| Examples | 1. He **claimed** that he had never seen the letter.<br>2. The company **claims** its new phone is the fastest on the market. |
| Review notes | **Preferência estilística (sem alteração necessária):** O falso amigo é «reclamar» (= *complain*). A definição já o diz. «alegar» é mais formal do que «afirmar»; ambos corretos. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 2. evidence

| Campo | Conteúdo |
| --- | --- |
| ID | `en:evidence:noun` |
| English | evidence |
| Level | B2 (estimativa) |
| POS | noun (nome) |
| PT-PT | provas · indícios · dados |
| Definition | facts, objects or signs that show that something is true; it is uncountable (not 'obviousness') |
| Examples | 1. There is no **evidence** that the new drug works. (também aceite: proof)<br>2. The police found new **evidence** at the scene of the crime. |
| Review notes | **Tradução correta, mas pouco natural:** «dados» é discutível: em português é *data*. Sugestão: trocar por «evidências» (comum em pt-PT, embora criticado por alguns gramáticos) ou simplesmente retirar.<br>**Preferência estilística (sem alteração necessária):** «provas» no plural é natural para o nome incontável inglês. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 3. relative

| Campo | Conteúdo |
| --- | --- |
| ID | `en:relative:noun` |
| English | relative |
| Level | B1 (estimativa) |
| POS | noun (nome) |
| PT-PT | familiar · parente |
| Definition | a member of your family, such as a cousin, an aunt or a grandparent |
| Examples | 1. Most of my **relatives** still live in the village where I was born.<br>2. We're spending Christmas with **relatives** in Viseu. |
| Review notes | **Preferência estilística (sem alteração necessária):** «familiar» é a tradução certa (um familiar = *a relative*), mas o pacote também tem o adjetivo *familiar* («familiarizado»). Bom contraste pedagógico; confirmar que não confunde.<br>**Sem problema detetado:** Exemplos naturais. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 4. college

| Campo | Conteúdo |
| --- | --- |
| ID | `en:college:noun` |
| English | college |
| Level | B1 (estimativa) |
| POS | noun (nome) |
| PT-PT | faculdade · ensino superior · instituto |
| Definition | a place where people study after secondary school, for a degree or for professional training (not a primary or secondary school) |
| Examples | 1. She went to **college** in Lisbon to study graphic design. (também aceite: university) |
| Review notes | **Tradução correta, mas pouco natural:** Nuance de variedade: no Reino Unido *college* é muitas vezes ensino pós-obrigatório não universitário (16–18 anos, cursos profissionais); nos EUA é a universidade. A definição («for a degree or for professional training») cobre ambos, mas «faculdade» como primeira tradução puxa para o sentido americano. Decidir qual sentido queres aprender. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 5. notice

| Campo | Conteúdo |
| --- | --- |
| ID | `en:notice:verb` |
| English | notice |
| Level | B1 (estimativa) |
| POS | verb (verbo) |
| PT-PT | reparar · notar · dar conta |
| Definition | to see, hear or become aware of something (not 'news') |
| Examples | 1. Did you **notice** that the café on the corner has closed?<br>2. I didn't **notice** the mistake until I had printed the letter. (também aceite: spot, see) |
| Review notes | **Tradução correta, mas pouco natural:** «reparar» sozinho também significa *repair*. Em pt-PT diz-se «reparar em». Sugestão: «reparar em» como primeira tradução e «dar conta de» em vez de «dar conta» (falta a preposição). |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 6. assume

| Campo | Conteúdo |
| --- | --- |
| ID | `en:assume:verb` |
| English | assume |
| Level | B2 (estimativa) |
| POS | verb (verbo) |
| PT-PT | supor · presumir · partir do princípio |
| Definition | to believe that something is true without having proof (it does not usually mean 'admit' or 'take on') |
| Examples | 1. I **assume** you've already met my colleague, Ana. (também aceite: suppose, presume)<br>2. Don't **assume** that everyone agrees with you. |
| Review notes | **Erro objetivo:** A nota da definição diz que *assume* «does not usually mean 'take on'». É inexata: *assume responsibility / control / a role* existe e é comum em registo formal. O falso amigo real é «assumir» = *admit* («assumi o erro» ≠ *I assumed the mistake*). Sugestão de definição: "to believe that something is true without having proof (to 'assumir' a mistake is to *admit* it)". |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 7. costume

| Campo | Conteúdo |
| --- | --- |
| ID | `en:costume:noun` |
| English | costume |
| Level | B2 (estimativa) |
| POS | noun (nome) |
| PT-PT | fantasia · traje |
| Definition | special clothes worn to look like someone or something else, for example in a play or at a party (not 'habit') |
| Examples | 1. The children wore animal **costumes** for the school play. |
| Review notes | **Tradução correta, mas pouco natural:** Verificar a naturalidade em pt-PT: «fantasia» usa-se, mas «fato de Carnaval» ou «disfarce» são muito comuns em Portugal; para teatro, «guarda-roupa» ou «traje». Talvez «disfarce» deva ser aceite. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 8. sympathetic

| Campo | Conteúdo |
| --- | --- |
| ID | `en:sympathetic:adjective` |
| English | sympathetic |
| Level | B2 (estimativa) |
| POS | adjective (adjetivo) |
| PT-PT | compreensivo · solidário |
| Definition | showing that you understand someone's problems and care about them (not 'friendly' or 'nice') |
| Examples | 1. My manager was very **sympathetic** when my father was in hospital. (também aceite: understanding) |
| Review notes | **Sem problema detetado:** Falso amigo bem escolhido (≠ «simpático» = *nice, friendly*). Alternativa «understanding» aceite no contexto. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 9. comprehensive

| Campo | Conteúdo |
| --- | --- |
| ID | `en:comprehensive:adjective` |
| English | comprehensive |
| Level | B2 (estimativa) |
| POS | adjective (adjetivo) |
| PT-PT | abrangente · completo · exaustivo |
| Definition | including all, or nearly all, the details or parts of something (not 'understanding') |
| Examples | 1. The guide gives a **comprehensive** list of the museums in the city. (também aceite: complete, full) |
| Review notes | **Sem problema detetado:** Falso amigo correto (≠ «compreensivo» = *understanding*).<br>**Preferência estilística (sem alteração necessária):** «exaustivo» pode soar a «cansativo»; está certo no sentido de *exhaustive*. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 10. resume

| Campo | Conteúdo |
| --- | --- |
| ID | `en:resume:verb` |
| English | resume |
| Level | B2 (estimativa) |
| POS | verb (verbo) |
| PT-PT | retomar · recomeçar |
| Definition | to start doing something again after a pause (not 'give a short version of') |
| Examples | 1. The meeting will **resume** after lunch. (também aceite: continue, restart)<br>2. Trains **resumed** their normal timetable after the strike. |
| Review notes | **Exemplo pouco natural:** 2.º exemplo: "Trains resumed their normal timetable after the strike" está correto, mas *return to* / *go back to* seria mais idiomático com *timetable*. Alternativa: "Normal service will ___ tomorrow morning."<br>**Preferência estilística (sem alteração necessária):** O par com *summarise* (≠ «resumir») está assinalado na definição de *summarise*. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 11. prejudice

| Campo | Conteúdo |
| --- | --- |
| ID | `en:prejudice:noun` |
| English | prejudice |
| Level | B2 (estimativa) |
| POS | noun (nome) |
| PT-PT | preconceito |
| Definition | an unfair opinion about a person or a group, formed without knowing them (not 'financial loss' or 'harm') |
| Examples | 1. Many older workers still face **prejudice** when they look for a job. |
| Review notes | **Sem problema detetado:** Falso amigo certo (≠ «prejuízo» = *loss, damage*). Só um exemplo; podia ganhar um segundo. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 12. miserable

| Campo | Conteúdo |
| --- | --- |
| ID | `en:miserable:adjective` |
| English | miserable |
| Level | B2 (estimativa) |
| POS | adjective (adjetivo) |
| PT-PT | infeliz · deprimido · muito triste |
| Definition | very unhappy, or making you feel very unhappy (not 'very poor') |
| Examples | 1. She was **miserable** in her first job and left after six months. (também aceite: unhappy)<br>2. We spent a **miserable** weekend in the rain. (também aceite: awful) |
| Review notes | **Preferência estilística (sem alteração necessária):** «deprimido» é mais forte e clínico do que *miserable*. «infeliz» e «muito triste» chegam. Opcional: aceitar «desgraçado» só no sentido de condições más ("a miserable weekend"). |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 13. earn

| Campo | Conteúdo |
| --- | --- |
| ID | `en:earn:verb` |
| English | earn |
| Level | B1 (estimativa) |
| POS | verb (verbo) |
| PT-PT | ganhar · receber |
| Definition | to get money for the work you do (compare 'win', for prizes and competitions) |
| Examples | 1. How much does a nurse **earn** in Portugal? (também aceite: make)<br>2. She **earns** more than her husband. (também aceite: makes) |
| Review notes | **Tradução correta, mas pouco natural:** Ambiguidade: «ganhar» também é *win*. No modo PT→EN o prompt «ganhar / receber» aceita só *earn*, e um *win* bem-intencionado seria marcado errado. Sugestão: primeira tradução «ganhar dinheiro» ou «auferir», ou manter e confiar no contraste da definição. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 14. steal

| Campo | Conteúdo |
| --- | --- |
| ID | `en:steal:verb` |
| English | steal |
| Level | B1 (estimativa) |
| POS | verb (verbo) |
| PT-PT | roubar · furtar |
| Definition | to take something that belongs to someone else without permission; the object is the thing taken (compare 'rob') |
| Examples | 1. Someone **stole** my bike from outside the station.<br>2. My phone was **stolen** while I was on the bus. |
| Review notes | **Sem problema detetado:** Par *steal / rob* bem explicado: o objeto de *steal* é a coisa.<br>**Preferência estilística (sem alteração necessária):** «furtar» é o termo jurídico sem violência; correto. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 15. rob

| Campo | Conteúdo |
| --- | --- |
| ID | `en:rob:verb` |
| English | rob |
| Level | B2 (estimativa) |
| POS | verb (verbo) |
| PT-PT | assaltar · roubar |
| Definition | to take money or property from a person or a place, often with violence; the object is the person, bank or shop (compare 'steal') |
| Examples | 1. Two men **robbed** a petrol station near Coimbra last night.<br>2. He was **robbed** on his way home from work. (também aceite: mugged) |
| Review notes | **Preferência estilística (sem alteração necessária):** «roubar» aparece em *steal* (1.ª) e em *rob* (2.ª): no modo EN→PT ambas aceitam «roubar», o que está certo. A distinção treina-se no modo Contexto. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 16. miss

| Campo | Conteúdo |
| --- | --- |
| ID | `en:miss:verb` |
| English | miss |
| Level | B1 (estimativa) |
| POS | verb (verbo) |
| PT-PT (sentido 1) | perder · faltar a |
| Definition (sentido 1) | to arrive too late for a bus, train or plane, or not to go to something you should go to (compare 'lose') |
| Examples (sentido 1) | 1. Hurry up, or we'll **miss** the train!<br>2. I **missed** the meeting because I was ill. |
| PT-PT (sentido 2) | ter saudades de · sentir a falta de |
| Definition (sentido 2) | to feel sad because someone or something is no longer with you |
| Examples (sentido 2) | 1. I really **miss** my friends from university. |
| Review notes | **Sem problema detetado:** Dois sentidos bem separados («perder» o comboio / «ter saudades de»). O contraste com *lose* está na definição.<br>**Preferência estilística (sem alteração necessária):** Podia ganhar um 2.º exemplo no sentido de saudades. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 17. policy

| Campo | Conteúdo |
| --- | --- |
| ID | `en:policy:noun` |
| English | policy |
| Level | B2 (estimativa) |
| POS | noun (nome) |
| PT-PT | política · medidas · regras |
| Definition | a set of plans or rules agreed by a government, a company or an organisation (compare 'politics') |
| Examples | 1. Our company has a clear **policy** on working from home.<br>2. The government's new housing **policy** has been widely criticised. |
| Review notes | **Tradução correta, mas pouco natural:** «política» é ambíguo (*policy* e *politics*). «medidas» e «regras» ajudam; talvez acrescentar «diretrizes» ou «normas internas» para o contexto empresarial do 1.º exemplo. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 18. besides

| Campo | Conteúdo |
| --- | --- |
| ID | `en:besides:preposition` |
| English | besides |
| Level | B2 (estimativa) |
| POS | preposition (preposição) |
| PT-PT | além de · para além de |
| Definition | in addition to something (compare 'beside', which means 'next to') |
| Examples | 1. **besides** being cheap, the flat is close to the beach. (também aceite: apart from, as well as) |
| Review notes | **Preferência estilística (sem alteração necessária):** Só o uso preposicional (*besides being cheap*). O uso adverbial (*Besides, it's too late.* = «além disso») não está no pacote; é parecido com *moreover*. Decidir se vale um 2.º sentido. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 19. hardly

| Campo | Conteúdo |
| --- | --- |
| ID | `en:hardly:adverb` |
| English | hardly |
| Level | B2 (estimativa) |
| POS | adverb (advérbio) |
| PT-PT | quase não · mal |
| Definition | almost not; only a very small amount (it does not mean 'with a lot of effort') |
| Examples | 1. I could **hardly** hear what she was saying. (também aceite: barely)<br>2. We **hardly** ever go to the cinema these days. |
| Accepted | barely (modos PT→EN e Definição) |
| Review notes | **Sem problema detetado:** Bem: o falso amigo é *hard* → «com esforço». «mal» é a tradução mais natural em pt-PT. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 20. make sure

| Campo | Conteúdo |
| --- | --- |
| ID | `en:make-sure:verb` |
| English | make sure |
| Level | B1 (estimativa) |
| POS | verb (verbo) · collocation |
| PT-PT | certificar-se · ter a certeza · garantir |
| Definition | to check, or to take action, so that something is certain to happen or to be true |
| Examples | 1. **make sure** you lock the door when you leave.<br>2. I **made sure** the oven was off before we left. (também aceite: checked) |
| Review notes | **Tradução correta, mas pouco natural:** «ter a certeza» traduz *be sure*, não *make sure* (que é agir para garantir). Sugestão: substituir por «assegurar-se» e deixar «certificar-se» e «garantir». |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 21. make a decision

| Campo | Conteúdo |
| --- | --- |
| ID | `en:make-a-decision:verb` |
| English | make a decision |
| Level | B1 (estimativa) |
| POS | verb (verbo) · collocation |
| PT-PT | tomar uma decisão · decidir |
| Definition | to choose what to do after thinking about the possibilities |
| Examples | 1. We need to **make a decision** before the end of the week. (também aceite: decide) |
| Accepted | decide (modos PT→EN e Definição) |
| Review notes | **Alternativa válida que deveria ser aceite:** *take a decision* também é inglês britânico correto (menos frequente que *make*). Devia ser aceite no contexto, em vez de ser marcado errado. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 22. instead

| Campo | Conteúdo |
| --- | --- |
| ID | `en:instead:adverb` |
| English | instead |
| Level | B1 (estimativa) |
| POS | adverb (advérbio) |
| PT-PT | em vez disso · antes |
| Definition | in place of someone or something else |
| Examples | 1. There was no coffee, so I had tea **instead**.<br>2. Let's walk **instead** of taking the bus. |
| Review notes | **Erro objetivo:** O 2.º exemplo ("Let's walk ___ of taking the bus") usa *instead of*, preposição, enquanto a entrada é o advérbio *instead*. A resposta funciona, mas o exemplo treina outra estrutura. Sugestão: "I didn't go to the gym; I went for a run ___." ou criar uma entrada à parte *instead of*. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 23. sort out

| Campo | Conteúdo |
| --- | --- |
| ID | `en:sort-out:verb` |
| English | sort out |
| Level | B2 (estimativa) |
| POS | verb (verbo) · phrasal verb |
| PT-PT | tratar de · arrumar · pôr em ordem |
| Definition | to deal successfully with a problem, or to put things in order |
| Examples | 1. Don't worry, I'll **sort out** the problem with the bank tomorrow. (também aceite: solve, fix, deal with) |
| Review notes | **Preferência estilística (sem alteração necessária):** «tratar de» é também a 2.ª tradução de *deal with*: sobreposição natural (os dois são quase sinónimos). «arrumar» cobre o sentido físico (*sort out the cupboard*), que nenhum exemplo mostra. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 24. find out

| Campo | Conteúdo |
| --- | --- |
| ID | `en:find-out:verb` |
| English | find out |
| Level | B1 (estimativa) |
| POS | verb (verbo) · phrasal verb |
| PT-PT | descobrir · saber · informar-se |
| Definition | to get information about something, or to learn a fact for the first time |
| Examples | 1. Can you **find out** what time the museum opens? (também aceite: check)<br>2. I only **found out** about the party the day before. (também aceite: heard) |
| Review notes | **Tradução correta, mas pouco natural:** «saber» sozinho é *know*; o natural é «ficar a saber». Sugestão: «ficar a saber» em vez de «saber». |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## 25. end up

| Campo | Conteúdo |
| --- | --- |
| ID | `en:end-up:verb` |
| English | end up |
| Level | B2 (estimativa) |
| POS | verb (verbo) · phrasal verb |
| PT-PT | acabar por · ir parar |
| Definition | to finally be in a place or a situation that you did not plan |
| Examples | 1. We got lost and **ended up** in a tiny village in the mountains.<br>2. If you don't save now, you'll **end up** working until you're seventy. |
| Review notes | **Sem problema detetado:** «acabar por» + infinitivo e «ir parar» (lugar) correspondem bem aos dois exemplos. |

**Decisão:** ver «Decisões aplicadas (1.0.1)», no início do documento.

## Próximos lotes

121 entradas novas continuam por rever. Proposta de ordem para o lote 2: os falsos amigos restantes (*audience*, *lecture*, *novel*, *fabric*, *injury*, *mayor*, *retire*), as restantes palavras que se confundem (*rise*, *affect*, *effect*, *advice*, *advise*, *lately*, *matter*, *while*), e os phrasal verbs (*carry out*, *turn out*, *bring up*, *get over*, *keep up with*, *pick up*, *show up*…).
