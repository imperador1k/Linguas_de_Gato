# Dictionary: revisão de 150 entradas novas (fase 1)

Build: **0.2.0, de desenvolvimento** (`expansion-01`), não publicada. Nenhuma destas entradas pertence às 2.018 da versão 0.1.4.

**Estado: à espera das decisões do proprietário.** A leitura foi feita pelo Claude, não por um linguista nem por um falante nativo. As classificações e as propostas têm de ser confirmadas. Nenhuma proposta desta lista foi aplicada à build.

## Resultado

**7 erros graves em 150; o limite definido na etapa 11 era 4.** Esta porta de qualidade não passa. Com 7 em 150, a taxa numa mistura de entradas como esta estará provavelmente entre 2% e 9%.

| Classificação | Significado | Entradas |
| --- | --- | ---: |
| Erro grave | Tradução errada, classe gramatical errada ou entrada que não devia existir assim | 7 |
| Erro menor | Variante, rótulo, glosa ou tradução imprecisa; o essencial está certo | 24 |
| Variante brasileira não marcada | A entrada tem uma tradução brasileira que a fonte não identifica | 14 |
| Informação em falta | Falta uma tradução importante | 8 |
| Sem problema detetado | Lida, sem problema detetado | 97 |

Cada entrada conta uma vez, pelo problema mais importante.

| Grupo | Entradas | Graves | Menores | Brasileiras | Em falta | Sem problema |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Contrações | 10 | 0 | 2 | 0 | 0 | 8 |
| Nomes próprios | 15 | 0 | 4 | 0 | 0 | 11 |
| Pronúncias | 10 | 0 | 1 | 1 | 2 | 6 |
| Variantes regionais | 15 | 0 | 4 | 2 | 0 | 9 |
| Phrasal verbs | 20 | 0 | 2 | 2 | 2 | 14 |
| Expressões | 15 | 0 | 3 | 2 | 0 | 10 |
| Homónimos | 15 | 3 | 1 | 0 | 2 | 9 |
| Muitos sentidos | 15 | 0 | 2 | 4 | 1 | 8 |
| Traduções ambíguas | 20 | 2 | 3 | 3 | 0 | 12 |
| Geral | 15 | 2 | 2 | 0 | 1 | 10 |

## Como foi escolhida a amostra

- Dez grupos fixos, um para cada risco principal e um geral. Dentro de cada grupo, a ordem vem de um hash do id, por isso ninguém escolheu as entradas e a mesma build dá sempre a mesma amostra (`dictionary_review.py`).
- A amostra dá mais peso às entradas difíceis. A taxa de erro no conjunto das entradas novas pode ser mais baixa.
- Li primeiro esta mesma amostra numa build de rascunho. Os defeitos que uma regra resolve foram corrigidos para todas as entradas antes da build final: «its» como variante de «it's», marcas de género no meio do texto («rede fna»), sentidos comuns em nomes de países e um Estado extinto em «Benin». Os números acima são da build final.

## Decisões

Só as entradas com uma nota. A coluna «Decisão» é para o proprietário: aceitar, rejeitar ou alterar a proposta.

| # | Entrada | Classificação | Proposta | Decisão |
| --- | --- | --- | --- | --- |
| 7 | doesn't (verb) | Erro menor | Retirar as duas variantes. | |
| 9 | it's (abbreviation) | Erro menor | Retirar as três variantes. | |
| 14 | Portuguese (noun) | Erro menor | Retirar as três variantes. | |
| 17 | Chinese (noun) | Erro menor | Limpar a glosa. | |
| 18 | Guyana (noun) | Erro menor | Retirar as variantes, exceto «Guiana». | |
| 20 | Benin (noun) | Erro menor | Aceitar por agora; ver o problema das subdefinições. | |
| 27 | one (numeral) | Informação em falta | Acrescentar «uma». | |
| 30 | only (adverb) | Informação em falta | Acrescentar «só». | |
| 33 | offer (verb) | Erro menor | Retirar a variante. | |
| 35 | really (interjection) | Variante brasileira não marcada | Trocar por «a sério?» e retirar as variantes. | |
| 37 | old (adjective) | Erro menor | Retirar as variantes dialetais. | |
| 38 | opposite (noun) | Erro menor | Retirar a variante. | |
| 43 | nonillion (numeral) | Erro menor | Corrigir a glosa; ponderar a retirada antes da publicação. | |
| 47 | I love you (phrase) | Variante brasileira não marcada | Retirar «amo você» e «gosto de você». | |
| 49 | section (noun) | Variante brasileira não marcada | Trocar «seção» por «secção». | |
| 50 | child (noun) | Erro menor | Retirar a variante. | |
| 51 | stand up (verb) | Erro menor | Trocar por «levantar-se» e acrescentar «pôr-se de pé». | |
| 56 | have to (verb) | Informação em falta | Acrescentar «ter de»; retirar «haver de». | |
| 57 | take off (verb) | Variante brasileira não marcada | Retirar «deslanchar». | |
| 63 | eat away (verb) | Erro menor | Trocar por «corroer» e «desgastar». | |
| 67 | set off (verb) | Informação em falta | Acrescentar «partir» e «desencadear». | |
| 68 | take back (verb) | Variante brasileira não marcada | Retirar «pegar de volta»; ver o problema das subdefinições. | |
| 71 | good afternoon (phrase) | Erro menor | Retirar o rótulo. | |
| 72 | in spite of (preposition) | Erro menor | Retirar a variante. | |
| 74 | God forbid (interjection) | Erro menor | Retirar «Deus me perdoe». | |
| 79 | how old are you (phrase) | Variante brasileira não marcada | Acrescentar «quantos anos tens?» e retirar a forma com «você». | |
| 80 | as soon as (conjunction) | Variante brasileira não marcada | Retirar «tão logo». | |
| 88 | up (preposition) | Erro grave | Trocar por «por … acima». | |
| 89 | whole (adverb) | Erro grave | Trocar por «completamente» e «inteiramente». | |
| 92 | up (adverb) | Erro grave | Retirar os dois verbos; acrescentar «para cima». | |
| 93 | iron (noun) | Informação em falta | Acrescentar «ferro de engomar». | |
| 98 | come (preposition) | Informação em falta | Acrescentar «quando chegar». | |
| 99 | see (interjection) | Erro menor | Trocar por «é que» ou «sabes». | |
| 102 | house (noun) | Erro menor | Retirar ambos. | |
| 103 | web (noun) | Informação em falta | Acrescentar «teia» e «rede». | |
| 104 | hand (noun) | Erro menor | Trocar por «lado» e «trabalhador». | |
| 105 | base (noun) | Variante brasileira não marcada | Retirar ou trocar por «coito». | |
| 112 | straight (adjective) | Variante brasileira não marcada | Retirar as duas. | |
| 113 | square (noun) | Variante brasileira não marcada | Trocar por «cardinal». | |
| 115 | bad (adjective) | Variante brasileira não marcada | Trocar por «avariado». | |
| 119 | key (noun) | Erro grave | Trocar por «tom» e «tonalidade». | |
| 120 | drop (noun) | Variante brasileira não marcada | Trocar por «rebuçado». | |
| 125 | jack (noun) | Variante brasileira não marcada | Retirar; manter «jack». | |
| 126 | whom (pronoun) | Erro grave | Deixar só «quem»; retirar a forma. | |
| 128 | party (noun) | Variante brasileira não marcada | Retirar. | |
| 131 | be (verb) | Erro menor | Retirar a ligação e a variante. | |
| 133 | medium (noun) | Erro menor | Trocar por «meio». | |
| 135 | little (adjective) | Erro menor | Retirar as variantes, exceto «li'l». | |
| 136 | both (determiner) | Erro menor | Retirar a variante. | |
| 137 | long (verb) | Erro menor | Retirar a variante; a ordem dos sentidos fica para outra etapa. | |
| 139 | fewer (determiner) | Erro grave | Retirar a entrada e deixar «fewer» como forma de «few». | |
| 145 | input (verb) | Erro grave | Trocar por «introduzir» e «inserir». | |
| 148 | Vietnam (noun) | Informação em falta | Acrescentar «Vietname». | |

# Contrações

## 1. here's

| Campo | Conteúdo |
| --- | --- |
| ID | `en:here-s:abbreviation` |
| English | here's |
| POS | abbreviation |
| Português, por glosa | — |
| Definições | s1. Contraction of here + is. [contraction]<br>s2. Contraction of here + are. [contraction, nonstandard] |
| Exemplos | — |
| Pronúncia | /hɪɹz/ US · /hɪə(ɹ)z/ UK |
| Ver também | `en:be:verb` · `en:here:adverb` |
| Notas | **Sem problema detetado.** |

## 2. you'd

| Campo | Conteúdo |
| --- | --- |
| ID | `en:you-d:abbreviation` |
| English | you'd |
| POS | abbreviation |
| Português, por glosa | — |
| Definições | s1. Contraction of you + had. [contraction, informal]<br>s2. Contraction of you + would. [contraction, informal] |
| Exemplos | — |
| Pronúncia | /jʊd/ · /jəd/ · /jɪd/ |
| Ver também | `en:have:verb` · `en:would:verb` · `en:you:pronoun` |
| Notas | **Sem problema detetado.** |

## 3. she'd

| Campo | Conteúdo |
| --- | --- |
| ID | `en:she-d:abbreviation` |
| English | she'd |
| POS | abbreviation |
| Português, por glosa | — |
| Definições | s1. Contraction of she + had. [contraction]<br>s2. Contraction of she + would. [contraction] |
| Exemplos | — |
| Pronúncia | /ʃiːd/ |
| Ver também | `en:have:verb` · `en:she:pronoun` · `en:would:verb` |
| Notas | **Sem problema detetado.** |

## 4. should've

| Campo | Conteúdo |
| --- | --- |
| ID | `en:should-ve:abbreviation` |
| English | should've |
| POS | abbreviation |
| Português, por glosa | — |
| Definições | s1. Contraction of should + have. [contraction] |
| Exemplos | He should've arrived earlier. |
| Pronúncia | /ˈʃʊdəv/ · /ˈʃɵdəv/ UK · /ˈʃʉdəv/ |
| Ver também | `en:have:verb` · `en:should:verb` |
| Notas | **Sem problema detetado.** |

## 5. hasn't

| Campo | Conteúdo |
| --- | --- |
| ID | `en:hasn-t:verb` |
| English | hasn't |
| POS | verb |
| Português, por glosa | — |
| Definições | s1. Has not: negative form of the auxiliary has [contraction] |
| Exemplos | She hasn't got toothache any longer. |
| Pronúncia | /ˈhæz.n̩t/ |
| Ver também | `en:have:verb` · `en:not:adverb` |
| Notas | **Sem problema detetado.** |

## 6. wouldn't

| Campo | Conteúdo |
| --- | --- |
| ID | `en:wouldn-t:verb` |
| English | wouldn't |
| POS | verb |
| Português, por glosa | — |
| Definições | s1. would not (negative auxiliary) [contraction] |
| Exemplos | Wouldn't you often have supper on the terrace on Sundays? |
| Pronúncia | /ˈwʊdn̩t/ · /ˈwʊnt/ |
| Ver também | `en:not:adverb` · `en:would:verb` |
| Notas | **Sem problema detetado.** |

## 7. doesn't

| Campo | Conteúdo |
| --- | --- |
| ID | `en:doesn-t:verb` |
| English | doesn't |
| POS | verb |
| Português, por glosa | — |
| Definições | s1. Does not (negative auxiliary) [contraction] |
| Exemplos | — |
| Pronúncia | /ˈdʌz.ənt/ UK · /ˈdʌn(t)/ UK · /ˈdʌz.ənt/ US |
| Variantes | does n't · do's n't |
| Ver também | `en:do:verb` · `en:not:adverb` |
| Notas | **Erro menor:** As variantes «does n't» e «do's n't» são grafias antigas que a fonte não marca como tal. Proposta: Retirar as duas variantes. |

## 8. I'd

| Campo | Conteúdo |
| --- | --- |
| ID | `en:i-d:abbreviation` |
| English | I'd |
| POS | abbreviation |
| Português, por glosa | — |
| Definições | s1. Contraction of I + had. [contraction]<br>s2. Contraction of I + would or I + should. [contraction] |
| Exemplos | I'd already been there, but I wanted to go again.<br>I'd like to go to Armenia one day, but am worried about the weather. |
| Pronúncia | /aɪd/ · /aːd/ |
| Ver também | `en:have:verb` · `en:i:pronoun` · `en:would:verb` |
| Notas | **Sem problema detetado.** |

## 9. it's

| Campo | Conteúdo |
| --- | --- |
| ID | `en:it-s:abbreviation` |
| English | it's |
| POS | abbreviation |
| Português, por glosa | — |
| Definições | s1. Contraction of it + is. [contraction]<br>s2. Contraction of it + has. [contraction] |
| Exemplos | it’s too expensive; it’s coming right for us!; it's a free country<br>It’s been a long time since I’ve had cheesecake. |
| Pronúncia | /ɪts/ |
| Variantes | i's · it'sa · 't's |
| Ver também | `en:be:verb` · `en:have:verb` · `en:it:pronoun` |
| Notas | **Erro menor:** As variantes «i's», «it'sa» e «'t's» não são grafias correntes. («its», que também vinha da fonte, já foi retirada por regra.) Proposta: Retirar as três variantes. |

## 10. couldn't

| Campo | Conteúdo |
| --- | --- |
| ID | `en:couldn-t:verb` |
| English | couldn't |
| POS | verb |
| Português, por glosa | — |
| Definições | s1. Could not (negative auxiliary). [contraction] |
| Exemplos | You couldn’t lend me a lighter, could you?<br>‘Would you like another drink?’ ‘No thanks, I couldn’t.’ |
| Pronúncia | /ˈkʊd.n̩t/ |
| Ver também | `en:can:verb` · `en:not:adverb` |
| Notas | **Sem problema detetado.** |

# Nomes próprios

## 11. Seychelles

| Campo | Conteúdo |
| --- | --- |
| ID | `en:seychelles:noun` |
| English | Seychelles |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. An archipelago and country in East Africa, in the Indian Ocean. Official name: Republic of Seychelles. [proper noun] → **Seicheles** |
| Exemplos | — |
| Pronúncia | /seɪˈʃɛlz/ · /seɪˈʃɛl/ · /ˈseɪʃɛlz/ |
| Notas | **Sem problema detetado.** |

## 12. Scotland

| Campo | Conteúdo |
| --- | --- |
| ID | `en:scotland:noun` |
| English | Scotland |
| POS | noun |
| Português, por glosa | constituent country of the United Kingdom to the north of England: **Escócia** |
| Definições | s1. A constituent country of the United Kingdom, located in northwest Europe to the north of England. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˈskɔt.lənd/ · /ˈskɒt.lənd/ UK · /ˈskɑt.lənd/ US |
| Notas | **Sem problema detetado.** |

## 13. Hungary

| Campo | Conteúdo |
| --- | --- |
| ID | `en:hungary:noun` |
| English | Hungary |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in Central Europe. Capital and largest city: Budapest. [proper noun] → **Hungria** |
| Exemplos | — |
| Pronúncia | /ˈhʌŋɡ(ə)ɹi/ · /ˈhʊŋɡ(ə)ɹi/ · /ˈhʌŋɡ(ə)ɾe/ |
| Notas | **Sem problema detetado.** |

## 14. Portuguese

| Campo | Conteúdo |
| --- | --- |
| ID | `en:portuguese:noun` |
| English | Portuguese |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A Romance language originating in Portugal, and now the official language of Portugal, Angola, Mozambique, São Tomé and Príncipe, Guiné Bissau (Guinea-Bissau), Cape Verde, East Timor, and Brazil. [proper noun] → **português**<br>s2. A person native to, or living in, Portugal. [in-plural] → **português · portuguesa · luso · lusitano** |
| Exemplos | — |
| Pronúncia | /ˌpɔː.t͡ʃəˈɡiːz/ UK · /ˌpoɹ.t͡ʃəˈɡiz/ · /ˈpoɹ.t͡ʃəˌɡiz/ |
| Variantes | Portugueese · Portugueze · Portugese |
| Notas | **Erro menor:** «Portugese» e «Portugueese» são erros ortográficos e «Portugueze» é antiga; a fonte lista-as como alternativas sem marca. Proposta: Retirar as três variantes. |

## 15. Greece

| Campo | Conteúdo |
| --- | --- |
| ID | `en:greece:noun` |
| English | Greece |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in Southeastern Europe. Official name: Hellenic Republic. Capital and largest city: Athens. [proper noun] → **Grécia** |
| Exemplos | — |
| Pronúncia | /ɡɹiːs/ |
| Notas | **Sem problema detetado.** |

## 16. Uruguay

| Campo | Conteúdo |
| --- | --- |
| ID | `en:uruguay:noun` |
| English | Uruguay |
| POS | noun |
| Português, por glosa | country: **Uruguai** |
| Definições | s1. A country in South America. Official name: Oriental Republic of Uruguay. Capital and largest city: Montevideo. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˈjʊəɹəɡwaɪ/ UK · /ˈʊɹəɡweɪ/ UK · /ˈjʊɹəɡwaɪ/ US |
| Notas | **Sem problema detetado.** |

## 17. Chinese

| Campo | Conteúdo |
| --- | --- |
| ID | `en:chinese:noun` |
| English | Chinese |
| POS | noun |
| Português, por glosa | the standard language of China: **chinês**<br>person from China or of Chinese descent: **chinês · chinesa**<br>the people of China (to be merged into the translations table above, or reconstituted as a new translations ta: **os chineses**<br>Chinese food: **comida chinesa** |
| Definições | s1. The Standard Chinese language, written in Chinese characters and spoken and spelled using Standard Mandarin pronunciation. [uncountable, proper noun]<br>s2. A native, inhabitant, or citizen of China, particularly of the People's Republic of China. [countable, in-plural]<br>s3. A member of the Han Chinese ethnic group, whether in China or overseas. [countable, in-plural] |
| Exemplos | 你好 is read “Nǐ hǎo” and means “Hello” in Chinese.<br>The Chinese have an incredible history. |
| Pronúncia | /t͡ʃaɪˈniːz/ UK · /ˈt͡ʃaɪniːz/ UK · /ˌt͡ʃaɪˈniz/ US |
| Notas | **Erro menor:** Uma glosa traz uma nota interna do Wiktionary: «to be merged into the translations table above…». Proposta: Limpar a glosa. |

## 18. Guyana

| Campo | Conteúdo |
| --- | --- |
| ID | `en:guyana:noun` |
| English | Guyana |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in South America. Official name: Co-operative Republic of Guyana. Capital and largest city: Georgetown. [proper noun] → **Guiana** |
| Exemplos | — |
| Pronúncia | /ɡaɪˈɑː.nə/ · /ɡaɪˈæn.ə/ |
| Variantes | Gayana · Goyana · Guayana · Guiana |
| Notas | **Erro menor:** «Gayana», «Goyana» e «Guayana» são grafias sem uso corrente. Proposta: Retirar as variantes, exceto «Guiana». |

## 19. Spanish

| Campo | Conteúdo |
| --- | --- |
| ID | `en:spanish:noun` |
| English | Spanish |
| POS | noun |
| Português, por glosa | Romance language of Spain and the Americas: **espanhol · castelhano**<br>people of Spain, collectively: **espanhóis** |
| Definições | s1. A Romance language primarily spoken in Spain and in the Americas. [uncountable, proper noun]<br>s2. The people of Spain, collectively; Spaniards. [collective, countable, in-plural, uncountable]<br>s3. Spanish cuisine; traditional Spanish food. [uncountable]<br>s4. People of Hispanic origin; one whose first language is Spanish. [US, collective, countable, in-plural, informal, nonstandard, uncountable]<br>(mais 3) |
| Exemplos | — |
| Pronúncia | /ˈspænɪʃ/ |
| Notas | **Sem problema detetado.** |

## 20. Benin

| Campo | Conteúdo |
| --- | --- |
| ID | `en:benin:noun` |
| English | Benin |
| POS | noun |
| Português, por glosa | country: **Benim** |
| Definições | s1. Republic of Benin, since 1990 [proper noun] |
| Exemplos | — |
| Pronúncia | /bɪˈniːn/ UK · /bɛˈniːn/ UK · /bəˈnin/ US |
| Notas | **Erro menor:** A definição «Republic of Benin, since 1990» não diz que é um país da África Ocidental. Na fonte, isso está na definição superior, que o formato não guarda. Proposta: Aceitar por agora; ver o problema das subdefinições. |

## 21. March

| Campo | Conteúdo |
| --- | --- |
| ID | `en:march:noun:2` |
| English | March |
| POS | noun |
| Português, por glosa | third month of the Gregorian calendar: **março** |
| Definições | s1. The third month of the Gregorian calendar, following February and preceding April, containing the northward equinox. [uncountable, usually, proper noun] |
| Exemplos | — |
| Pronúncia | /mɑːtʃ/ UK · /mɑɹt͡ʃ/ US · /mɐːtʃ/ |
| Notas | **Sem problema detetado.** |

## 22. Latvia

| Campo | Conteúdo |
| --- | --- |
| ID | `en:latvia:noun` |
| English | Latvia |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in northeastern Europe. Official name: Republic of Latvia. Capital: Riga. [proper noun] → **Letónia** |
| Exemplos | — |
| Pronúncia | /ˈlætvi.ə/ UK · /ˈlatvɪjə/ UK · /ˈlætvi.ə/ US |
| Notas | **Sem problema detetado.** |

## 23. Austria

| Campo | Conteúdo |
| --- | --- |
| ID | `en:austria:noun` |
| English | Austria |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in Central Europe. Official name: Republic of Austria. Capital and largest city: Vienna. [proper noun] → **Áustria** |
| Exemplos | — |
| Pronúncia | /ˈɒstɹiə/ · /ˈɔːstɹiə/ · /ˈɒstɹi.ə/ UK |
| Notas | **Sem problema detetado.** |

## 24. Switzerland

| Campo | Conteúdo |
| --- | --- |
| ID | `en:switzerland:noun` |
| English | Switzerland |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in Western Europe and Central Europe. Official name: Swiss Confederation. Capital: Bern (de facto). [proper noun] → **Suíça** |
| Exemplos | Much of Switzerland is located in the Alps. |
| Pronúncia | /ˈswɪtsələnd/ UK · /ˈswɪtsɚlənd/ US · /ˈsʋɪzə(ɾ)ˌlaɳɖ/ |
| Notas | **Sem problema detetado.** |

## 25. Myanmar

| Campo | Conteúdo |
| --- | --- |
| ID | `en:myanmar:noun` |
| English | Myanmar |
| POS | noun |
| Português, por glosa | Southeast Asian country: **Mianmar · Birmânia** |
| Definições | s1. A country in Southeast Asia. Official name: Republic of the Union of Myanmar. Capital: Naypyidaw. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˈmjɑnˌmɑɹ/ US · /ˌmjɑnˈmɑɹ/ US · /ˈmjænˌmɑɹ/ US |
| Notas | **Sem problema detetado.** |

# Pronúncias

## 26. annual

| Campo | Conteúdo |
| --- | --- |
| ID | `en:annual:adjective` |
| English | annual |
| POS | adjective |
| Português, por glosa | happening once a year: **anual · ânuo** |
| Definições | s1. Happening once every year. [not-comparable]<br>s2. Of, for, or relating to a whole year, often as a recurring cycle; determined or reckoned by the year; accumulating in the course of a year; performed, executed, or completed over the course of a year. See also circannual [not-comparable]<br>s3. Having a life cycle that is completed in only one growing season, e.g., beans, corn, marigold. See Annual plant in Wikipedia. Compare biennial, perennial. [not-comparable, of a plant]<br>s4. Living or lasting just one season or year, as certain insects or insect colonies. [not-comparable] |
| Exemplos | an annual general meeting; an annual publication<br>an annual salary; average annual profits; the annual course of the sun |
| Pronúncia | /ˈæn.ju.əl/ UK · /ˈæn.jəl/ UK · /ˈæn.ju.əl/ · /ˈæn.jəl/ · /ˈanwəl/ · /ˈan(j)ʊwəl/ |
| Notas | **Sem problema detetado.** |

## 27. one

| Campo | Conteúdo |
| --- | --- |
| ID | `en:one:numeral` |
| English | one |
| POS | numeral |
| Português, por glosa | cardinal number 1: **um** |
| Definições | s1. The number represented by the Arabic numeral 1; the numerical value equal to that cardinal number.<br>s2. The first positive number in the set of natural numbers.<br>s3. The cardinality of the smallest nonempty set.<br>s4. The ordinality of an element which has no predecessor, usually called first or number one. |
| Exemplos | In some religions, there is more than one god.<br>In many cultures, a baby turns one year old a year after its birth. |
| Pronúncia | /wʌn/ · /wɒn/ UK · /wɐn/ AU · /oʊn/ · /ɔːn/ · /uːn/ |
| Ver também | `en:anyone:pronoun` |
| Notas | **Informação em falta:** Só tem «um»; falta o feminino «uma». Proposta: Acrescentar «uma». |

## 28. purchase

| Campo | Conteúdo |
| --- | --- |
| ID | `en:purchase:verb` |
| English | purchase |
| POS | verb |
| Português, por glosa | to obtain by paying money or its equivalent; to buy for a price: **comprar** |
| Definições | s1. To buy, obtain by payment of a price in money or its equivalent.<br>s2. To pursue and obtain; to acquire by seeking; to gain, obtain, or acquire.<br>s3. To obtain by any outlay, as of labor, danger, or sacrifice, etc.<br>s4. To expiate by a fine or forfeit.<br>(mais 3) |
| Exemplos | to purchase land, to purchase a house<br>to purchase favor with flattery |
| Pronúncia | /ˈpɜːtʃɪs/ UK · /ˈpəːtʃəs/ UK · /ˈpɜɹ.tʃəs/ US · /ˈpɜːtʃəs/ AU · /ˈpøːtʃəs/ NZ · /ˈpʌɾtʃəs/ |
| Notas | **Sem problema detetado.** |

## 29. input

| Campo | Conteúdo |
| --- | --- |
| ID | `en:input:noun` |
| English | input |
| POS | noun |
| Português, por glosa | data fed into a process: **entrada · input** |
| Definições | s1. The act or process of putting in; infusion. [countable, uncountable]<br>s2. That which is put in, as in an amount. [countable, uncountable]<br>s3. Contribution of work or information, as an opinion or advice. [countable, uncountable]<br>s4. Data fed into a process with the intention of it shaping or affecting the output of that process. [countable, uncountable]<br>(mais 1) |
| Exemplos | You can provide input via this form.<br>sound input |
| Pronúncia | /ˈɪnpʊt/ · /ˈɪmpʊt/ · /ˈɪnpɵt/ UK · /ˈɪmpɵt/ UK · /ˈɪnpʉt/ · /ˈɪmpʉt/ · /ˈənpʊt/ NZ · /ˈəmpʊt/ NZ |
| Notas | **Sem problema detetado.** |

## 30. only

| Campo | Conteúdo |
| --- | --- |
| ID | `en:only:adverb` |
| English | only |
| POS | adverb |
| Português, por glosa | no more than: **apenas · somente** |
| Definições | s1. Without others or anything further; exclusively. [not-comparable] → **apenas · somente**<br>s2. No more than; just. [not-comparable]<br>s3. As recently as. [not-comparable] → **apenas · somente**<br>s4. Emphasizing something that is just or necessary. [not-comparable]<br>(mais 4) |
| Exemplos | My heart is hers, and hers only.<br>I threw out only him. |
| Pronúncia | /ˈoʊn.li/ · /ˈəʊn.li/ UK · /ˈaːn.li/ · /ˈoʊn.li/ US · /ˈonli/ · /(w)ɵnˈli/ · /oːnlɪ/ · /wɔnlɪ/ |
| Ver também | `en:if-and-only-if:conjunction` · `en:if-only:conjunction` |
| Notas | **Informação em falta:** Falta «só», a tradução mais comum. Proposta: Acrescentar «só». |

## 31. San Marino

| Campo | Conteúdo |
| --- | --- |
| ID | `en:san-marino:noun` |
| English | San Marino |
| POS | noun |
| Português, por glosa | landlocked microstate: **San Marino · São Marinho · São Marino** |
| Definições | s1. A landlocked microstate in Southern Europe, located within the borders of Italy. Official name: Republic of San Marino. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˌsæn məˈɹiː.nəʊ/ UK · /ˌsan məˈɹɪjnəw/ UK · /ˌsæn məˈɹi.noʊ/ US · /ˌsæn məˈɹiːnəʉ/ AU · /ˌsɛn məˈɹiːnɐʉ/ NZ · /ˌsan məˈɾi.no/ |
| Notas | **Sem problema detetado.** |

## 32. war

| Campo | Conteúdo |
| --- | --- |
| ID | `en:war:verb` |
| English | war |
| POS | verb |
| Português, por glosa | to engage in conflict: **guerrear** |
| Definições | s1. To engage in conflict (may be followed by "with" to specify the foe). [intransitive]<br>s2. To carry on, as a contest; to wage. [transitive] |
| Exemplos | — |
| Pronúncia | /wɔː/ UK · /wɔɹ/ US · /woɹ/ US · /wɔɾ/ · /wɔ(r)/ · /wɑɹ/ |
| Notas | **Sem problema detetado.** |

## 33. offer

| Campo | Conteúdo |
| --- | --- |
| ID | `en:offer:verb` |
| English | offer |
| POS | verb |
| Português, por glosa | propose: **oferecer**<br>place at disposal: **oferecer** |
| Definições | s1. To propose or express one's willingness (to do something). [intransitive]<br>s2. To present in words; to proffer; to make a proposal of; to suggest. [transitive]<br>s3. To place at someone’s disposal; to present (something) to be either accepted or turned down. [transitive]<br>s4. To present (something) for sale. [transitive]<br>(mais 7) |
| Exemplos | She offered to help with her homework.<br>Everybody offered an opinion. |
| Pronúncia | /ˈɒfə/ UK · /ˈɔfə/ UK · /ˈɔfəɾ/ UK · /ˈɑfɚ/ US · /ˈɒfɚ/ CA · /ˈɔfə/ AU · /ˈɒfə/ NZ |
| Variantes | offre |
| Notas | **Erro menor:** «offre» é uma grafia antiga, sem marca na fonte. Proposta: Retirar a variante. |

## 34. Uganda

| Campo | Conteúdo |
| --- | --- |
| ID | `en:uganda:noun` |
| English | Uganda |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in East Africa. Official name: Republic of Uganda. [proper noun] → **Uganda** |
| Exemplos | — |
| Pronúncia | /juːˈɡændə/ UK · /jʉwˈɡandə/ UK · /(j)uˈɡɑndə/ US · /juˈɡændə/ US · /juˈɡændə/ CA · /jʉːˈɡændə/ AU · /jʉːˈɡɛndə/ NZ · /jʉˈɡandə/ |
| Notas | **Sem problema detetado.** |

## 35. really

| Campo | Conteúdo |
| --- | --- |
| ID | `en:really:interjection` |
| English | really |
| POS | interjection |
| Português, por glosa | indicating surprise at, or requesting confirmation of, some new information: **sério?** |
| Definições | s1. Indicating surprise at, or requesting confirmation of, some new information; to express skepticism. [informal]<br>s2. A phatic confirmation by a listener, to signal active listening; mostly devoid of literal meaning, with the phatically contrived incredulity being merely formulaic. [broadly, informal]<br>s3. Indicating that what was just said was obvious and unnecessary; contrived incredulity. [informal, sarcastic]<br>s4. Indicating affirmation, agreement. [US, informal]<br>(mais 1) |
| Exemplos | A: He won the Nobel Prize yesterday.<br>B: Really? |
| Pronúncia | /ˈɹɪə.li/ UK · /ˈɹɪl.i/ US · /ˈɹi.li/ US · /ˈɹi.ə.li/ US · /ˈɹiə.liː/ NZ · /ˈrɪ.jə.liː/ IN · /ˈɹeɪlɪ/ |
| Variantes | real-ly · reälly |
| Notas | **Variante brasileira não marcada:** «sério?» é a forma brasileira; em Portugal diz-se «a sério?». As variantes «real-ly» e «reälly» não têm uso. Proposta: Trocar por «a sério?» e retirar as variantes. |

# Variantes regionais

## 36. characteristic

| Campo | Conteúdo |
| --- | --- |
| ID | `en:characteristic:adjective` |
| English | characteristic |
| POS | adjective |
| Português, por glosa | being a distinguishing feature: **característico (pt-PT) · caraterístico (pt-PT)** |
| Definições | s1. Indicating a distinguishing feature of a person or thing; typical.<br>s2. Describing or pertaining to personal characters or character types; characterful. [archaic] |
| Exemplos | — |
| Pronúncia | /ˌkæɹəktəˈɹɪstɪk/ UK |
| Notas | **Sem problema detetado.** |

## 37. old

| Campo | Conteúdo |
| --- | --- |
| ID | `en:old:adjective` |
| English | old |
| POS | adjective |
| Português, por glosa | of an object, concept, etc: having existed for a relatively long period of time: **velho · antigo**<br>of a living being: having lived for relatively many years: **velho · idoso**<br>former: **antigo**<br>(of an item) used, not new: **usado**<br>tiresome: **cansativo** |
| Definições | s1. Of an object, concept, relationship, etc., having existed for a relatively long period of time.<br>s2. Of a living being, having lived for most of the expected years.<br>s3. Of a perishable item, having existed for most of, or more than, its shelf life.<br>s4. Of a species or language, belonging to a lineage that is distantly related to others.<br>s6. Having existed or lived for the specified time. → **de · com**<br>(mais 12) |
| Exemplos | an old abandoned building<br>an old friend |
| Pronúncia | /əʊld/ UK · /əwld/ UK · /old/ |
| Variantes | aad · oul · oul' · ould · aud · aul · auld · wold |
| Notas | **Erro menor:** Formas dialetais sem marca entre as variantes («aud», «aul», «auld», «wold»). «de, com» só se percebe dentro de uma frase («de cinco anos»). Proposta: Retirar as variantes dialetais. |

## 38. opposite

| Campo | Conteúdo |
| --- | --- |
| ID | `en:opposite:noun` |
| English | opposite |
| POS | noun |
| Português, por glosa | contrary thing: **oposto · contrário**<br>opponent: **oponente**<br>antonym: **antónimo (pt-PT)** |
| Definições | s1. A person or thing that is importantly (substantively) different from someone or something else.<br>s2. Especially, one that is different to the extreme degree of being the reverse.<br>s3. An opponent.<br>s4. A counterpart.<br>(mais 2) |
| Exemplos | She is the opposite of her ex-boyfriend who abused her both physically and verbally nearly every day for five years. She now works as an advocate and supportive listener for others who have endured abusive relationships.<br>The dogfighter fought closely with his opposite. |
| Pronúncia | /ˈɒp.ə.zɪt/ UK · /ˈɒp.ə.sɪt/ UK · /ˈɑ.pə.sɪt/ US |
| Variantes | opposit |
| Notas | **Erro menor:** «opposit» é uma grafia antiga, sem marca na fonte. Proposta: Retirar a variante. |

## 39. hit

| Campo | Conteúdo |
| --- | --- |
| ID | `en:hit:noun` |
| English | hit |
| POS | noun |
| Português, por glosa | blow, punch: **golpe · batida**<br>success, especially in the entertainment industry: **hit · sucesso**<br>attack on a location: **ataque**<br>computing, Internet: positive result of a search: **acerto · resultado**<br>approximately correct answer in a test set: **acerto**<br>murder for criminal or political purposes: **assassínio (pt-PT)** |
| Definições | s1. A blow; a punch; a striking against; the collision of one body against another; the stroke that touches anything.<br>s2. Something very successful, such as a song, film, or video game, that receives widespread recognition and acclaim.<br>s3. A blow; a calamitous or damaging occurrence. [figuratively]<br>s4. An attack on a location, person or people.<br>(mais 11) |
| Exemplos | The hit was very slight.<br>His reputation took a hit when the new information came to light. |
| Pronúncia | /hɪt/ |
| Notas | **Sem problema detetado.** |

## 40. man

| Campo | Conteúdo |
| --- | --- |
| ID | `en:man:interjection` |
| English | man |
| POS | interjection |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Used to place emphasis upon something or someone; sometimes, but not always, when actually addressing a man. → **meu (pt-PT)** |
| Exemplos | Man, that was a great catch!<br>For quotations using this term, see Citations:man. |
| Pronúncia | /ˈmæn/ · /ˈman/ UK · /ˈmæːn/ AU |
| Notas | **Sem problema detetado.** |

## 41. Madagascar

| Campo | Conteúdo |
| --- | --- |
| ID | `en:madagascar:noun` |
| English | Madagascar |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. An island and country off the east coast of Africa. Official name: Republic of Madagascar. Capital: Antananarivo. [proper noun] → **Madagáscar (pt-PT)** |
| Exemplos | — |
| Pronúncia | /mædəˈɡæskə/ UK · /madəˈɡaskə/ · /mædəˈɡæskɑɹ/ US |
| Notas | **Sem problema detetado.** |

## 42. program

| Campo | Conteúdo |
| --- | --- |
| ID | `en:program:verb` |
| English | program |
| POS | verb |
| Português, por glosa | to enter a program or other instructions into a computer: **programar**<br>to write code: **programar** |
| Definições | s1. To enter a program or other instructions into (a computer or other electronic device) to instruct it to do a particular task. [transitive]<br>s2. To develop (software) by writing program code. [transitive]<br>s3. To put together the schedule of an event. [transitive] → **programar · planear (pt-PT)**<br>s4. To schedule the programming; to determine what will be broadcast.<br>s5. To cause to automatically behave in a particular way. [transitive] → **programar** |
| Exemplos | He programmed the DVR to record his favorite show.<br>I programmed a small game as a demonstration. |
| Pronúncia | /ˈpɹəʊ̯ˌɡɹæm/ UK · /ˈpɹəʉˌɡɹæm/ AU · /ˈpɹɜʊ̯ɡɹəm/ |
| Variantes | programme |
| Notas | **Sem problema detetado.** |

## 43. nonillion

| Campo | Conteúdo |
| --- | --- |
| ID | `en:nonillion:numeral` |
| English | nonillion |
| POS | numeral |
| Português, por glosa | 1054: **nonilião (pt-PT)** |
| Definições | s1. 10³⁰. [US]<br>s2. 10⁵⁴. [dated] |
| Exemplos | — |
| Notas | **Erro menor:** A glosa «1054» é «10⁵⁴» sem o expoente. A tradução de 10³⁰ saiu porque a fonte a traz partida («quintilião m nonilhão»). Palavra de utilidade reduzida. Proposta: Corrigir a glosa; ponderar a retirada antes da publicação. |

## 44. El Salvador

| Campo | Conteúdo |
| --- | --- |
| ID | `en:el-salvador:noun` |
| English | El Salvador |
| POS | noun |
| Português, por glosa | country in Central America: **Salvador (pt-PT)** |
| Definições | s1. A country in Central America. Official name: Republic of El Salvador. Capital: San Salvador. [proper noun] |
| Exemplos | — |
| Pronúncia | /ɛl ˈsæl.və.dɔː/ UK · /ɛl ˈsal.və.doː/ UK · /ɛl ˈsæl.və.dɔɹ/ US |
| Notas | **Sem problema detetado.** |

## 45. experiment

| Campo | Conteúdo |
| --- | --- |
| ID | `en:experiment:noun` |
| English | experiment |
| POS | noun |
| Português, por glosa | test under controlled conditions: **experiência (pt-PT)** |
| Definições | s1. A test under controlled conditions made to either demonstrate a known truth, examine the validity of a hypothesis, or determine the efficacy or likelihood of something previously untried.<br>s2. Experience, practical familiarity with something. [obsolete] |
| Exemplos | conduct an experiment<br>carry out some experiments |
| Pronúncia | /ɪkˈspɛɹ.ɪ.mənt/ UK · /ɛkˈspɛɹ.ɪ.mənt/ UK · /ɪkˈspɛɹ.ə.mənt/ US |
| Ver também | `en:experimental:adjective` |
| Notas | **Sem problema detetado.** |

## 46. Czech Republic

| Campo | Conteúdo |
| --- | --- |
| ID | `en:czech-republic:noun` |
| English | Czech Republic |
| POS | noun |
| Português, por glosa | country in Central Europe: **República Checa · Chéquia (pt-PT)** |
| Definições | s1. A country in Central Europe. Capital and largest city: Prague. Until 1993, part of Czechoslovakia. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˈtʃɛk ɹɪˈpʌblɪk/ |
| Notas | **Sem problema detetado.** |

## 47. I love you

| Campo | Conteúdo |
| --- | --- |
| ID | `en:i-love-you:phrase` |
| English | I love you |
| POS | phrase (expression) |
| Português, por glosa | affirmation of affection or deep caring: **adoro-te (pt-PT) · amo você**<br>affirmation of romantic feeling: **amo-te**<br>platonic expression of inclination or liking: **gosto de ti (pt-PT) · gosto de você** |
| Definições | s1. An affirmation of affection or deep caring, especially to a family member.<br>s2. An affirmation of romantic feeling to a lover or spouse.<br>s3. A platonic expression of strong inclination or liking to a friend. |
| Exemplos | "I love you, Mom," said Candace.<br>I love you, man, but you need some professional help. |
| Pronúncia | /aɪ ˈlʌv juː/ · /aɪ ˈlʊv juː/ IE |
| Notas | **Variante brasileira não marcada:** «amo você» e «gosto de você» são brasileiras e aparecem como variante não indicada. «adoro-te», «amo-te» e «gosto de ti» estão corretas. Proposta: Retirar «amo você» e «gosto de você». |

## 48. bless you

| Campo | Conteúdo |
| --- | --- |
| ID | `en:bless-you:interjection` |
| English | bless you |
| POS | interjection (idiom) |
| Português, por glosa | said to somebody who has sneezed: **santinho! (pt-PT) · saúde! · viva** |
| Definições | s1. Said to someone who has just sneezed, as a polite remark. [idiomatic]<br>s2. Used to express non-understanding of someone who has just used an unusual or foreign word or phrase (as if to imply that it sounds like a sneeze). [humorous, idiomatic] |
| Exemplos | — |
| Pronúncia | /ˈblɛs juː/ · /ˈblɛʃ(j)uː/ |
| Notas | **Sem problema detetado.** |

## 49. section

| Campo | Conteúdo |
| --- | --- |
| ID | `en:section:noun` |
| English | section |
| POS | noun |
| Português, por glosa | cutting, part cut out: **secção (pt-PT)**<br>part, piece or subdivision of anything: **secção (pt-PT)**<br>part of a document: **secção (pt-PT)**<br>science: thin slice of material: **seção** |
| Definições | s1. A cutting; a part cut out from the rest of something.<br>s2. A part, piece, subdivision of anything.<br>s3. A group of instruments in an orchestra.<br>s4. A part of a document, especially a major part; often notated with §.<br>(mais 18) |
| Exemplos | The horn section is the group of symphonic musicians who play the French horn. |
| Pronúncia | /ˈsɛkʃən/ |
| Notas | **Variante brasileira não marcada:** «seção» (grafia brasileira) surge num grupo; nos outros está «secção», marcada pt-PT. Proposta: Trocar «seção» por «secção». |

## 50. child

| Campo | Conteúdo |
| --- | --- |
| ID | `en:child:noun` |
| English | child |
| POS | noun |
| Português, por glosa | son or daughter; someone's child: **filho · filha · criança**<br>a minor: **criança · menino · menina · miúdo (pt-PT)**<br>(computing) object which has a subservient or derivative role relative to another object: **filho** |
| Definições | s1. A person who has not yet reached adulthood, whether natural (puberty), cultural (initiation), or legal (majority). [broadly]<br>s2. A youth aged 1 to 9 years, whereas neonates are aged 0 to 1 month, infants are aged 1 to 12 months, and adolescents are aged 10 to 20 years. [broadly, sometimes, in a stricter sense]<br>s3. One's direct descendant by birth, regardless of age; one's offspring; a son or daughter. [with possessive]<br>s4. The thirteenth Lenormand card.<br>(mais 6) |
| Exemplos | Go easy on him: he is but a child.<br>Regular chores can be appropriate for children, given age-appropriate limits on difficulty level and time on task. |
| Pronúncia | /tʃaɪld/ · /tʃɑj(ə)ld/ UK · /tʃɑeld/ |
| Variantes | childrens |
| Notas | **Erro menor:** «childrens» não é uma variante de «child»: é um plural errado. Proposta: Retirar a variante. |

# Phrasal verbs

## 51. stand up

| Campo | Conteúdo |
| --- | --- |
| ID | `en:stand-up:verb` |
| English | stand up |
| POS | verb (phrasal_verb) |
| Português, por glosa | rise from a sitting position: **levantar**<br>bring something up and set it into a standing position: **levantar · erguer** |
| Definições | s1. To rise from a lying or sitting position. [intransitive]<br>s2. To bring something up and set it into a standing position; to set something up. [transitive]<br>s3. (stand someone up) To avoid a prearranged meeting, especially a date, with (a person) without prior notification; to jilt or shirk. [idiomatic, transitive]<br>s4. To last or endure over a period of time. [intransitive, of a thing]<br>(mais 6) |
| Exemplos | Stand up, then sit down again.<br>Laura stood the sofa up on end. |
| Notas | **Erro menor:** Para «rise from a sitting position», «levantar» deve ser reflexivo. Proposta: Trocar por «levantar-se» e acrescentar «pôr-se de pé». |

## 52. pay off

| Campo | Conteúdo |
| --- | --- |
| ID | `en:pay-off:verb` |
| English | pay off |
| POS | verb (phrasal_verb) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To bribe, especially to deter oversight. [informal, transitive]<br>s2. To become worthwhile; to produce a net benefit. [intransitive] → **compensar**<br>s3. To pay back; to repay. [transitive]<br>s4. To pay back (repay) the entirety of a loan, thereby effecting the release of a lien on (the thing that was financed). [transitive]<br>(mais 2) |
| Exemplos | I thought the guards would give us trouble, but apparently he had paid them off.<br>Her years of Spanish classes finally paid off when she found herself in Mexico and realized she could communicate with people. |
| Notas | **Sem problema detetado.** |

## 53. bring about

| Campo | Conteúdo |
| --- | --- |
| ID | `en:bring-about:verb` |
| English | bring about |
| POS | verb (phrasal_verb) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To cause to take place. [transitive] → **causar · provocar · ocasionar**<br>s2. To accomplish, to achieve. [transitive] |
| Exemplos | The collapse of the gold standard brought about much of the economic turmoil of that era.<br>I hope to bring about a successful conclusion. |
| Notas | **Sem problema detetado.** |

## 54. wear out

| Campo | Conteúdo |
| --- | --- |
| ID | `en:wear-out:verb` |
| English | wear out |
| POS | verb (phrasal_verb) |
| Português, por glosa | to cause to become damaged, useless, or ineffective through continued use: **desgastar** |
| Definições | s1. To cause (something) to become damaged, useless, or ineffective through continued use, especially hard, heavy, or careless use.<br>s2. To deteriorate or become unusable or ineffective due to continued use, exposure, or strain. [intransitive] → **desgastar · desgastar-se**<br>s3. To exhaust; to cause or contribute to another's exhaustion, fatigue, or weariness, as by continued strain or exertion.<br>s4. To become exhausted, tired, fatigued, or weary, as by continued strain or exertion. [intransitive]<br>(mais 3) |
| Exemplos | You're going to wear out that game if you keep playing so rough with it.<br>He wears a pair of tennis shoes out every summer. |
| Notas | **Sem problema detetado.** |

## 55. go on

| Campo | Conteúdo |
| --- | --- |
| ID | `en:go-on:verb` |
| English | go on |
| POS | verb (phrasal_verb) |
| Português, por glosa | continue an action: **continuar**<br>happen: **acontecer** |
| Definições | s1. To continue in extent. [intransitive]<br>s2. To continue an action. [intransitive]<br>s3. To proceed (to do something). [intransitive]<br>s4. To talk frequently or at great length (about a subject). [intransitive]<br>(mais 3) |
| Exemplos | The meeting seemed to go on forever.<br>This road goes on for another twenty miles. |
| Pronúncia | /ˈɡoʊˌɒn/ |
| Notas | **Sem problema detetado.** |

## 56. have to

| Campo | Conteúdo |
| --- | --- |
| ID | `en:have-to:verb` |
| English | have to |
| POS | verb (phrasal_verb) |
| Português, por glosa | obligation: **ter que · haver de** |
| Definições | s1. Must; need to; to be urged to; to be required to; indicates obligation.<br>s2. Must; expresses a logical conclusion. [with be] |
| Exemplos | You have to wear a seat belt.<br>I have to go to the bathroom. |
| Notas | **Informação em falta:** Falta «ter de», a forma recomendada em pt-PT. «haver de» exprime sobretudo intenção. Proposta: Acrescentar «ter de»; retirar «haver de». |

## 57. take off

| Campo | Conteúdo |
| --- | --- |
| ID | `en:take-off:verb` |
| English | take off |
| POS | verb (phrasal_verb) |
| Português, por glosa | to begin flight: **descolar (pt-PT) · levantar voo**<br>to become successful: **deslanchar**<br>to absent oneself from work or other responsibility: **folgar** |
| Definições | s1. To remove. [transitive] → **tirar**<br>s2. To leave the ground and ascend into the air or into flight. [intransitive]<br>s3. To stand up on a surfboard and begin to surf a breaking wave.<br>s4. To become successful, to flourish. [intransitive]<br>(mais 8) |
| Exemplos | He took off his shoes.<br>The test grader takes off a point for every misspelled word. |
| Notas | **Variante brasileira não marcada:** «deslanchar» é brasileira. «descolar» (pt-PT) e «levantar voo» estão corretas. Proposta: Retirar «deslanchar». |

## 58. shore up

| Campo | Conteúdo |
| --- | --- |
| ID | `en:shore-up:verb` |
| English | shore up |
| POS | verb (phrasal_verb) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To reinforce or strengthen (something at risk of failure). [figuratively, often, transitive] → **sustentar · reforçar · escorar** |
| Exemplos | They hastened outside between storms to shore up the damaged fence.<br>He needed something bold and dramatic to shore up his failing candidacy. |
| Pronúncia | /ʃɔːˈɹ‿ʌp/ UK · /ʃɔˈɹ‿ʌp/ · /ʃoːˈɹ‿ɐp/ |
| Notas | **Sem problema detetado.** |

## 59. look after

| Campo | Conteúdo |
| --- | --- |
| ID | `en:look-after:verb` |
| English | look after |
| POS | verb (phrasal_verb) |
| Português, por glosa | to care for, keep safe, watch, protect: **cuidar** |
| Definições | s1. To follow with the eyes; to look in the direction of (someone or something departing). [transitive]<br>s2. To seek out, to look for. [regional, transitive]<br>s3. To care for; to keep safe. [also, reflexive, transitive]<br>s4. To have as one's business; to manage, be responsible for. [transitive]<br>(mais 1) |
| Exemplos | He asked me to look after his daughter while he was away. |
| Notas | **Sem problema detetado.** |

## 60. turn on

| Campo | Conteúdo |
| --- | --- |
| ID | `en:turn-on:verb` |
| English | turn on |
| POS | verb (phrasal_verb) |
| Português, por glosa | (transitive) to activate an appliance, light, mechanism, functionality etc.: **ligar · acender**<br>(intransitive) to power up: **ligar**<br>to attract or arouse or fill with pleasure: **excitar** |
| Definições | s1. To set a flow of fluid or gas running by rotating a tap or valve. [transitive] → **abrir · ligar**<br>s2. To power up, to put into operation, to start, to activate (an appliance, light, mechanism, functionality etc.). [transitive]<br>s3. To start operating; to power up, to become on. [intransitive, of a device]<br>s4. To introduce (someone to something), and especially to fill them with enthusiasm (about it); to intoxicate, give pleasure to ( + to an object of interest or excitement). [transitive]<br>(mais 8) |
| Exemplos | Turn on the tap/faucet.<br>Please turn the lights on so I can see what I'm reading. |
| Notas | **Sem problema detetado.** |

## 61. catch up

| Campo | Conteúdo |
| --- | --- |
| ID | `en:catch-up:verb` |
| English | catch up |
| POS | verb (phrasal_verb) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To pick up suddenly. [transitive]<br>s2. To entangle (something). [transitive]<br>s3. To involve in (something); to embroil. [broadly, transitive]<br>s4. To be brought up to date with news. [intransitive]<br>s6. To reach something that had been ahead. [ambitransitive] → **alcançar · recuperar o atraso**<br>(mais 3) |
| Exemplos | The speaker wires have got caught up with the wires from the lights.<br>That's why she got caught up in addiction. |
| Variantes | catch-up |
| Notas | **Sem problema detetado.** |

## 62. settle down

| Campo | Conteúdo |
| --- | --- |
| ID | `en:settle-down:verb` |
| English | settle down |
| POS | verb (phrasal_verb) |
| Português, por glosa | to become quiet: **acalmar-se** |
| Definições | s1. To make or become quiet and calm after a period of disturbance or restlessness. [ambitransitive]<br>s2. To establish a settled lifestyle for oneself, especially by marrying. [intransitive]<br>s3. To grow comfortable and familiar with one's new accommodation or circumstances. [intransitive] |
| Exemplos | It took John a while to settle down after the phone call.<br>I have not yet settled down in my new apartment. |
| Notas | **Sem problema detetado.** |

## 63. eat away

| Campo | Conteúdo |
| --- | --- |
| ID | `en:eat-away:verb` |
| English | eat away |
| POS | verb (phrasal_verb) |
| Português, por glosa | to physically corrode or erode (something) gradually; (figurative) to destroy (something) gradually by an ongo: **comer** |
| Definições | s1. To physically corrode or erode (something) gradually. [idiomatic, transitive]<br>s2. To destroy (something) gradually by an ongoing process. [figuratively, idiomatic, transitive]<br>s3. Chiefly followed by at: of a circumstance, incident, etc.: to cause (someone) to feel guilty, troubled, or worried; to bother (see eat away at). [figuratively, idiomatic, specifically, transitive] |
| Exemplos | The river bank had been eaten away over the years by the flood water.<br>The guilt of having lied was eating away at him. |
| Pronúncia | /iːt‿əˈweɪ/ UK · /it‿əˈweɪ/ US |
| Notas | **Erro menor:** «comer» é pobre para «corrode or erode». Proposta: Trocar por «corroer» e «desgastar». |

## 64. sober up

| Campo | Conteúdo |
| --- | --- |
| ID | `en:sober-up:verb` |
| English | sober up |
| POS | verb (phrasal_verb) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To become sober; to cause to become sober (usually in terms of alcohol or drugs; sometimes figuratively). → **desembriagar-se · ficar sóbrio · ficar sóbria · deixar sóbrio · deixar sóbria** |
| Exemplos | She's in no state to go home by herself, so make sure she doesn't drink anything else, and she'll soon sober up.<br>A pot of black coffee ought to sober him up. |
| Notas | **Sem problema detetado.** |

## 65. pass away

| Campo | Conteúdo |
| --- | --- |
| ID | `en:pass-away:verb` |
| English | pass away |
| POS | verb (phrasal_verb) |
| Português, por glosa | to die (euphemistic): **falecer** |
| Definições | s1. To die. [euphemistic, idiomatic]<br>s2. To disappear; to cease to be; to be no more. [archaic, literary]<br>s3. To spend; to waste. [obsolete] |
| Exemplos | After a long battle with cancer, the professor passed away yesterday.<br>Her great grandmother passed away yesterday. |
| Notas | **Sem problema detetado.** |

## 66. run out

| Campo | Conteúdo |
| --- | --- |
| ID | `en:run-out:verb` |
| English | run out |
| POS | verb (phrasal_verb) |
| Português, por glosa | to use up: **ficar sem**<br>to expire, to come to an end: **acabar** |
| Definições | s1. To use up or consume all [idiomatic, intransitive, transitive]<br>s2. To expire; to come to an end. [intransitive]<br>s3. To be completely used up or consumed. [intransitive]<br>s4. To continue a streak or string. [intransitive]<br>(mais 7) |
| Exemplos | Get some more beer out of the fridge before we run out.<br>If this hot weather continues, we will run out of ice cream. |
| Notas | **Sem problema detetado.** |

## 67. set off

| Campo | Conteúdo |
| --- | --- |
| ID | `en:set-off:verb` |
| English | set off |
| POS | verb (phrasal_verb) |
| Português, por glosa | To make angry: **irritar** |
| Definições | s1. To leave; to set out; to begin a journey or trip. [idiomatic, intransitive]<br>s2. To begin; to cause; to initiate. [idiomatic, transitive]<br>s3. To cause to begin. [transitive]<br>s4. To cause to explode, let off. [idiomatic, transitive]<br>(mais 4) |
| Exemplos | He set off in search of better opportunities.<br>I had no idea that one simple comment would set off such a huge argument. |
| Notas | **Informação em falta:** Só tem «irritar»; falta a tradução dos sentidos principais. Proposta: Acrescentar «partir» e «desencadear». |

## 68. take back

| Campo | Conteúdo |
| --- | --- |
| ID | `en:take-back:verb` |
| English | take back |
| POS | verb (phrasal_verb) |
| Português, por glosa | cause to remember some past event or time: **trazer de volta**<br>to resume a relationship: **aceitar de volta · reatar**<br>to regain possession of something: **pegar de volta** |
| Definições | s1. To retract or withdraw (an earlier statement). [transitive]<br>s2. To cause (someone) to remember some past event or time. [transitive]<br>s3. To resume a relationship with (someone). [transitive]<br>s4. Physically so. [transitive]<br>s6. To return (something) to a vendor for a refund. [transitive] → **levar de volta · devolver · retornar**<br>(mais 1) |
| Exemplos | No, you are not fat; I take it all back.<br>That tune takes me back to my childhood. |
| Notas | **Variante brasileira não marcada:** «pegar de volta» é brasileira. Além disso, «Physically so.» e «Culturally so.» não se percebem sem a definição superior. Proposta: Retirar «pegar de volta»; ver o problema das subdefinições. |

## 69. think about

| Campo | Conteúdo |
| --- | --- |
| ID | `en:think-about:verb` |
| English | think about |
| POS | verb (phrasal_verb) |
| Português, por glosa | ponder: **pensar em · pensar sobre** |
| Definições | s1. To ponder. [transitive]<br>s2. To consider as a course of action. [transitive] |
| Exemplos | I've been thinking about human rights since watching that documentary.<br>You should think about getting that leaky roof repaired. |
| Pronúncia | /ˈθɪŋk əˌbaʊt/ |
| Notas | **Sem problema detetado.** |

## 70. write down

| Campo | Conteúdo |
| --- | --- |
| ID | `en:write-down:verb` |
| English | write down |
| POS | verb (phrasal_verb) |
| Português, por glosa | to set something down in writing: **anotar** |
| Definições | s1. Used other than figuratively or idiomatically: see write, down.<br>s2. To produce or set (something) down in writing; to record something. [transitive]<br>s3. To write (something) in a simple or condescending style. [ambitransitive]<br>s4. To make a downward adjustment in the value of an asset. [transitive]<br>(mais 1) |
| Exemplos | I can't write down in the basement; it's cold there and my fingers cramp and get stiff. |
| Notas | **Sem problema detetado.** |

# Expressões

## 71. good afternoon

| Campo | Conteúdo |
| --- | --- |
| ID | `en:good-afternoon:phrase` |
| English | good afternoon |
| POS | phrase (expression) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A greeting or farewell said in the afternoon. [Canada] → **boa tarde** |
| Exemplos | Good afternoon everyone and thank you for coming to our special meeting today. |
| Notas | **Erro menor:** O rótulo «Canada» dá a entender que a expressão só se usa no Canadá. Proposta: Retirar o rótulo. |

## 72. in spite of

| Campo | Conteúdo |
| --- | --- |
| ID | `en:in-spite-of:preposition` |
| English | in spite of |
| POS | preposition (idiom) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Despite, irrespective of, notwithstanding. [idiomatic] → **a despeito de · apesar de** |
| Exemplos | — |
| Variantes | inspite of |
| Notas | **Erro menor:** «inspite of» é considerada um erro, mas a fonte declara-a como grafia. Proposta: Retirar a variante. |

## 73. not to mention

| Campo | Conteúdo |
| --- | --- |
| ID | `en:not-to-mention:conjunction` |
| English | not to mention |
| POS | conjunction (idiom) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. An apophasis used by a speaker to introduce, despite claiming not to address, a given point of discussion. [idiomatic] → **sem falar de** |
| Exemplos | The city was already having staffing difficulties, not to mention having a three million dollar budget shortfall. |
| Notas | **Sem problema detetado.** |

## 74. God forbid

| Campo | Conteúdo |
| --- | --- |
| ID | `en:god-forbid:interjection` |
| English | God forbid |
| POS | interjection (idiom) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. indicating that the occurrence of something is very undesirable [idiomatic, subjunctive] → **Deus me perdoe · Deus me livre · Deus me livre e guarde** |
| Exemplos | If, God forbid, there's a fire, head for the nearest exit.<br>God forbid anybody get any real work done around here. |
| Notas | **Erro menor:** «Deus me perdoe» significa «God forgive me». «Deus me livre» está correta. Proposta: Retirar «Deus me perdoe». |

## 75. like father, like son

| Campo | Conteúdo |
| --- | --- |
| ID | `en:like-father-like-son:phrase` |
| English | like father, like son |
| POS | phrase (expression) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A son takes after his father. → **tal pai, tal filho** |
| Exemplos | Jason is headstrong and impatient—like father, like son.<br>A: "My favorite getaway is Puerto Rico." B: "Like father, like son, I see." |
| Notas | **Sem problema detetado.** |

## 76. for sale

| Campo | Conteúdo |
| --- | --- |
| ID | `en:for-sale:phrase` |
| English | for sale |
| POS | phrase (expression) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Being offered for purchase. → **à venda** |
| Exemplos | - Is this ladder for sale? - No, it is used to reach the products on the upper shelves. |
| Notas | **Sem problema detetado.** |

## 77. on the contrary

| Campo | Conteúdo |
| --- | --- |
| ID | `en:on-the-contrary:phrase` |
| English | on the contrary |
| POS | phrase (expression) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Opposite of what had earlier been expected or assumed; to the contrary. [conjunctive] → **ao contrário · pelo contrário** |
| Exemplos | — |
| Notas | **Sem problema detetado.** |

## 78. in any case

| Campo | Conteúdo |
| --- | --- |
| ID | `en:in-any-case:phrase` |
| English | in any case |
| POS | phrase (idiom) |
| Português, por glosa | at any rate: **de todo modo · de todo o modo · de qualquer forma · seja como for · em todo o caso** |
| Definições | s1. Regardless (of an aforementioned point). [idiomatic]<br>s2. Any way one slices it (emphasizing that a point is important no matter what). [idiomatic]<br>s3. Used other than figuratively or idiomatically: see in, any, case. |
| Exemplos | Who knows how many more inches of snow will fall tonight, but in any case, we can expect to be doing a lot of shoveling tomorrow.<br>Who knows how many more inches of snow will fall tonight, but in any case, let's go to bed. |
| Notas | **Sem problema detetado.** |

## 79. how old are you

| Campo | Conteúdo |
| --- | --- |
| ID | `en:how-old-are-you:phrase` |
| English | how old are you |
| POS | phrase (expression) |
| Português, por glosa | what is your age in years: **quantos anos você tem? · qual a sua idade?** |
| Definições | s1. Asks the age of the interlocutor.<br>s2. Used to question the mental age (maturity) of the interlocutor. [impolite]<br>s3. Why is it always you? You again? [China, humorous] |
| Exemplos | Literally: What is your age in years?<br>Jack: (laughing at infantile humor) Jill: How old are you? |
| Pronúncia | /haʊ ˈəʊld ɑː(ɹ)ˌjuː/ UK · /haʊ ˈoʊld ɑɹ ˌju/ US |
| Notas | **Variante brasileira não marcada:** «quantos anos você tem?» e «qual a sua idade?» são as únicas traduções; falta o tratamento por tu. Proposta: Acrescentar «quantos anos tens?» e retirar a forma com «você». |

## 80. as soon as

| Campo | Conteúdo |
| --- | --- |
| ID | `en:as-soon-as:conjunction` |
| English | as soon as |
| POS | conjunction (idiom) |
| Português, por glosa | immediately after: **tão logo · assim que · logo que** |
| Definições | s1. Used other than figuratively or idiomatically: see as, soon.<br>s2. At the moment when; immediately (after); instantly; directly.<br>s3. Used to indicate that the first action mentioned is as likely as, or is preferred to, the second action mentioned. [idiomatic] |
| Exemplos | I came as soon as I could.<br>As soon as he arrived, everyone gasped. |
| Variantes | soon as |
| Notas | **Variante brasileira não marcada:** «tão logo» é sobretudo brasileira. «assim que» e «logo que» estão corretas. Proposta: Retirar «tão logo». |

## 81. my name is

| Campo | Conteúdo |
| --- | --- |
| ID | `en:my-name-is:phrase` |
| English | my name is |
| POS | phrase (expression) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A common way to identify oneself. → **chamo-me ... · meu nome é ...** |
| Exemplos | — |
| Notas | **Sem problema detetado.** |

## 82. by the way

| Campo | Conteúdo |
| --- | --- |
| ID | `en:by-the-way:phrase` |
| English | by the way |
| POS | phrase (idiom) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Incidentally; used in referencing a parenthetical statement not timely, central, or crucial to the topic at hand; foregone, passed by, something that has already happened. [conjunctive, idiomatic] → **a propósito · aliás · por sinal · diga-se de passagem · já agora** |
| Exemplos | His mother will be coming for dinner tomorrow, and, by the way, she recently sold her collection of ceramic eggs. |
| Variantes | BTW · btw |
| Notas | **Sem problema detetado.** |

## 83. pay attention

| Campo | Conteúdo |
| --- | --- |
| ID | `en:pay-attention:verb` |
| English | pay attention |
| POS | verb (idiom) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To attend; to be attentive; to focus one's attention. [idiomatic, intransitive] → **prestar atenção** |
| Exemplos | Please pay attention to the danger signs. |
| Notas | **Sem problema detetado.** |

## 84. what is your name

| Campo | Conteúdo |
| --- | --- |
| ID | `en:what-is-your-name:phrase` |
| English | what is your name |
| POS | phrase (expression) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Used to ask the name of a person. → **qual é o teu nome? · como te chamas?** |
| Exemplos | — |
| Pronúncia | /ˈwʌt ɪz jəɹ ˈneɪm/ US · /ˈwʌt ɪz jɔɹ ˈneɪm/ US · /ˈwɒt ɪz jə(ɹ)ˈneɪm/ UK |
| Notas | **Sem problema detetado.** |

## 85. in light of

| Campo | Conteúdo |
| --- | --- |
| ID | `en:in-light-of:preposition` |
| English | in light of |
| POS | preposition (idiom) |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Given, considering. [Australia, Canada, New-Zealand, US, idiomatic] → **à luz de · em vista de**<br>s2. Because of, as a result of. [idiomatic] |
| Exemplos | — |
| Notas | **Sem problema detetado.** |

# Homónimos

## 86. wrong

| Campo | Conteúdo |
| --- | --- |
| ID | `en:wrong:adjective` |
| English | wrong |
| POS | adjective |
| Português, por glosa | incorrect: **errado · incorreto**<br>asserting something incorrect: **errado · equivocado**<br>immoral: **errado · imoral**<br>improper: **errado · impróprio · inadequado**<br>not working: **errado** |
| Definições | s1. Incorrect or untrue.<br>s2. Asserting something incorrect or untrue.<br>s3. Immoral, not good, bad.<br>s4. Improper; unfit; unsuitable.<br>s6. Designed to be worn or placed inward. → **errado · avesso**<br>(mais 2) |
| Exemplos | Some of your answers were correct, and some were wrong.<br>You're wrong: he's not Superman at all. |
| Pronúncia | /ˈɹɒŋ/ UK · /ɹaŋ/ UK · /ˈɹɔŋ/ US |
| Notas | **Sem problema detetado.** |

## 87. due

| Campo | Conteúdo |
| --- | --- |
| ID | `en:due:adjective` |
| English | due |
| POS | adjective |
| Português, por glosa | 1. owed or owing, to be paid by the stated time: **devido**<br>2. appropriate: **devido** |
| Definições | s1. Owed or owing.<br>s2. Appropriate.<br>s3. Scheduled; expected.<br>s4. Having reached the expected, scheduled, or natural time.<br>(mais 2) |
| Exemplos | He is due four weeks of back pay.<br>The amount due is just three quid. |
| Pronúncia | /dʒʉː/ · /dju/ CA · /dɪu̯/ CA |
| Ver também | `en:due-to:preposition` |
| Notas | **Sem problema detetado.** |

## 88. up

| Campo | Conteúdo |
| --- | --- |
| ID | `en:up:preposition` |
| English | up |
| POS | preposition |
| Português, por glosa | toward the top: **alto · no alto · para o alto**<br>further along: **adiante** |
| Definições | s1. Toward the top of.<br>s2. Toward the center, source, or main point of reference; toward the end at which something is attached.<br>s3. From south to north of.<br>s4. Further along (in any direction).<br>(mais 3) |
| Exemplos | The cat climbed up the tree.<br>They walk up the steps. |
| Pronúncia | /ʌp/ UK · /ʌp/ · /ɐp/ |
| Notas | **Erro grave:** «alto», «no alto» e «para o alto» não traduzem a preposição («up the hill»). Proposta: Trocar por «por … acima». |

## 89. whole

| Campo | Conteúdo |
| --- | --- |
| ID | `en:whole:adverb` |
| English | whole |
| POS | adverb |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. In entirety; entirely; wholly. [colloquial] → **inteiro** |
| Exemplos | I ate a fish whole!<br>That’s a whole other story. |
| Pronúncia | /həʊl/ UK · /hɔl/ UK · /hoʊl/ |
| Notas | **Erro grave:** «inteiro» é adjetivo; o advérbio («a whole new idea») é «completamente». Proposta: Trocar por «completamente» e «inteiramente». |

## 90. contract

| Campo | Conteúdo |
| --- | --- |
| ID | `en:contract:noun` |
| English | contract |
| POS | noun |
| Português, por glosa | agreement that is legally binding: **contrato** |
| Definições | s1. An agreement between two or more parties, to perform a specific job or work order, often temporary or of fixed duration and usually governed by a written agreement.<br>s2. A period of work agreed to under a temporary contract.<br>s3. An agreement which the law will enforce in some way. A legally binding contract must contain at least one promise, i.e., a commitment or offer, by an offeror to and accepted by an offeree to do something in the future. A<br>s4. The document containing such an agreement.<br>(mais 3) |
| Exemplos | sign a contract<br>write up a contract |
| Pronúncia | /ˈkɒntɹækt/ UK · /ˈkɔntɹakt/ UK · /ˈkɑntɹækt/ US |
| Notas | **Sem problema detetado.** |

## 91. firm

| Campo | Conteúdo |
| --- | --- |
| ID | `en:firm:verb` |
| English | firm |
| POS | verb |
| Português, por glosa | to make firm or strong: **firmar**<br>to fix securely: **firmar** |
| Definições | s1. To make firm or strong; fix securely. [transitive]<br>s2. To make compact or resistant to pressure; solidify. [transitive]<br>s3. To become firm; stabilise. [intransitive]<br>s4. To improve after decline. [intransitive]<br>(mais 3) |
| Exemplos | I know you aren't feeling well, but just firm it. |
| Pronúncia | /fɜːm/ · /fɜɹm/ US · /fɪɾm/ |
| Notas | **Sem problema detetado.** |

## 92. up

| Campo | Conteúdo |
| --- | --- |
| ID | `en:up:adverb` |
| English | up |
| POS | adverb |
| Português, por glosa | away from earth’s surface: **acima**<br>north: **em cima · acima**<br>higher, louder: **aumentar · elevar**<br>higher in pitch: **aumentar · elevar** |
| Definições | s1. Away from the surface of the Earth or other planet; in opposite direction to the downward pull of gravity. [not-comparable]<br>s2. To or at a physically higher or more elevated position. [not-comparable]<br>s3. To an upright or erect position. [not-comparable]<br>s4. To a higher level of some quantity or notional quantity, such as price, volume, pitch, happiness, etc. [figuratively, not-comparable]<br>(mais 15) |
| Exemplos | I looked up and saw the airplane overhead.<br>Shoots grow up and roots grow down. |
| Pronúncia | /ʌp/ UK · /ʌp/ · /ɐp/ |
| Ver também | `en:blow-up:verb` · `en:break-up:verb` · `en:buy-up:verb` · `en:clean-up:verb` |
| Notas | **Erro grave:** «aumentar» e «elevar» são verbos, dados como tradução do advérbio («turn it up»). Proposta: Retirar os dois verbos; acrescentar «para cima». |

## 93. iron

| Campo | Conteúdo |
| --- | --- |
| ID | `en:iron:noun` |
| English | iron |
| POS | noun |
| Português, por glosa | chemical element Fe: **ferro** |
| Definições | s1. A common, inexpensive metal, silvery grey when untarnished, that rusts, is attracted by magnets, and is used in making steel: a chemical element having atomic number 26 and symbol Fe. [uncountable]<br>s2. Any material, not a steel, predominantly made of elemental iron. [countable, uncountable]<br>s3. A tool or appliance made of metal, which is heated and then used to transfer heat to something else; most often a thick piece of metal fitted with a handle and having a flat, roughly triangular bottom, which is heated an [countable]<br>s4. Any of several other tools traditionally made of wrought iron, now usually of steel. [countable, uncountable]<br>(mais 10) |
| Exemplos | Today we studied about metals — including iron — at school.<br>It's many niggas now totin' iron. |
| Pronúncia | /ˈaɪ.ən/ UK · /ˈɑjən/ UK · /ˈaɪ.ɚn/ US |
| Notas | **Informação em falta:** Só tem o metal; falta o ferro de engomar. Proposta: Acrescentar «ferro de engomar». |

## 94. neither

| Campo | Conteúdo |
| --- | --- |
| ID | `en:neither:pronoun` |
| English | neither |
| POS | pronoun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Not either one of two. → **nenhum** |
| Exemplos | I’ve tried on both shirts, but neither fits properly.<br>Her words of advice will help neither of us. |
| Pronúncia | /ˈnaɪ.ðə/ UK · /ˈniː.ðə/ UK · /ˈnaɪ.ðɚ/ US |
| Notas | **Sem problema detetado.** |

## 95. much

| Campo | Conteúdo |
| --- | --- |
| ID | `en:much:determiner` |
| English | much |
| POS | determiner |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A large amount of. → **muito · um monte de**<br>s2. Used to indicate, demonstrate or compare the quantity of something. [in combinations such as 'as much']<br>s3. A great number of; many (people). [archaic, nonstandard]<br>s4. many ( + plural countable noun). [Caribbean, UK, regional] |
| Exemplos | Do you think I have much chance of catching the train on time?<br>After much discussion, we decided to set about the task with much enthusiasm. |
| Pronúncia | /mʌt͡ʃ/ UK · /mʊt͡ʃ/ · /mʌt͡ʃ/ US |
| Notas | **Sem problema detetado.** |

## 96. base

| Campo | Conteúdo |
| --- | --- |
| ID | `en:base:adjective` |
| English | base |
| POS | adjective |
| Português, por glosa | low: **baixo**<br>of inferior quality: **ruim**<br>immoral: **baixo** |
| Definições | s1. Low in height; short. [obsolete]<br>s2. Low in place or position.<br>s3. Of low value or degree. [obsolete]<br>s4. Of low social standing or rank; vulgar, common. [archaic]<br>(mais 7) |
| Exemplos | base coin<br>base bullion |
| Pronúncia | /beɪs/ · /bæɪs/ · /beːs/ IE |
| Notas | **Sem problema detetado.** |

## 97. level

| Campo | Conteúdo |
| --- | --- |
| ID | `en:level:adjective` |
| English | level |
| POS | adjective |
| Português, por glosa | same height at all places: **nivelado · plano**<br>at the same height as some reference: **nivelado**<br>being unvaried: **constante** |
| Definições | s1. The same height at all places; parallel to a flat ground.<br>s2. At the same height as some reference; constructed as level with.<br>s3. Unvaried in frequency.<br>s4. Unvaried in volume.<br>(mais 6) |
| Exemplos | This table isn't quite level; see how this marble rolls off it?<br>We tried to hang the pictures so that the bottom of the frames were level with the dark line in the wallpaper. |
| Pronúncia | /ˈlɛvəl/ |
| Notas | **Sem problema detetado.** |

## 98. come

| Campo | Conteúdo |
| --- | --- |
| ID | `en:come:preposition` |
| English | come |
| POS | preposition |
| Português, por glosa | — |
| Definições | s1. Used to indicate a point in time at or after which a stated event or situation occurs. |
| Exemplos | Leave it to settle for about three months and, come Christmas time, you'll have a delicious concoction to offer your guests.<br>Come retirement, their Social Security may turn out to be a lot less than they counted on. |
| Pronúncia | /kʌm/ UK · /kʌm/ US |
| Notas | **Informação em falta:** Sem tradução. O uso («come Monday») é real. Proposta: Acrescentar «quando chegar». |

## 99. see

| Campo | Conteúdo |
| --- | --- |
| ID | `en:see:interjection` |
| English | see |
| POS | interjection |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Introducing an explanation. → **veja só** |
| Exemplos | See, in order to win the full prize we would have to come up with a scheme to land a rover on the Moon. |
| Pronúncia | /siː/ UK · /si/ |
| Notas | **Erro menor:** «veja só» exprime surpresa; aqui introduz-se uma explicação. Proposta: Trocar por «é que» ou «sabes». |

## 100. not

| Campo | Conteúdo |
| --- | --- |
| ID | `en:not:conjunction` |
| English | not |
| POS | conjunction |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. And not. → **não** |
| Exemplos | I wanted a plate of shrimp, not a bucket of chicken.<br>He painted the car blue and black, not solid purple. |
| Pronúncia | /nɒt/ UK · /nɔt/ UK · /nɑt/ US |
| Notas | **Sem problema detetado.** |

# Muitos sentidos

## 101. break

| Campo | Conteúdo |
| --- | --- |
| ID | `en:break:noun` |
| English | break |
| POS | noun |
| Português, por glosa | instance of breaking something into pieces: **quebra**<br>physical space that opens up in something or between two things: **fenda · fresta**<br>rest or pause, usually from work: **pausa**<br>temporary split in romantic relationship: **tempo**<br>act of escaping: **fuga** |
| Definições | s1. An instance of breaking something into two or more pieces.<br>s2. A physical space that opens up in something or between two things.<br>s3. An interruption of continuity; departure from or rupture with something.<br>s4. A rest or pause, usually from work.<br>(mais 29) |
| Exemplos | The femur has a clean break and so should heal easily.<br>The sun came out in a break in the clouds. |
| Pronúncia | /bɹeɪk/ · /bɹɛk/ · /bɹiːk/ |
| Notas | **Sem problema detetado.** |

## 102. house

| Campo | Conteúdo |
| --- | --- |
| ID | `en:house:noun` |
| English | house |
| POS | noun |
| Português, por glosa | human abode: **casa**<br>archetypal structure of a human abode: **casa**<br>home for animal: **casa**<br>theatre: **teatro**<br>debating chamber for government politicians: **câmara**<br>an establishment, business: **casa**<br>dynasty, familiar descendance: **casa**<br>astrology: one of the twelve divisions of an astrological chart: **casa**<br>grouping of schoolchildren: **grupo**<br>children's game: **casinha** |
| Definições | s1. A structure built or serving as an abode of human beings. [countable, uncountable]<br>s2. An apartment building within a public housing estate. [Hong-Kong, countable, uncountable, used in names]<br>s3. A container; a thing which houses another. [countable, uncountable]<br>s4. Size and quality of residential accommodations; housing. [uncountable]<br>(mais 22) |
| Exemplos | This is my house and my family's ancestral home.<br>The former carriage house had been made over into a guest house. |
| Pronúncia | /haʊ̯s/ · /haws/ UK · /hʌʉ̯s/ |
| Variantes | hoose |
| Notas | **Erro menor:** «hice» é um plural humorístico mostrado como forma normal; «hoose» é dialetal. Proposta: Retirar ambos. |

## 103. web

| Campo | Conteúdo |
| --- | --- |
| ID | `en:web:noun` |
| English | web |
| POS | noun |
| Português, por glosa | a fold of tissue connecting the toes of certain birds: **palmura** |
| Definições | s1. The silken structure which a spider builds using silk secreted from the spinnerets at the caudal tip of its abdomen; a spiderweb.<br>s2. Any of several similar materials, such as that created by tent caterpillars.<br>s3. Any interconnected set of persons, places, or things, which, when diagrammed, resembles a spider's web. [broadly]<br>s4. A scheme. [broadly, figuratively]<br>(mais 23) |
| Exemplos | The sunlight glistened in the dew on the web.<br>web of lies |
| Pronúncia | /wɛb/ |
| Notas | **Informação em falta:** A tradução principal saiu porque a fonte a traz partida («rede fna»). Ficou só «palmura». Proposta: Acrescentar «teia» e «rede». |

## 104. hand

| Campo | Conteúdo |
| --- | --- |
| ID | `en:hand:noun` |
| English | hand |
| POS | noun |
| Português, por glosa | part of the fore limb: **mão**<br>index or pointer on a dial, such as on an analogue/analog clock: **ponteiro**<br>side; part; direction, either right or left: **direção**<br>servant, laborer, workman, trained for special duty; a performer: **mão de obra**<br>that which is, or may be, held in a hand at once: **mão · punhado · mão-cheia · mãozada**<br>set of cards held by a player in a card game: **mão**<br>bunch of bananas: **cacho · penca** |
| Definições | s1. The part of the forelimb below the forearm or wrist in humans and other primates, and the corresponding part in many other animals.<br>s2. A limb of certain animals, such as the foot of a hawk, or any one of the four extremities of a monkey.<br>s3. An index or pointer on a dial; such as the hour and minute hands on the face of an analog clock, which are used to indicate the time of day.<br>s4. The set of tiles held by a player.<br>s15. Handwriting; style of penmanship. → **letra**<br>(mais 23) |
| Exemplos | Her hands are really strong.<br>Large farms need many farm hands. |
| Pronúncia | /hænd/ UK · /hand/ UK · /hand/ |
| Notas | **Erro menor:** «direção» não traduz «on the right hand», e «mão de obra» é um coletivo, não uma pessoa. Proposta: Trocar por «lado» e «trabalhador». |

## 105. base

| Campo | Conteúdo |
| --- | --- |
| ID | `en:base:noun` |
| English | base |
| POS | noun |
| Português, por glosa | 1. something from which other things extend: **base**<br>2. starting point of thought: **base**<br>3. permanent structure for housing military: **base**<br>4. headquarters: **base · sede**<br>8. chemical compound that will neutralize an acid: **base**<br>9.1. safe zone in children's game: **pique**<br>9.2. baseball: one of the three places that a runner can stand in safety: **base**<br>10. lowermost part of a column: **base**<br>13. electronics: controlling terminal of a transistor: **base**<br>14. geometry: lowest side or face: **base**<br>16. math: number raised to the power of an exponent: **base** |
| Definições | s1. Something from which other things extend; a foundation. [countable, uncountable]<br>s2. A supporting, lower or bottom component of a structure or object. [countable, uncountable]<br>s3. The starting point of a logical deduction or thought; basis. [countable, uncountable]<br>s4. A site, structure, or both, usually durable and often permanent, for housing military personnel and materiel. [countable, uncountable]<br>(mais 32) |
| Exemplos | The logarithm to base 2 of 8 is 3. |
| Pronúncia | /beɪs/ · /bæɪs/ · /beːs/ IE |
| Ver também | `en:baseball:noun` |
| Notas | **Variante brasileira não marcada:** «pique», no jogo infantil, é brasileira. Proposta: Retirar ou trocar por «coito». |

## 106. play

| Campo | Conteúdo |
| --- | --- |
| ID | `en:play:noun` |
| English | play |
| POS | noun |
| Português, por glosa | playful activity: **jogo · brincadeira**<br>individual's performance in a sport: **jogo**<br>literary composition intended to be represented: **drama**<br>theatrical performance: **peça** |
| Definições | s1. Activity for amusement only, especially among the young. [uncountable]<br>s2. Similar activity in young animals, as they explore their environment and learn new skills. [uncountable]<br>s3. The conduct, or course, of a game. [uncountable]<br>s4. The sphere or circumstance in which a playing implement, such as a ball, is played or available to be played (see also in play, out of play). [also, figuratively, uncountable, with certain prepositions]<br>(mais 16) |
| Exemplos | Children learn through play.<br>This kind of play helps the young lion cubs develop their hunting skills. |
| Pronúncia | /ple(j)/ |
| Notas | **Sem problema detetado.** |

## 107. positive

| Campo | Conteúdo |
| --- | --- |
| ID | `en:positive:adjective` |
| English | positive |
| POS | adjective |
| Português, por glosa | legal: formally laid down: **positivo**<br>mathematics: greater than zero: **positivo**<br>characterised by constructiveness: **positivo**<br>physics: having more protons than electrons: **positivo**<br>grammar: describing the primary sense: **positivo** |
| Definições | s1. Included, present, characterized by affirmation.<br>s2. Formally laid down.<br>s3. Stated definitively and without qualification.<br>s4. Fully assured in opinion.<br>(mais 20) |
| Exemplos | I’m absolutely positive you've spelt that wrong.<br>A cation is a positive ion as it has more protons than electrons. |
| Pronúncia | /ˈpɑzɪtɪv/ US |
| Variantes | +ve |
| Notas | **Sem problema detetado.** |

## 108. course

| Campo | Conteúdo |
| --- | --- |
| ID | `en:course:noun` |
| English | course |
| POS | noun |
| Português, por glosa | sequence of events: **curso**<br>normal or customary sequence: **curso**<br>education: learning program: **curso · disciplina · matéria**<br>cooking: stage of a meal: **prato**<br>succession of one to another in office or duty: **turno**<br>path that something or someone moves along: **percurso**<br>itinerary of a race: **percurso**<br>sports: trajectory of a ball etc.: **trajetória**<br>nautical: direction of movement of a vessel: **curso**<br>intended passage of voyage: **curso**<br>row or file of objects: **fileira**<br>masonry: row of bricks: **fileira** |
| Definições | s1. A sequence of events.<br>s2. A normal or customary sequence.<br>s3. A programme, a chosen manner of proceeding.<br>s4. Any ordered process or sequence of steps.<br>(mais 21) |
| Exemplos | The normal course of events seems to be just one damned thing after another.<br>Doubts arose about the expediency of such a course in the present crisis. |
| Pronúncia | /kɜːs/ · /kuːɹs/ · /kʊɹs/ |
| Notas | **Sem problema detetado.** |

## 109. time

| Campo | Conteúdo |
| --- | --- |
| ID | `en:time:noun` |
| English | time |
| POS | noun |
| Português, por glosa | inevitable passing of events: **tempo**<br>quantity of availability in time: **tempo**<br>measurement of a quantity of time: **tempo**<br>extended period of time, defined or undefined: age, era, etc.: **tempo · época**<br>division of the day: particular moment or hour: **hora**<br>time of day, as indicated by a clock, etc: **horas**<br>measurement under some system of the time of day or moment in time: **horário**<br>numerical indication of a particular moment in time: **horário**<br>instance or occurrence: **vez**<br>ratio of comparison: **vez**<br>a personal experience: **tempo**<br>youth or young adulthood: **época**<br>slang: serving of a prison sentence: **pena**<br>person's experiences or biography: **hora** |
| Definições | s1. The inevitable progression into the future with the passing of present and past events. [uncountable]<br>s2. The feeling of the passage of events and their relative duration, as experienced by an individual. [uncountable]<br>s3. A dimension of spacetime with the opposite metric signature to space dimensions; the fourth dimension. [uncountable, usually]<br>s4. Change associated with the second law of thermodynamics; the physical and psychological result of increasing entropy. [uncountable]<br>(mais 22) |
| Exemplos | Time stops for nobody. the ebb and flow of time<br>Time flies when you're having fun. |
| Pronúncia | /taɪm/ · /taɪm/ CA · /tʌɪm/ |
| Notas | **Sem problema detetado.** |

## 110. open

| Campo | Conteúdo |
| --- | --- |
| ID | `en:open:verb` |
| English | open |
| POS | verb |
| Português, por glosa | to make something accessible: **abrir**<br>to make accessible to customers: **abrir**<br>to begin conducting business: **abrir**<br>to start (a campaign): **iniciar · começar**<br>to bring up (a topic): **abrir**<br>to become open: **abrir** |
| Definições | s1. To make or become accessible or clear for passage by moving from a shut position. [intransitive, transitive]<br>s2. To make or become clear by removal of objects and obstructions, so as to allow passage, access, or visibility. [intransitive, transitive]<br>s3. To unseal or uncover, or become unsealed or uncovered. [intransitive, transitive]<br>s4. To spread; to expand into a wider or looser position. [intransitive, transitive]<br>(mais 21) |
| Exemplos | Turn the doorknob to open the door.<br>The door opened all by itself. |
| Pronúncia | /ˈəʊ.pən/ UK · /ˈɒ.pɪn/ UK · /ˈoʊ.pən/ US |
| Notas | **Sem problema detetado.** |

## 111. field

| Campo | Conteúdo |
| --- | --- |
| ID | `en:field:noun` |
| English | field |
| POS | noun |
| Português, por glosa | land area free of woodland, cities, and towns; open country: **campo**<br>wide, open space used to grow crops or to hold farm animals: **campo · terreno**<br>place where a battle is fought: **campo**<br>sports: area reserved for playing a game: **campo**<br>physics: region affected by a particular force: **campo**<br>course of study or domain of knowledge or practice: **campo · domínio · área**<br>mathematics (algebra): a commutative ring satisfying the field axioms: **corpo**<br>computing: area of memory or storage reserved for a particular value: **campo** |
| Definições | s1. A land area free of woodland, cities, and towns; an area of open country.<br>s2. The open country near or belonging to a town or city. [plural-normally]<br>s3. A wide, open space that is used to grow crops or to hold farm animals, usually enclosed by a fence, hedge or other barrier.<br>s4. When coupled with a number (e.g. two-field) used to define types of crop rotation, denoting the number of different crop types (and possibly fallow) that are used.<br>(mais 22) |
| Exemplos | There are several species of wild flowers growing in this field.<br>There were some cows grazing in a field. |
| Pronúncia | /ˈfi(ː)ld/ |
| Ver também | `en:battlefield:noun` |
| Notas | **Sem problema detetado.** |

## 112. straight

| Campo | Conteúdo |
| --- | --- |
| ID | `en:straight:adjective` |
| English | straight |
| POS | adjective |
| Português, por glosa | not crooked or bent: **reto**<br>having all cylinders in a single row: **em linha**<br>direct, truthful, frank: **direto · honesto**<br>as it should be: **direito**<br>conventional: **convencional · engomadinho · almofadinha · careta · coxinha**<br>undiluted: **puro** |
| Definições | s1. Not crooked, curly, or bent; having a constant direction throughout its length.<br>s2. Direct, undeviating. [usually, of a path]<br>s3. Perfectly horizontal or vertical; not diagonal or oblique.<br>s4. Describing the bat as held so as not to incline to either side; on, or near a line running between the two wickets.<br>s15. Heterosexual. [colloquial] → **hétero**<br>(mais 22) |
| Exemplos | After four straight wins, Mudchester United are top of the league.<br>a straight Republican |
| Pronúncia | /stɹeɪt/ · /stɹaɪt/ |
| Notas | **Variante brasileira não marcada:** «engomadinho» e «almofadinha» são brasileiras. Proposta: Retirar as duas. |

## 113. square

| Campo | Conteúdo |
| --- | --- |
| ID | `en:square:noun` |
| English | square |
| POS | noun |
| Português, por glosa | type of polygon: **quadrado**<br>tool: **esquadro**<br>open space in a town: **praça**<br>cell in a grid: **casa**<br>second power: **quadrado**<br>slang: socially conventional person: **quadrado**<br>the # symbol on a telephone: **cerquilha**<br>unit of measurement of area: **quadrado** |
| Definições | s1. A polygon with four straight sides of equal length and four right angles; an equilateral rectangle; a regular quadrilateral.<br>s2. A cell in a grid.<br>s3. A square piece, part, or surface.<br>s4. The front of a woman's dress over the bosom, usually worked or embroidered.<br>(mais 22) |
| Exemplos | You may not move a piece to a square already occupied by one of your own pieces.<br>a square of glass |
| Pronúncia | /skwɛə(ɹ)/ · /skweɹ/ · /skweː/ AU |
| Notas | **Variante brasileira não marcada:** «cerquilha», para o símbolo #, é brasileira. Proposta: Trocar por «cardinal». |

## 114. deep

| Campo | Conteúdo |
| --- | --- |
| ID | `en:deep:adjective` |
| English | deep |
| POS | adjective |
| Português, por glosa | having its bottom far down: **fundo · profundo**<br>a long way inward: **profundo**<br>in extent in a direction away from the observer: **de fundo**<br>thick in a vertical direction: **espesso**<br>profound: **profundo**<br>of a sound or voice, low in pitch: **grave**<br>of a color, dark and highly saturated: **profundo**<br>difficult to awake from: **profundo** |
| Definições | s1. Extending far down from the top, or surface, to the bottom, literally or figuratively. [also, figuratively, of distance or position]<br>s2. Positioned far from the surface or other reference point, especially down through something or into something. [also, figuratively, of distance or position]<br>s3. Positioned far from the boundaries of or main approaches to (the specified place); interior. [also, figuratively, of a place, of distance or position]<br>s4. Far in extent in another (non-downwards, but generally also non-upwards) direction, especially front-to-back. [also, figuratively, of distance or position]<br>s7. Voluminous. [also, figuratively, of distance or position] → **fundo**<br>(mais 16) |
| Exemplos | The lake is extremely deep.<br>We hiked into a deep valley between tall mountains. |
| Pronúncia | /diːp/ |
| Notas | **Sem problema detetado.** |

## 115. bad

| Campo | Conteúdo |
| --- | --- |
| ID | `en:bad:adjective` |
| English | bad |
| POS | adjective |
| Português, por glosa | unfavorable; negative: **ruim · mau**<br>not suitable or fitting: **mau · errado**<br>not appropriate, of manners etc.: **ruim · mau · feio**<br>tricky; stressful; unpleasant: **mau · desagradável**<br>evil, wicked: **mau · malvado · ruim**<br>faulty; not functional: **quebrado · enguiçado · estragado**<br>of breath: malodorous: **mau · ruim** |
| Definições | s1. Bold, daring, and tough. [slang]<br>s2. Good, superlative, excellent, cool. [slang]<br>s3. Overly promiscuous, licentious. [US, slang]<br>s4. Very attractive; hot, sexy. [slang, of a woman]<br>(mais 24) |
| Exemplos | He's the baddest guy in town!<br>Man, that new car you bought is bad! |
| Pronúncia | /bæd/ · /bæːd/ AU · /bɛd/ NZ |
| Notas | **Variante brasileira não marcada:** «enguiçado» e «quebrado», para algo avariado, são brasileiras. Proposta: Trocar por «avariado». |

# Traduções ambíguas

## 116. mass

| Campo | Conteúdo |
| --- | --- |
| ID | `en:mass:noun` |
| English | mass |
| POS | noun |
| Português, por glosa | quantity of matter cohering together to make one body: **massa**<br>large quantity; sum: **monte**<br>principal part: **grosso**<br>physics: quantity of matter which a body contains: **massa**<br>medicine: palpable or visible abnormal globular structure: **massa**<br>lower classes: **massas · plebe**<br>religion: Eucharist: **eucaristia**<br>religion: celebration of the Eucharist: **missa**<br>religion: sacrament of the Eucharist: **comunhão**<br>musical setting of parts of the mass: **missa** |
| Definições | s1. A quantity of matter cohering so as to make one body, or an aggregation of particles or things which collectively make one body or quantity, usually of considerable size. [countable, physical, uncountable]<br>s2. Precious metal, especially gold or silver. [countable, obsolete, physical, uncountable]<br>s3. A measure of the inertia of a mass of matter, one of four fundamental properties of matter. SI unit of mass: kilogram. [countable, physical, uncountable]<br>s4. A medicinal substance made into a cohesive, homogeneous lump, of consistency suitable for making pills. [countable, physical, uncountable]<br>(mais 12) |
| Exemplos | blue mass<br>The mass of spectators didn't see the infraction on the field. |
| Pronúncia | /mæs/ · /mas/ UK · /mɛs/ NZ |
| Notas | **Sem problema detetado.** |

## 117. care

| Campo | Conteúdo |
| --- | --- |
| ID | `en:care:verb` |
| English | care |
| POS | verb |
| Português, por glosa | to be concerned about: **preocupar-se · importar-se · ligar**<br>to look after: **cuidar**<br>to want, politely: **gostar** |
| Definições | s1. To be concerned (about), to have an interest (in); to feel concern (about). [intransitive, transitive]<br>s2. To want, to desire; to like; to be inclined towards or interested in. [formal, intransitive, polite, in the negative]<br>s3. To be affected by, to treat as relevant for a subsequent course of action. [broadly, informal, intransitive]<br>s4. (with for) To look after or look out for. [intransitive]<br>(mais 1) |
| Exemplos | She doesn’t care what you think.<br>I don’t care, I’m still going. |
| Pronúncia | /kɛə/ UK · /kɛɚ/ US · /kɪə(ɹ)/ US |
| Notas | **Sem problema detetado.** |

## 118. picture

| Campo | Conteúdo |
| --- | --- |
| ID | `en:picture:noun` |
| English | picture |
| POS | noun |
| Português, por glosa | representation of visible reality produced by drawing, etc: **figura · imagem**<br>photograph: **fotografia · foto**<br>cinema: **cinema** |
| Definições | s1. A representation of anything (as a person, a landscape, a building) upon canvas, paper, or other surface, by drawing, painting, printing, photography, etc.<br>s2. An image; a representation as in the imagination.<br>s3. A painting.<br>s4. A photograph.<br>(mais 9) |
| Exemplos | There was a picture hanging above the fireplace.<br>I took a picture of the church. |
| Notas | **Sem problema detetado.** |

## 119. key

| Campo | Conteúdo |
| --- | --- |
| ID | `en:key:noun` |
| English | key |
| POS | noun |
| Português, por glosa | device designed to open and close a lock: **chave**<br>crucial step: **chave**<br>small guide explaining symbols or terminology: **legenda**<br>button on a typewriter or computer keyboard: **tecla**<br>part of a piano or musical keyboard: **tecla**<br>scale of musical notes: **clave**<br>cryptography: piece of information used to encode or decode: **chave**<br>computing: field of a database constrained to be unique: **chave**<br>computing: field in a record used as a search argument: **chave**<br>computing: value uniquely identifying entry in associative array: **chave · índice**<br>in basketball: **garrafão** |
| Definições | s1. An object designed to open and close a lock or to activate or deactivate something, especially a length of metal inserted into a narrow opening on the lock to which it is matched (keyed). [countable]<br>s2. A card or fob that electronically signals a lock to open. [countable]<br>s3. A piece of information (e.g., a password or passphrase) used to encode or decode a message or messages. [countable, figuratively]<br>s4. A password restricting access to an IRC channel. [Internet, countable]<br>(mais 38) |
| Exemplos | This key is to the backdoor.<br>insert the key into the lock (formal); put the key in the lock (informal) |
| Pronúncia | /kiː/ UK · /ki/ US |
| Variantes | ki · keye · kee · cay |
| Notas | **Erro grave:** Em música, «key» é «tom» ou «tonalidade»; «clave» é «clef». Há também variantes antigas («keye», «kee»). Proposta: Trocar por «tom» e «tonalidade». |

## 120. drop

| Campo | Conteúdo |
| --- | --- |
| ID | `en:drop:noun` |
| English | drop |
| POS | noun |
| Português, por glosa | small quantity of liquid, just large enough to hold its own round shape through surface tension: **pingo · gota**<br>small, round piece of hard candy: **dropes**<br>(online gaming, video games) item dropped by a defeated enemy: **drop**<br>act of moving downwards under the force of gravity: **queda**<br>confection: **doce de alcaçuz** |
| Definições | s1. A small quantity of liquid, just large enough to hold its own rounded shape through surface tension, especially one that falls from a source of liquid. [also, figuratively]<br>s2. A dose of liquid medicine in the form of a drop (sense 1). [also, figuratively]<br>s3. A liquid medicine that is intended to be administered in drops (sense 1). [also, figuratively, in-plural]<br>s4. A very small quantity of liquid, or (by extension) of anything. [figuratively]<br>(mais 34) |
| Exemplos | Put three drops of oil into the mixture.<br>ear drops    eye drops |
| Pronúncia | /dɹɒp/ UK · /dɹɑp/ US |
| Notas | **Variante brasileira não marcada:** «dropes» é brasileira. Proposta: Trocar por «rebuçado». |

## 121. bank

| Campo | Conteúdo |
| --- | --- |
| ID | `en:bank:noun` |
| English | bank |
| POS | noun |
| Português, por glosa | institution: **banco**<br>branch office: **banco**<br>controller of a card game: **banqueiro**<br>fund used in transacting business: **caixa**<br>gambling: banker's funds: **banca**<br>fund of pieces to draw from: **monte**<br>storage for important goods: **banco**<br>device used to store coins or currency: **cofre**<br>edge of river or lake: **margem · ribeira**<br>an underwater area of higher elevation, a sandbank: **banco**<br>embankment, an earth slope: **talude** |
| Definições | s1. An institution where one can place and borrow money and take care of financial affairs. [countable]<br>s2. A branch office of such an institution. [countable]<br>s3. An underwriter or controller of a card game. [countable]<br>s4. A fund from deposits or contributions, to be used in transacting business; a joint stock or capital. [countable]<br>(mais 24) |
| Exemplos | blood bank; data bank; sperm bank<br>If you want to buy a bicycle, you need to put the money in your piggy bank. |
| Pronúncia | /ˈbæŋk/ · /ˈbaŋk/ UK · /ˈbɛŋk/ NZ |
| Notas | **Sem problema detetado.** |

## 122. remain

| Campo | Conteúdo |
| --- | --- |
| ID | `en:remain:verb` |
| English | remain |
| POS | verb |
| Português, por glosa | to stay behind while others withdraw: **ficar · permanecer · sobrar · restar · remanescer · sobejar**<br>to be left over after a portion is removed: **sobrar · restar**<br>to continue unchanged: **permanecer · continuar** |
| Definições | s1. To stay after others or other parts have been removed or otherwise disappeared.<br>s2. To be left after a number or quantity has been subtracted or cut off; to be left as not included or comprised.<br>s3. To continue unchanged in place, form, or condition, or undiminished in quantity; to abide; to stay; to endure; to last.<br>s4. To await; to be left to. → **esperar**<br>(mais 1) |
| Exemplos | After three rounds of interviews, only 5 candidates remained.<br>I like to make more than enough food if I have people round for dinner, so I can eat my way through what remains in the following days. |
| Pronúncia | /ɹɪˈmeɪn/ |
| Notas | **Sem problema detetado.** |

## 123. feel

| Campo | Conteúdo |
| --- | --- |
| ID | `en:feel:verb` |
| English | feel |
| POS | verb |
| Português, por glosa | transitive: to sense by touch: **apalpar · tocar · sentir**<br>transitive: to experience an emotion or other mental state about: **sentir · sentir-se**<br>intransitive: to search by touching: **palpar · tatear**<br>intransitive: to experience an emotion or other mental state: **sentir**<br>copulative: to seem: **parecer** |
| Definições | s1. To become aware of through the skin; to use the sense of touch on. [copulative, transitive]<br>s2. To find one's way (literally or figuratively) by touching or using cautious movements. [transitive]<br>s3. To receive information by touch or by any neurons other than those responsible for sight, smell, taste, or hearing. [intransitive]<br>s4. To search by sense of touch. [intransitive]<br>(mais 8) |
| Exemplos | You can feel a heartbeat if you put your fingers on your breast.<br>I felt cold and miserable all night. |
| Pronúncia | /fiːl/ |
| Ver também | `en:feeling:adjective` · `en:feeling:noun` |
| Notas | **Sem problema detetado.** |

## 124. land

| Campo | Conteúdo |
| --- | --- |
| ID | `en:land:noun` |
| English | land |
| POS | noun |
| Português, por glosa | part of Earth that is not covered by oceans or other bodies of water: **terra**<br>real estate or landed property: **terra · propriedade · terreno**<br>country or region: **terra · região · país**<br>someone's homeplace: **terra · terra natal · pátria**<br>ground that is suitable for farming: **terra** |
| Definições | s1. The part of Earth which is not covered by oceans or other bodies of water. [countable, uncountable]<br>s2. Real estate or landed property; a partitioned and measurable area which is owned and acquired and on which buildings and structures can be built and erected. [countable, uncountable]<br>s3. A country or region. [countable, uncountable]<br>s4. A person's country of origin and/or homeplace; homeland. [countable, uncountable]<br>(mais 14) |
| Exemplos | Most insects live on land.<br>There are 50 acres of land in this estate. |
| Pronúncia | /lænd/ |
| Notas | **Sem problema detetado.** |

## 125. jack

| Campo | Conteúdo |
| --- | --- |
| ID | `en:jack:noun` |
| English | jack |
| POS | noun |
| Português, por glosa | device for raising and supporting a heavy object: **macaco**<br>male animal: **macho**<br>male ass (the animal): **burro**<br>surface mounted connector: **jack · soquete · jaque**<br>target ball in bowls: **bolim**<br>nautical: small flag at bow of ship: **jaque · jaco**<br>nautical: naval ensign: **jaque (pt-PT)**<br>military: coarse medieval coat of defense: **brigantina**<br>fish in the Carangidae family: **xaréu**<br>part of the harpsichord: **saltador**<br>female ended electrical connector: **soquete** |
| Definições | s1. A name applied to a hypothetical or typical man. [capitalized]<br>s2. A man, a fellow; a typical man; men in general. [US, countable]<br>s3. A sailor. [colloquial]<br>s4. A policeman or detective; (Australia) a military policeman. [slang]<br>(mais 42) |
| Exemplos | She used a jack to lift her car and changed the tire.<br>telephone jack |
| Pronúncia | /ˈd͡ʒæk/ |
| Variantes | jak |
| Notas | **Variante brasileira não marcada:** «soquete», para o conector, é brasileira. Proposta: Retirar; manter «jack». |

## 126. whom

| Campo | Conteúdo |
| --- | --- |
| ID | `en:whom:pronoun` |
| English | whom |
| POS | pronoun |
| Português, por glosa | what person; object of a verb (accusative): **o que · quem**<br>what person or people, object of a preposition (dative): **o que · quem**<br>relative pronoun (object): **quem · que · o qual · a qual · os quais · as quais** |
| Definições | s1. As the object of a verb. [formal, interrogative, often]<br>s2. As the object of a preposition. [formal, interrogative, often]<br>s3. Used to refer to a previously mentioned person or people. [formal, often, relative]<br>s4. The person(s) whom; whomever. [formal, often]<br>(mais 1) |
| Exemplos | Whom did you ask?<br>To whom are you referring? |
| Pronúncia | /huːm/ UK · /hʉwm/ UK · /hum/ |
| Notas | **Erro grave:** «o que» não se refere a pessoas, e «whom» refere-se sempre. «of who» também não é uma forma de «whom». Proposta: Deixar só «quem»; retirar a forma. |

## 127. source

| Campo | Conteúdo |
| --- | --- |
| ID | `en:source:noun` |
| English | source |
| POS | noun |
| Português, por glosa | the person, place or thing from which something (information, goods, etc.) comes or is acquired: **origem · fonte**<br>spring etc.: **nascente · cabeceira · exsurgência**<br>informant: **fonte** |
| Definições | s1. The person, place, or thing from which something (information, goods, etc.) comes or is acquired.<br>s2. Spring; fountainhead; wellhead; any collection of water on or under the surface of the ground in which a stream originates.<br>s3. A reporter's informant.<br>s4. Source code.<br>(mais 3) |
| Exemplos | The accused refused to reveal the source of the illegal drugs she was selling.<br>The main sources of the Euphrates River are the Karasu and Murat Rivers. |
| Pronúncia | /sɔːs/ UK · /sɔɹs/ · /soːs/ |
| Notas | **Sem problema detetado.** |

## 128. party

| Campo | Conteúdo |
| --- | --- |
| ID | `en:party:noun` |
| English | party |
| POS | noun |
| Português, por glosa | law: particular side in a contract or legal action: **parte**<br>someone who takes part: **participante**<br>group of people forming one side in a given dispute, contest etc.: **partido**<br>military: discrete detachment of troops: **destacamento**<br>social gathering: **festa · balada**<br>online gaming: player characters organized into a single group: **party · grupo**<br>video games: group of characters controlled by the player: **party · grupo** |
| Definições | s1. A person or group of people constituting one side in a legal proceeding, such as in a legal action or a contract.<br>s2. A person; an individual. [dated, humorous, slang, vulgar]<br>s3. With to: someone who takes part in an action or affair; an accessory. [dated, humorous, slang, vulgar]<br>s4. A group of people forming one side in a given dispute, contest, etc., or united in maintaining a cause, policy, or opinion in opposition to others; a faction. [archaic, broadly]<br>(mais 13) |
| Exemplos | The contract requires that the party of the first part pay the fee.<br>He is a queer party. |
| Pronúncia | /ˈpɑːti/ UK · /ˈpɑɹti/ · /ˈpɐːti/ |
| Notas | **Variante brasileira não marcada:** «balada», para festa, é brasileira. Proposta: Retirar. |

## 129. rock

| Campo | Conteúdo |
| --- | --- |
| ID | `en:rock:noun` |
| English | rock |
| POS | noun |
| Português, por glosa | natural mineral aggregate: **rocha · pedra**<br>mass of projecting rock: **rocha**<br>large stone or boulder: **rocha**<br>hill or island without vegetation: **rochedo**<br>precious stone or gem: **pedra**<br>lump of ice: **cubo de gelo · cubo**<br>closed hand in rock paper scissors: **pedra** |
| Definições | s1. A style of music characterized by basic drum-beat, generally 4/4 riffs, based on (usually electric) guitar, bass guitar, drums, keyboards (often), and vocals. [uncountable] → **rock**<br>s2. The naturally occurring aggregate of solid mineral matter that constitutes a significant part of the earth's crust. [uncountable]<br>s3. A mass of stone projecting out of the ground or water. [countable, uncountable]<br>s4. A boulder or large stone; or (US, Canada) a smaller stone; a pebble. [Ireland, UK, countable, uncountable]<br>(mais 22) |
| Exemplos | The face of the cliff is solid rock.<br>The ship crashed on the rocks. |
| Pronúncia | /ɹɒk/ · /ɹɔk/ · /ɹɑk/ US |
| Notas | **Sem problema detetado.** |

## 130. garden

| Campo | Conteúdo |
| --- | --- |
| ID | `en:garden:noun` |
| English | garden |
| POS | noun |
| Português, por glosa | piece of land outside with flowers and plants: **jardim**<br>gardens with public access: **parque**<br>grounds at the front or back of a house: **quintal**<br>slang: the pubic hair: **brenha · matagal** |
| Definições | s1. An outdoor area containing one or more types of plants, usually plants grown for food or ornamental purposes.<br>s2. Such an ornamental place to which the public have access. [in-plural]<br>s3. Taking place in, or used in, such a garden. [attributive]<br>s4. An ornamental garden featuring plants and other features to attract, house, conserve, benefit and/or display certain animals. [broadly]<br>(mais 5) |
| Exemplos | flower garden; herb garden; rose garden; vegetable garden<br>You can spend the afternoon walking around the town gardens. |
| Pronúncia | /ˈɡɑː.d(ə)n/ UK · /ˈɡɑɹ.d(ə)n/ · /ˈɡäː.d(ə)n/ AU |
| Notas | **Sem problema detetado.** |

## 131. be

| Campo | Conteúdo |
| --- | --- |
| ID | `en:be:verb` |
| English | be |
| POS | verb |
| Português, por glosa | auxiliary: used to form the passive voice: **ser**<br>auxiliary (archaic in English): used to form the perfect aspect with certain intransitive verbs: **ser · ter**<br>used to indicate that the values on either side of an equation are the same: **ser · dar**<br>used to indicate that the subject plays the role of the predicate nominal: **ser**<br>used to indicate that the subject has the qualities described by an adjective: **ser · estar**<br>used to link a subject to a count or measurement: **ter**<br>intransitive, non-copulative (usually literary in English): to exist; to have real existence: **ser · haver · existir**<br>to occur, take place: **ser**<br>elliptical form of "be here", "go to and return from" or similar: **estar · ter** |
| Definições | s1. Used with past participles of verbs to form the passive voice. [auxiliary]<br>s2. Used with present participles of verbs to form the continuous aspect.<br>s3. Used with to-infinitives of verbs to express intent, obligation, appropriateness, or relative future occurrence.<br>s4. Used with past participles of certain intransitive verbs to form the perfect aspect.<br>s7. Used to declare the subject and object identical or equivalent. → **ser**<br>s10. Used to indicate that the subject has the qualities described by a noun or noun phrase. → **ser · estar**<br>s12. Used to state the age of a subject in years. [with a cardinal numeral] → **ter**<br>s18. Used to indicate ambient conditions such as weather, light, noise or air quality. [impersonal, often, with it as a dummy subject] → **fazer · estar**<br>s22. To occupy a place. → **estar**<br>(mais 15) |
| Exemplos | The dog was saved by the boy.<br>The woman is walking. |
| Variantes | bee |
| Ver também | `en:beer:noun` · `en:maybe:adverb` |
| Notas | **Erro menor:** «Ver também» aponta para «beer» (cerveja): a fonte quer dizer «be» + «-er», outra palavra. A variante «bee» é antiga. Proposta: Retirar a ligação e a variante. |

## 132. report

| Campo | Conteúdo |
| --- | --- |
| ID | `en:report:verb` |
| English | report |
| POS | verb |
| Português, por glosa | to relate details of: **relatar**<br>to notify formally: **notificar**<br>to write news reports: **cobrir · dar notícia**<br>to appear or present oneself: **apresentar-se** |
| Definições | s1. To relate details of (an event or incident); to recount, describe (something). [intransitive, transitive]<br>s2. To repeat (something one has heard), to retell; to pass on, convey (a message, information etc.). [transitive]<br>s3. To take oneself (to someone or something) for guidance or support; to appeal. [obsolete, reflexive]<br>s4. To notify someone of (particular intelligence, suspicions, illegality, misconduct etc.); to make notification to relevant authorities; to submit a formal report of. [formal, transitive]<br>(mais 9) |
| Exemplos | For insurance reasons, I had to report the theft to the local police station.<br>If you do that again I'll report you to the boss. |
| Pronúncia | /ɹɪˈpɔːt/ UK · /ɹɪˈpoɹt/ · /ɹəˈpoɹt/ |
| Notas | **Sem problema detetado.** |

## 133. medium

| Campo | Conteúdo |
| --- | --- |
| ID | `en:medium:noun` |
| English | medium |
| POS | noun |
| Português, por glosa | nature of the surrounding environment: **meio**<br>format for communicating or presenting information: **meio**<br>nutrient solution for the growth of cells in vitro: **médio · meio**<br>means, channel or agency by which an aim is achieved: **mediador**<br>logic: middle term of a syllogism: **médio**<br>someone who supposedly conveys information from the spirit world: **médium**<br>average; sometimes the mathematical mean: **média**<br>the size medium: **médio** |
| Definições | s1. The material of the surrounding environment, e.g. solid, liquid, gas, vacuum, or a specific substance such as a solvent.<br>s2. The materials or empty space through which signals, waves, or forces pass.<br>s3. A format for communicating or presenting information.<br>s4. A nutrient substance, commonly a solution or solid, for the growth of cells in vitro.<br>(mais 14) |
| Exemplos | Cable TV is an inexpensive advertising medium.<br>Acrylics, oils, charcoal, and gouache are all mediums I used in my painting. |
| Pronúncia | /ˈmiː.di.əm/ |
| Notas | **Erro menor:** «mediador» é uma pessoa; aqui trata-se de um meio. Proposta: Trocar por «meio». |

## 134. north

| Campo | Conteúdo |
| --- | --- |
| ID | `en:north:adjective` |
| English | north |
| POS | adjective |
| Português, por glosa | of or pertaining to the north: **do norte · nortenho · nortista · setentrional**<br>toward the north: **ao norte**<br>meteorology: of wind, from the north: **norte** |
| Definições | s1. Of or pertaining to the north; northern. [not-comparable]<br>s2. Toward the north; northward. [not-comparable]<br>s3. Of wind, from the north. [not-comparable]<br>s4. Pertaining to the part of a corridor used by northbound traffic. [not-comparable]<br>(mais 2) |
| Exemplos | He lived in north Germany.<br>She entered through the north gate. |
| Pronúncia | /nɔːθ/ UK · /noːθ/ · /noɹθ/ |
| Notas | **Sem problema detetado.** |

## 135. little

| Campo | Conteúdo |
| --- | --- |
| ID | `en:little:adjective` |
| English | little |
| POS | adjective |
| Português, por glosa | small in size: **pequeno**<br>insignificant, trivial: **menor · pequeno**<br>very young: **pequenino**<br>(of a sibling) younger: **mais novo**<br>small in number, few: **pequeno · pouco** |
| Definições | s1. Small, not large, limited, particularly<br>s2. Small, limited in size.<br>s3. Short, limited in extent.<br>s4. Brief, limited in duration.<br>(mais 10) |
| Exemplos | This is a little table.<br>It’s only a little ways now. |
| Pronúncia | /ˈlɪ.tl̩/ · /ˈlɘ.tl̩/ NZ · /lɪʈl̩/ |
| Variantes | lil · li'l · li'l' · lit'l · leetle · lickle · liddle · litle · lytel · littel |
| Notas | **Erro menor:** Dez variantes dialetais ou antigas, sem marca («lytel», «leetle»…). A definição 1 termina em «particularly», sem o resto. Proposta: Retirar as variantes, exceto «li'l». |

# Geral

## 136. both

| Campo | Conteúdo |
| --- | --- |
| ID | `en:both:determiner` |
| English | both |
| POS | determiner |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Each of the two; one and the other; referring to two individuals or items. → **ambos** |
| Exemplos | Both (the/my) children are such dolls.<br>Which one do you need? ―I need both of them. |
| Pronúncia | /boʊθ/ · /bəʊθ/ · /bəwθ/ UK |
| Variantes | bothe |
| Notas | **Erro menor:** «bothe» é uma grafia antiga, sem marca na fonte. Proposta: Retirar a variante. |

## 137. long

| Campo | Conteúdo |
| --- | --- |
| ID | `en:long:verb` |
| English | long |
| POS | verb |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To take a long position in. [transitive]<br>s2. To be appropriate to, to pertain or belong to. [archaic]<br>s3. To await, aspire, desire greatly (something to occur or to be true). [intransitive] → **ansiar · suspirar**<br>s4. To belong. [obsolete] |
| Exemplos | She longed for him to come back. |
| Pronúncia | /lɒŋ/ UK · /laŋ/ UK · /lɔŋ/ AU |
| Variantes | lang |
| Ver também | `en:long-for:verb` |
| Notas | **Erro menor:** A definição 1 é de finanças («take a long position») e a variante «lang» é dialetal. Proposta: Retirar a variante; a ordem dos sentidos fica para outra etapa. |

## 138. direction

| Campo | Conteúdo |
| --- | --- |
| ID | `en:direction:noun` |
| English | direction |
| POS | noun |
| Português, por glosa | theoretical line: **direção**<br>work of the director: **direção** |
| Definições | s1. A theoretical line (physically or mentally) followed from a point of origin or towards a destination. May be relative (e.g. up, left, outbound, dorsal), geographical (e.g. north), rotational (e.g. clockwise), or with res [countable, uncountable]<br>s2. A general trend for future action. [countable, uncountable]<br>s3. Guidance, instruction. [countable, uncountable]<br>s4. The work of the director in cinema or theater; the skill of directing a film, play etc. [countable, uncountable]<br>(mais 2) |
| Exemplos | Keep going in the same direction.<br>The trombonist looked to the bandleader for direction. |
| Pronúncia | /dɪˈɹɛk.ʃən/ · /daɪˈɹɛk.ʃən/ · /dɪˈɹek.ʃən/ AU |
| Ver também | `en:director:noun` |
| Notas | **Sem problema detetado.** |

## 139. fewer

| Campo | Conteúdo |
| --- | --- |
| ID | `en:fewer:determiner` |
| English | fewer |
| POS | determiner |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. Less; a smaller amount of something non-integral commonly expressed as an integer [hypercorrect] → **menos** |
| Exemplos | — |
| Pronúncia | /ˈfjuː.ɚ/ US |
| Notas | **Erro grave:** Só tem o uso hipercorreto («fewer» por «less»). O sentido normal é excluído por ser o comparativo de «few». Proposta: Retirar a entrada e deixar «fewer» como forma de «few». |

## 140. clearly

| Campo | Conteúdo |
| --- | --- |
| ID | `en:clearly:adverb` |
| English | clearly |
| POS | adverb |
| Português, por glosa | (modal) without a doubt, obviously: **claro**<br>(degree) to a degree clearly discernible: **claramente** |
| Definições | s1. In a clear manner. → **claramente**<br>s2. Without a doubt; obviously. [modal]<br>s3. To a degree clearly discernible. |
| Exemplos | He enunciated every syllable clearly.<br>Clearly, the judge erred in his opinion. |
| Pronúncia | /ˈklɪɚli/ US · /ˈklɪəli/ UK · /ˈkliːɹli/ |
| Notas | **Sem problema detetado.** |

## 141. Central African Republic

| Campo | Conteúdo |
| --- | --- |
| ID | `en:central-african-republic:noun` |
| English | Central African Republic |
| POS | noun |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. A country in Central Africa. Capital and largest city: Bangui. Formerly called Ubangi-Shari. [proper noun] → **República Centro-Africana** |
| Exemplos | — |
| Pronúncia | /ˈsɛntɹəl ˈæfɹɪkən ɹɪˈpʌblɪk/ |
| Notas | **Sem problema detetado.** |

## 142. wood

| Campo | Conteúdo |
| --- | --- |
| ID | `en:wood:noun` |
| English | wood |
| POS | noun |
| Português, por glosa | substance: **madeira**<br>wood from a particular species: **madeira**<br>woodland: **bosque**<br>slang: an erection: **tusa · tesão** |
| Definições | s1. The substance making up the central part of the trunk and branches of a tree. Used as a material for construction, to manufacture various items, etc. or as fuel. [uncountable]<br>s2. The wood from a particular species of tree. [countable]<br>s3. A forested or wooded area. [countable, often, as plurale tantum]<br>s4. Firewood. [countable, uncountable] → **lenha**<br>(mais 5) |
| Exemplos | This table is made of wood.<br>There was lots of wood on the beach. |
| Pronúncia | /wʊd/ · /wɵd/ UK · /wʉd/ |
| Notas | **Sem problema detetado.** |

## 143. a little

| Campo | Conteúdo |
| --- | --- |
| ID | `en:a-little:adverb` |
| English | a little |
| POS | adverb |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To a small extent or degree. [not-comparable] → **um pouco**<br>s2. Slightly. [not-comparable]<br>s3. Very. [UK, not-comparable]<br>s4. A lot. [UK, not-comparable]<br>(mais 1) |
| Exemplos | The door was opened a little.<br>Helping not a little was a squad of volunteers. |
| Notas | **Sem problema detetado.** |

## 144. man

| Campo | Conteúdo |
| --- | --- |
| ID | `en:man:verb` |
| English | man |
| POS | verb |
| Português, por glosa | to supply with staff or crew: **tripular** |
| Definições | s1. To supply (something) with staff or crew (of either sex). [transitive]<br>s2. To take up position in order to operate (something). [transitive] → **operar**<br>s3. To brace (oneself), to fortify or steel (oneself) in a manly way. (Compare man up.) [dated, possibly, reflexive]<br>s4. To wait on, attend to or escort. [obsolete, transitive]<br>(mais 1) |
| Exemplos | The ship was manned with a small crew.<br>Man the machine guns! |
| Pronúncia | /ˈmæn/ · /ˈman/ UK · /ˈmæːn/ AU |
| Notas | **Sem problema detetado.** |

## 145. input

| Campo | Conteúdo |
| --- | --- |
| ID | `en:input:verb` |
| English | input |
| POS | verb |
| Português, por glosa | ligado aos sentidos, abaixo |
| Definições | s1. To put in; put on. [intransitive]<br>s2. To enter data. [transitive] → **entrar**<br>s3. To accept data that is entered. [transitive] |
| Exemplos | The user inputs his date of birth and the computer displays his age. |
| Pronúncia | /ˈɪnpʊt/ · /ˈɪmpʊt/ · /ˈɪnpɵt/ UK |
| Notas | **Erro grave:** «entrar» não traduz «to enter data». Proposta: Trocar por «introduzir» e «inserir». |

## 146. influence

| Campo | Conteúdo |
| --- | --- |
| ID | `en:influence:verb` |
| English | influence |
| POS | verb |
| Português, por glosa | transitive: to exert an influence upon: **influenciar · influir**<br>intransitive: to exert influence: **influenciar** |
| Definições | s1. To have an effect on by using gentle or subtle action; to exert an influence upon; to modify, bias, or sway; to persuade or induce. [transitive]<br>s2. To exert, make use of one's influence. [intransitive]<br>s3. To cause to flow in or into; infuse; instill. [obsolete, transitive] |
| Exemplos | The politician wants to influence the public.<br>I must admit that this book influenced my outlook on life. |
| Pronúncia | /ˈɪn.flu.əns/ · /ɪnˈflu.əns/ US |
| Notas | **Sem problema detetado.** |

## 147. participation

| Campo | Conteúdo |
| --- | --- |
| ID | `en:participation:noun` |
| English | participation |
| POS | noun |
| Português, por glosa | act of participating: **participação** |
| Definições | s1. The act of participating, of taking part in something. [countable, uncountable]<br>s2. The state of being related to a larger whole. [countable, uncountable]<br>s3. The process during which individuals, groups and organizations are consulted about or have the opportunity to become actively involved in a project or program of activity. [countable, uncountable]<br>s4. An ownership interest or profit-sharing right. [countable, uncountable] |
| Exemplos | a decision made based on the participation of the shareholders |
| Pronúncia | /pɑːˌtɪs.ɪˈpeɪ.ʃən/ UK · /pɑɹˌtɪs.ɪˈpeɪ.ʃən/ · /pɑɹˌtɪs.əˈpeɪ.ʃən/ |
| Notas | **Sem problema detetado.** |

## 148. Vietnam

| Campo | Conteúdo |
| --- | --- |
| ID | `en:vietnam:noun` |
| English | Vietnam |
| POS | noun |
| Português, por glosa | — |
| Definições | s1. A country in Southeast Asia. Official name: Socialist Republic of Vietnam. Capital: Hanoi. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˌviːətˈnɑːm/ UK · /ˌviːətˈnæm/ UK · /ˌvjɛtˈnɑːm/ UK |
| Variantes | Viet-Nam · Viet Nam |
| Ver também | `en:vietnamese:adjective` · `en:vietnamese:noun` |
| Notas | **Informação em falta:** A fonte não tem tradução portuguesa. Proposta: Acrescentar «Vietname». |

## 149. Gambia

| Campo | Conteúdo |
| --- | --- |
| ID | `en:gambia:noun` |
| English | Gambia |
| POS | noun |
| Português, por glosa | The Republic of The Gambia: **Gâmbia** |
| Definições | s1. A country in West Africa. Official name: Republic of The Gambia. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˈɡæm.bi.ə/ |
| Notas | **Sem problema detetado.** |

## 150. Azerbaijan

| Campo | Conteúdo |
| --- | --- |
| ID | `en:azerbaijan:noun` |
| English | Azerbaijan |
| POS | noun |
| Português, por glosa | country in the Caucasus: **Azerbaijão** |
| Definições | s1. A country in the South Caucasus in Asia and Europe. Official name: Republic of Azerbaijan. Capital: Baku. [proper noun] |
| Exemplos | — |
| Pronúncia | /ˌæz.ə.baɪˈdʒɑːn/ UK · /ˌæz.əɹ.baɪˈdʒɑn/ US · /ˌɑ.zəɹ.baɪˈdʒɑn/ US |
| Variantes | Azarbaijan · Azarbayjan · Adharbaijan · Adharbayjan · Azerbaidzhan · Azerbaydzhan |
| Notas | **Sem problema detetado.** |
