# Dictionary expansion plan: from 2,018 to 15,000 entries

Stage 11, 2026-12-10. Audit and plan only: no data, contract, loader, interface or pipeline file was changed, and no build was written to the repository.

**In short**
- **15,000 entries are feasible, and so are 20,000.** The pinned dump holds 654,264 possible entries. 52,030 of them have a Portuguese translation we can publish.
- **The first need is common words.** Today a look-up finds 24.6% of the 1,000 most frequent words. The first batch (to 5,000 entries) raises that to 93.7%.
- **Expansion does not solve European Portuguese.** Only 1,252 entries in the whole dump have a translation marked pt-PT. At 15,000 entries the share stays at about 2%.
- **Four things must be done before the first batch** (§10): a selection that does not use CEFR-J, a fix for a build failure ("bear", "real"), a rule for spelling pairs, and a fix for words such as "ago".

## How this was measured

- **Units.** They are never interchangeable here:
  - a **record** is one line of the dump (one word, part of speech and etymology);
  - a **lemma** is a distinct headword;
  - an **entry** is a lemma in one part of speech, with its records merged: what the Dictionary publishes;
  - a **sense** is one definition of an entry.
- **Input.** One pass over all 11,121,531 lines of the pinned Wiktextract file, with the pipeline's own extraction code.
- **Simulation.** Each phase was built in memory from a reduced copy of the dump, kept in a temporary folder. Those builds are `release: false`, because the copy is not the pinned file.
- **The copy is faithful.** With today's selection it gives the same 2,018 entries and 10,277 senses as release build 0.1.4: 2,015 entries are identical, and 3 ("eye", "found", "slab") differ only in order.
- **Projected figures** come from this simulation. They will move when the rules are implemented and reviewed.

## 1. The dataset today (0.1.4)

| | Entries | Share |
| --- | --- | --- |
| Total | 2,018 (10,277 senses) | |
| With a Portuguese translation | 1,315 | 65.2% |
| With a translation marked pt-PT | 37 | 1.8% |
| With translations, none marked | 1,278 | 63.3% |
| With no translation | 703 | 34.8% |
| With a translation tied to a sense | 503 | 24.9% |
| With an example | 1,248 | 61.8% |
| With an audit problem | 40 | 2.0% |

- **It was a test sample.** The pilot was drawn to exercise the pipeline (many levels, rare words, odd forms), not to cover the language.
- **Frequent words are missing.** Only 183 of the 1,000 most frequent words in the Google Books list are entries. Counting forms and variants, 24.6% are found.
- **Some entries are weak.** 212 of the 2,018 would not pass the rules proposed in §5 ("fraud" verb, "news" verb, "wax down"). They stay, with their ids.

## 2. The lexical universe

### Size

| | Count |
| --- | --- |
| English records | 1,499,161 |
| In a part of speech we publish | 1,294,951 |
| In one we do not: names 202,381, contractions 955, symbols and others 874 | 204,210 |
| Records with a usable sense | 663,094 |
| **Entries with a usable sense** | **654,264** |
| Lemmas of those entries | 615,314 |
| Usable senses | 863,596 |

A sense is usable when it has a definition and is not just a pointer to another word. Another 626,756 lemma and part-of-speech pairs have none: 497,540 are inflected forms, 74,988 alternative forms, 52,929 spellings, and 1,299 have no definition.

### What the 654,264 entries contain

| | Entries | Share |
| --- | --- | --- |
| Publishable Portuguese translation | 52,030 (47,912 lemmas) | 8.0% |
| Marked pt-PT | 1,252 (1,225 lemmas) | 0.2% |
| With an unmarked translation | 51,199 | 7.8% |
| Translation tied to a sense | 31,239 | 4.8% |
| Usage example | 52,987 | 8.1% |
| Pronunciation (IPA) | 97,816 | 15.0% |
| Spelling variants | 61,669 | 9.4% |
| Inflected forms | 409,062 | 62.5% |
| Synonyms | 86,557 | 13.2% |

The dump has 102,244 raw Portuguese translations. 91,633 belong to entries and can be published: 1,541 marked pt-PT and 90,092 unmarked. 2,150 are excluded as Brazilian, 289 as Brazilian spellings with a European twin, and 7,353 because their record is not published (mostly names).

### Parts of speech

| Part of speech | Entries | Senses | With Portuguese | Marked pt-PT |
| --- | --- | --- | --- | --- |
| Noun | 409,330 | 535,363 | 32,950 | 899 |
| Adjective | 155,950 | 189,333 | 9,539 | 248 |
| Verb | 49,502 | 91,000 | 5,583 | 48 |
| Adverb | 24,532 | 27,786 | 1,747 | 8 |
| Phrase | 6,947 | 8,472 | 1,009 | 24 |
| Interjection | 3,234 | 3,959 | 331 | 10 |
| Prefix and suffix | 2,885 | 4,493 | 375 | 4 |
| Function words (prepositions, pronouns, numerals, conjunctions, determiners, particles, articles) | 1,884 | 3,190 | 496 | 11 |

By kind: 634,092 words, 9,617 idioms, 5,508 other expressions and 5,047 phrasal verbs. Only 435 phrasal verbs have Portuguese.

### Labels (senses carrying each one; a sense can have several)

- **Age and rarity:** obsolete 28,005; rare 15,855; archaic 14,836; historical 12,655; dated 9,587; dialectal 4,596; uncommon 2,839.
- **Register:** slang 26,078; informal 16,794; derogatory 8,245; colloquial 6,309; vulgar 4,613; Internet 4,362; humorous 3,865; offensive 1,893; literary 937; formal 776.
- **Region:** US 13,820; UK 12,722; Australia 3,891; Scotland 3,246; Canada 3,058; Ireland 2,478; India 1,930; New Zealand 1,700.
- **Whole entries:** 23,771 have only obsolete or archaic senses; 30,709 are only "Synonym of X".

## 3. The current pipeline

### What lets an entry in

1. **The selection file** names the lemma and part of speech. Nothing else is built.
2. **The record** is in a published part of speech and has at least one usable sense.

The selection fills fixed strata: the Core pack, CEFR A1–C2 lists, frequency bands, phrasal verbs, idioms, expressions, words with many senses, spelling pairs and inflected forms. Inside a stratum the order is a hash, so the choice is reproducible but random.

### What keeps content out

- **Entries:** names, contractions, symbols, postpositions; entries with only pointers.
- **Senses:** inflected forms, alternative forms, spellings, missing definitions, and everything past 60 senses.
- **Translations:** marked Brazilian or another variety; slashes or ambiguous brackets; a Brazilian spelling beside its European twin.
- **Examples:** quotations and citations.

### How special cases are treated

| Case | Treatment | Assessment |
| --- | --- | --- |
| Inflected forms ("went") | Not entries; found through the lemma | Right. A form with its own meaning ("scissors", "goods") can be an entry |
| Spelling variants ("colour") | A variant of the main entry | Right, but pairs that both have senses become two entries ("defence", "defense") |
| Homonyms, same part of speech | Merged into one entry, in etymology order (10,397 entries) | Stable ids, but the first sense shown may be a rare one |
| Homonyms, other part of speech | Separate entries (35,292 lemmas have two or more) | Right |
| Expressions | Kind taken from Wiktionary's categories | Right, but there is no frequency for expressions |

## 4. Problems found

### Must be fixed before the first batch

1. **The selection depends on CEFR-J.** Six of its strata use CEFR lists, and phrasal verbs are limited to CEFR-J's verbs. CEFR-J is `approved_internal`, so the expansion cannot use it.
   - `content/dictionary-selection.json` also records a CEFR-J level (A1–B2) for 801 of its 2,115 items. It is not committed. **It should not go to a public repository in this form.**
2. **The build fails on "bear" and "real" (nouns).** Merging their records gives 11 and 12 pronunciations, and the contract allows 10. The pilot never selected them. The validation catches it, so nothing wrong could be published.
3. **Spelling pairs become two entries.** 5 today, 43 at 15,000 in the simulation. Some are real pairs ("traveling", "travelling"). Others are source errors, where an unrelated word is listed as a variant ("reed": "read"; "dye": "die").
4. **"ago" cannot be published properly.** Its current meaning is in a postposition record, which the pipeline skips. The same affects "apart", "aside" and "notwithstanding": 4 records in all.

### Useful words the rules exclude

- **Names:** "January", "Europe", "Christmas" and the languages ("English" as a language). 2,198 name records have Portuguese and translations in 30 or more languages. "Monday" is a noun in Wiktionary, so it is available.
- **Contractions:** "I'm", "it's", "I've". "Don't", "can't" and "won't" are verbs in Wiktionary and are available.
- **Abbreviations** that only point to another word: "Mr.", "Mrs.".
- **Core pack:** 9 of its 195 terms still have no entry (known, `docs/DICTIONARY.md` §11).

### Words of little use the rules admit

- **A frequent word brings in all its parts of speech:** "news" as a verb, "fraud" as a verb. The frequency list does not distinguish them.
- **Entries whose senses are all obsolete or archaic:** 26 today.
- **Random picks from wide strata:** "wax down", "crystal dick".

### Other findings

- **Search order needs frequency.** Every rank is empty today, so shorter words come first. At 15,000 entries, "co" gives *cod, col, con, cop, cow*. With Google Books ranks it gives *come, control, course, country, court*. The contract already has the field.
- **Some "unmarked" translations are Brazilian.** The dump's own Portuguese entries say so: of the 90,092 unmarked translations, 963 have every sense marked Brazil and 147 are only a Brazilian spelling ("marrom", "polonês"). Another 318 are European by the same test ("caminho de ferro", "ténis").
- **Sense limit.** Five verbs have more than 60 senses ("draw", "take", "break", "go", "run"), and lose 131 senses between them.
- **The audit flags pairs such as "Polish" and "polish" as duplicates.** They are different words; the check should ignore case pairs.

## 5. Recommended strategy

### Sources used to choose

Only sources approved for redistribution, and only as signals. Nothing from them is copied into entries, unless the owner approves frequency ranks (§10).

| Signal | Source | What it tells us |
| --- | --- | --- |
| Frequency rank | Google Books (CC BY 3.0) | How common a single word is in print, 1950–2008 |
| Languages with a translation | The Wiktionary dump | How widely editors found the concept worth translating. Works for expressions, which have no frequency |
| Lemma and part of speech exist | Open English WordNet (CC BY 4.0) | That "fraud" is a noun and not a verb |
| Portuguese, examples, labels, topics | The Wiktionary dump | Quality and field |

CEFR-J, wordfreq and ESDB are not used. Octanove's C1–C2 list is not used to choose. It only measures coverage afterwards, without levels.

### Step 1: an entry must pass every rule

1. It has a usable sense that is not obsolete or archaic.
2. Not every sense is rare, dated, dialectal or historical, unless it has Portuguese and 20 or more languages.
3. It is not made only of literal or "See X" senses. "Synonym of X" alone needs Portuguese, or rank 10,000 or better and WordNet.
4. **Evidence for the part of speech:** a single noun, verb, adjective or adverb is in WordNet in that part of speech, or has 5 or more languages.
5. **An inflected form** needs its own Portuguese, plus WordNet or 20 languages ("scissors" passes, "services" does not).
6. Capitalised words, affixes and phrasebook items need Portuguese and 20 languages.
7. Words that are only vulgar or offensive need rank 20,000 or better, or 15 languages. They keep their labels.

182,512 entries pass, 44,420 of them with Portuguese. The strata below can reach 32,330 entries, today's included.

### Step 2: strata with quotas

Quotas keep the balance: no signal fills the dictionary alone.

| Stratum | What it takes | Order inside | Available | To 15,000 |
| --- | --- | --- | --- | --- |
| Function words | Prepositions, pronouns, determiners, numerals… | Frequency | 511 | 511 |
| General, rank 1–5,000 | With Portuguese | Frequency | 3,805 | 3,805 |
| General, rank 5,001–10,000 | With Portuguese | Frequency | 2,893 | 2,893 |
| General, no Portuguese | Rank to 10,000, in WordNet, and the lemma has no Portuguese in any part of speech | Frequency | 587 | 587 |
| Extended, rank 10,001–20,000 | With Portuguese and 5 languages | Frequency, by part of speech | 4,462 | 2,000 |
| Advanced, rank 20,001–100,000 | With Portuguese and 10 languages | Frequency, by part of speech | 8,401 | 700 |
| Phrasal verbs | With Portuguese; or an example plus WordNet or 3 languages | Portuguese first, then languages | 1,159 | 800 |
| Idioms and expressions | With Portuguese and 5 languages | Languages | 1,628 | 700 |
| Compounds and collocations | With Portuguese, 10 languages, made of common words | Languages | 3,100 | 500 |
| Professional and technical | With Portuguese and 10 languages | One per field in turn | 3,068 | 300 |
| Capitalised words | Nationalities, days: Portuguese and 30 languages | Languages | 590 | 150 |
| Interjections | With Portuguese and 10 languages | Languages | 108 | 36 |
| **New entries** | | | | **12,982** |

"Available" excludes entries already published or taken by a stratum filled earlier.

### How the balance works

- **Frequency** decides only among general words, and only inside a band.
- **Usefulness** for expressions comes from the number of languages.
- **Sense quality** is a condition (step 1), not a score, so a high rank cannot buy it.
- **Translation quality:** Portuguese is required, except for common words and phrasal verbs, where a definition alone still helps.
- **Diversity:** extended and advanced words are interleaved as 45% nouns, 25% adjectives, 22% verbs and 8% adverbs; technical words rotate over fields. A first version ordered by languages alone favoured concrete nouns ("teacup", "skylark") and covered fewer C1–C2 words (787 against 868).
- **Academic vocabulary** has no approved list. It comes through the general and extended bands, which suit it because the frequency list is made of books.

### Sample read

I read 120 of the 12,982 new entries, chosen by a hash. This is a check of the rules, not a linguistic review.
- Most are words a learner would look up: "achievement", "rule out", "by no means", "traffic light".
- 6 are of doubtful use: "favoured", "determining", "giving" (adjective), "jean", "book lung", "lev".
- 13 have no Portuguese, as the quotas allow.
- At least 6 show Brazilian or pre-reform wording as unmarked: "não há fumaça sem fogo", "filotraquéia".
- Some entries open with a rare sense: "speed" (verb) starts with "To succeed; to prosper".

### What is preserved

- **Ids.** The 2,018 entries and 10,277 senses kept their ids, with the same definitions, through all four simulated phases. None was retired. The existing entries are always selected first, by name.
- **Provenance, links, attribution and licence:** the same source and the same rules. No entry mixes sources.
- **pt-PT and unmarked** stay as the source says.
- **Internal data** stays out: no CEFR file, and no source that is not approved.

An existing entry's `related` links can grow when its derived words arrive. That is new content, not a change of id.

## 6. Phases

| Phase | Total | New | What it adds |
| --- | --- | --- | --- |
| Today | 2,018 | | |
| **1. Common words** | 5,000 | 2,982 | Function words 511, general 1–5,000: 2,321, phrasal verbs 150 |
| **2. General vocabulary** | 10,000 | 5,000 | General 1–5,000: 1,484; 5,001–10,000: 1,829; no Portuguese 587; phrasal verbs 350; idioms 400; compounds 250; capitalised 100 |
| **3. Breadth** | 15,000 | 5,000 | General 5,001–10,000: 1,064; extended 2,000; advanced 700; phrasal verbs 300; idioms 300; compounds 250; technical 300; capitalised 50; interjections 36 |
| **4. Optional** | 20,000 | 5,000 | Extended 2,200, advanced 1,500, compounds 500, technical 400, idioms 300, phrasal verbs 100 |

| Projected result | Today | 5,000 | 10,000 | 15,000 | 20,000 |
| --- | --- | --- | --- | --- | --- |
| Senses | 10,277 | 31,509 | 55,461 | 74,374 | 90,381 |
| With Portuguese | 65.2% | 84.1% | 84.8% | 87.9% | 90.4% |
| Marked pt-PT (entries) | 37 (1.8%) | 97 (1.9%) | 196 (2.0%) | 302 (2.0%) | 417 (2.1%) |
| Only unmarked translations | 63.3% | 82.1% | 82.8% | 85.9% | 88.3% |
| Senses with a tied translation | 6.0% | 6.4% | 7.1% | 8.2% | 9.5% |
| With an example | 61.8% | 75.1% | 71.5% | 66.5% | 61.0% |
| Top 1,000 words found | 24.6% | 93.7% | 94.6% | 94.7% | 94.7% |
| Top 5,000 words found | 19.7% | 65.4% | 93.2% | 93.7% | 93.8% |
| Top 10,000 words found | 15.6% | 43.4% | 79.0% | 89.5% | 90.0% |
| Octanove C1–C2 headwords found (of 1,998) | 350 | 391 | 579 | 868 | 1,155 |
| Nouns / verbs / adjectives / adverbs (entries) | 826 / 593 / 357 / 123 | 1,949 / 1,247 / 850 / 292 | 4,305 / 2,266 / 1,973 / 536 | 6,713 / 3,368 / 2,967 / 850 | 9,746 / 4,083 / 3,911 / 1,029 |

Of the top 3,000 words, about 5% stay out: mostly names, initials, abbreviations and foreign words ("york", "j.", "des").

**15,000 is a good stopping point for general use; 20,000 is better for C1–C2.** Decide on phase 4 after reviewing phase 3.

## 7. Metrics and quality gates

Each batch is checked on its new entries and on the whole dictionary. A failed gate stops the batch.

### Gates with no tolerance

These are facts the build can guarantee, so any failure is a defect.

| Gate | Required |
| --- | --- |
| Entries with a usable sense | 100% |
| Earlier entry and sense ids kept, with the same meaning | 100%; none retired |
| Items with valid provenance, and entries with a Wiktionary link | 100% |
| pt-PT translations with an explicit mark in the source | 100% |
| New entries with the same lemma and part of speech as another | 0 |
| New spelling pairs published as two entries | 0, except pairs a person approved |
| New inflected forms without their own Portuguese | 0 (0 in the simulation) |
| New entries with only obsolete or archaic senses | 0 (0 in the simulation) |
| New entries without Portuguese, outside the strata that allow it | 0 |
| Extraction error or bookkeeping labels | 0 |
| Two builds of the same input | Byte-identical |
| `validate-dictionary`, Zod contracts, the real loader under production rules | Pass |
| Release | `release: true`, only approved sources, no CEFR file |

### Gates with a threshold

| Gate | Threshold | Why this value |
| --- | --- | --- |
| New entries with Portuguese | ≥ 95% in phase 1, ≥ 85% in phase 2, ≥ 93% in phase 3 | The simulation gives 96.8%, 85.6% and 94.0%. Phase 2 is lower because it holds the 587 common words with no Portuguese |
| All entries with an audit problem | ≤ 2.0% | Today's level: expansion must not make it worse. Simulated: 1.9%, 1.3%, 1.1% |
| Top 1,000 words found after phase 1 | ≥ 93% | Simulated 93.7%; the rest is mostly names and abbreviations |
| Top 5,000 after phase 2; top 10,000 after phase 3 | ≥ 92%; ≥ 88% | Simulated 93.2% and 89.5%, with about a point of margin |
| Serious errors in a review of 150 new entries | ≤ 4 | With 4 in 150, the true rate is probably below about 6% (95% confidence). A stricter limit would need a larger sample |
| Largest entries file; each index | ≤ 1.5 MB; ≤ 3 MB, uncompressed | Simulated maximum 1.47 MB and 2.8 MB (at 20,000). Above this, loading should be measured again |

A serious error is a wrong translation, a wrong part of speech, or an entry that should not exist. The thresholds come from a simulation: review them after phase 1.

### Reported, with no threshold

- **Entries marked pt-PT.** The source sets the ceiling (1,252 entries). A target would push us to mark translations without evidence.
- **Entries with only unmarked translations,** and how many the dump's Portuguese entries call Brazilian: 352 translations in 15,000 entries.
- Senses with a tied translation, examples, pronunciations, parts of speech, fields, and senses lost to the limit of 60.

## 8. Size and loading

| | Today | 5,000 | 10,000 | 15,000 | 20,000 |
| --- | --- | --- | --- | --- | --- |
| Entries files | 6 | 13 | 25 | 38 | 50 |
| All published files | 5.6 MB | 17.0 MB | 30.3 MB | 41.6 MB | 51.7 MB |
| Same, gzipped | 0.8 MB | 2.5 MB | 4.3 MB | 5.9 MB | 7.3 MB |
| English index (gzipped) | 0.29 MB (53 KB) | 0.67 MB (113 KB) | 1.34 MB (229 KB) | 2.07 MB (348 KB) | 2.77 MB (463 KB) |
| Portuguese index (gzipped) | 0.26 MB (51 KB) | 0.72 MB (130 KB) | 1.40 MB (248 KB) | 2.08 MB (365 KB) | 2.75 MB (480 KB) |
| Reading and checking the English index | 19 ms | 58 ms | 80 ms | 138 ms | 181 ms |
| Slowest search measured | 0.7 ms | 1.9 ms | 1.4 ms | 2.3 ms | 3.2 ms |
| `ids.json`, not published (gzipped) | 3.4 MB (0.4) | 10.1 MB (1.2) | 18.0 MB (2.1) | 24.6 MB (2.8) | 30.3 MB (3.5) |

Times are from Node on this computer. A phone will be slower and was not measured.

- **The loader and contracts need no change.** The format allows 500 files of 1,000 entries. Apart from "bear" and "real", every simulated file passed the Zod contracts.
- **A first look-up at 15,000** downloads one index and one entries file: about 0.5 MB gzipped, against about 0.2 MB today. Later look-ups use the cache.
- **Compression matters.** The app's own server (`npm start`) has no compression, so it sends about 3 MB for that look-up. Check that the host compresses JSON before publishing.
- **Every new version replaces the whole cache.** Few, larger releases are better than many small ones.
- **Git grows** by roughly 9 MB compressed for each 15,000-entry version committed (files and registry).

## 9. Risks and limits

| Risk | Effect | Response |
| --- | --- | --- |
| **Little pt-PT** | About 98% of entries have no translation confirmed as European | Keep the label "Variante não indicada". Use the dump's Portuguese entries to flag Brazilian words (decision 3). A real solution needs human review or another approved source |
| **Translations not tied to a sense** | About 92% of senses have none of their own | Keep them in groups with the source's gloss. Never guess a tie |
| **Rare senses first** | "speed" opens with an old meaning | Display question for later. Changing the order does not change ids |
| **Book frequency, 1950–2008** | Spoken and recent words rank low | Languages and the expression strata compensate in part |
| **More languages does not mean more useful** | Favours concrete nouns and science | Quotas, and interleaving by part of speech |
| **Wiktionary errors** | Wrong translations get through automatic checks | 150 entries reviewed per batch, and the audit list |
| **Published ids are permanent** | A bad entry can be retired, never erased | Review each batch before publishing it |
| **Not measured** | Build time and memory with 15,000 entries on the full dump; phones | Measure in phase 1. Today's build takes about 250 s and 229 MB |

## 10. Plan for the next stage

**Recommended: stage 12, selection rules and phase 1 (to 5,000 entries), without publishing.**

1. **Fix the pipeline, tests first:**
   - limit merged pronunciations to 10;
   - read the 4 postposition records;
   - treat spelling pairs as one entry when the new one is not published yet, and drop variants that are other words;
   - stop flagging "Polish" and "polish" as duplicates.
2. **Write the new selection** (§5), as a separate mode:
   - the 2,018 published entries first, by name, then the strata;
   - no CEFR input, and no CEFR level in the file;
   - reproducible, with the reason for each choice.
3. **Implement the gates** of §7 as one command that passes or fails a batch.
4. **Build phase 1** from 0.1.4's `ids.json`, twice, and measure time and memory.
5. **Review 150 new entries** and the full audit list. Adjust rules, not single entries, unless an entry is wrong at the source.
6. **Check the app** with the 5,000-entry build: search order, loading, and a phone if possible.
7. **Report, then decide on phase 2.**

### Decisions for the owner

| # | Question | Recommendation |
| --- | --- | --- |
| 1 | Publish the 2,018 entries now, or wait for phase 1? | **Wait for phase 1.** Today three in four of the most common words are not found |
| 2 | Publish frequency ranks (Google Books, approved, with attribution)? | **Yes.** At 5,000 entries or more the search order needs them |
| 3 | Exclude unmarked translations that the dump's own Portuguese entries call only Brazilian? | **Yes, with every case listed.** It invents no variety. Marking the 318 European ones as pt-PT is a separate decision |
| 4 | Include months, continents, countries and languages? | **Yes, as a short closed list,** after phase 1. A "proper noun" part of speech changes the contract |
| 5 | Include contractions ("I'm", "it's")? | **Yes,** decided together with 4, for the same reason |

Decisions 4 and 5 can change the contract. Before the first publication that costs nothing; afterwards it needs `schemaVersion` 2 (`docs/DICTIONARY.md` §18.4). So decide them before publishing, even if the entries come later.

Stage numbers in `docs/DICTIONARY.md` §10 still list the expansion as stage 14. They were left as they are and should be updated when the next stage starts.
