# Dictionary audit, pilot 04 (0.1.2): review sample

Version 0.1.2. Up to 6 findings per check, chosen by a hash of the entry id (`dictionary-audit-review`), so the sample is the same on every run. Mark each one: confirmed, false positive, or rule to change.

## `variant-also-an-entry` (problem): 5 findings in 5 entries

A spelling variant of this entry is also published as its own entry in the same part of speech.

- [ ] en:mama:noun: mamma
- [ ] en:defence:noun: defense
- [ ] en:scrutinise:verb: scrutinize
- [ ] en:scrutinize:verb: scrutinise
- [ ] en:defense:noun: defence

## `repeated-definition` (problem): 3 findings in 3 entries

The same definition appears twice in the entry.

- [ ] en:loud:adjective: 2× of great intensity.
- [ ] en:mama:noun: 2× synonym of mother (“a female parent”).
- [ ] en:we:pronoun: 2× us.

## `unknown-label` (problem): 6 findings in 5 entries

A label outside the vocabulary of dictionary_labels.py: check it, then list it or fix the rule.

- [ ] en:o-clock:adverb: group 1 uma em ponto: hora
- [ ] en:o-clock:adverb: group 2 à uma: hora
- [ ] en:marked:adjective: sense s4: phoneme
- [ ] en:pope:noun: group 2 papisa: hypothetical
- [ ] en:past:adverb: sense s1 por: aqui
- [ ] en:cheap:adjective: group 1 barateado: reduced

## `fragment-label` (note): 500 findings in 220 entries

A qualifying word (usually, often, also…) among the labels. Wiktextract sorts tags, so which label it qualified is lost.

- [ ] en:office:noun: sense s21: Australia, UK, capitalized, figuratively, usually, with clarifying modifier, in large organizations
- [ ] en:jewellery:noun: sense s1: uncountable, usually
- [ ] en:jewellery:noun: sense s2: informal, uncountable, usually
- [ ] en:jewellery:noun: sense s3: uncountable, usually
- [ ] en:illegal:adjective: sense s4: offensive, sometimes, of a person
- [ ] en:illegal:adjective: sense s5: US, offensive, sometimes

## `pointer-only-sense` (problem): 2 findings in 2 entries

A sense whose definition only says "See X.": no content of its own.

- [ ] en:have:verb: s12: See have to.
- [ ] en:word:noun: s21: See words.

## `all-senses-obsolete` (problem): 26 findings in 26 entries

Every sense is obsolete or archaic: kept (ids), but a selection rule may leave such entries out.

- [ ] en:news:verb: 1 senses
- [ ] en:rash:verb: 10 senses
- [ ] en:considerable:noun: 1 senses
- [ ] en:upon-the-by:phrase: 1 senses
- [ ] en:barney:adjective: 1 senses
- [ ] en:in-present:phrase: 1 senses

## `place-label-without-variety` (variety): 1 findings in 1 entries

An unmarked translation labelled with a place (São-Paulo): the variety rules do not read it.

- [ ] en:queer:adjective: group 1 bambi: São-Paulo

## `possible-brazilian-spelling` (variety): 5 findings in 4 entries

An unmarked translation with a Brazilian accent pattern (ê/ô before m or n): a hint for review.

- [ ] en:room:noun: group 2 cômodo
- [ ] en:penny:noun: group 1 pêni
- [ ] en:collegiate:adjective: group 1 acadêmico
- [ ] en:collegiate:adjective: group 1 acadêmica
- [ ] en:harassment:noun: group 1 incômodo

## `two-varieties` (variety): 3 findings in 3 entries

The same text is published as pt-PT and as unmarked in one entry: the source lists it twice.

- [ ] en:character:noun: carácter
- [ ] en:mouse:noun: rato
- [ ] en:train:noun: comboio

## `pt-pt-with-another-place` (variety): 1 findings in 1 entries

A pt-PT translation also labelled with another place (Africa): used there too.

- [ ] en:train:noun: group 2 comboio: Africa

## `literal-sense` (note): 31 findings in 31 entries

Wiktionary's literal sense of an expression ("Used other than figuratively or idiomatically: see X, Y.").

- [ ] en:bowl-over:verb: s3: Used other than figuratively or idiomatically: see bowl, over.
- [ ] en:play-on:verb: s8: Used other than figuratively or idiomatically: see play, on.
- [ ] en:come-on:verb: s13: Used other than figuratively or idiomatically: see come, on.
- [ ] en:rub-out:verb: s4: Used other than figuratively or idiomatically: see rub, out.
- [ ] en:sit-on-it:verb: s2: Used other than figuratively or idiomatically: see sit on, sit, on, it.
- [ ] en:get-behind:verb: s6: Used other than figuratively or idiomatically: see get, behind.

## `synonym-pointer` (note): 61 findings in 52 entries

A sense defined as "Synonym of X": content, but only through another entry.

- [ ] en:hobby:noun: s3: Synonym of hobby horse (“a favorite topic”).
- [ ] en:duck:noun: s11: Synonym of lame duck (“one who cannot fulfil their contracts”).
- [ ] en:duck:noun: s14: Synonym of bitch (“a man forced or coerced into a homosexual relationship, especially in prison”).
- [ ] en:wife:noun: s3: Synonym of woman.
- [ ] en:tip:noun: s15: Synonym of eartip (“part of earbuds”).
- [ ] en:devil-lies-in-the-details:phrase: s1: Synonym of devil is in the details.

## `no-translation` (note): 703 findings in 703 entries

No Portuguese translation at all.

- [ ] en:ugly-american:noun
- [ ] en:escapement:noun
- [ ] en:sing-up:verb
- [ ] en:earldom:noun
- [ ] en:workman:noun
- [ ] en:sociometry:noun

## `translations-not-tied` (note): 812 findings in 812 entries

Translations only in gloss groups: none is tied to a sense.

- [ ] en:mouse:noun: 3 in 3 gloss groups
- [ ] en:clinical:adjective: 1 in 1 gloss groups
- [ ] en:washbasin:noun: 2 in 1 gloss groups
- [ ] en:mortar:noun: 9 in 4 gloss groups
- [ ] en:binary:adjective: 3 in 3 gloss groups
- [ ] en:sweet:noun: 1 in 1 gloss groups

## `single-word-without-ipa` (note): 201 findings in 201 entries

A one-word entry without a pronunciation.

- [ ] en:relaxing:adjective
- [ ] en:piquancy:noun
- [ ] en:steward:noun
- [ ] en:portray:verb
- [ ] en:specification:noun
- [ ] en:disaggregation:noun

## `no-example` (note): 770 findings in 770 entries

No sense has an example.

- [ ] en:businessman:noun
- [ ] en:discouraging:adjective
- [ ] en:nascent:adjective
- [ ] en:self-aggrandizement:noun
- [ ] en:entertainer:noun
- [ ] en:i-told-you-so:phrase
