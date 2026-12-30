# Dictionary: validação final das 5.000 entradas e expansão condicional

Etapa de 2026-12-10. Ramo `feat/owner-auth-and-finish`, último commit `a3d5c9d`. **Sem commits, push, merge nem deploy.**

Estas builds não foram alteradas:
- a release 0.1.4 (`output/dictionary/release-check-02`);
- as builds 0.2.0, 0.2.1 e 0.2.2 (`expansion-01*`, `expansion-02*`, `expansion-03*`).

<!-- RESULT -->

## 1. Estado de partida, verificado

- **Builds 0.2.2.** `expansion-03` e `expansion-03-rebuild` têm o mesmo conteúdo publicado: 17 ficheiros, sha256 do conjunto `94dab4a1…d905`. Só diferem os relatórios gerados à parte (`audit`, `gate`, `quality`), que existem apenas em `expansion-03`.
- **Ficheiros de correções.** Têm 309 correções de tradução e 67 de variantes. O verificador `corrcheck.py` (pasta de rascunho) confirmou na 0.2.2 que cada remoção está ausente e cada adição presente, com a página portuguesa como evidência.
  - Nenhuma correção foi ignorada em silêncio: a build para quando uma correção deixa de corresponder à fonte.
- **Barreiras.** As 15 passavam na 0.2.2.
- **Auditoria.** 17 entradas com um problema. As secções seguintes tratam cada uma.
- **Amostras já lidas.** São 600 entradas, e não 450 como o pedido e o meu relatório anterior diziam: a revisão 01 (150), as duas amostras de ensaio (150 + 150) e a revisão 02 (150). As novas amostras excluem as 600.

## 2. Os 17 alertas da auditoria

| Entrada | Regra | Fonte | Decisão |
| --- | --- | --- | --- |
| storey (noun) | `variant-also-an-entry`: "story" | A página de "storey" dá "story" como grafia dos EUA e das Filipinas | **Particularidade aceitável.** "story" (narrativa) é outra palavra, com outra etimologia. A variante fica sem região porque a fonte lhe dá duas e o contrato aceita uma. Pendente menor. |
| mama (noun) | `variant-also-an-entry`: "mamma" | "mamma" é grafia de "mama" (mãe) e também uma palavra própria (glândula mamária) | **Particularidade aceitável**: um homógrafo. |
| defence / defense (noun) | `variant-also-an-entry`, nos dois sentidos | Duas páginas completas, com listas de sentidos diferentes (UK e US) | **Particularidade aceitável.** As duas eram da 0.1.4. A barreira `duplicates` declara-as como par ortográfico. |
| scrutinise / scrutinize (verb) | `variant-also-an-entry`, nos dois sentidos | Duas páginas completas | **Particularidade aceitável**, como o par anterior. |
| them (pronoun) | `repeated-definition`, 5 vezes | A fonte dá os mesmos cinco usos para o plural e para o singular | **Particularidade aceitável**: os rótulos distinguem-nos («in-plural» e «singular»), com exemplos de cada um. |
| loud (adjective) | `repeated-definition` | "Of great intensity": um de um som, outro de um cheiro | **Particularidade aceitável**: os rótulos distinguem-nos. |
| notwithstanding (preposition) | `repeated-definition` | Dois registos da fonte, um posposicional | **Particularidade aceitável**: um rótulo distingue-os. Pendente menor: a tradução «apesar de» só está ligada ao uso posposicional. |
| long (adverb) | `repeated-definition` | "For a long time", com dois qualificadores diferentes ("with an adjective, adverb or participle"; "rare") | **Particularidade aceitável**: os rótulos distinguem-nos. |
| mama (noun) | `repeated-definition` | "Synonym of mother": um dos EUA e do Canadá, outro da África do Sul | **Particularidade aceitável**: os rótulos de lugar distinguem-nos. |
| we (pronoun) | `repeated-definition` | "Us": um arcaico do West Country, outro geordie | **Particularidade aceitável**: os rótulos distinguem-nos. |
| whose (pronoun) | `repeated-definition` | Interrogativo e relativo | **Particularidade aceitável**: os rótulos distinguem-nos. |
| other (adjective) | `pointer-only-sense`: "See other (determiner) below." | Remete para outra classe da mesma palavra | **Erro real, corrigido por regra.** A entrada passa a ligar a «other (determiner)». A definição mantém o texto da fonte; o «below» fica como limitação. |
| about (preposition) | `pointer-only-sense`: "See about to." | "about to" é entrada do dicionário | **Erro real, corrigido por regra**: ligação a «about to». |
| have (verb) | `pointer-only-sense`: "See have to." | "have to" é entrada | **Erro real, corrigido por regra**: ligação a «have to». O sentido é da 0.1.4 e mantém o id. |
| light (noun) | `pointer-only-sense`: "See lights (“lungs”)." | "lights" não é entrada | **Particularidade aceitável**: a definição diz o significado («lungs»). |
| word (noun) | `pointer-only-sense`: "See words." | "words" não é entrada | **Particularidade aceitável.** O exemplo do sentido mostra o uso ("There had been words between him and the secretary"). O sentido é da 0.1.4 e mantém o id. |

**A regra nova.** Um sentido que só remete para outro sítio («See X.», «See X (classe) below.») liga a entrada a X quando X é uma entrada do dicionário. A classe entre parênteses escolhe a entrada certa. Sem entrada, nada se liga, e a definição fica como a fonte a dá.

**Alertas de variedade** (19 entradas): não são problemas, são pistas.
- As 10 de `two-varieties` e as 7 de `pt-pt-with-another-place` são o que a fonte diz (por exemplo, «comboio» também é usado em Angola).
- Das 4 de `possible-brazilian-spelling`, «tônus» ficou pendente na auditoria semântica: não há página portuguesa. «fêmeo», «fêmea» e «acadêmica» também ficam pendentes pela mesma razão.

## 3. Restos da fonte

- **O sinónimo «Sorted by number of Google hits».** Não estava em `thing`, como eu tinha escrito, mas em `jazz` e `job`. É o título de uma lista da página Thesaurus:thingy.
  - A mesma revisão encontrou outros títulos e notas de listas publicados como sinónimos: «Informal and slang terms» (5 entradas), «Any of Thesaurus:copulate + "with"» (5) e, na fonte, «Formal terms», «NB: All terms are…», «See: Thesaurus:…», «… § Synonyms».
  - **Regra nova (`list_note`):** um título ou nota de uma lista não é sinónimo nem palavra derivada. Os casos são contados no relatório da build.
- **O endereço do Google Books.** Estava num exemplo de `name` (sentido 4): era uma citação, com o endereço na primeira linha e o texto na segunda. `culture` tinha o mesmo defeito, com um endereço da Universidade de Cornell.
  - **Regra nova:** quando a primeira linha de um exemplo de várias linhas tem um endereço web, é uma citação e sai.
  - Um exemplo de uma linha que menciona um endereço é um exemplo legítimo e fica («click www.example.com», «The URL www.example.com/home#recent…»).
- **Barreira.** As remoções em entradas da 0.1.4 são explicadas pela barreira `changes` só quando a regra as justifica.
- **Verificações dos ficheiros públicos:** <!-- PUBLIC -->

## 4. Auditoria semântica das entradas polissémicas

**Universo.** Todas as entradas de nomes, verbos e adjetivos da 0.2.2 com **pelo menos 15 sentidos e pelo menos dois sítios com tradução** (sentidos ou grupos de glosa):
- 438 entradas;
- 2.451 sentidos ou grupos;
- 3.347 traduções.

Li cada linha, por ordem de risco (sentidos × traduções). Quando uma tradução parecia de outro sentido, consultei a página portuguesa da fonte antes de decidir.

A lista completa, com uma linha por tradução, está em `dictionary-semantic-audit-01.tsv`. As colunas são: entrada, sentido ou grupo, definição ou glosa, tradução, resultado, nota, correção e evidência.

| Resultado | Traduções |
| --- | ---: |
| Confirmada | 3.238 |
| Erro grave, corrigido com uma tradução com página | 4 |
| Erro grave, retirada sem substituta com evidência | 3 |
| Erro menor, corrigido | 4 |
| Brasileira segundo a página portuguesa, retirada | 11 |
| Suspeita afastada pela página portuguesa | 13 |
| Erro menor, pendente | 39 |
| Rótulo gramatical da fonte errado, pendente | 15 |
| Variedade por confirmar, pendente | 20 |

**Os 7 erros graves**, todos do mesmo tipo: uma tradução verdadeira de outro sentido, arquivada pela fonte no sentido errado.

| Entrada | Sentido | Estava | Fica | Evidência |
| --- | --- | --- | --- | --- |
| turn (verb) | position something by folding it back on itself | girar | dobrar | pt:dobrar "to fold, bend over" |
| master (noun) | master's degree | mestre | mestrado | pt:mestrado "master's degree"; pt:mestre é a pessoa |
| crack (verb) | To make a cracking sound | rachar | estalar | pt:estalar "to click, snap"; pt:rachar "to crack, split" |
| mark (verb) | give a score to (a school assignment) | nota (um nome) | corrigir | pt:corrigir "to correct" |
| time (noun) | person's experiences or biography | hora | — | pt:hora "hour; time (point in time)" |
| way (noun) | roughly-defined geographical area | caminho | — | pt:caminho "path; way, route; means" |
| bond (noun) | finance: obligation to pay | vínculo | — | pt:vínculo "link; bond; connection" |

**Erros menores corrigidos:**
- turn: «tornar-se» trocado por «transformar»;
- see: «olhar» retirado;
- way: «jeito» retirado de "state" e de "degree".

**Retiradas como brasileiras**, porque a página portuguesa o diz nesse sentido:

| Entrada | Retirado | Observação |
| --- | --- | --- |
| dog | «cachorro» | Em Portugal, segundo a página, é a cria |
| box | «boceta» | |
| post | «postagem» | |
| plate | «placa» | Ficou «matrícula», com página |
| stock | «estoque» | |
| call | «programa» | |
| cat | «cara» | |
| broken | «duro» | |
| rubber | «camisinha» | |
| way | «jeito» | No sentido de "possibilidade" |

**Suspeitas que a página portuguesa desfez:**

| Entrada | Tradução | O que a página diz |
| --- | --- | --- |
| office | «escritório» | "ministry; bureau" |
| quarter | «quarteirão» | "quarter (part of a city)" |
| look | «resguardar» | "to face" |
| face | «encarar» | "to face" |
| clear | «franquear» | "to clear (to go through as payment)" |
| fire | «cozinhar» | "to fire (pottery)" |
| run | «escorrer» | "to drip, to run" |
| stand, get up, rise | «levantar» | "to stand up; to get up" |
| can | «bunda» | Brasil e Portugal |

**Pendentes.** Ficam documentados no TSV, sem correção, porque não há evidência para uma correção segura:
- **39 erros menores**, por exemplo:
  - «significado» para *the point* em discussão;
  - «lombo» para a peça *round*;
  - «gesticular» para a língua gestual.
- **15 rótulos gramaticais errados que vêm da fonte**, por exemplo «empatar» marcado masculino. O ficheiro de correções não tem forma de corrigir o rótulo de uma tradução.
- **20 traduções de uso provavelmente brasileiro** que a página não marca, como «pegar» para apanhar um transporte ou «equipe».

**Fora do universo.**
- **Nomes, verbos e adjetivos com menos de 15 sentidos ou só um sítio com tradução:** 3.254 entradas com tradução. Não foram lidas sentido a sentido; as revisões por amostra (§5) cobrem-nas em parte.
- **Outras classes:** 715 entradas com tradução (advérbios, preposições, pronomes, etc.). As traduções das classes fechadas tinham sido lidas na correção anterior.

<!-- REST -->
