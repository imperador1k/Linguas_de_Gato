# Dictionary expansion, phase 1: from 2,018 to 5,000 entries

Stage 12, 2026-12-10. Content and pipeline only. Nothing was published, deployed or committed, and release build 0.1.4 was not touched.

**In short**
- **The 5,000-entry build exists** (`expansion-01`, version 0.2.0, `release: false`): 2,982 new entries, 30,151 senses, every earlier entry and sense id kept.
- **All 14 automatic gates pass.** A look-up now finds 94.7% of the 1,000 most frequent words, against 24.6% before.
- **The review gate fails: 7 serious errors in 150 entries, and the limit was 4.** Phase 1 is not finished until the owner has decided on the review and the corrections are in a new build.
- **The selection no longer uses CEFR-J.** One trace stays: CEFR-J helped to choose the original 2,018 entries, which are kept for their ids (§2).

| Document | What it holds |
| --- | --- |
| `dictionary-expansion-review-01.md` | The 150 entries, with a finding and a proposed decision for each problem (in Portuguese) |
| `dictionary-expansion-exclusions-01.md` | Every excluded translation with its rule, and every change to a published entry |
| `docs/DICTIONARY.md` §19 | The rules, as reference |

## 1. Changes implemented

| Area | Change |
| --- | --- |
| Selection | New `select-expansion`, which reads only redistributable sources. The old selection command is marked internal, and its file moved to `output/` (git-ignored) |
| Release guard | A selection made with a source that is not approved can never give a release build |
| Frequency | `--frequency` publishes each single word's Google Books rank, credited as a second source with its own licence |
| Portuguese varieties | Two new rules leave out unmarked translations that the source's own Portuguese entries call Brazilian only |
| Months, countries, languages | Published as nouns with the label "proper noun", with only the meaning that belongs to the closed list |
| Contractions | Published with the label "contraction", the full form in the definition, and links to the full words |
| Pronunciations | Taken only from records that have a published sense; every one cut at the limit is reported |
| Spelling variants | A variant that is another published word is dropped ("its" for "it's", "sum" for "some") |
| Postpositions | "ago" and similar words are prepositions labelled "postpositional" |
| Quality gates | New `check-dictionary`: 14 gates, including an explanation for every change to a published entry |
| Review sample | 150 new entries in ten risk groups, always the same for the same build |

**No contract, loader, search, page, server or Trainer file changed.** Two options would need a contract change, so they are only proposed (§8).

## 2. Selection criteria

`select-expansion` reads `config/dictionary-phase-1.json` (target, quotas, closed lists) and the id registry of 0.1.4. It fills these groups in order, until there are 5,000 entries:

| Order | Group | Candidates | Added | Ordered by |
| --- | --- | ---: | ---: | --- |
| 1 | Published entries of 0.1.4 | 2,018 | 2,018 | All kept |
| 2 | Months, days, countries, languages, nationalities | 364 | 361 | Closed lists, all kept |
| 3 | Contractions | 63 | 63 | Closed list, all kept |
| 4 | Function words | 409 | 368 | Rank |
| 5 | Phrasal verbs | 1,232 | 150 | Portuguese first, then number of languages |
| 6 | Expressions | 1,321 | 100 | Number of languages |
| 7 | General words, rank 1–5,000 | 4,539 | 1,940 | Rank, weighted by evidence |

Another 144 spellings ("colour") are selected with them. They become variants of their main entry, not entries.

- **Quality comes before frequency.** A candidate must first pass every quality rule: a usable sense, not only obsolete or rare ones, evidence for that part of speech, and its own translation if it is an inflected form. A high rank cannot replace any of these.
- **Frequency is weighted by evidence.** The list ranks spellings, so "blood" would give its rank to the noun and to the rare verb. The rank counts less when few languages translate that part of speech.
- **Tie-breaks:** number of languages, then the lemma, then the part of speech. Nothing is random.
- **Academic, advanced and technical words** are later priorities. The 5,000 places ran out before them.

**Reproducibility.** The selection file records the sha256 of the sources it read: Wiktionary, the Google Books list and Open English WordNet. No CEFR file is opened or needed.

**What remains of CEFR-J.** The original 2,018 entries were chosen in stage 3 with CEFR-J among the criteria: 688 of the 2,115 items selected then came only from CEFR-J groups. They stay because their ids must be kept. No CEFR-J level or text is in the build, and 1,807 of the 2,018 pass the new rules by themselves. The other 211 are there only to keep their ids. If this trace is not acceptable, the time to remove entries is before the first publication.

## 3. Sources and licences

| Source | Use | Licence | In the build |
| --- | --- | --- | --- |
| English Wiktionary via Kaikki | All lexical content, and selection | CC BY-SA 4.0 | Yes |
| Google Books word list (`google-books-top-wordlists`) | Order of selection, and order of search results | CC BY 3.0 | Ranks only |
| Open English WordNet 2025 | Confirms that a lemma exists in a part of speech | CC BY 4.0 | No |
| Octanove C1–C2 | Measures coverage afterwards | CC BY-SA 4.0 | No |

CEFR-J, wordfreq and ESDB are not read.

**Google Books ranks**
- **Use.** The rank only orders results of the same quality. It never changes an id or a meaning, and never overrides an exact match.
- **What it measures.** Books from 1950 to 2008, not speech. The documentation and the licence notice say so.
- **Evidence for redistribution.** Google's dataset page and the list's own README both state CC BY 3.0, whose legal code allows adaptation and distribution with credit and a note of the changes. Both are in the manifest, in `LICENSE.txt` and on the page.
- **Still open.** The ranks sit inside files offered under CC BY-SA 4.0. They keep their own licence in the notices, but I found no Creative Commons text that confirms this exact combination. **Before publishing, confirm it or build without `--frequency`.** The selection stays the same either way.

## 4. Results

| | 0.1.4 | 0.2.0 | New entries only |
| --- | ---: | ---: | ---: |
| Entries | 2,018 | 5,000 | 2,982 |
| Senses | 10,277 | 30,151 | 19,874 |
| With a Portuguese translation | 1,315 (65.2%) | 4,181 (83.6%) | 2,867 (96.1%) |
| With a translation marked pt-PT | 37 (1.8%) | 108 (2.2%) | 71 (2.4%) |
| With only unmarked translations | 1,278 (63.3%) | 4,073 (81.5%) | 2,796 (93.8%) |
| Senses with a translation of their own | 6.0% | 6.7% | 7.0% |
| With an example | 1,248 (61.8%) | 3,572 (71.4%) | 2,324 (77.9%) |
| With a pronunciation | 1,527 (75.7%) | 4,158 (83.2%) | 2,632 (88.3%) |
| With a frequency rank | 0 | 4,199 (84.0%) | 2,523 (84.6%) |

- **Ids:** all 2,018 entry ids and 10,277 sense ids are kept, each for the same word and definition.
- **Changes to published entries:** 84, each explained by a rule. 51 are new links, 13 new spellings, and 20 removed translations, pronunciations or variants. Also, 1,676 of these entries gained a rank.
- **New entries without Portuguese:** 115. They are 61 contractions (a contraction has no single translation), 42 function words, 6 countries, 4 languages and 2 nationalities.
- **Countries with no publishable Portuguese name:** Armenia, Estonia, Iran, Ivory Coast, Tajikistan and Vietnam.
- **Audit:** 43 entries with a problem (0.9%) and 19 with a doubt about the variety.

## 5. Comparison with the stage 11 projections

| | Projected | Actual |
| --- | ---: | ---: |
| Senses | 31,509 | 30,151 |
| With Portuguese | 84.1% | 83.6% |
| Entries marked pt-PT | 97 (1.9%) | 108 (2.2%) |
| Only unmarked translations | 82.1% | 81.5% |
| Senses with a translation of their own | 6.4% | 6.7% |
| With an example | 75.1% | 71.4% |
| Top 1,000 words found | 93.7% | 94.7% |
| Top 5,000 words found | 65.4% | 63.6% |
| Top 10,000 words found | 43.4% | 42.7% |
| Octanove headwords found (of 1,998) | 391 | 387 |
| Nouns / verbs / adjectives / adverbs | 1,949 / 1,247 / 850 / 292 | 2,124 / 1,136 / 838 / 293 |

The closed lists, which the projection did not include, explain most of the difference. They take 424 places from general words, are mostly nouns, and many have no example.

| Stage 11 threshold | Limit | Actual | |
| --- | ---: | ---: | --- |
| New entries with Portuguese | ≥ 95% | 96.1% | Pass |
| Entries with an audit problem | ≤ 2.0% | 0.9% | Pass |
| Top 1,000 words found | ≥ 93% | 94.7% | Pass |
| Largest entries file | ≤ 1.5 MB | 1.43 MB | Pass |
| Each index | ≤ 3 MB | 0.72 MB | Pass |
| **Serious errors in 150 reviewed entries** | **≤ 4** | **7** | **Fail** |

## 6. Excluded translations

487 Portuguese translations were left out. Each one is listed with its entry, text, reason and evidence in `dictionary-expansion-exclusions-01.md`.

| Why | Translations |
| --- | ---: |
| Tagged Brazil by the source | 215 |
| Unmarked, but the source's own Portuguese entry calls the word or spelling Brazilian only | 75 |
| Brazilian spelling next to its European twin | 23 |
| Another country's variety, or a variety written inside the text | 6 |
| Another meaning of a name, or a single translation for a contraction | 43 |
| Text that cannot be read safely: empty, two alternatives, optional words, template code, endings | 102 |
| Repeated, or over the list limit | 23 |

- **Nothing is excluded for looking Brazilian.** Without a mark or that explicit evidence, a translation stays, shown as "Variante não indicada".
- **Nothing is marked pt-PT** unless the source says so.
- **Three words are exceptions** to the new rules, because they are also used in Portugal: "Belize", "de segunda mão" and "pernoite".
- **For the owner to check:** "van", "drinque" and "joalheria" were excluded on the source's evidence.
- **Two entries lost their only translation** this way: "beneath" (preposition) and "penny" (noun).

## 7. Review of 150 new entries

| Classification | Entries |
| --- | ---: |
| Serious error | 7 |
| Minor error | 24 |
| Unmarked Brazilian translation | 14 |
| Important translation missing | 8 |
| No problem found | 97 |

**The serious errors:**

| Entry | Problem |
| --- | --- |
| up (preposition) | "alto", "no alto" and "para o alto" do not translate "up the hill" |
| up (adverb) | Two verbs, "aumentar" and "elevar", given for an adverb |
| whole (adverb) | "inteiro" is an adjective |
| key (noun) | "clave" given for the musical key; it means "clef" |
| whom (pronoun) | "o que" is not used for people |
| input (verb) | "entrar" does not mean "to enter data" |
| fewer (determiner) | Has only the incorrect use, "fewer" for "less" |

- **Claude did this review, not a linguist or a native speaker.** The owner has to confirm the classifications and the proposals. None is applied yet.
- **The sample favours difficult entries,** so the rate among all new entries may be lower. It was not measured.
- **Six of the seven come from the source itself.** "fewer" comes from our rules, which drop its normal sense because it is the comparative of "few".

## 8. Problems found and not solved

**They block the end of phase 1**
1. The seven serious errors above. The pipeline has no way to apply a person's correction to one entry, so this needs a small, traceable corrections file.

**To decide before the first publication, because they change contracts or permanent ids**

2. **Limit of 10 pronunciations.** "bear" is solved: some of its pronunciations belonged to records with no published sense. "real" (noun) is still left out, because it has more than 10 valid ones, and 34 other entries have some cut. Proposal: raise the limit to 24. The page already wraps the list, and the data grows very little.
3. **Names and contractions have no part of speech of their own.** They are nouns, verbs or abbreviations with a label. That works today, but a dedicated part of speech would change their ids.
4. **The combined licence of the ranks** (§3).

**Limits of the source or of the current rules**

5. **Unmarked Brazilian translations remain:** 14 of the 150 entries have one as their main problem ("amo você", "balada"). The source does not identify them, so only a person or another source can.
6. **European Portuguese is still rare:** 2.2% of entries have a translation marked pt-PT.
7. **Old or dialectal spellings** appear as variants ("lytel", "bothe"). Proposal: drop variants with no evidence of use.
8. **Definitions that depend on a parent definition** read badly alone ("Physically so." in "take back"). The format has no place for the parent.
9. **Languages without the "proper noun" label:** for 12 of them, such as Polish and Russian, the source lists the language as a common noun.
10. **Contractions left out:** "mightn't", "shan't" and "might've". The source calls the first two archaic and never gives the full form of the third.
11. **Search is unchanged.** "dont" without the apostrophe finds nothing, and "March" lists "march" before the month.
12. **26 old entries have only obsolete senses.** They are kept for their ids.

**To know before a commit**

13. `dictionary-pilot-01.md`, not committed, shows CEFR-J levels of single words. It does not affect the selection, but it should not go into a public repository without permission.
14. The current code can no longer rebuild 0.1.4 as a release, because its old selection used CEFR-J. The files of 0.1.4 remain in `output/dictionary/release-check-02`.

## 9. Size and loading

| | 0.1.4 | Projected | 0.2.0 |
| --- | ---: | ---: | ---: |
| Entries files | 6 | 13 | 13 |
| All published files | 5.6 MB | 17.0 MB | 16.8 MB |
| Same, gzipped | 0.8 MB | 2.5 MB | 2.5 MB |
| English index (gzipped) | 0.29 MB (53 KB) | 0.67 MB (113 KB) | 0.66 MB (131 KB) |
| Portuguese index (gzipped) | 0.26 MB (51 KB) | 0.72 MB (130 KB) | 0.72 MB (147 KB) |
| Reading and checking the English index | 19 ms | 58 ms | 98 ms |
| Slowest search measured | 0.7 ms | 1.9 ms | 1.9 ms |
| `ids.json`, not published | 3.4 MB | 10.1 MB | 9.7 MB |

- **Loading is still on demand.** A first look-up asks for the manifest, one index and one entries file: about 2.0 MB, or 0.33 MB gzipped. Later look-ups use the cache.
- **The indexes compress less than projected,** probably because they now hold the ranks.
- **Times are from Node on this computer,** one run each. Phones were not measured.
- **Building costs more:** 322 s and 297 s with a 929 MB memory peak, against about 250 s and 229 MB. Making the selection takes another 587 s and 1.4 GB. The likely cause is the Portuguese evidence kept in memory; this was not profiled.

## 10. Tests and results

| Check | Result |
| --- | --- |
| Python tests | 247 pass, 54 of them new |
| `npm run typecheck`, `npm test`, `npm run build` | Pass: 1,274 tests (588, 387 and 299) |
| `check-dictionary` against 0.1.4 | 14 of 14 gates pass |
| Determinism | Two builds from the same inputs are byte-identical |
| `validate-dictionary` | Passes |
| The app's loader, production rules | Refuses the build, as it must for a development build. With only that flag changed in memory, it reads all the files and every entry has its Wiktionary page |
| Search, both directions | Forms, spellings, contractions, months, countries and languages are found ("went", "colour", "it's", "outubro", "Alemanha") |
| Browser, 1280 and 375 px | Seven views at each width: no console error and no horizontal scroll. Labels and both credits are shown |
| `apps/client/public` | Holds no dictionary data |

The browser check used the production app with a temporary copy of the build outside the repository, where the development flag was changed.

## 11. Recommendation for the next stage

**Do not start phase 2 yet. First close phase 1 with a short correction stage:**
1. The owner decides on the 53 entries with a finding in `dictionary-expansion-review-01.md`.
2. Add a corrections file to the pipeline: entry, change, reason and who decided. Corrected translations are credited to the project, not to Wiktionary.
3. Fix by rule what is a pattern: entries with only a hypercorrect sense ("fewer"), and variants with no evidence of use.
4. Decide the pronunciation limit, the parts of speech for names and contractions, and the licence of the ranks.
5. Build again and review **150 other new entries**. Reviewing the same ones would only confirm the corrections.

If that review has at most 4 serious errors, phase 1 is finished and this version can replace 0.1.4 as the candidate for the first publication. If it fails again, the translations need a wider human review before the dictionary grows.
