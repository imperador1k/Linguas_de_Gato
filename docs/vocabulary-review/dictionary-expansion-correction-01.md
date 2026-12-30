# Dictionary: correção, validação e expansão condicional (fase 1 corrigida)

Etapa de 2026-12-10. Ramo `feat/owner-auth-and-finish`, último commit `a3d5c9d`. **Sem commits, push, merge nem deploy.** A release 0.1.4 (`output/dictionary/release-check-02`) e as builds 0.2.0 (`expansion-01`, `expansion-01-rebuild`) não foram tocadas.

**Em resumo**
- **Build final de 5.000 entradas:** 0.2.2 (`output/dictionary/expansion-03`). É uma release build, gerada a partir do dump fixado. Passa as 15 barreiras automáticas e duas builds deram o mesmo conteúdo byte a byte.
- **A revisão oficial de 150 entradas da 0.2.1 encontrou 7 erros graves. O limite é 4, por isso a barreira do §6 falhou e a expansão para 10.000 não começou.** Os 7 erros e um defeito sistemático de pronúncias que eles revelaram estão corrigidos na 0.2.2. A 0.2.2 ainda não teve a sua própria revisão de 150 entradas.
- Relatórios de apoio:
  - `dictionary-expansion-review-02.md`: a revisão oficial;
  - `DICTIONARY.md` §20: as regras;
  - este documento: as decisões.

## 1. As 53 constatações da primeira revisão

Estado de cada uma na 0.2.2, lido nos dados e não na intenção.

### Os 7 erros graves

| # | Entrada | 0.2.0 | 0.2.2 | Fundamento |
| --- | --- | --- | --- | --- |
| 88 | up (preposition) | alto, no alto, para o alto | **acima**; «adiante» mantém-se para "further along" | Página portuguesa de «acima»; a decisão do proprietário pedia «colina acima» |
| 92 | up (adverb) | aumentar, elevar | Mantidos para "higher, louder" e "higher in pitch"; **«para cima»** acrescentado ao sentido 2 | Os dois verbos traduzem a glosa ("turn it up"); o proprietário pediu para não os tratar como erro automático |
| 89 | whole (adverb) | inteiro | **inteiramente, completamente** | Páginas portuguesas dos dois advérbios |
| 119 | key (noun) | clave | **tonalidade, tom** | A glosa é "scale of musical notes": a clave é outro objeto |
| 126 | whom (pronoun) | o que, quem | **quem**; «o que» retirado; a forma falsa "of who" desaparece por regra | O referente é uma pessoa |
| 145 | input (verb) | entrar | **introduzir, inserir** | Página inglesa de "enter", sentido "to type into a computer" |
| 139 | fewer (determiner) | menos, ligado ao uso confundido com "less" | Entrada mantida; «menos» está ligado à glosa "comparative of few; a smaller number" | O sentido legítimo recuperado, como pedido |

### As outras 46

- **Variantes falsas retiradas por regra** (formas dialetais, erros e grafias de outra palavra): doesn't, it's, Portuguese, Guyana (fica «Guiana»), offer, old, opposite, child, in spite of, house, jack, little, both, long, really, be. As outras variantes ficaram.
- **Traduções acrescentadas com página portuguesa:**

  | Entrada | Acrescentado |
  | --- | --- |
  | one | «uma» |
  | only | «só» |
  | really | «a sério» |
  | stand up | «levantar-se», «pôr-se de pé» |
  | have to | «ter de» |
  | eat away | «corroer» |
  | set off | «partir», «desencadear» |
  | take back | «recuperar», em lugar de «pegar de volta» |
  | iron | «ferro de engomar» (pt-PT) |
  | web | «teia», «rede» |
  | hand | «lado», «trabalhador» |
  | square | «cardinal» |
  | bad | «avariado» |
  | drop | «rebuçado» (pt-PT) |
  | medium | «meio» |
  | section | «secção» (pt-PT), em lugar de «seção» |
  | Vietnam | «Vietname» |
- **Formas brasileiras retiradas:**

  | Entrada | Retirado |
  | --- | --- |
  | I love you | «amo você», «gosto de você» |
  | how old are you | «quantos anos você tem?» |
  | party | «balada» |
  | straight | «careta», «coxinha» |
  | base | «pique» |
  | God forbid | «Deus me perdoe», que tem outro sentido |
  | see (interjection) | «veja só»; nenhuma alternativa tem página |
- **Corrigidos pela limpeza das glosas:** Chinese, nonillion.
- **Mantidos, por falta de evidência que permitisse mudar:**
  - #57 «deslanchar» e #80 «tão logo»: a fonte não os dá como brasileiros, e a página não diz a variedade. Ficam como questão de variedade em aberto.
  - #98 come (preposition): nenhuma tradução com evidência, por isso a entrada continua sem português.
  - #79 how old are you: «quantos anos tens?» não tem página na fonte, por isso não foi acrescentado.
  - #20 Benin: aceite. A definição-mãe das subdefinições fica como limitação conhecida.
  - #137 long: a ordem dos sentidos não mudou.
  - #71 good afternoon: o rótulo foi retirado por correção.

### As perguntas do proprietário sobre variedades

- **van, drinque, joalheria:** a exclusão estava certa, porque as páginas portuguesas destas palavras dizem Brasil. «Carrinha» (pt-PT) foi acrescentada a `van`.
- **penny:** «péni» acrescentado, com página.
- **beneath:** «sob» acrescentado, com página.
- **Nenhuma tradução passou a pt-PT por inferência.** Só é pt-PT o que a fonte marca como tal, ou uma adição cuja página portuguesa diz Portugal.

## 2. As 211 entradas antigas

As 211 entradas da 0.1.4 que só se explicavam pela seleção antiga foram auditadas uma a uma, com a prova independente de cada uma: número de línguas, WordNet, tradução portuguesa e posição na lista de frequência. A decisão está em `tools/vocabulary-data/content/dictionary-published-review.json`.

| Decisão | Regra | Entradas |
| --- | --- | ---: |
| Retirada | Nenhuma prova para esta classe de palavra | 141 |
| Retirada | Todos os sentidos obsoletos ou arcaicos | 26 |
| Retirada | Todos os sentidos raros, datados, dialetais ou históricos | 20 |
| Retirada | Só sentidos "Synonym of X" | 9 |
| Retirada | Forma flexionada sem tradução própria | 5 |
| Retirada | Maiúscula, pouca evidência | 3 |
| Retirada | Só sentidos ofensivos e pouco comuns | 2 |
| **Mantida** | brief (noun), e.g. (adverb), elitist (noun), mariner (noun), octogenarian (noun) | 5 |

- **Corrigidas: 0.** Quando uma entrada mudava, era por uma regra geral, não por decisão sobre ela.
- **Ids.** Os ids retirados continuam no registo, marcados como retirados. Nenhuma referência aponta para eles: a barreira `ids` verifica isto.
- **Mantidas pela prova, não pelo id.** As cinco mantidas têm prova própria. As outras 1.807 entradas da 0.1.4 passam as regras de qualidade por si. Não medi quantas delas uma seleção feita de raiz, sem o registo, escolheria entre as 5.000.
- **Cobertura.** Muitas retiradas eram uma classe rara de uma palavra comum: `terrible` advérbio, `guilty` nome, `gospel` verbo. A entrada principal (`terrible` adjetivo) nunca esteve na 0.1.4 e não ganhou lugar na seleção de 5.000, por isso estas palavras deixaram de se encontrar. Chegam na fase 2.

## 3. Problemas sistemáticos

- **Pronúncias:**
  - **Limite.** Subiu de 10 para 24, sem duplicados. A interface mostra cada transcrição uma vez, com todos os sotaques.
  - **Lugares sem código.** Esta etapa mostrou que 1.095 entradas apresentavam, como gerais, pronúncias que a fonte atribui a um lugar sem código de região. Agora esse lugar é um rótulo, e as obsoletas saem e ficam registadas.
  - **Formas forte e fraca.** Ficam, com a sua nota («do»: /duː/ strong form).
  - **Origem.** Nenhuma pronúncia está sem proveniência.
- **Pesquisa:**
  - «dont» encontra «don't».
  - «March» dá primeiro o mês e «march» dá primeiro o nome comum.
  - A ordem desempata pela largura da entrada (quantas línguas a traduzem), sem ordens artificiais.
  - Verificado no browser.
  - Limitação: «will» (nome) aparece antes do verbo, e «well» e «back» aparecem primeiro como nomes.
- **Traduções:**
  - Releitura completa das traduções sem apoio noutra página (1.044 linhas) e de todas as traduções das classes fechadas.
  - Ficheiro de correções: 309 correções de tradução (292 retiradas, 99 acrescentadas), 67 de variantes, 1 de sentido, 1 de ligação e 1 de rótulo. Cada correção tem razão, constatação e, quando acrescenta, a página portuguesa que a apoia.
- **Regras novas na extração:**
  - grafia anterior ao acordo trocada pela atual, ou retirada;
  - notas entre editores e marcação wiki retiradas das glosas;
  - expoentes repostos (10⁵⁴);
  - observações da linha do título deixam de ser formas («of who», «(see usage note)»);
  - uma palavra só deixa de ser «idiom».
- **Dados publicados:**
  - Sem posições do Google Books nos ficheiros: `frequency` é sempre `null`, e a barreira `public-data` falha se aparecer uma.
  - Sem CEFR-J nem níveis, e o manifesto só credita o Wiktionary (CC BY-SA 4.0).
  - A seleção continua determinística sem esses campos.

## 4. Entradas sem português (0.2.2)

593 das 5.000 entradas não têm tradução portuguesa: 502 vêm da 0.1.4 e 91 são novas (antes eram 115). As 91 novas dividem-se assim:

| Motivo | Entradas |
| --- | ---: |
| Contrações: a tradução de uma contração é a da forma completa | 61 |
| A fonte não tem nenhuma tradução portuguesa: come, Hindi, least, off, plus, re, short, so, such, there, unlike, upon, Urdu, various, where | 15 |
| A fonte tem tradução, mas não é publicável: errada (all, a few, in case of, insofar as, octillion, sextillion), fora de uso (see, this year), com barras (go away), uma terminação (to) ou sem texto (would, gone, accepted, by, and/or) | 15 |

## 5. Versão de 5.000 entradas

| | 0.2.0 (antes) | 0.2.2 (agora) | Só as novas da 0.2.2 |
| --- | ---: | ---: | ---: |
| Entradas | 5.000 | 5.000 | 3.188 |
| Sentidos | 30.151 | 31.345 | 21.365 |
| Com tradução portuguesa | 4.181 (83,6%) | 4.407 (88,1%) | 3.097 (97,1%) |
| Com tradução marcada pt-PT | 108 | 113 | 78 |
| Traduções portuguesas | | 14.414 | |
| Com pronúncia | 4.158 | 4.273 | 2.856 |
| Com exemplo | 3.572 | 3.723 | 2.509 |

- **Classes de palavra das entradas novas:**

  | Classe | Entradas |
  | --- | ---: |
  | Nomes | 1.421 |
  | Verbos | 583 |
  | Adjetivos | 523 |
  | Advérbios | 181 |
  | Preposições | 129 |
  | Pronomes | 76 |
  | Conjunções | 60 |
  | Outras | 215 |
- **Cobertura lexical,** medida com a lista do Google Books, que é usada só para medir e não é publicada:

  | Palavras mais frequentes | 0.1.4 | 0.2.0 | 0.2.2 |
  | --- | ---: | ---: | ---: |
  | 1.000 | 24,6% | 94,8% | 93,6% |
  | 5.000 | 19,7% | 63,7% | 66,8% |
  | 10.000 | 15,6% | 42,7% | 44,5% |

  A descida nas 1.000 vem de letras, numerais romanos e palavras estrangeiras retiradas («s», «ii», «der») e das classes raras da §2.
- **Erros nas revisões:**

  | Revisão | Graves | Menores | Brasileiras | Em falta |
  | --- | ---: | ---: | ---: | ---: |
  | 01, sobre a 0.2.0 | 7 | 24 | 14 | 8 |
  | 02, sobre a 0.2.1 | 7 | 20 | 9 | 0 |

  Os 14 graves estão corrigidos na 0.2.2. **A 0.2.2 não tem revisão própria.**

### Verificações automáticas da 0.2.2

| Verificação | Resultado |
| --- | --- |
| `check-dictionary` (15 barreiras, contra a 0.1.4, com a segunda build) | 15/15; as duas builds são idênticas (sha256 do conteúdo `3c0fcb6a…200a54`) |
| `validate-dictionary` | Ficheiros coerentes com os contratos |
| `audit-dictionary` | 17 entradas com um problema (0,3%), 19 com uma constatação de variedade |
| Seleção repetida | Igual à da 0.2.1: as mesmas 5.000 entradas |
| Testes Python | 295 passam |
| `npm run typecheck` | Sem erros |
| `npm test` | 599 + 389 + 299 passam |
| `npm run build` | Sem erros |
| Browser, porta 3002, 1280 e 375 px | Pesquisa («dont», «March», «march», «do»), entrada com 14 pronúncias, `do` com rótulos, direção PT→EN («carrinha»), cache IndexedDB da 0.2.2, sem transbordo a 375 px, sem erros na consola além de um 401 provocado por mim |

## 6. Barreira do §6 e expansão para 10.000

| Critério | Estado |
| --- | --- |
| Todos os testes automáticos passam | Sim |
| Sem problemas de integridade | Sim |
| Sem violações de proveniência ou licença conhecidas | Sim |
| Revisão de 150 com no máximo 4 graves | **Não: 7 na revisão oficial da 0.2.1** |
| Graves da primeira revisão resolvidos ou justificados | Sim |
| Problemas sistemáticos de pesquisa e apresentação corrigidos | Sim; as pronúncias foram corrigidas nesta etapa |

**A expansão para 10.000 entradas não foi feita.** Não há `config/dictionary-phase-2.json` nem build 0.3.0.

Para avançar falta:
1. Rever 150 entradas novas da 0.2.2, com um sal novo e sem as amostras já lidas.
2. Se passar, confirmar numa segunda amostra, porque as três amostras deram 2, 1 e 7 graves.
3. Ler sentido a sentido as traduções dos nomes, verbos e adjetivos com muitos sentidos. Os erros que sobram são traduções com página portuguesa, mas de outro sentido.

## 7. Limitações conhecidas

- **Variantes brasileiras.** Continuam traduções brasileiras não marcadas que a fonte não identifica (9 na revisão 02). Só saem com evidência na página portuguesa.
- **Restos da fonte.** O sinónimo «Sorted by number of Google hits» (`thing`) e um exemplo com URL do Google Books. Não são posições de frequência, mas são restos da fonte por limpar.
- **Rótulos de pronúncia.** Seguem a fonte: «Southern, Standard» em vez de «Standard Southern British».
- **Relatório pedido que não existe.** O relatório `dictionary-expansion-report-01.md` mencionado no pedido não existe. O relatório da fase 1 é `dictionary-expansion-phase-1.md`.
