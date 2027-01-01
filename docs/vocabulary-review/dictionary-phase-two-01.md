# Revisão de traduções da expansão para 10.000 entradas

A primeira seleção falhou em dois dos 15 controlos. A segunda passou os 15, com 55.541 sentidos. A triagem por IA incidiu sobre as traduções de 150 entradas novas. Não certifica todas as aceções, pronúncias ou exemplos. O limiar definido para repetir a amostra é mais de quatro entradas com erros graves.

## Método

A primeira leitura foi feita sobre a seleção preliminar com o mesmo identificador de amostragem. O sorteio congelado após os controlos da segunda seleção produziu exatamente os mesmos 150 registos, incluindo o conteúdo. Os identificadores estão em `content/dictionary-reviews/dictionary-phase-two-01.json` e as observações individuais no TSV desta revisão. O teste de regressão verifica as quotas, a ordem e a exclusão das entradas já publicadas.

As listas fechadas de contrações e nomes próprios já estavam publicadas. Em `PHASE_TWO_GROUPS`, a amostra cobre 25 entradas avançadas, 10 compostos, 10 entradas com maiúscula, 20 verbos frásicos, 15 expressões, 10 entradas com várias pronúncias, 10 regionais, 10 com muitos sentidos, 10 homónimos, 15 com traduções ambíguas e 15 gerais. Cada ID é usado uma só vez.

## Resultados antes das correções

Quatro entradas com erros de sentido em 150. A contagem é por entrada, mesmo quando há vários termos inadequados na mesma entrada. As correções preservam as outras aceções.

| N.º | Entrada | Decisão |
| --- | --- | --- |
| 55 | bring forth | Preservar «conceber» no sentido de criar. Retirá-lo do sentido de dar à luz, juntamente com «procriar». |
| 121 | wit | Manter os substantivos abstratos «intelecto» e «humor». |
| 130 | ass | Remover designações anatómicas do grupo relativo ao ato sexual. |
| 141 | musical | Retirar «musicista» como tradução do adjetivo referente à aptidão. |

Doze entradas não tinham tradução, dez delas verbos frásicos. A página portuguesa de «delatar» permite associar o termo ao primeiro sentido de *tell on*. Mantemos as lacunas restantes quando falta evidência direta. Rever posteriormente as interjeições regionais e procurar uma alternativa portuguesa corrente para *with a grain of salt*.

## Outros controlos

Os quatro alvos prioritários ficam fora da contagem da amostra. A fonte portuguesa documenta «encobrir» para o sentido de ocultar e «subtileza» como grafia europeia. Não generalizar «encobrir» a todas as aceções de *gloss over*. A pesquisa inversa só oferece traduções efetivamente indexadas.

O relatório assinalou variantes com entrada própria e definições com etiquetas distintas. Conservam-se as distinções. A triagem de variedade removeu grafias e usos brasileiros, incluindo «ônibus» em *coach*. A heurística de acentuação também assinala grafias válidas, como «estômago» e «fêmea». Mantêm-se os casos em que a fonte distingue uma tradução de Portugal da mesma forma sem marca regional.

## Resultado após correções

Duas gerações idênticas a partir da fonte verificada passaram os 15 controlos, incluindo a comparação com a versão 0.2.6. A versão 0.3.0 inclui 8.822 entradas com tradução e 1.178 sem tradução. Há 469 entradas C1 e 346 C2, com nove em ambos os níveis. A auditoria mantém 19 entradas assinaladas por variantes, definições com etiquetas distintas ou remissões como «See about to». Há também 23 entradas com alertas regionais. São indicadores de revisão, não uma estimativa de erros.

Para reproduzir a seleção, usar o registo de IDs anterior à publicação da 0.3.0 com o procedimento descrito em `tools/vocabulary-data/README.md`. A seleção guardada em `content/dictionary-selection-phase-2.json` é exclusiva das ferramentas.
