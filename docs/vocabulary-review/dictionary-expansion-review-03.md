# Revisão exploratória 03 do dicionário 0.2.4

**A expansão continua bloqueada.** A revisão assistida por IA examinou as associações de tradução de 150 entradas. Não é uma avaliação humana nem uma aprovação das pronúncias ou de cada definição. O TSV identifica todas as entradas por ordem e as sete remoções da 0.2.5. Uma linha sem remoção não certifica a entrada.

## Amostragem

A versão de referência é a do commit 8910ddb. Excluímos os 2.018 IDs originalmente introduzidos na 0.1.0, os 150 IDs documentados na revisão 01 e as amostras reconstruídas por ordem com os sais practice-a, practice-b e dictionary-expansion-review-02. Cada sorteio exclui os anteriores. Usámos o léxico 0.2.4 para a reconstrução porque os rascunhos originais não estavam disponíveis. Das 34 posições documentadas na revisão 02, 33 coincidiram. Na posição 35 saiu *sure* em vez de *situation*. Ambos ficaram fora da nova amostra. Não há garantia de que todos os outros IDs históricos tenham sido recuperados.

O sal dictionary-expansion-review-03 foi aplicado antes das correções. Só restavam 13 candidatas no grupo regional e 10 no de expressões. Os sete lugares em falta passaram para traduções ambíguas, num total de 27. Mantivemos os restantes grupos. Este desvio impede comparar o resultado diretamente com o limite de quatro erros graves da amostra original.

## Correções

| Entrada | Associação retirada | Motivo |
| --- | --- | --- |
| understand | compreender | A glosa em causa indica uma crença. A tradução continua disponível no sentido de compreender. |
| set out | dispor | Para começar uma atividade seria necessária outra construção, como «dispor-se a». |
| catch a cold | gripar | A tradução confundia uma constipação com uma gripe. |
| heavy | sério | O sentido descreve intensidade ou frequência, como em *heavy smoker*. |
| board | rebatida | No basquetebol, *a rebound* designa um ressalto. |
| block | resma | As folhas desta definição estão unidas numa extremidade. |
| framework | infraestrutura | O sentido em causa é uma estrutura conceptual. |

O pacote 0.2.5 foi gerado a partir dos ficheiros publicados, com remoções limitadas à definição ou glosa indicada, reconstrução do índice português e atualização das versões e somas de verificação. As mesmas remoções constam de dictionary-corrections.json para a próxima extração. O dump original não estava disponível para repetir a extração completa. Não foram acrescentadas traduções sem evidência do dump.

## Próxima revisão

Usar a função freeze_review de dictionary_review.py com a pasta content/dictionary-reviews, passando os IDs da versão de referência em published. O ficheiro legacy.json distingue as reconstruções dos IDs documentados. A função guarda os IDs antes da leitura, recusa a reutilização do sal e falha se faltar algum grupo. Para uma decisão formal é necessário recuperar as listas históricas ou definir um novo protocolo de amostragem para os grupos esgotados e validá-lo numa segunda amostra independente.
