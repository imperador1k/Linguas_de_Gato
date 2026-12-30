# Dictionary: revisão de 150 entradas novas (fase 1, segunda revisão)

Build revista: **0.2.1, `output/dictionary/expansion-02`**, gerada a partir do dump fixado e não publicada. A segunda build (`expansion-02-rebuild`) é idêntica byte a byte: sha256 do conteúdo `9b43f9d1…2c5f23`. Passa as 15 barreiras automáticas.

**Resultado: 7 erros graves em 150. O limite é 4, por isso a barreira do §6 falha e a expansão para 10.000 entradas não começou.**

A leitura foi feita pelo Claude, não por um linguista nem por um falante nativo.

## Como foi tirada a amostra

- **Código e sal.** A amostra foi tirada com o código do projeto (`dictionary_review.review_sample`) e o sal `dictionary-expansion-review-02`, depois de a build estar congelada. Tem os mesmos dez grupos de risco da primeira revisão e a mesma ordem por hash do id.
- **Entradas excluídas.** Ficaram fora as 2.018 entradas da 0.1.4 e as 150 da primeira revisão. Ficaram também fora as 300 de duas amostras de treino que li num rascunho antes da build final (sais `practice-a` e `practice-b`): os erros que lá encontrei foram corrigidos antes da build, e repeti-las teria favorecido o resultado.
- **Peso das entradas difíceis.** A amostra dá mais peso a estas entradas, por isso a taxa de erro no conjunto das 3.188 entradas novas pode ser mais baixa.
- **Resultado das amostras de treino.** Tiveram 2 e 1 erros graves em 150. A diferença para esta revisão mostra o quanto o resultado varia com a amostra: com 7 em 150, a taxa verdadeira fica provavelmente entre 2% e 9%.

## Resultado

| Classificação | Significado | Entradas |
| --- | --- | ---: |
| Erro grave | Tradução errada, classe gramatical errada, pronúncia enganadora ou entrada que não devia existir assim | 7 |
| Erro menor | Variante, rótulo, glosa ou tradução imprecisa; o essencial está certo | 20 |
| Variante brasileira não marcada | A entrada tem uma tradução brasileira que a fonte não identifica | 9 |
| Informação em falta | Falta uma tradução importante | 0 |
| Sem problema detetado | Lida, sem problema detetado | 114 |

Cada entrada conta uma vez, pelo problema mais importante.

| Grupo | Entradas | Graves | Menores | Brasileiras | Sem problema |
| --- | ---: | ---: | ---: | ---: | ---: |
| Contrações | 10 | 0 | 0 | 0 | 10 |
| Nomes próprios | 15 | 0 | 1 | 0 | 14 |
| Pronúncias | 10 | 0 | 2 | 1 | 7 |
| Variantes regionais | 15 | 0 | 0 | 2 | 13 |
| Phrasal verbs | 20 | 1 | 6 | 0 | 13 |
| Expressões | 15 | 0 | 0 | 2 | 13 |
| Homónimos | 15 | 1 | 3 | 0 | 11 |
| Muitos sentidos | 15 | 3 | 4 | 2 | 6 |
| Traduções ambíguas | 20 | 2 | 3 | 2 | 13 |
| Geral | 15 | 0 | 1 | 0 | 14 |

**Comparação com a primeira revisão:** 7 graves (igual), 24 → 20 menores, 14 → 9 brasileiras não marcadas, 8 → 0 traduções em falta.

## Os 7 erros graves

| # | Entrada | Problema | Correção na 0.2.2 |
| --- | --- | --- | --- |
| 57 | hold out (verb) | «prevalecer» para "endure": a página portuguesa dá "to prevail" | Retirada; «aguentar» acrescentada (a sua página diz "to hold out") |
| 100 | all (noun) | «todo» para "everything possible" ("she gave her all"): «o todo» é a totalidade de uma coisa | Retirada, sem substituto com evidência |
| 104 | race (noun) | «categoria» para um grupo de organismos | Retirada |
| 112 | do (verb) | Só mostrava pronúncias reduzidas ou dialetais (/diː/, /dɪv/) sem as dizer de onde eram; faltava /duː/ | **Regra nova** (ver abaixo) |
| 114 | piece (noun) | «parte» para "a piece of software" | Retirada; «peça» acrescentada (a sua página tem este mesmo sentido) |
| 117 | deal (verb) | «lidar» para "administer in portions"; «trabalhar» para "to trade" | Retiradas; «distribuir» e «negociar» acrescentadas, com as suas páginas |
| 134 | flat (adjective) | «raso» para uma nota abaixo do tom | Retirada |

**O caso de `do` não era isolado.** Medi-o em toda a build: 1.095 entradas mostravam, como se fossem gerais, pronúncias que a fonte atribui à Escócia, ao Sul da Ásia, à Nortúmbria e a outros lugares sem código de região. Algumas eram até obsoletas. Em 27 entradas eram as únicas pronúncias mostradas («a» só com /ə/, «us» só com /ɪz/). Além disso, as formas forte e fraca eram sempre descartadas, por terem uma nota na fonte.

A regra nova, com testes:

- **Rótulos.** Um lugar sem código, um limite de uso ("dated") e as formas forte e fraca passam a rótulos da pronúncia.
- **Pronúncias fora de uso.** As obsoletas, arcaicas, não normativas e do inglês moderno inicial saem, e cada uma fica registada com o motivo `not-standard`.
- **Pronúncias gerais.** Uma transcrição só aparece sem rótulo quando a fonte a dá sem lugar.
- **Contrato e página.** O contrato ganhou o campo opcional `labels` nas pronúncias, e a página mostra os rótulos ao lado do sotaque.

## Erros menores e variantes brasileiras

| # | Entrada | Classificação | Nota |
| --- | --- | --- | --- |
| 14 | Japanese (noun) | Menor | Forma "Japaneses" |
| 27 | behind (noun) | Brasileira | «bunda» |
| 29 | cross (noun) | Menor | «cruza» para um cruzamento de raças |
| 35 | situation (noun) | Menor | «situação» para um emprego |
| 39 | Czech (noun) | Brasileira | «tcheco» ao lado de «checo» |
| 42 | save (verb) | Brasileira | «estocar»; «ajudar» é impreciso |
| 51 | check out (verb) | Menor | «sacar só» |
| 52 | suffer from (verb) | Menor | «sofrer» sem «de» |
| 57 | hold out (verb) | (grave, acima) | Também as variantes "hold-out", "holdout", que são grafias do nome |
| 63 | sleep over (verb) | Menor | «fazer um pousão» sem página portuguesa |
| 64 | come out (verb) | Menor | «deixar» |
| 67 | do away with (verb) | Menor | «acabar» sem «com» |
| 68 | turn over (verb) | Menor | «inverter»; «virar» seria melhor |
| 71 | birds of a feather flock together | Brasileira | «diga-me com quem andas e eu te direi quem és» |
| 82 | by no means | Brasileira | «nem a pau», «nem que a vaca tussa» |
| 86 | close (noun) | Menor | «fechamento» |
| 90 | live (adjective) | Menor | «carregado» para "electrically charged" |
| 92 | whatever (pronoun) | Menor | Sem glosa (a fonte só tinha o título da tabela); falta «o que quer que» |
| 103 | point (noun) | Menor | «significado» para o assunto de uma conversa |
| 106 | box (noun) | Brasileira | «tevê», «gabinete» |
| 107 | sharp (adjective) | Menor | «agudo» para "critical" |
| 109 | book (noun) | Menor | «álbum» para uma caderneta de selos |
| 113 | cup (noun) | Brasileira | «xícara», «copa» (concurso) |
| 115 | clear (verb) | Menor | «franquear», «eximir»: as páginas portuguesas apoiam-nas, mas são raras |
| 123 | journal (noun) | Brasileira | «registro»; também a forma "journaux" |
| 125 | sweet (adjective) | Menor | «suave» para vinho doce |
| 127 | head (noun) | Menor | «directora», grafia anterior ao acordo; retirada na 0.2.2 |
| 130 | click (verb) | Brasileira | «cair a ficha» |
| 131 | die (noun) | Menor | «molde» para uma ferramenta de corte |
| 136 | real (adjective) | Menor | «vero» |

**As variantes brasileiras não foram retiradas.** Só se retira uma tradução quando a página portuguesa da fonte a dá como brasileira, e estas páginas não o fazem. Nenhuma foi marcada como pt-PT.

## O que falta para passar a barreira

1. **Uma nova revisão de 150 entradas** sobre a build corrigida (0.2.2), com um sal novo e sem as entradas já lidas.
2. **Se a nova revisão tiver menos graves, confirmá-lo noutra amostra.** As três amostras deram 2, 1 e 7 erros graves: com tanta variação, uma única amostra pode passar por sorte.
3. **Uma leitura completa das traduções das classes abertas.** Já li todas as traduções sem apoio noutra página e todas as das classes fechadas (preposições, pronomes, conjunções, determinantes, numerais, interjeições). Os erros desta revisão estavam em traduções que **têm** página portuguesa, mas com outro sentido («prevalecer», «categoria», «raso»). Encontrá-los pede uma leitura sentido a sentido dos nomes, verbos e adjetivos com muitos sentidos.
