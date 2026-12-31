# Revisão de traduções 04 A e B

Amostragem da 0.2.5 antes de aplicar correções. Registo em `content/dictionary-reviews/dictionary-expansion-pair-04.json` e resultados por ID no TSV deste relatório. Triagem por IA. Não constitui certificação linguística nem verificação exaustiva das definições, exemplos ou pronúncias.

## Universo e decisão de amostragem

Excluímos os IDs introduzidos na 0.1.0, os registos históricos disponíveis e os IDs da amostra 03. As reconstruções históricas em legacy.json são aproximadas, como documentado na revisão 03. Restaram 2.438 entradas candidatas. Os totais abaixo são anteriores à distribuição e podem sobrepor-se.

| Grupo | Disponíveis | Por amostra |
| --- | ---: | ---: |
| Contrações | 11 | 5 |
| Nomes próprios | 168 | 15 |
| Phrasal verbs | 48 | 20 |
| Muitos sentidos | 58 | 15 |
| Traduções ambíguas | 88 | 20 |
| Homónimos | 228 | 15 |
| Pronúncias | 463 | 10 |
| Regionais | 0 | 0 |
| Expressões | 0 | 0 |
| Polissemia adicional | Subconjunto restante | 25 |
| Geral | Subconjunto restante | 25 |

A ordem de atribuição dá prioridade aos grupos mais pequenos ou de risco elevado. O grupo adicional exige nome, verbo ou adjetivo com cinco ou mais sentidos e duas ou mais ocorrências de traduções. Um único sorteio por grupo com o dobro da quota distribuiu as posições ímpares por A e as pares por B. São amostras disjuntas, sem reposição. O teste de regressão confirma os 300 IDs, a exclusão dos IDs conhecidos e a correspondência com o TSV.

## Leitura e limites

A triagem das traduções sinalizou dois problemas de sentido em cada lote. Em A, *there* expletivo surgiu como «aí» e *prayer* como «missa» para uma reunião de oração. Em B, *post* indicava uma zona do campo de basquetebol e *justice* foi confundido com o cargo de presidente do tribunal. Outras questões de variedade e precisão estão assinaladas no TSV. Um travessão significa apenas que não houve apontamento nesta triagem.

O resultado deste protocolo adaptado justifica preparar uma seleção candidata. Não demonstra o cumprimento da revisão original de dez grupos e não aprova a publicação de 10.000 entradas. A próxima expansão mantém os grupos originais para as entradas novas, os 15 controlos automáticos e o limite de quatro erros graves por amostra de 150.

## Alterações na 0.2.6

O pacote foi atualizado sobre a 0.2.5, com as mesmas alterações no ficheiro de correções da extração. O índice português foi regenerado. As entradas portuguesas do dump fixado confirmaram «juiz», «sustento», «desenho», «bloco» e «começar». A palavra «bloco» identifica um conjunto de folhas unidas, como em *block of paper*. A última tradução reforça o sentido de iniciar uma atividade em *set out*, pendente da revisão 03. Mantivemos «resguardar» para *look* no sentido de estar virado para um lado e «fino» para *Finnish* porque as respetivas páginas portuguesas registam esses sentidos.
