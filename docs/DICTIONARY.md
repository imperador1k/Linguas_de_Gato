# Dictionary

A bilingual **English ↔ Portuguese reference library**: look up English words and expressions in Portuguese, and Portuguese words in English. It is separate from the Vocabulary Trainer and its curated packs (`docs/VOCABULARY_PACKS.md`): different files, formats, sources and licences.

**Status (2026-12-30): stages 1–11 done; dictionary 0.2.3 published.** Release build 0.2.3 ships 5,000 entries and 31,345 senses under `apps/client/public/content/dictionary/` (Wiktionary CC BY-SA 4.0 only; no CEFR layer, no frequency ranks). All 15 automatic gates pass; the owner chose to publish it before a fresh 150-entry review, so the stage-12 review gate remains open for expansions beyond 5,000. Stage 13 supports saving individual meanings. Stage 14 adds local lookup in Reading. Pack cross-links and stages 15–16 remain planned.

Done so far:
- contracts, search functions and this document;
- the `build-dictionary` pipeline (§9), a first real pilot built from the pinned Kaikki file, and the quality fixes of stage 3.1;
- the client loader with its own IndexedDB cache (§12);
- the English → Portuguese page at `/dictionary` (§13);
- Portuguese → English on the same page (§14);
- dataset quality and a build audit (§15), with no new entries;
- lexical decisions on the same entries (§16): what the source says is kept, and what cannot be read safely is listed for the owner;
- CEFR sources, licences and a publication strategy (§17): the lexicon can be published without CEFR; CEFR-J's levels wait for a permission;
- the last technical gaps before the first publication (§18): the link to each entry's Wiktionary page, the licence file, and pages older than the dictionary;
- a plan to grow to 15,000 entries (`docs/vocabulary-review/dictionary-expansion-plan.md`), its first phase of 5,000 (§19), and the publication of 0.2.3.

The earlier pilots remain development builds under `tools/vocabulary-data/output/` (not committed). The id registry of the published 0.2.3 is committed at `tools/vocabulary-data/content/dictionary-ids.json`.

## 1. Scope

- English → Portuguese and Portuguese → English search.
- Words, expressions, phrasal verbs and idioms, with several senses per entry.
- English definitions and Portuguese translations, with the variety stated honestly (§5.2).
- IPA and regional variants (UK/US…), examples, synonyms, antonyms and inflected forms, where a source provides them.
- CEFR levels A1–C2 where a source lists them; otherwise **Unclassified**.

**Out of scope:**
- multi-user features and other languages;
- a backend or external service just to look words up;
- fuzzy (typo-tolerant) search, until a later stage.

## 2. Architecture

```
Python pipeline (tools/vocabulary-data)        static files (apps/client/public/content/dictionary)      client
 pinned sources → adapters → validation  ──▶   manifest.json + en-pt/<version>/{search-en, search-pt,  ──▶  loader → own IndexedDB cache → search (pure, @ldg/shared)
 → id registry → build-dictionary              entries/NNN, cefr}.json
```

Principles:
- **Offline build, static delivery.** The pipeline turns pinned source files into versioned JSON. The app fetches the manifest, then the index, then one entries file per lookup. Nothing reaches `/api/`, the same as the trainer's packs (`pack-loader.ts`).
- **One sense inventory.** Senses come from the English Wiktionary only. Open English WordNet validates lemmas and parts of speech, and its senses are never merged with Wiktionary's: they share no ids, and merging them would need manual review.
- **Separate layers per licence.** The lexicon (entries and indexes) is CC BY-SA 4.0. CEFR levels live in their own file, because CEFR-J has its own terms (§3).
- **Separate cache (stage 4).** A dedicated IndexedDB database, never the `linguas-de-gato` database:
  - a dictionary version can replace the cache wholesale;
  - the browser evicting the cache never touches learning progress;
  - the backup keeps covering progress only.
- **Independent of the Trainer.** The Trainer is not changed. Entry ids share the packs' scheme (`en:<slug>:<part of speech>`), so a dictionary entry can point to the pack entry with the same id. Saving to My Vocabulary copies a selected sense with a versioned source reference.

The contracts live in `packages/shared/src/contracts/dictionary.ts`. Search is in `packages/shared/src/domain/dictionary-search.ts`.

## 3. Sources and licences

Not legal advice. Every source is recorded in `tools/vocabulary-data/sources/manifest.json`, with the evidence its licence was read from and, since stage 3, the verification of the downloaded file. A source becomes `approved` there only once its input files are pinned by checksum; before that it stays `deferred`, with the owner's `decision` recorded. `approved_internal` means usable here, not redistributable.

| Source | Version | Role | Licence | Layer | Register status |
| --- | --- | --- | --- | --- | --- |
| English Wiktionary via Kaikki (wiktextract) | enwiktionary dump 2026-10-01, extracted 2026-10-30 (wiktextract 19f9a30, 6f96ddf): `raw-wiktextract-data.jsonl.gz`, 3,082,476,978 bytes, sha256 `5ff2c072…5291` | Main lexical inventory: senses, labels, forms, IPA, examples, synonyms, antonyms, Portuguese translation candidates | CC BY-SA 4.0 (Wiktionary, also GFDL). Kaikki states no licence of its own and asks for a citation of Ylonen, LREC 2022 | lexicon | `wiktionary-kaikki`: **approved**, file pinned |
| Open English WordNet | 2025 edition | Validates lemmas and parts of speech only | CC BY 4.0; credit Princeton WordNet and the OEWN team | none shipped | `oewn-2025`: approved |
| Google Books Ngram ranks (top-english-wordlists) | commit b7585f3 | Frequency rank of single-word lemmas | CC BY 3.0 | lexicon | `google-books-top-wordlists`: approved |
| CEFR-J Wordlist | **1.6** (2020-03-24): `CEFRJ_wordlist_ver1.6.zip` from https://www.cefr-j.org/data/, 1,089,155 bytes, sha256 `c837d2c0…a37a` | Listed levels A1–B2 per lemma and part of speech | **CEFR-J terms of use, not CC BY-SA**: research and commercial use free with a proper citation; modified lists allowed if cited; redistribution not addressed | cefr | `cefr-j-1.6`: **approved_internal** (restricted): builds that use it are development builds |
| Octanove Vocabulary Profile C1/C2 | 1.0 (olp-en-cefrj commit d4e45b7): `octanove-vocabulary-profile-c1c2-1.0.csv`, 46,462 bytes, sha256 `18c33a40…b380` | Listed levels C1–C2 per lemma and part of speech | CC BY-SA 4.0 | cefr | `octanove-c1c2-1.0`: **approved**, file pinned |

**Not used now:**
- **Tatoeba** (CC BY 2.0 FR; sentences not tied to senses, Portuguese variety not marked). Possible later as extra examples.
- **Onto.PT** (CC BY 3.0; built automatically, last version 0.6 from 2013, variety not stated).
- **The Portuguese Wiktionary edition** (work in progress at Kaikki).
- **wordfreq** stays internal only (`approved_internal`): its values are never shipped.
- **Assessed as CEFR sources and rejected** (stage 9, §17; recorded in the register with their evidence): English Vocabulary Profile, Oxford 3000/5000, EFLLex, the Kelly English list, Words-CEFR-Dataset.

**Obligations:**
- **Lexicon files (CC BY-SA 4.0):**
  - `LICENSE.txt` next to the files;
  - the licence and every source in `manifest.json`, with `attribution` and `changes`;
  - a source line on each entry, linking to its Wiktionary page (`provenance.ref` holds the page title; §18.1);
  - the sources, licence and a link to `LICENSE.txt` under "About this dictionary", built from the manifest (§18.2);
  - the Kaikki citation, in the attribution.
- **CEFR-J:**
  - the citation "The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from https://www.cefr-j.org/download.html on <date>";
  - its terms summarised in the manifest (`terms`);
  - its levels kept in `cefr.json`, never in the CC BY-SA files.
- **Octanove:** attribution, CC BY-SA 4.0, and the changes listed below.
- **The static client is public** (`docs/DEPLOYMENT.md` §1), so shipping these files counts as distribution.

**Changes we make (recorded per source in the manifest's `changes`):**
- **Wiktionary:**
  - English-language entries selected;
  - form-of entries, proper nouns (except the months, countries and languages of §19.3) and entries outside the selection list dropped;
  - senses and labels filtered;
  - text normalised;
  - Portuguese translations classified by variety, with Brazilian-marked ones removed;
  - translations tied to senses only when reliable.
- **CEFR-J and Octanove:**
  - levels matched to entries by lemma and part of speech;
  - CEFR-J read from its `ALL_sep` sheet, where the authors already split slash headwords into rows; parts of speech mapped (number → numeral; modal auxiliary, be-, do- and have-verb → verb; infinitive to → particle);
  - Octanove slash headwords ("favorably/favourably", 46 rows) split into one row per spelling;
  - Octanove's minor defects corrected: part of speech "vern" read as verb, the empty part of speech of "batter" ("one who bats") as noun, trailing spaces removed.

## 4. Files

Paths are relative to `apps/client/public/content/dictionary/`:

```
manifest.json                      current version, files (bytes, sha256), sources, licence; fetched without cache
LICENSE.txt
en-pt/<version>/search-en.json     English keys (lemmas, variants, forms) → entries
en-pt/<version>/search-pt.json     Portuguese keys (published translations) → entry and sense
en-pt/<version>/entries/000.json … entries in alphabetical ranges, a few hundred per file
en-pt/<version>/cefr.json          CEFR layer (only when CEFR sources are listed)
```

The manifest schema enforces this layout: shard n is `entries/NNN.json`, and nothing sits outside `en-pt/<version>/`.

**Why the version is in the path:** each version's files are immutable, so a cached file can never be mixed with another version's.

**Size:** keep the file count small and the total far below the Vercel limits. The stage 3 pilot measures sizes before the dictionary grows.

## 5. Data model

All formats are `schemaVersion: 1`, the first publishable format, and validated with Zod (`dictionary.ts`). Every schema is strict: unknown fields are rejected. When a change needs a new version: §18.4.

### 5.1 Entry and senses

An entry is one lemma in one part of speech. The example below is **illustrative**: it shows the format, not extracted data.

```json
{
  "id": "en:book:verb",
  "lemma": "book",
  "partOfSpeech": "verb",
  "kind": "word",
  "forms": [{ "text": "books", "labels": ["third-person singular"] }, { "text": "booked", "labels": ["past", "past participle"] }],
  "variants": [],
  "pronunciations": [{ "ipa": "/bʊk/", "region": "UK", "provenance": { "source": "wiktionary-kaikki" } }],
  "frequency": { "rank": 812, "source": "google-books-top-wordlists" },
  "senses": [
    {
      "id": "s1",
      "definition": "To reserve a place, a ticket or a table in advance.",
      "labels": ["transitive"],
      "register": null,
      "region": null,
      "translations": [
        { "text": "reservar", "variety": "pt-PT", "labels": [], "provenance": { "source": "wiktionary-kaikki" } },
        { "text": "marcar", "variety": "unmarked", "labels": [], "provenance": { "source": "wiktionary-kaikki" } }
      ],
      "examples": [{ "text": "We booked a table for eight.", "translation": null, "provenance": { "source": "wiktionary-kaikki" } }],
      "synonyms": ["reserve"],
      "antonyms": [],
      "provenance": { "source": "wiktionary-kaikki" }
    },
    {
      "id": "s2",
      "definition": "To record the name of someone suspected of an offence.",
      "labels": ["informal"],
      "register": "informal",
      "region": "UK",
      "translations": [],
      "examples": [],
      "synonyms": [],
      "antonyms": [],
      "provenance": { "source": "wiktionary-kaikki" }
    }
  ],
  "unassignedTranslations": [],
  "related": [{ "entryId": "en:book-in:verb", "relation": "phrasal_verb" }],
  "provenance": [{ "source": "wiktionary-kaikki", "ref": "book" }]
}
```

- **Parts of speech:** the trainer's list plus `numeral`, `article`, `particle`, `prefix`, `suffix` and `abbreviation`.
- **Kinds:** the collection's: `word`, `phrasal_verb`, `idiom`, `collocation`, `expression`.
- **Provenance** is independent on the entry, each sense, each translation, each example, each variant and each pronunciation. `checkDictionaryShard` verifies that every one names a lexicon source of the manifest.
- **Variants** (`dictionaryVariantSchema`) are other spellings of the lemma: `{ "text": "colour", "region": null, "labels": ["Commonwealth", "Ireland"], "provenance": … }`.
  - `region` is set only when the source names exactly one place with a region code ("US");
  - `labels` keep the places as the source names them, so "colour" says where it is used without being forced into one region.
- **`spelling`** (optional, stage 8) says where the lemma's own spelling is used, when the headword line says so: `{ "labels": ["Canada", "US", "alternative"], "note": "American spelling; Canadian spelling, alternative" }` for "center". `labels` are the source's tags, `note` the headword line's own wording (or null). It describes the spelling, not a sense, so the build takes it off the senses (§9). The field is written only when present, so older files and entries without it stay valid; the page does not show it yet.
- **Spelling relations.** A spelling whose senses only point to another entry is not an entry of its own.
  - Example: "colour" (noun), whose only sense is "Commonwealth and Ireland standard spelling of color.".
  - It is a variant of the main entry ("color"), which holds the definitions.
  - Search finds the main entry by either spelling: "colour" matches as a `variant`.
  - The main spelling is the one the source defines, not a preference of this app.
- **`register`** is set only when a source states it. It is never defaulted to "neutral".
- **IPA** is written between `/slashes/` or `[brackets]`, as the source gives it.

### 5.2 Portuguese translations and their variety

| `variety` | Meaning | How it is shown |
| --- | --- | --- |
| `pt-PT` | A source marks it as European Portuguese | As pt-PT |
| `unmarked` | No source names a variety | With a "variety not stated" note; **never presented as guaranteed pt-PT** |
| *(Brazilian)* | A source marks it as Brazilian (a tag, or a note such as "Brazilian spelling"), or it is the Brazilian spelling of a European twin in the same group (§9) | **Not published.** The contract has no value for it. The stage 2 build report lists every exclusion (entry, sense, text, source tag) for review. |

Other rules:
- **One alternative per translation:** no brackets, slashes or semicolons. Qualifiers go in `labels`. The same rule applies to the trainer's packs, because translations are also search keys.
- **Reliable translations only on senses.** A translation sits on a sense only when the build can tie it to that sense reliably. The rest stays on the entry in `unassignedTranslations`, grouped by the source's own gloss. Portuguese → English search marks those results as not tied to a sense, and ranks them after the ones that are.

### 5.3 Search indexes

```json
{ "format": "linguas-de-gato-dictionary-search", "schemaVersion": 1, "dictionaryVersion": "0.1.0", "direction": "en-pt",
  "entries": [["en:book:noun", "book", "noun", "word", 0, 812], ["en:book:verb", "book", "verb", "word", 0, 812]],
  "keys": [["book", [[0, "lemma"], [1, "lemma"]]], ["booked", [[1, "form"]]], ["books", [[0, "form"], [1, "form"]]]] }
```

- **Entry rows:** `[id, lemma, part of speech, kind, shard, frequency rank]`. That is enough to list results without opening a shard.
- **English keys** point at entries, with how they match: `lemma`, `variant` or `form`.
- **Portuguese keys** point at `[entry, the senses the translation is tied to, the translation as written, variety]`:

```json
"keys": [["marcar", [[1, ["s1"], "marcar", "unmarked"]]], ["reservar", [[1, ["s1"], "reservar", "pt-PT"]]]]
```

- **Repeated translations.** An entry appears once per translation text and variety, whatever the number of senses or gloss groups that hold it. An empty list means the translation is only in gloss groups.
  - Wiktionary often repeats a translation under several glosses of one table: "facto" five times under "fact".
  - Only the index and the display deduplicate. The entry keeps every occurrence, because the gloss groups are different meanings of the source table.
  - `distinctTranslations(entry)` (in `@ldg/shared`) gives each translation once, with every place it occurs.
  - One key can still list an entry twice when the texts or varieties differ: "baía" and "baia", "quilómetro" and "quilômetro" (both unmarked), or "comboio" as pt-PT and as unmarked. Search gives one result per entry, so the reader sees the entry once.

- **Index rules (checked by the schema):**
  - keys are normalised search keys (§7), unique and sorted by UTF-16 code unit;
  - every target is a listed entry;
  - in Portuguese, an entry is listed once per translation and variety, and its sense ids are distinct and in order.
- **No CEFR in the indexes:** CEFR levels stay out of them (§6).

### 5.4 Manifest

The manifest holds:
- `version`, the lexicon licence (`CC-BY-SA-4.0`) and the files with their bytes and sha256;
- `counts`;
- `release`: whether the build may be published (§9, development and release builds);
- the sources. Each source records `layer` (`lexicon` | `cefr`), `distribution`, `licence`, `terms` (custom terms such as CEFR-J's, else null), `attribution`, `changes` and, for CEFR sources, the `levels` it may give.
  - `distribution` is `public` for a source the register approves outright, and `internal` for one approved for internal use only (CEFR-J 1.6) or deferred. Data from an `internal` source is never redistributed (§12).

Rules:
- A CEFR file ships exactly when CEFR sources are listed.
- A release build lists only `public` sources.

## 6. CEFR

- **What an assessment records:** `{ level, source, sourceVersion, certainty, ref? }`.
  - `level` is A1–C2.
  - `certainty` is `listed` (the source lists it) or `estimated` (reserved for an estimate with a named estimator; none is planned).
  - `ref` is the source's own row ("cast (verb); hire actors"), so every level can be traced back.
  - **Levels are never invented.**
- **Per lemma and part of speech,** not per sense. Matching is exact: the source's headword and mapped part of speech must equal the entry's lemma and part of speech. "cafe" in a list does not classify "café", and "color" does not classify the entry "colour".
- **Sources:**
  - CEFR-J 1.6 gives A1–B2 (sheet `ALL_sep`, 7,988 rows);
  - Octanove 1.0 gives C1–C2 (2,136 rows, 2,182 after splitting slash headwords);
  - the files are read only when their sha256 is the one pinned in the register; version 1.5 (the copy in openlanguageprofiles/olp-en-cefrj) is never used.
- **Competing classifications are kept.** `cefr.json` lists, for each classified entry, every assessment of every source (`dictionaryCefrLayerSchema`: `entries: [{ entryId, assessments: [...] }]`):
  - **between sources:** CEFR-J B2 and Octanove C1 for the same lemma and part of speech are both kept;
  - **within one source:** Octanove lists 58 headword and part-of-speech pairs more than once, one row per meaning, 21 of them at both C1 and C2 (relinquish, tedium); both levels are kept;
  - nothing chooses between them: the build report lists every entry with more than one level;
  - `cefrLevels` gives the distinct levels, and `cefrLabel` shows them as "B2 / C1".
- **Checks** (`checkDictionaryCefrLayer`, and `validate_content` in Python): the source is a CEFR source of the manifest, gives that level, and has that version; an entry appears once, with at most one assessment per source and level; every entry id is an entry of the build.
- **No match:** the entry is not in `cefr.json`, and its label is **Unclassified** (`cefrLabel`).
- **Redistribution:** CEFR-J's terms allow research and commercial use with a citation and allow modified lists, but do not address redistribution inside another dataset (§11). The register marks it `approved_internal`, so **a build with the CEFR layer is a development build** (`release: false`) until the owner confirms redistribution. Octanove (CC BY-SA 4.0) alone would not block a release. Stage 9 re-read the terms and found no other answer: §17.
- **Why levels are in `cefr.json` and not in entries or indexes:** CEFR-J data must not end up inside the CC BY-SA files, and the layer can be dropped or replaced without touching them. The client joins the layer by entry id, and filters by level there. `LICENSE.txt` says that `cefr.json` follows the terms of its sources, not the licence of the entries.

## 7. Search

### Search keys

The pipeline (Python, `dictionary_keys.py`) builds keys with exactly these steps. The TypeScript is `normalizeSearchText` and `searchKey`. Both test suites run the shared vectors in `packages/shared/src/domain/dictionary-search-vectors.json`.

1. Unicode NFC.
2. Apostrophe look-alikes become `'`: U+2019, U+2018, U+02BC, U+02BB, U+0060, U+00B4, U+2032.
3. The hyphen characters U+2010 and U+2011 become `-`. **Hyphens are kept**: "well-known" ≠ "well known". An en dash is punctuation and stays as it is.
4. Every run of Unicode `White_Space` becomes one space, and the ends are trimmed. The set, listed so both languages use the same: U+0009–U+000D, U+0020, U+0085, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000.
5. Lower case.
6. *Key only:* remove accents. Use NFD, drop every combining mark (Unicode category M), then NFC. "país" → "pais"; letters without a decomposition ("ß", "ø") stay.

The original spelling is always kept for display.

**Sort order:** keys sort by UTF-16 code unit, which is what JavaScript `<` compares. In Python use `sorted(keys, key=lambda k: k.encode('utf-16-be'))`. A plain `sorted` differs only for characters outside the Basic Multilingual Plane, but use the explicit form anyway.

**Portuguese reflexives:** `-se` is never removed. "lembrar" (*remind*) and "lembrar-se" (*remember*) are different keys. A search for "lembrar" also lists "lembrar-se" because it starts the same, but never the other way round, and "lembrar se" finds nothing. Extra equivalences are added only as extra keys built by the pipeline, when a source or an explicit lexical rule justifies them, and each rule is documented here.

### Ranking

Prefix search (`searchEnglish`, `searchPortuguese`) gives one result per entry in both directions. In Portuguese the result lists the senses the translation is tied to:

1. **Exact match.** The same spelling first, accents included. Then the same key without accents: typing "pais" puts *parents* before *country*, and typing "país" the reverse.
2. **English:** a lemma before a variant, before an inflected form. **Portuguese:** translations tied to a sense before those on the entry.
3. **Frequency rank** of the English entry; unranked entries come last.
4. **Ties:** shorter key, then alphabetical, then ids, so the order is stable.

Typo tolerance is planned for a later stage. It will be bounded and written in-house, with no dependency.

## 8. Stable ids

Learners' saved words will point at dictionary ids, so an id never changes meaning.

- **Entry ids:** `en:<slug>:<part of speech>`, plus `:<n>` (n ≥ 2) when two lemmas share a slug ("US" and "us").
  - The slug is the lemma with accents removed, lower-cased, and every run of other characters replaced by one hyphen.
  - Unlike the trainer's `_slug`, accents are folded first, so "café" → `cafe`, not `caf`.
- **Sense ids:** `s1`, `s2`… assigned in order within an entry. Wiktionary has no stable sense ids, and a hash of the definition would change whenever its text changed.
- **The registry** (`dictionaryIdRegistrySchema`) is versioned in Git with the pipeline and never shipped. It lists:
  - every id ever published, with `introducedIn` and `retiredIn`;
  - for each sense, the gloss it was last matched on;
  - for each entry, `nextSense`, which only grows, so a retired number can never return.

**Matching on a new build** (implemented in `tools/vocabulary-data/vocabulary_data/dictionary_ids.py`):
1. Same entry id, and the sense's gloss unchanged after normalisation → same sense id.
2. Changed gloss: reuse the id only if **exactly one** old sense is similar above a threshold **and** clearly ahead of the next candidate.
3. **When in doubt** (two plausible old senses, or a change of meaning), **do not reuse**:
   - the sense gets a new id;
   - the old one is retired;
   - the case is listed in the build report for review.

   A wrong reuse would silently move a learner's saved word to another meaning. A new id only costs a refresh.
4. An entry whose lemma and part of speech disappear is retired with all its senses. Its id is never given to another lemma, nor again to the same one: a lemma that returns gets a new id, with a warning.

**Thresholds and order:**
- "Similar" is the difflib ratio of the normalised definitions (`gloss_key`: search normalisation, brackets dropped, final punctuation removed):
  - a sense keeps its id at **0.75** or more, when the pair is ahead of every other candidate, on both sides, by **0.1**;
  - an unmatched pair from **0.5** up is reported as ambiguous.
- **Repeated definitions.** A definition can appear more than once in one entry: "loud" (adjective) has "Of great intensity." of a sound and of an odour. Equal definitions are paired as follows:
  - first by their **labels** (the sense's labels, register and region, recorded in the registry as `labels`);
  - then in **order of occurrence** in the entry, up to the smaller count.
  - The entry's sense order comes from etymology order and the canonical JSON, never from the order of input lines.
  - Equal definitions say the same thing, so this never moves an id to another meaning.
  - A pair kept by order whose labels changed is listed in the build report (`keptByOccurrence`).
  - An added or removed duplicate gives one new or one retired id, with a warning. Occurrences left over go on to the similarity step, so a lightly edited copy can keep its id.
  - Before stage 3.1, every repeated definition got a new id even on identical data: 6 senses of "loud", "mama" and "we" between two builds of pilot 01.
- New senses take `nextSense` in the order of the entry.
- Two new lemmas sharing a slug are numbered in a fixed order (by id, then UTF-16 lemma): "US" is `en:us:noun` and "us" is `en:us:noun:2`, whatever the input order.
- A version must be newer than the registry's `lastVersion`.

**Where the registry lives:** each build writes the updated registry as `ids.json` next to its content. The registry of the first published version (0.2.3) is committed at `tools/vocabulary-data/content/dictionary-ids.json`; later builds start from it with `--registry` and published ids stay permanent.

## 9. Build pipeline (stages 2–3)

`build-dictionary` turns Wiktextract JSONL (the English Wiktionary edition, as Kaikki distributes it) into the files of §4. It lives in `tools/vocabulary-data`:
- `wiktextract.py`: reading and extraction;
- `dictionary_keys.py`: search keys and slugs;
- `dictionary_ids.py`: the id registry;
- `dictionary.py`: assembly, output and validation;
- `dictionary_cefr.py`: the CEFR layer (stage 3);
- `dictionary_selection.py`: the pilot selection (stage 3);
- `dictionary_quality.py`: the quality report and review sample (stage 3);
- `dictionary_expansion.py`, `dictionary_gates.py`, `dictionary_review.py`: the selection, the gates and the review sample of the expansion (stage 12, §19).

It uses the standard library only.

```
cd tools/vocabulary-data
python -m vocabulary_data build-dictionary --input <wiktextract.jsonl[.gz]> --version 0.1.0 --out <name> [--registry ids.json] [--select selection.json|list.txt] [--shard-size 400] [--cefr] [--frequency] [--development]
python -m vocabulary_data validate-dictionary <name>
python -m vocabulary_data select-expansion --input <pinned Kaikki file> --registry <last ids.json> [--replace]
python -m vocabulary_data check-dictionary <name> --previous <last build> [--twin <second build>]
python -m vocabulary_data report-dictionary <name> [--selection selection.json] [--review review.md]
```

**Output** goes to `output/dictionary/<name>/` (git-ignored), and the folder must be new:
- `content/dictionary/` holds the files of §4 plus `LICENSE.txt`;
- `ids.json` is the updated id registry;
- `build-report.json` and `build-report.md` hold the counts, id changes, CEFR conflicts and every exclusion;
- `quality-report.json` and `.md` (from `report-dictionary`) hold the measures of the quality report: coverage, varieties, CEFR, enrichment, spelling variants, sizes and ids.

### Input: the Wiktextract records read

The English edition has no formal JSON Schema. The fields are those of the TypedDicts in wiktextract's `src/wiktextract/extractor/en/type_utils.py` (`WordData`, `SenseData`, `TranslationData`, `FormData`, `SoundData`, `ExampleData`, `LinkageData`), read at commit `0be4f728`. Other fields are ignored.

| Field | Used for |
| --- | --- |
| `word`, `pos`, `lang_code` | Lemma, part of speech; only `lang_code` "en" is read |
| `original_title` | The page's title when it is not the word ("Unsupported titles/CS:GO"), kept as `provenance.ref` (§18.1) |
| `etymology_number` | Order of merged records |
| `categories` (record and sense) | "English phrasal verbs" and "English idioms" decide the kind |
| `senses[].glosses` (last item), `tags`, `raw_tags` | Definition, labels, register, region |
| `senses[].form_of`, `alt_of`; tags `form-of`, `alt-of`, `no-gloss` | Senses left out |
| `senses[].examples[]`: `text`, `type` | Examples; quotations left out |
| `senses[].synonyms`, `antonyms`: `[].word` | Synonyms, antonyms |
| `forms[]`: `form`, `tags` | Inflected forms; `alternative` gives spelling variants |
| `sounds[]`: `ipa`, `tags`, `note` | Pronunciations |
| `translations[]`: `lang_code`, `word`, `sense`, `tags` | Portuguese translations (`lang_code` "pt") |
| `derived[].word` | Related entries of the same build |

### Rules

**Records.**
- **Lines are streamed.** A line without the JSON string `"en"` cannot be an English record, so it is only counted. With a selection, a line whose `"word"` values include no selected lemma cannot be a selected record either, so it is counted without being parsed. Every other line is parsed. Invalid JSON stops the build and names the line.
- **Parts of speech:**
  - `adj`, `adv`, `prep`, `conj`, `pron`, `det`, `intj`, `num`, `abbrev` map to the dictionary's names;
  - `phrase`, `prep_phrase`, `adv_phrase` and `proverb` become `phrase`;
  - proper nouns (`name`) and every other part of speech (contraction, symbol, affix…) are left out and reported.
- **Merging:** records of one word and part of speech (several etymologies) become one entry, in etymology order. The canonical JSON breaks ties, so input order never matters.
- **Kind:**
  - a verb in "English phrasal verbs" is a `phrasal_verb`;
  - "English idioms" gives `idiom`;
  - a phrase part of speech gives `expression`;
  - anything else is `word`.

**Senses.**
- **Definition:** the last gloss. Left out and reported when the sense is:
  - form-of or alt-of;
  - without a definition;
  - longer than 600 characters;
  - beyond 60 senses per entry.
- **Register** comes from `formal`, `informal`, `colloquial` or `slang`, only when exactly one applies.
- **Region** comes from exactly one region tag.
- **Labels** are the remaining tags, then the editor's free-text qualifiers (`raw_tags`, such as "of a vehicle"), once each. Left out and counted in the build report (stage 7), never silently:
  - Wiktextract error tags (`error-unknown-tag`, `error-lua-exec`…): what it failed to parse;
  - the page's bookkeeping tags `alternative`, `translation-hub`, `empty-gloss` and `morpheme`;
  - labels over 40 characters, and those past 12.
- **Spelling scope** (stage 7). Wiktextract copies the headword line's qualifier onto every sense: "center" is "(US, Canada) alternative" on all 22 senses, "apologize" is "Oxford British English, US". That describes the spelling, not each meaning. When every sense of a record shares a spelling marker (`alternative`, `Oxford`, `Non-Oxford`), the shared marker and places are taken off the senses, the region is read again from what is left, and the labels are kept in the build report (`spellingScopes`). Without a marker nothing is taken: "faucet" is (US) on every sense because the word is American, and its tags cannot be told apart from those of "theater".

**Forms, variants and pronunciations.**
- **Forms** drop meta forms (canonical, table tags) and obsolete, archaic, misspelt, non-standard or dialectal ones.
- **Variants:** alternative forms (`alternative` tag) that are standard spellings of the word. Each one left out is listed in the report with a reason:
  - `editorial-note`: a heading or a note Wiktextract took for a form ("usage notes", "§ Usage notes");
  - `non-standard`: an obsolete, archaic, dated, rare, informal, dialectal, misspelt or eye-dialect spelling;
  - `not-a-spelling`: an abbreviation, initialism, clipping, or a childish, poetic, humorous or Internet form ("connex.", "doggo");
  - `case-only`: only the capitals differ (search ignores case);
  - `abbreviation-like`: it ends with a full stop and the lemma does not ("cit.");
  - `format`: brackets, a slash, a semicolon, a colon, a digit or other characters no spelling of the lemma has.
  - **Kept:** hyphenated and spaced spellings ("toe-nail", "toe nail"), elisions ("for e'er") and spellings with accents ("cafe").
- **Spelling pointers.** A sense whose definition is only "[places] standard/alternative spelling of X." or "[place] spelling of X." ("Non-Oxford British spelling of digitalize.") is not a meaning. Wiktextract's `alt_of`, when present, names X. A definition that says "standard spelling" outweighs a `nonstandard` tag: Wiktextract tags "Non-Oxford British English standard spelling of summarize." as nonstandard.
  - "Alternative form of X" is not a spelling pointer: such forms are often archaic or another word ("pea": "Alternative form of peak"). They stay plain `alt-of` exclusions and create no variant.
  - **Exception:** the two words are spelling twins, equal after the usual UK/US changes (-our/-or, -ise/-ize, -yse/-yze, -re/-er, ll/l, ae/oe/e, -ogue/-og, -ence/-ense, -mme/-m, hyphens and spaces). Example: "summarise": "Alternative form of summarize.".
  - A pointer is treated as follows:
    - it is left out (`spelling-of`), and the word becomes a variant of entry X in the same part of speech, with the places as labels;
    - a word with no other sense is not an entry (`spelling-of`, naming X);
    - a word with other senses keeps them and is also a variant of X: "grey" has a slang sense of its own. This case is ambiguous and is listed (`also-has-senses`);
    - when X is not in the build, the relation is listed as `target-not-selected`.
  - Qualified pointers ("Obsolete spelling of …", "Eye dialect spelling of …") are left out as `non-standard-spelling-of` and create no variant.
- **IPA:**
  - phonemic `/…/` transcriptions, or narrow `[…]` ones only when there is no phonemic one;
  - left out: transcriptions with a note, and fragments such as `/-lɪt/`.

**Examples.**
- Usage examples only, not quotations (`type: "quotation"`, only counted).
- **Citations are not published.** Each one left out is listed with its reason and reference:
  - `citation`, when the example has the shape of a reference:
    - it starts with a date ("1853", "c. 1440", "14thC", "1917 rev. 1925", "1973 December", "quoted in 1818", "1485 –") and then an author or a work, with a line break or two more commas on the first line;
    - it starts with a full date and a comma ("February 22, 1685,", "13 March 1962,", "2012 August 2,") followed by a line break, a quotation mark or one more comma;
    - a line that ends with a comma or a colon and holds a year is followed by a line break;
    - it reads "Author (1920), Work, page 6";
    - its first line is only a reference and the text follows on the next line: "Judges 5:7, KJV.", "A. Woodley, Trio: 3 short stories", ", Book II, Chapter III".
  - `attributed-quotation`: the source attributes the example to a work (`ref`).
  - `not-an-example`: a note such as "Near-synonyms: get, turn".
- **Kept:** sentences that only start with or mention a date or a name: "1990 was a good year.", "In 1990, Paris, London and Rome agreed.", "She was born in 1990 in Lisbon, Portugal."
- **Known false positives:** a sentence starting "Year, Name, Name …", or a full date, a comma and two clauses ("June 18, 1990, Paris, the capital, …"), is taken for a citation.
- At most 8 per sense and 400 characters each.

**Portuguese translations** (`lang_code` "pt"):

| Tags | Result |
| --- | --- |
| `Portugal`, `European` (European orthography), or a Portuguese region (`Madeira`, `Azores`) | `pt-PT` (also when `Brazil` is present too) |
| `Brazil`, `Brazilian` | Excluded: `brazilian` |
| An African or Asian variety (`Angola`, `Mozambique`, `Africa`…) and no Portugal tag | Excluded: `other-variety` |
| None of the above, and a note that names the variety in exactly these words (stage 8): "European Portuguese spelling", "European spelling", "used in pt-pt only" | `pt-PT` |
| None of the above, and the note "Brazilian spelling" or "in Brazilian Portuguese" | Excluded: `brazilian` |
| None of the above | `unmarked`; other tags (gender, `rare`) become labels |

Tags always win over a note. Places that are not varieties stay labels: `Europe`, Brazilian regions (`São-Paulo`, `South-Brazil`) and `Northern` or `Southern` (Portugal) never change a variety (§11).

**Notes and free-text qualifiers** (stage 8). Wiktextract keeps the editor's note on a translation (`note`: "of a person", "for rain", "obsolete spelling") and unparsed qualifiers (`raw_tags`: "in Portugal"). Both are context and become labels; a note over 40 characters is counted (`translation notes not used: too long`). The five notes above that name a variety become the variety instead.

**Brazilian spelling with a European twin** (stage 8, `brazilian-spelling`). The orthographic agreement (AO90, Base IX 3) writes a stressed e or o before m or n with an acute in Portugal and a circumflex in Brazil: "académico"/"acadêmico", "quilómetro"/"quilômetro". When an unmarked translation has that circumflex and the same gloss group also publishes the same word with the acute, the circumflex one is left out and reported; the group keeps the word. Without the twin nothing is decided: "estômago", "fêmea" and "cônjuge" have the circumflex in Portugal too, so the accent alone stays an audit hint. In the whole dump, 291 unmarked translations have a twin and 571 have the accent.

**Brackets and slashes in a translation** (stage 7). Nothing is expanded or guessed:
- one trailing bracketed qualifier is kept as a label: "pescar (com linha)" is "pescar", labelled "com linha" (a qualifier over 40 characters is `format`);
- a variety marker that only repeats the source's Portugal tag is dropped: "lançamento do peso (pt)", tagged Portugal;
- `inline-variety-marker`: a variety written into the text and not in the tags ("péni (P)", "pêni (B)", "atual (br)"). Never read as a variety;
- `alternatives-with-slash`: "pedir desculpas/perdão" is not split into two translations (a slash inside brackets is not an alternative);
- an optional ending is left out (stage 8): "sentir saudade(s) de" is "sentir saudade de", "indignado(a)" is "indignado" (the citation form the editor wrote);
- a leading optional subject pronoun or article is left out (stage 8): "(eu) adoro-te" is "adoro-te", "(o) teu" is "teu" (Portuguese omits both there);
- `optional-words`: any other bracket of words: "(para) aqui", "(por exemplo) ex.", "(macOS) proteção de ecrã". An optional word and a qualifier look alike, so none is guessed;
- `optional-letters`: other bracketed letters ("brasileir(o)").

**Other exclusions:**
- `format`: square brackets, semicolons, a pronunciation in brackets, or over 120 characters;
- `no-text`;
- `duplicate`: the same variety and text in one sense or group;
- `limit`;
- `entry-not-published`: the English entry is left out.

**Translations into other languages** are only counted.

**Translations and senses:**
- **A translation is tied to a sense only when that is reliable:**
  - the record has one sense left;
  - or the translation table's gloss equals exactly one sense's definition (`gloss_key`).
- **Everything else stays in `unassignedTranslations`,** grouped by the table's gloss, without its "— see also …" cross-reference. Wiktextract gives translation tables a free-text gloss, not a sense id.

**Report.**
- Every excluded entry, sense, Portuguese translation, variant and example is listed with:
  - the term and the Dictionary part of speech (`partOfSpeech`, null when the Dictionary has none: names, symbols), so it can be joined to the selection;
  - the Wiktextract one (`sourcePartOfSpeech`), so it can be found in the source;
  - the item, reason, tags, gloss or reference, source and page.
- Every spelling relation is listed (`spellingRelations`) with its outcome.
- Each section has counts per reason. Nothing is dropped silently.
- A test checks that every Portuguese translation of the input is either published or reported.

**Ids:** §8.

**Indexes** follow §5.3 and §7:
- English keys come from lemmas, variants and forms, with the best match kind per entry;
- Portuguese keys come from every published translation, once per entry, text and variety, with the senses that hold it.

**Validation and determinism.**
- **Validation:** before writing, `validate_content` checks the content against the rules of `dictionary.ts`: fields, limits, ids, varieties, provenance, checksums, normalised and sorted keys, and `LICENSE.txt` (§18.2).
- **Determinism:**
  - the same input, registry, version and options give the same bytes;
  - nothing depends on time or on the machine;
  - JSON is written with fixed key order.

**Development and release builds.**
- **Release build:** `wiktionary-kaikki` is `approved` and the input is its pinned file, and every CEFR source of the build is `approved`.
- **Development build** (`release: false`, a manifest version naming the input's checksum when it is not the pinned file, and "not for publication" in `LICENSE.txt`):
  - any other input: a fixture, a newer dump;
  - a CEFR layer that uses a source approved for internal use only: CEFR-J 1.6 today;
  - a `deferred` source with the owner's decision recorded.
- **Refused:** a rejected source, a deferred one without a recorded decision, or a CEFR file whose sha256 is not the pinned one.
- **Never in a public folder:** `build-dictionary` refuses to write a development build into any folder named `public` (such as `apps/client/public`, which is served and deployed as is). Nothing is written.

### CEFR layer (`--cefr`)

`dictionary_cefr.py` reads the pinned CEFR-J zip (the xlsx is read with the standard library: it is XML in a zip) and the Octanove CSV, and matches rows to entries by exact lemma and part of speech (§6). Every assessment is kept; the build report lists the entries with more than one level, and says whether the sources disagree or one source lists two levels.

### Selection of the pilot (`select-dictionary`, internal)

**Replaced in stage 12 by `select-expansion` (§19.1), which does not use CEFR-J.** This section records how the first 2,018 entries were chosen. Its file is now `output/dictionary/internal/selection-pilot-02-cefr.json` (git-ignored).

A pilot builds a selection, not the whole English Wiktionary. `dictionary_selection.py`:
1. **Inventory:** one streamed pass over the pinned file; one row per English record (word, part of speech, usable senses, form-of and alternative-spelling senses, phrasal verb, idiom and phrasebook categories, Portuguese translations, IPA). It is cached in `output/dictionary/inventory.tsv` with the input's sha256.
2. **Strata,** filled in a fixed order: the Core English B1–B2 terms, CEFR-J levels, Octanove levels, three Google Books rank bands of words in no CEFR list, phrasal verbs, idioms, expressions, polysemous words, UK/US spelling pairs, inflected forms, and irregular inflected forms ("went", "children", "better": not -s, -ed, -ing, -er or -est of their lemma). Inside a stratum candidates are ordered by `sha256(salt, stratum, lemma, part of speech)`, so the list is reproducible and never alphabetical. An item chosen earlier is not chosen again, but the later strata it also belongs to are recorded.
3. **Closure.** The build publishes a spelling such as "colour" as a variant of its main entry, and finds an inflected form such as "went" through its lemma's forms. So two closing strata add what the chosen items need:
   - `main-spelling`: the main entry of every chosen spelling whose only senses point to it. A spelling with senses of its own is published anyway, so it pulls nothing in.
   - `lemma-of-form`: the lemma of every chosen word with form-of senses ("went" → "go", "found" → "find"). Obsolete, archaic, dialectal or rare forms pull nothing in ("bad" as a past of "bid").
   - An item added this way records the chosen words that need it (`neededBy`). One already chosen only records the stratum.
   - A CEFR row or a Core term on a spelling with no sense of its own ("colour", A1 in CEFR-J) stands for its main spelling ("color"). The main spelling takes the listed spelling's place in the hash order, so the substitution does not change which items are sampled. An entry listed under two spellings takes the better place.
   - The `lemma-of-form` closure skips lemmas with no frequency rank and in no CEFR list (dialect verbs such as "myek" for "made").
   - The inventory (version 3) records form-of targets and the targets of spelling pointers separately. Wiktextract does not mark "standard spelling of" senses as alt-of, so the pointers are recognised by their definition (§9 Rules).
4. **The file** records the inputs (with their sha256), every stratum with its rule, target, candidates and result, and the items with their strata.

In the pilot, frequency ranks were used only to select; entries kept `frequency: null`. Since stage 12, `--frequency` publishes them (§19.2).

### Quality report and review sample (`report-dictionary`)

It reads a finished build and its selection and writes `quality-report.json` and `.md`. `--review` also writes a Markdown review sample of 50 entries in fixed groups (many senses, CEFR conflicts, C1–C2, no translation, spelling pairs, phrasal verbs, idioms and expressions, others), chosen by a hash order. Counts describe coverage and shape, not linguistic quality.

### Tests and their limits

**Tests:**
- `tests/test_dictionary.py` covers extraction, varieties, the report, ids, keys, indexes and determinism. It runs on `tests/fixtures/dictionary/wiktextract-sample.jsonl`: 15 trimmed real records and 2 synthetic ones (see its README).
- The committed fixture build (`tests/fixtures/dictionary/expected/`) is:
  - compared byte for byte with a fresh build;
  - validated by the Zod contracts and searched with the app's functions in `packages/shared/src/contracts/dictionary-build.test.ts`.
- The search-key vectors in `packages/shared/src/domain/dictionary-search-vectors.json` run in both languages.

**What a sample cannot show,** and what the pilots measured on the pinned file (1,499,161 English records; pilot 01: 2,000 selected, 1,952 published; pilot 02: 2,115 selected, 2,018 published, the rest being spellings published as variants, forms reached through their lemma, and items with no usable sense):
- Coverage of tags, parts of speech and record shapes across the full English data. A tag not seen here (a new variety spelling, a new meta tag) falls into the general rules: an unknown Portuguese region tag gives `unmarked` with that tag as a label.
- How often translations can be tied to senses. In the sample: 5 of 45 published translations. In pilot 02: 872 of 4,193; most stay grouped by gloss.
- Sizes, timings and memory on the 2.9 GB file. Pilot 02: about 400–430 s and 230 MB per build; the selection inventory about 470–540 s and 1.75 GB.
- Whether the similarity thresholds suit real changes between dumps. Only rebuilds of one dump have been compared (§11).
- Unicode versions: Python 3.11 uses Unicode 14, Node 22 a newer one. Characters assigned since then could fold or lower-case differently. The shared vectors pass in both.

## 10. Stages

| # | Stage | Status |
| --- | --- | --- |
| 1 | Contracts (`dictionary.ts`), pure search (`dictionary-search.ts`), this document, source register | **Done** |
| 2 | `build-dictionary` on committed sample files: English filter, sense mapping, variety classification and exclusion report, id registry, Python key parity | **Done** |
| 3 | Pilot of about 2,000 entries from the pinned Kaikki file: file pinned in the register, CEFR layer with competing assessments, selection, quality report, 50-entry review sample (`docs/vocabulary-review/dictionary-pilot-01.md`) | **Done** (development build; the id registry is committed with the first published version) |
| 3.1 | Quality and stability of the pilot (pilot 02, 2,018 entries): repeated definitions keep their ids, spelling relations (variant of the main entry), citations left out, one Portuguese result per entry, lemmas of selected inflected forms, exclusions joinable to the selection | **Done** (development build) |
| 4 | Client loader and the separate IndexedDB cache (§12): on-demand loading, checksums and contracts checked before use and before caching, version switch, offline fallback, quota handling, licence guards | **Done** (no page, no route; nothing ships) |
| 5 | Dictionary page, English → Portuguese (§13): search, results, entry with senses, translations by variety, spellings and forms looked up; local pilot on the dev server only | **Done** (nothing ships; production says the dictionary isn't available) |
| 6 | Portuguese → English on the same page (§14): direction in the URL, Portuguese results, the English entry with the senses of the translation marked, or an explicit note when the source ties it to none | **Done** (nothing ships, as for stage 5) |
| 7 | Dataset quality before the expansion (§15): label rules (extraction errors, bookkeeping tags, spelling scope), translations with brackets or slashes kept or excluded with a precise reason, the `audit-dictionary` report and review sample, version checked before the input is read; pilot 03 (0.1.1) rebuilt from pilot 02's registry | **Done** (no new entries; development build) |
| 8 | Lexical decisions (§16): each open question of §11 checked against the whole dump; Brazilian spellings with a European twin, translation notes and raw tags, optional endings and pronouns, the spelling scope on the entry (`spelling`, an optional contract field), audit checks corrected; pilot 04 (0.1.2) from pilot 03's registry; the dev server serves pilot 03 | **Done** (no new entries; development build) |
| 9 | CEFR, licences and publication (§17): CEFR-J's terms re-read, alternatives assessed and recorded as rejected, the CEFR layer kept separate and optional, a lexicon-only release build checked (it found and fixed a register text too long for a release manifest), the publication requirements audited; the dev server serves pilot 04 | **Done** (no new entries; nothing published) |
| 10 | Ready for the first publication (§18): the link to each entry's Wiktionary page, an attribution that points to `LICENSE.txt`, an `outdated` error with a reload for a page older than the dictionary, the `schemaVersion` rule, a lexicon-only release build (0.1.4) | **Done** (no new entries; nothing published) |
| 11 | Audit of the dump and plan for the expansion (`docs/vocabulary-review/dictionary-expansion-plan.md`) | **Done** (no data or code changed) |
| 12 | Expansion, phase 1 (§19): a selection without CEFR-J, 5,000 entries, frequency ranks, names and contractions, Brazilian-only evidence, automatic gates, a review of 150 new entries | **Published 0.2.3:** 5,000 entries, 31,345 senses, 15/15 gates, release build; the 150-entry review found 7 serious errors (limit 4), so expansion beyond 5,000 waits for a new review |
| 13 | Save to My Vocabulary (a `dictionary` source kind); link to the trainer's pack entry with the same id | Saving implemented. Pack cross-link pending. |
| 14 | Reading: dictionary first, the AI lookup as "explain in context" | Implemented |
| 15 | Download for offline use (`navigator.storage.persist()`). The app itself still needs the network to open, because there is no service worker | Planned |
| 16 | Expansion, phases 2 and 3: 10,000 and 15,000 entries; CEFR layer; optional Tatoeba examples | Planned, after phase 1 is accepted |

## 11. Open questions

### Core English B1–B2 terms without a Wiktionary entry (proposal, not implemented)

Nine of the 195 Core terms have no publishable Wiktionary entry in the pinned dump:
- `rely on` has a record with no usable sense (it points to "rely");
- `cut down on`, `get used to`, `take part in`, `pay attention to`, `make progress`, `keep in touch`, `draw a conclusion` and `in charge of` have no record at all.

Wiktionary has nearby entries for five of them: rely (verb), cut down (verb), get used / used to, take part (verb), pay attention (verb) and in charge (phrase). These are other lemmas, not the same expression. Nothing is invented for the other three.

**Proposal: a Core layer, separate from the Wiktionary entries.**
- **Where:** a build option adds `en-pt/<version>/core.json`, a layer like `cefr.json`. It is listed in the manifest as a source with layer `core` and provenance `ldg-author`.
- **What each Core term records:**
  - the pack id and version (`en-core-b1-b2` 1.0.1) and the pack's own entry id (`en:rely-on:verb`);
  - the lemma, the part of speech and the forms;
  - the dictionary entry id when there is one (the 186 matched or substituted terms), or null (the nine).
- **What it never copies:** definitions or translations from the pack. The client already has the pack for the trainer and reads them from there, so the curated content keeps one home and one licence (the app's own).
- **Search** adds the layer's keys with a fourth match kind, `core`, ranked after `lemma` and before `variant`:
  - "rely on" finds the Core card, labelled as the app's own content, with its pt-PT translations ("contar com", "depender de");
  - a "See also" link points to a nearby Wiktionary entry only when a person has listed it in the layer's source file. The link is never guessed.
- **Ids:** pack ids and dictionary ids share one format (`en:<slug>:<part of speech>`) but belong to different packs. The layer always stores the pair (pack, id), never an id alone, so no collision is possible.
- **Unchanged:** the Core pack, its ids and the trainer.

This also helps the pt-PT gap: for the 186 Core terms with an entry, the reviewed pt-PT translations of the pack could be shown first, labelled `ldg-author`.

- **CEFR-J redistribution:** its terms do not address it. CEFR-J is `approved_internal`, so every build with the CEFR layer is a development build. Ask the Tono Laboratory before publishing one; without CEFR-J, A1–B2 entries would be unclassified.
- **Portuguese variety:** in pilot 02 only 1.8% of entries have a translation marked pt-PT; 65.0% have some translation, almost all unmarked. Unmarked translations are shown as such, and some are Brazilian spellings Wiktionary does not mark ("quilômetro", "totêmico"). A pt-PT review or a second source is needed before translations can be relied on.
- **Sense ties:** only 6.0% of senses have a translation tied to them safely; most translations stay grouped by the table's gloss (3,321 against 872).
- **Fixed in stage 3.1** (pilot 01 → pilot 02):
  - spelling variants that are not spellings: 57 published → 1 (`rouse`/`rouze`, below); each excluded variant is listed with its reason;
  - spelling-of entries ("colour"): no longer entries with a circular definition, but variants of the main entry; 20 relations linked, and the selection always holds the main spelling;
  - citations published as examples: 203 → 0 by the build rules (153 left out as `citation`, 236 as `attributed-quotation`);
  - repeated translations in the Portuguese index: 183 extra targets → 0 for the same text and variety (6 keys still list an entry twice, for different accents or varieties, §5.3);
  - repeated definitions: same data and registry keep every id (10,277 of 10,277); the 6 senses of "loud", "mama" and "we" keep their pilot 01 ids;
  - inflected forms: 70 chosen forms (30 regular, 40 irregular); the closure added 75 lemmas only for them; 67 reach their lemma;
  - the exclusion report uses Dictionary parts of speech and every selected item is accounted for.
- **Still open** (pilot 02):
  - `rouse`/`rouze`: one record of the verb tags "rouze" obsolete, another lists it plainly; it is published. A rule that one obsolete tag wins for the whole entry would remove it;
  - spelling relations listed for a person to decide: "mamma" also has senses of its own (`also-has-senses`), and 7 targets are not in the selection (`target-not-selected`), some of them wrong in the source ("mother" → "moth-er", "stem" → "stemme");
  - inflected forms that do not reach their lemma: "chose" (Wiktextract gives the lemma as "choose and"), "wrought" ("wreak" does not list it), "DAs" (the lemma "DA" has no usable sense);
  - a few odd closure items from source data: "briefs" for "brief", "lie over" for "lay over";
  - citation rules have known false positives (§9 Rules); the quality report's looser check flags 8 published examples, all normal sentences;
  - the 50-entry review sample is not reviewed.
- **Expansion to 15,000–20,000 entries:** technically affordable (§15, Scale). Not before the CEFR-J question and the pt-PT gap are settled.

### Lexical decisions (stage 8)

Stage 7 listed these. Stage 8 checked each against every English record of the pinned dump (1,499,161 records, 102,244 Portuguese translations), with the source context. §16 has the evidence; here is the outcome.

**Decided and implemented** (rules in §9):
- **Brazilian spellings with a European twin** in the same gloss group are left out (`brazilian-spelling`); without a twin the accent is only a hint.
- **Notes that name a variety in plain words** ("Brazilian spelling", "European Portuguese spelling"…, 6 in the dump) are read as the variety; tags win.
- **Other translation notes and raw tags** are kept as labels.
- **Optional endings** ("saudade(s)") and **leading optional pronouns or articles** ("(eu) adoro-te") give the text the editor wrote without the optional part.
- **The spelling scope** is published on the entry (`spelling`, §5.1).
- **Literal senses** ("Used other than figuratively or idiomatically: see work, on.") are Wiktionary's `{{&lit}}` sense of an expression: real senses, often with examples, kept and counted as a note. Only "See X." senses stay a problem (2 in pilot 04: "have", "word").
- **"All senses old"** counts only `obsolete` and `archaic`: a `dated` word is still used and a `historical` one names a thing of the past ("surrey").

**Decided: no change.**
- **Brazilian regions** (`São-Paulo`, `South-Brazil`, `Carioca`, `Paraná`…, about 20 in the dump) stay `unmarked` with the region as a label. A Brazilian regional word is not shown to be absent from Portugal: "amigo secreto" is tagged São-Paulo against Rio's "amigo oculto", and it is the usual word in Portugal too. Excluding them would remove valid translations.
- **Inline variety markers** stay excluded (4 in the whole dump). "atual (br)" shows why: since AO90 "atual" is also the European spelling, so the marker is out of date.
- **Slashes** stay excluded (187 in the dump). The slash's scope is the editor's: "chegar em/a", "o/a/os/as mais", "nascer/pôr do sol".
- **Other leading brackets** stay excluded: "(por exemplo) ex.", "(macOS) proteção de ecrã" and "(de um rio) nascente" are qualifiers, not optional words.
- **Senses are never removed** for being obsolete, literal or pointers: their ids stay (§8).

**Needs the owner's decision** (examples in §16):
- **`Europe`.** All 6 Portuguese translations tagged `Europe` in the dump are European forms beside a `Brazil`-tagged sibling in the same group: elétrico/bonde, trajectória/trajetória, cacodemónio/cacodemônio, teratogénico (twice), zona económica exclusiva/zona econômica exclusiva. A narrow rule (`Europe` is pt-PT only when a sibling in the same group is tagged Brazil) would fit every case, but the owner asked that `Europe` never be read as pt-PT automatically, so they stay `unmarked`, labelled `Europe`. None is in the pilot.
- **Entries whose senses are all obsolete or archaic** (26 in pilot 04, 25,594 records in the dump: "beauty" verb, "fraud" verb, "news" verb). They come in because a selection takes every part of speech of a frequent lemma. Proposal: the next selection leaves out a lemma and part of speech whose senses are all obsolete or archaic, unless listed by hand; the pilot keeps its entries and ids.
- **Entries made only of literal senses** (52 in the dump, none in the pilot): the same selection question.
- **Brazilian spellings without a twin** ("acadêmico", "incômodo", "cômodo", "pêni"): they need a pt-PT word list or a person; the accent rule is wrong for "estômago" and "fêmea".
- **Showing `spelling` on the page:** a UI change, outside stage 8.

## 12. Client loader and cache (stage 4)

Code in `apps/client/src/features/dictionary/data/`:
- `dictionary-manifest.ts`: the files' root (`/content/dictionary`), `DictionaryLoadError`, and the publication policy (`parseManifest`, `publicCefrFile`);
- `dictionary-cache.ts`: the `linguas-de-gato-dictionary` database, `requestPersistentStorage`, `deleteDictionaryDatabase`;
- `dictionary-loader.ts`: `createDictionaryLoader()` and the app's `dictionaryLoader`.

The Dictionary page (§13) uses them through `dictionaryLoader`.

### Loading

- **Nothing at start-up.** Creating the loader fetches nothing. Each method loads what it needs:
  - `englishIndex()` loads the manifest and `search-en.json`;
  - `portugueseIndex()` loads `search-pt.json`, only when that direction is used;
  - `entry({ entryId, shard })` loads one entries file, the one a search result names. It needs no index, so an entry can be opened from a saved id.
  - `cefr()` loads the CEFR layer, only when it may be redistributed.
- **The manifest** is always fetched with `cache: 'no-store'`. When the network fails (offline, 5xx, 408, 425, 429), the cached manifest is used (`origin: 'cache'`). Then only the files already cached can load; the others fail with a `network` error.
- **Every fetched file is checked before it is used or cached:**
  1. its size and sha256 against the manifest (Web Crypto; without it, as on plain http to a LAN address, every file is refused as `unsupported`);
  2. strict UTF-8 JSON;
  3. its Zod contract;
  4. the cross-file checks of `@ldg/shared` (`checkDictionaryShard`, `checkDictionaryIndex`, `checkDictionaryCefrLayer`): version, position and sources.
- **A failed file is never cached.** Errors are `DictionaryLoadError` with a `kind` (`missing`, `network`, `http`, `corrupt`, `outdated`, `invalid`, `not-publishable`, `unsupported`) and `retryable`. `missing` (stage 5) means no manifest is published: a 404, or an HTML page served in its place. A failure is not remembered, so the next call tries again. Loads in progress are shared, so repeated or overlapping calls make one request.

### Cache

- **Its own database,** `linguas-de-gato-dictionary` (version 1), never the app's `linguas-de-gato`. Stores:
  - `meta`: one record, the manifest the cached files belong to;
  - `searchEnglish`, `searchPortuguese`, `cefr`: keyed by dictionary version;
  - `entries`: keyed by `[version, shard]`.
- **Each record stores the JSON as fetched, with its version and sha256.** It is read back only for the current manifest's version and checksum, and validated again on read. A record that no longer validates is deleted and fetched again.
- **Versioning.** When a fetched manifest's files differ from the cached manifest's (a new version, or the same version rebuilt), one transaction deletes every cached file and stores the new manifest. A file is written only if its version is still the current manifest's, checked inside the write's transaction. So a download that finishes after a version switch leaves nothing behind, and an index of one version is never combined with entries of another.
- **Cache problems never stop loading.** If the database cannot be opened (private mode) or a write fails (quota), the data comes from the network and `cacheProblem()` returns the `StorageError` (kind `quota`, `unavailable`, `blocked`…). Writes are single transactions, so a failed write leaves nothing partial.
- **Rebuilding:**
  - `clearCache()` deletes every cached file and the manifest; the next calls reload from the static files;
  - `deleteDictionaryDatabase()` deletes the whole database after `close()`.
  - The cache only holds copies of static files, so neither touches progress or personal data.
- **Persistence.** `persist()` asks for `navigator.storage.persist()` and reports `persisted`, `not-persisted` or `unsupported`. It is never called automatically, and nothing assumes it was granted. A download button and storage management are stage 15.
- **The backup** (`features/data-management`) does not include this database: it can always be rebuilt.

### Licence guards

The CEFR-J 1.6 levels are `approved_internal`: usable here, not redistributable (§3). Four guards keep them, and any other `internal` source, out of public files and out of the browser:
1. **The manifest says so.** Each source records `distribution`, and `release` is false for a development build. The contract refuses a release that lists an `internal` source.
2. **The pipeline** refuses to write a development build into a folder named `public`.
3. **The public loader:**
   - refuses a development build (`not-publishable`) before fetching any other file, so nothing of it is cached;
   - refuses outright a lexicon from an `internal` source;
   - never fetches nor caches a CEFR file when any of its sources is `internal`; `cefr()` returns null.
   - `allowDevelopmentBuild` exists only for local work on a build kept outside the public files. It still never loads internal data.
4. **A test over `apps/client/public`** (`public-dictionary-files.test.ts`) reads the source register. It fails if any public file names a source that is not `approved` (CEFR-J, wordfreq, ESDB, SUBTLEX-US). It also fails if a Dictionary there is not a release build listing only `public` sources, or holds a file its manifest does not list.

The register status is never changed to get round this. A public Dictionary with CEFR-J levels needs written permission from the Tono Laboratory (§11).

### Tests

- `dictionary-loader.test.ts`: on synthetic builds made from the pipeline's committed fixture, never from the pilot, with `fake-indexeddb` and a fake static server. It covers:
  - the first load from the network into the cache, then later sessions from the cache;
  - entries loaded without the index;
  - a version switch that clears only the Dictionary (a Trainer record survives);
  - a late write for a replaced version being dropped;
  - invalid and misplaced entries files, checksum mismatches, invalid JSON, and no Web Crypto;
  - offline use of the cache, failed downloads and their retry, and damaged cached files;
  - quota and a missing database;
  - no duplicate requests or records;
  - deleting the database without touching the app's;
  - the licence guards and persistence.
- `public-dictionary-files.test.ts`: the public-files guard above, and its behaviour on synthetic development and release builds.

### For stage 5

- The page can call `dictionaryLoader.englishIndex()` and `searchEnglish` (pure, `@ldg/shared`), then `dictionaryLoader.entry(result)` for the chosen result.
- Errors carry `kind` and `retryable` for a retry button.
- `cacheProblem()` can explain why lookups need the network.
- A release build has to be placed in `apps/client/public/content/dictionary/` first. The pilot cannot be: it is a development build.
- No React hook exists yet; one belongs with its first consumer.

## 13. Dictionary page (stage 5)

`/dictionary`, under **Language** in the navigation, after Vocabulary. It looks up English words and expressions and shows their Portuguese translations. Portuguese → English (stage 6) is on the same page: §14.

Code in `apps/client/src/features/dictionary/`:
- `dictionary-page.tsx`: search box, results, the open entry and "About this dictionary";
- `entry-detail.tsx`: one entry;
- `use-dictionary.ts`: `useDictionaryIndex` and `useDictionaryEntry`, thin hooks over `dictionaryLoader`;
- `dictionary-view.ts`: what the page shows, kept free of React so it can be tested (labels, variety groups, the spelling looked up, homonyms, related entries, error descriptions).

### How it uses the loader

1. When the page opens, it loads the manifest and the English index (`dictionaryLoader.manifest()`, `englishIndex()`): one request for the index the first time, none from the cache after that.
2. Search runs on that index in memory with the shared `searchEnglish` (prefix, inflected forms, other spellings, whole expressions), up to 20 results, as the reader types.
3. Opening a result reads its shard from the index row and calls `dictionaryLoader.entry({ entryId, shard })`, which loads only that entries file. The other files are never requested, the CEFR layer is never requested, and repeated looks reuse what is loaded.
4. The query and the open entry live in the URL: `?q=colour&entry=en:color:noun`. The entry is located through the index, not the URL, so a link survives a new version that moves an entry to another file. An id the index does not know is shown as "not in the dictionary", not as an error.

Errors use the loader's kinds:
- `missing`: no `manifest.json` where the app looks, or the app's own page served in its place. It is new in stage 5, so a static host's fallback is not reported as a damaged file. The page says the dictionary isn't available yet and offers no search.
- `not-publishable`, `unsupported` and `invalid` are shown as errors without retry.
- `outdated`, and a file that is no longer on the server, ask for a page reload (stage 10, §18.3).
- `network`, retryable `http` errors and `corrupt` files are shown with **Try again**. The loader forgets failed loads, so a retry fetches again.
- `cacheProblem()` adds a quiet note when the dictionary cannot be kept on the device (quota, private browsing).

### What an entry shows

- **The lemma,** its part of speech, and the expression kind when it is not a single word (phrasal verb, idiom).
- **Pronunciations** with their accent (British, American…), **other spellings** with where they are used, **forms**, and the **other entries with the same lemma** ("fire" noun and verb).
- **Each sense numbered,** with its usage tags (region, register, labels), its definition, only the translations tied to it, its examples, and its synonyms and antonyms. Entries longer than 12 senses show the first 12 until **Show all** ("go" has 60).
- **Translations by variety,** named in Portuguese:
  - **Português europeu** (`pt-PT`);
  - **Variante não indicada** (`unmarked`), never presented as European Portuguese. Its text is tagged `lang="pt"`, not `pt-PT`.
- **Other translations:** those the source did not tie to one sense. Each is listed once, with the source's glosses, apart from the senses, so no definition gets a translation of another sense.
- **The spelling looked up.** "colour" opens "color" with a note: *You looked up colour, another spelling of color (Commonwealth, Ireland)*. "went" opens "go" with *a form of go*. The spelling is never shown as a sense of its own.
- **Related entries** (phrasal verbs, idioms, derived words) the version holds, and the source: its Wiktionary page, its licence and `LICENSE.txt` (§18). The full attribution is under "About this dictionary".
- **No CEFR level.** The only CEFR layer in a build is not cleared for redistribution (CEFR-J). "About this dictionary" says this version has no levels.

### Accessibility

- The search box has a label, `type="search"`, and a **Clear search** button.
- The result count is a `role="status"` live region ("3 results for “colour”."). Results are a list of links, and the current one has `aria-current`.
- **Enter** opens the first result. Opening an entry moves focus to its heading, but only when the reader opened it: a reload or a shared link leaves focus alone.
- **Below 1024 px** the open entry replaces the results, with **Back to results**. From 1024 px the results and the entry sit side by side.
- There is no animation, and transitions follow `prefers-reduced-motion`.

### The local pilot in development

Development uses the public release by default. An optional local pilot lists CEFR-J 1.6 (`approved_internal`). It is served for local work only, never from `public/`:
- **`apps/client/dev/dictionary-pilot.ts`** is a Vite plugin with `apply: 'serve'`. It does not exist in `vite build`.
  - It serves `tools/vocabulary-data/output/dictionary/pilot-04/content/dictionary/` (git-ignored) at `/__dev/dictionary-pilot/`: pilot 04 (0.1.2) since stage 9; stage 8 served pilot 03 and stages 5–7 `pilot-02-stage4`.
  - Only `manifest.json`, `LICENSE.txt` (stage 10) and the lexical files that manifest lists are served: the indexes and the entries files. **Never `cefr.json`**, never another path (no `..`, no other folder), read only.
  - `pilot-02-stage4` is pilot-02 rebuilt with the stage-4 manifest fields (`release`, `distribution`): byte for byte the same lexical files. The original pilot-02 manifest predates them and is refused.
- **`server.fs.deny`** adds `**/tools/vocabulary-data/**` to Vite's defaults, so `/@fs/` cannot reach the pipeline's sources and builds either.
- **`features/dictionary/data/dev-dictionary-source.ts`** holds the dev root, the development policy and the dev notices. It is used only behind `import.meta.env.DEV`, which is the constant `false` in a production build, so the module is tree-shaken out of the bundle and its source maps.
- **`parseManifest`** honours `allowDevelopmentBuild` only when `import.meta.env.DEV` is true. In production the check compiles to `if (!manifest.release) throw …`, whatever a caller passes.
- **In development** the page shows "Development build: the local pilot…". The CEFR layer is not loaded there either.

To use it:
1. Build the pilot if it is missing, with `build-dictionary` as in §9: `--version 0.1.2 --out pilot-04 --registry output/dictionary/pilot-03/ids.json` (the registry keeps the earlier pilots' ids). The pipeline writes it under `tools/vocabulary-data/output/dictionary/`.
2. Set `VITE_DICTIONARY_PILOT=true` when running `npm run dev` to opt into this local build.
3. Open `/dictionary`.

Without the build, the page says no local pilot was found.

**In production** the page loads the published release build from `apps/client/public/content/dictionary/` (0.2.3 since 2026-12-30); if no release build is present, `/content/dictionary/manifest.json` returns 404 and the page says no dictionary is published.

### Tests

- **`dictionary-view.test.ts`,** on the synthetic fixture, covers the look-up flow:
  - homonyms as distinct results, and only the one entries file loaded;
  - senses with their own translations, and the varieties;
  - other spellings and inflected forms, phrasal verbs, no results, an unknown id;
  - a second visit from the cache;
  - a failed file with retry, offline, an invalid file not saved;
  - a missing dictionary (404 or an HTML fallback);
  - a development build refused publicly, and refused outside the dev server even when asked;
  - no CEFR request even in development;
  - the cache notes.
- **`entry-detail.test.tsx`** renders entries to static markup (no DOM library added):
  - numbered senses and "Show all";
  - pronunciations with their accent, forms and homonyms;
  - "Português europeu" and "Variante não indicada" with their `lang`;
  - translations kept in their sense, and "Other translations" once each;
  - the spelling or form looked up, phrasal verbs and regional senses, synonyms and examples;
  - no CEFR level on any fixture entry, and the attribution.
- **`apps/client/dev/dictionary-pilot.test.ts`** covers the plugin:
  - the allowed files, and refusal of `cefr.json`, unlisted files and path traversal (also percent-encoded);
  - a real HTTP round trip: JSON, `no-store`, 404 for the CEFR file, 405 for writes, 404 without a build;
  - `apply: 'serve'`, and a git-ignored source folder.
- **`apps/client/dev/production-build.test.ts`** builds the app in memory with its own `vite.config.ts` and checks that:
  - no Dictionary data is in the output;
  - no pilot path, dev route or CEFR-J id appears in the code or the source maps;
  - the dev module is not a source of any chunk;
  - the only `allowDevelopmentBuild` left is the public policy's `false`.
- **Navigation:** `navigation.test.ts` lists Dictionary under Language and titles `/dictionary`.

### For stage 6

- `dictionaryLoader.portugueseIndex()` and the shared `searchPortuguese` are ready. A Portuguese result names the senses its translation is tied to (`senseIds`), so the entry can open at that sense: senses already carry `id="sense-<id>"`.
- The page's state is in the URL, so a direction switch can be one more parameter.

## 14. Portuguese → English (stage 6)

The same page, the same components. A tab strip, **English → Portuguese** and **Portuguese → English** (`TabList`, WAI-ARIA tabs: arrow keys, Home, End), switches direction. The label, placeholder, input language (`lang="pt-PT"`), empty-state hints and status follow the direction; the search, the result count, *Back to results* and the entry layout are shared.

### The place in the URL

`?dir=pt-en&q=<query>&entry=<entry id>`. English → Portuguese is the default and leaves `dir` out, so stage-5 links stay valid; an unknown `dir` reads as the default. Reload, back, forward and a shared link restore direction, query and entry. Switching direction keeps the text typed (it may have been typed in the wrong one) and closes the entry; *Back to results* keeps the direction and the query. `readPlace`, `placeParams`, `placeHref`, `switchDirection` and `backToResults` in `dictionary-view.ts` are the only code that reads or writes it.

### Loading

`useDictionaryIndex(loader, direction)` loads the manifest and the index of that direction only: `dictionaryLoader.portugueseIndex()` for Portuguese → English, `englishIndex()` for the other. Opening the page in one direction never fetches the other index; switching fetches it once, then the loader serves it from memory or IndexedDB. Both indexes carry the same `entries` table (the pipeline writes one list into both files), so the entry is located the same way (an id the file does not hold is *not found*, never a wrong entry) and loaded with `dictionaryLoader.entry({ entryId, shard })`: one entries file, never the CEFR layer. While the other index loads, nothing is searched on the stale one.

### Search and results

The shared `searchPortuguese` runs on the Portuguese index, accents and case aside (`ameacar` finds *ameaçar*), up to 20 results. It gives one result per English entry, so a word with several matching translations is listed once, and homonyms (*book* noun, *book* verb) are separate results. A row shows the Portuguese translation as written, its variety (*Português europeu* or *Variante não indicada*), then the English lemma, part of speech, kind, and how many meanings the translation is tied to, or "Not tied to one meaning".

### The entry after a Portuguese look-up

`portugueseMatch(entry, result)` turns the result into what the entry shows:
- **Tied to senses** (`senseIds` not empty): a `Notice` names the translation and its variety and says which meanings it translates ("meaning 3", "meanings 1 and 3"). Each of those senses is marked (a brand border and tint, with "Matches “…”" in text, not colour alone), and the translation inside it is a `<mark>` with a visually hidden "(the translation you looked up)". Focus moves to the first marked sense, which scrolls it into view. A marked sense past the first twelve is shown without *Show all*. If the source also lists the translation among the ones not tied to a sense, the notice says so.
- **Tied to no sense** (`senseIds` empty, a gloss-group translation): no sense is marked, and the notice says plainly that the source lists it for the word without tying it to one meaning. The translation is marked under *Other translations*, next to the source's glosses. No sense is inferred.
- Only sense ids the entry really has become claims; an id it does not know is dropped.
- Only the translation of the variety looked up is marked: *comboio* (*Português europeu*) is not the unmarked *comboio*.

The English entry otherwise renders exactly as in English → Portuguese, and with no Portuguese look-up it is unchanged, markup included.

### Tests

- `portuguese-lookup.test.ts`, on the synthetic fixture: Portuguese search, no results, a translation tied to one sense (*facto*), to several (the fixture index rewritten with a valid manifest), to none (*cor*), unknown sense ids, homonyms, one result per entry, accents and case, variety-exact marking, the cache on a later visit, no published dictionary (`missing`), no CEFR request, and that only the manifest, the Portuguese index and one entries file are requested. The URL helpers: reading, writing, round trip, default direction, switching and going back.
- `entry-detail.test.tsx`, new block: one marked sense, several, none (with the mark under *Other translations*), the variety rule, a marked sense past the fold, and the English → Portuguese markup unchanged.
- The stage-5 tests run unchanged as the English → Portuguese regression.

Interaction (tabs, focus on the marked sense, reload, back) is checked in the browser on the local pilot.

### Limits

- The pilot ties most Portuguese translations to no sense: Wiktionary lists most of them in gloss groups. Those look-ups open the entry with the explicit note, not a marked sense.
- The index can list the same entry twice under one key, once per variety or spelling (*comboio* pt-PT and unmarked); the shared search keeps the best one, so the row shows one variety.
- No CEFR level, as in stage 5.

## 15. Dataset quality and audit (stage 7)

Stage 7 prepares the pipeline for a larger build without adding entries. It changes rules (§9), adds an audit, and rebuilds the same 2,018-entry selection as **pilot 03** (version 0.1.1, from pilot 02's `ids.json`).

### Rules added to the build (§9)

- Wiktextract error tags (`error-unknown-tag`…), page bookkeeping tags (`alternative`…), labels over 40 characters and labels past 12 are left out of labels and counted in the build report, never dropped silently.
- **Spelling scope:** a headword qualifier copied onto every sense ("center": US, Canada, alternative) is taken off the senses and kept in `spellingScopes`.
- **Translations with brackets or slashes:** one trailing qualifier becomes a label; a variety marker repeating the source's own Portugal tag is dropped; the rest are excluded with a precise reason (`inline-variety-marker`, `alternatives-with-slash`, `optional-words`, `optional-letters`, `format`) and their original text.
- `build-dictionary` refuses a version not newer than the registry's before it reads the input; it used to fail after the whole pass.

Unchanged by design: the variety rules (pt-PT only from an explicit tag; places are labels, not varieties), sense ties (never inferred), the id registry, the contracts, the client and the licences.

### `audit-dictionary`

`python -X utf8 -m vocabulary_data audit-dictionary <build> [--compare <build>] [--review <file.md>]` reads a finished build and writes `audit-report.json` and `.md` beside it. It changes nothing.
- **Counts:** entries, senses, entries by part of speech and kind, with and without translations, translations by variety and tied or not, variants, forms and lemmas, homonyms, completeness (IPA, examples), sizes per file and per entry.
- **Checks**, each with the entries it found and a sample in a fixed hash order:
  - *problem*: duplicate entry, variant also published as an entry, repeated definition, repeated translation, error label, meta label, unknown label, pointer-only sense ("See X."), all senses obsolete or archaic, missing provenance;
  - *variety*: place label on an unmarked translation, possible Brazilian spelling (ê/ô before m or n, a hint only), Brazilian spelling with a European twin, the same text as pt-PT and unmarked, pt-PT with another place;
  - *note*: literal sense (Wiktionary's `{{&lit}}`, stage 8), synonym pointer, no translation, translations only in gloss groups, single word without IPA, no example, labels with a qualifying fragment ("usually", whose target Wiktextract's tag sorting loses).
- **Labels** are sorted into categories by `dictionary_labels.py` (grammar, usage, register, semantic, place, qualifier, proper name, fragment, meta, error, unknown), drawn from pilot 02 and a scan of every English record in the pinned dump. A label is added there once a person has checked it; anything else is `unknown` and listed.
- `--compare` lists every metric that changed; `--review` writes a few findings per check as a checklist (`docs/vocabulary-review/dictionary-audit-pilot-03.md`).

### Pilot 02 → pilot 03

Same selection, same registry. Entry ids 2,018 of 2,018 and sense ids 10,277 of 10,277 unchanged (with the same definitions); no new or retired id.

| Metric | Pilot 02 | Pilot 03 |
| --- | ---: | ---: |
| Entries / senses | 2,018 / 10,277 | 2,018 / 10,277 |
| Entries with a translation | 1,312 | 1,315 |
| Unmarked translations, tied / not tied | 858 / 3,264 | 859 / 3,269 |
| pt-PT translations, tied / not tied | 14 / 57 | 14 / 57 |
| Translations excluded as `format` | 17 | 1 (8 more with a precise reason) |
| Error labels | 1 | 0 |
| `alternative` on senses | 22 (on "center") | 0 |
| Sense labels moved to the spelling scope | — | 76 (4 entries) |
| Unknown labels | 3 | 6 |
| Entries with a problem (audit) | 83 (4.1%) | 83 (4.1%) |

Unknown labels rose because six translation qualifiers are now kept ("uma em ponto (hora)"); they are listed for review. The problem count is the same because the label fixes were on the same entries as remaining problems (pointer-only senses, old senses, variants that are also entries).

### Scale

Measured on pilot 03 (2,018 entries):
- **Build:** about 280 s and a 232 MB peak working set on this machine (430 s in stage 3 under other load). The 26 GB input is streamed line by line; with a selection, lines naming no selected lemma are counted without being parsed. The selected records are held in memory until ids are given (the registry needs them all), so memory grows with the selection, not with the dump.
- **Determinism:** two builds of the same input, selection and registry gave 14 byte-identical files.
- **Files:** 5.8 MB (0.84 MB gzipped): entries about 2,500 bytes per entry (about 360 gzipped), 400 entries per file (about 1 MB, 150 KB gzipped); `search-en.json` 144 bytes per entry, `search-pt.json` 131.
- **At 20,000 entries,** by the same ratios: about 50 entries files and 50 MB (7 MB gzipped), each still about 1 MB; each index about 2.6–2.9 MB (about 0.5 MB gzipped). The contracts allow 500 files of 1,000 entries. An opened entry still loads one file, and each direction loads one index; both are cached in IndexedDB as now. A whole index in memory is fine at that size; past it, splitting the indexes by prefix would be a loader and contract change, not needed for 20,000.

## 16. Lexical decisions (stage 8)

Stage 8 checks each open question of §11 against the whole pinned dump, implements what the source itself supports, and lists the rest with examples. No entry is added. Pilot 04 (version 0.1.2) is the same 2,018-entry selection built from pilot 03's `ids.json`.

### Evidence from the dump

Read-only scans of every English record (1,499,161) and its Portuguese translations (102,244):

| Question | In the dump | Examples | Outcome |
| --- | --- | --- | --- |
| `Europe` | 6 translations | elétrico (bonde: Brazil), trajectória, cacodemónio, teratogénico, zona económica exclusiva | Owner's decision; unchanged |
| Brazilian regions | about 20 | bambi, zicar, amigo secreto (São-Paulo); gaita, bico (South-Brazil); parada (Carioca); piá (Paraná) | Unchanged: label, `unmarked` |
| `Northern`, `Southern` with Portugal | 4 | cimbalino, aloquete (Northern); bica (Southern) | Already pt-PT, with the region as a label |
| Notes naming a variety | 6 | pseudônimo "Brazilian spelling", pseudónimo "European Portuguese spelling", síndroma "used in pt-pt only" | Read as the variety |
| Other notes and raw tags | about 220 and 18 | costas "of a person", guarda-chuva "for rain", rôla "obsolete spelling"; tu "in Portugal" | Labels |
| Inline markers | 4 | péni (P), pêni (B), atual (br), lançamento do peso (pt) | Unchanged |
| Slashes | 187 (7 with one word on each side) | pedir desculpas/perdão, chegar em/a, o/a/os/as mais | Unchanged |
| Leading brackets | 72 | (eu) adoro-te, (o) teu; (por exemplo) ex., (macOS) proteção de ecrã | Pronoun or article: left out; the rest unchanged |
| Optional endings | 5 | tira(s), sentir saudade(s) de, indignado(a), piloto(a) | Left out |
| Accent ê/ô before m or n, unmarked | 571, 291 with a twin | abdômen/abdómen, acrônimo/acrónimo, tênis/ténis; no twin: estômago, fêmea, cômodo | Twin: left out; no twin: hint |
| Literal senses | 2,861 senses, 0 with translations | false friend, put on, turn off | Note; kept |
| All senses obsolete or archaic | 25,594 records | pond (verb), pie (noun), august (verb) | Owner's decision (selection) |
| Spelling scope | 70 records | apologize, recognize, center | Published as `spelling` |

### Pilot 03 → pilot 04

Ids: 2,018 entries and 10,277 senses, all with the same id, definition and labels; no new or retired id. Two builds gave 14 byte-identical files (about 292 s and 232 MB each). `validate-dictionary` passes, and the client loader reads pilot 04 (the `spelling` field included).

| Metric | Pilot 03 | Pilot 04 |
| --- | ---: | ---: |
| Entries / senses | 2,018 / 10,277 | 2,018 / 10,277 |
| Entries with a translation | 1,315 | 1,315 |
| Unmarked translations, tied / not tied | 859 / 3,269 | 857 / 3,270 |
| pt-PT translations, tied / not tied | 14 / 57 | 14 / 57 |
| Excluded `brazilian-spelling` | — | 2 (quilômetro, totêmico; quilómetro and totémico stay) |
| Excluded `optional-letters` | 1 | 0 ("sentir saudade de" published) |
| Translations with a note kept as a label | 0 | 7 (quantia "of money", odiar "subject and object reversed", quarto "especially a bedroom"…) |
| Entries with `spelling` | — | 4 (apologize, center, familiarize, realization) |
| Unknown labels | 6 | 6 |
| `search-pt.json` bytes | 263,459 | 263,449 |

Ten entries changed, only in their translations: two translations left out with their twin kept, one recovered, labels added to seven. No information was dropped to lower a count.

**The audit's lower problem count is not a data change.** On the same pilot 03, the stage 7 audit found 83 entries with a problem and the stage 8 audit finds 40. Two checks were corrected:
- the 31 literal senses are counted as a note;
- `dated` and `historical` no longer count as old (38 → 26 entries).

Between pilot 03 and pilot 04 the problem count is unchanged (40), and variety findings go from 10 to 8 (the two twins).

### Contract change

`spelling` is an optional entry field in `dictionary.ts` and in the Python validator (`OPTIONAL_ENTRY_FIELDS`): `labels` (1–12, distinct) and `note` (up to 200 characters, or null). Entries without it are unchanged, and pilot 03 still validates. A client older than this contract would refuse a file that uses the field; no dictionary is published, so `schemaVersion` stays 1. Once one is, a new field needs a new schema version.

### Development pilot

In stage 8, `apps/client/dev/dictionary-pilot.ts` served pilot 03 (0.1.1), as the owner asked; stage 9 switched it to pilot 04. Checked on the dev server:
- manifest, both indexes and entries files served, `cefr.json` refused;
- both directions searched in the browser (*went*, *comboio*) at desktop and 375 px, with no console error;
- the production build holds no pilot data and no trace of it (`dev/production-build.test.ts` also checks for `pilot-03`).

## 17. CEFR, licences and publication (stage 9)

Stage 9 settles where CEFR levels may come from, and how the dictionary can be published without depending on them. No entry is added and nothing is published. This is a reading of each source's published text (not legal advice), done 2026-12-09; the register (`tools/vocabulary-data/sources/manifest.json`) keeps the evidence.

### 17.1 CEFR-J 1.6: what its terms grant

Read on the download page (https://www.cefr-j.org/download.html) and in the README sheet of the pinned workbook, which carry the same text in Japanese and English:

| Question | Answer | Where |
| --- | --- | --- |
| Copyright | Tono Laboratory, Tokyo University of Foreign Studies | both |
| Research and education | Yes, free of charge, with a proper citation | both (education in the Japanese text) |
| Commercial use | Yes, free of charge, with a proper citation; supervision of commercial work is charged after a separate consultation | both; the charge in the Japanese text |
| A modified list | Allowed, if this list is properly cited | Japanese text (disclaimer 4) |
| Redistributing the file, or its levels inside another product or dataset | **Not addressed** | neither |
| Publishing the levels in a public dictionary | **Not established**: it is redistribution | follows from the row above |
| Attribution | "The CEFR-J Wordlist Version 1.6. Compiled by Yukio Tono, Tokyo University of Foreign Studies. Retrieved from … on dd/mm/yy." | both |
| Other conditions | No warranty; use the newest revision (1.6, 2020-03-24, is still the newest) | Japanese text |
| Contact for a permission | None given for the wordlist | — |

Two more facts:
- **EVP supplement.** The README says the list was compared with the English Vocabulary Profile (Cambridge) and the missing words were added as a supplement. It does not say where those words' levels come from; a permission request should cover them.
- **Someone else's copy is not a permission.** The olp-en-cefrj repository republishes version 1.5 with the same terms, and states no permission from the Tono Laboratory. Its practice is not evidence for this project.

**Conclusion.** Free use is not a permission to redistribute. `cefr-j-1.6` stays `approved_internal`, and every build that uses it stays a development build. Only a written answer from the Tono Laboratory can change that. The draft request is `docs/vocabulary-review/cefr-j-redistribution-request.md` (not sent; the owner decides). The register's status was not changed.

### 17.2 Alternatives assessed

Nothing was downloaded: no candidate passed the licence check. Each rejected source is recorded in the register (`status: rejected`) with its evidence, so it is not assessed again from scratch.

| Source | Origin | Licence | Redistribution | Coverage | How levels are made | Decision |
| --- | --- | --- | --- | --- | --- | --- |
| **Octanove Vocabulary Profile C1/C2 1.0** (olp-en-cefrj d4e45b7) | Octanove Labs | CC BY-SA 4.0 | Yes, with attribution and ShareAlike | C1–C2 only, 2,136 rows; 316 of the 2,018 pilot entries (15.7 %) | Not documented; meant to extend CEFR-J above B2 | **Keep** (`approved`): the only redistributable CEFR source found |
| English Vocabulary Profile | Cambridge University Press & Assessment | Proprietary; no open licence found (its word-list page was unreachable to an automated read) | No | A1–C2, per sense | Not examined: no licence to use it | Rejected |
| Oxford 3000 / 5000 | Oxford University Press | © OUP; no open licence found (the site refused an automated read) | No | A1–C1 | Not examined: no licence to use it | Rejected |
| EFLLex (CEFRLex) | CENTAL, UCLouvain | CC BY-NC-SA 4.0 | NonCommercial only | 15,280 lemmas; frequencies per level A1–C1, no C2 | Frequency in EFL textbooks and readers per level | Rejected: NC, and one level would be our estimate |
| Kelly English list | KELLY project (2014) | Unclear: CC BY-NC-SA 2.0 on one project page, CC BY-SA 4.0 on another | Unclear | 7,500–9,000 items depending on the description, A1–C2 | Corpus frequency cut into bands | Rejected: licence not established; levels are frequency bands |
| Words-CEFR-Dataset / cefrpy | Maximax67 | MIT for the code | Inherits CEFR-J's question | A1–C2 | Extrapolated from CEFR-J and frequencies | Rejected: derived from CEFR-J; estimates |
| Copies of EVP or Oxford (cefr-words, Hugging Face CEFR_vocab_tokens…) | Third parties | MIT or "other" | No permission from the owners | — | Copied | Rejected |

Not CEFR sources: the NGSL family (Creative Commons, version not named; frequency lists with no levels), and UniversalCEFR (levels for texts and sentences, not words).

**Combining sources.** Allowed only as it is done today:
- each assessment keeps its source and version (`cefr.json`), and nothing merges or averages levels, or infers one source's level from another;
- licences must allow it: Octanove (CC BY-SA) is compatible with the CC BY-SA lexicon;
- CEFR-J, if ever permitted, stays in its own file under its own terms;
- a NonCommercial source can never be part of a release.

The register and the manifest enforce this already: a release lists only `public` sources.

### 17.3 Two ways to publish CEFR

| | A. Levels inside the entries | B. A separate CEFR layer (today) |
| --- | --- | --- |
| Licences | The entries would carry the strictest terms of any CEFR source: CEFR-J would block the whole dictionary | The lexicon stays CC BY-SA; each layer source keeps its terms |
| Publishing without CEFR | Needs another build format | A build without `--cefr` |
| Changing a CEFR source | Rewrites every entries file and empties every cache | Rewrites one file (`cefr.json`, 191 KB for pilot 04) |
| Contract | New entry fields | None: `cefr.json`, its schema and its cache store exist since stages 3–4 |

**Recommended: B**, which is the architecture already built.
- Its pieces are in place: the build writes `cefr.json` only with `--cefr`; the manifest lists each CEFR source with its `distribution`; the client loads the layer only when every CEFR source is `public`; and a release lists only `public` sources.
- Stage 9 confirmed it with a real build of the same 2,018 entries without `--cefr` (`release-check-01`, version 0.1.3, from pilot 04's registry; kept under `output/`, not published):
  - `release: true`;
  - the only source is Wiktionary (`public`), and there is no `cefr.json`;
  - `LICENSE.txt` names CC BY-SA 4.0, the source and its changes, with no "development build" line;
  - `validate-dictionary` passes;
  - the entries and indexes are identical to pilot 04's apart from the version number (5,624,859 bytes);
  - ids are unchanged (2,018 entries and 10,277 senses kept, none new or retired);
  - two builds gave identical files (13 files, about 293 s and 229 MB each);
  - with the production policy, the client loader accepts it, finds *went* → *go*, and reports no CEFR layer;
  - the same loader refuses pilot 04 (`not-publishable`).
- **A bug this found.** That build first failed validation, and nothing was written. The register's `version` text for Wiktionary was 160 characters, and the manifest allows 120. A development build writes "unpinned input…" in that field, so only a release build could hit it, and the test that makes a release build never checked its validation problems.
  - Fixed: the version text is shorter, and the file details moved to `verification`. The limit is one constant (`MANIFEST_SOURCE_TEXT`).
  - The release test now checks for no problems, a too-long version, and every source's register text against the limits.

**Minimal changes, not made in stage 9** (each waits for a decision):
1. **To publish Octanove's C1–C2 levels** without CEFR-J, add `--cefr-source <id>` (repeatable) to `build-dictionary`, so the layer is built from the listed sources only. The loader, cache and contracts need nothing. The page would need to show the level and the CEFR source's attribution: it now names only lexicon sources.
   - With Octanove alone, 316 entries (15.7 %) would show C1 or C2 and every other entry "Unclassified": an A1 word like *go* would look the same as an unlisted one.
2. **To publish CEFR-J's levels:** only after a recorded permission (17.1). Then `status: approved` in the register, and the same build as pilot 04 becomes a release.
3. Nothing in the loader or the cache: a new layer arrives with a new dictionary version, under its own path.

### 17.4 Publication requirements

As found in stage 9. Stage 10 closed the gaps it lists: §18.

| Requirement | State | Before the first publication |
| --- | --- | --- |
| Lexicon licence | `LICENSE.txt` beside the files (licence, sources, attribution, changes); the manifest lists every source with `attribution` and `changes`; the page's help names the source and links the licence; each entry ends with "From … (CC BY-SA 4.0)" | **Missing: the link to each entry's Wiktionary page.** §3 lists it as an obligation (`provenance.ref` holds the page title); it is a page change. Also, the attribution text says "Changes are listed in docs/DICTIONARY.md", which is not part of the app; point it at `LICENSE.txt` |
| Kaikki citation | In the attribution ("as extracted by Kaikki with wiktextract (Tatu Ylonen, …)") and in §3 | — |
| Provenance | Entries, senses, translations, examples, variants and pronunciations each name their source; checked by `validate-dictionary` and the loader; the audit finds no missing provenance | — |
| Manifest and version | Semantic version; each version's files under their own path, immutable; manifest fetched without cache; sha256 for every file | — |
| `schemaVersion` | 1, never published | See 17.5 |
| Determinism | Two builds byte-identical (stages 7, 8 and this one) | — |
| Loader and cache | The release build loads with the production policy; cache stores unchanged since stage 4 | — |
| Internal data | CEFR-J, wordfreq and ESDB never leave `output/`. Guards: the build refuses a development build inside a `public` folder; the loader refuses one in production and refuses a layer from an `internal` source; `public-dictionary-files.test.ts` fails if `public/` names a non-approved source (the rejected candidates included) or holds a development build; `production-build.test.ts` fails if `dist` holds a pilot marker | — |
| Public and development data | The dev pilot is served by a Vite plugin that does not exist in `vite build`, and never serves `cefr.json` | — |
| Size | Pilot without CEFR: 5.6 MB in 10 files | — |

The first publication was done on 2026-12-30: release build 0.2.3 (5,000 entries, Wiktionary CC BY-SA 4.0 only) was copied to `apps/client/public/content/dictionary/` and committed; its id registry is in `tools/vocabulary-data/content/dictionary-ids.json`.

### 17.5 Versioning and `spelling`

As recommended in stage 9. The owner confirmed version 1, and the rule in force is §18.4.

- **`schemaVersion` 1 is now published** by dictionary 0.2.3 (2026-12-30), with `spelling` included. **Any change to the contract from now on bumps `schemaVersion`.** The schemas are strict, and an unknown field is refused.
- **An open tab with an old client is the risk.** Data and client deploy together, but a tab opened before a deploy keeps the old code and fetches the new manifest (the manifest is never cached).
  - The loader already tells a newer format apart with an `outdated` error and a reload prompt (stage 10); a change to `schemaVersion` 2 must keep that path working.
- **`spelling` stays optional and not shown.** Showing it is a page change for later.

### 17.6 Decisions for the owner

Answered in stage 10 (§18): 1, the owner sends the request; 2, the lexicon only; 3, done. Publishing (5) was done on 2026-12-30 with 0.2.3 (5,000 entries, lexicon only).

1. **Whether to send the CEFR-J request** (draft ready, with placeholders to fill in; it asks about the EVP supplement too).
2. **What the first publication carries:** the lexicon only (recommended until 1 is answered), or the lexicon plus Octanove C1–C2 (change 1 of 17.3, and a page change to show levels with their attribution).
3. **Three changes required before any publication:**
   - the per-entry link to Wiktionary;
   - the attribution's pointer to the changes;
   - the "newer format" message.
4. **If CEFR-J is refused or never answers:** publish without A1–B2 levels. Estimating levels would need a named estimator and `certainty: estimated`, which the CEFR rules (§6) reserve and no source here provides.
5. **When to publish:** published 2026-12-30 as 0.2.3.

## 18. Ready for the first publication (stage 10)

Stage 10 closes the three gaps of §17.4–17.5: the link to each entry's source page, an attribution that points to a file the reader has, and an open page that is older than the dictionary. No entry or source is added, and nothing is published.

**The owner's decisions:**
- the first publication is the lexicon only, without CEFR, and Octanove's C1–C2 levels are not in it;
- CEFR stays an independent, optional layer, and no level is ever estimated;
- the owner sends the CEFR-J request (§17.1) by hand;
- `schemaVersion` is 1 for the first publication.

### 18.1 The link to Wiktionary

Each entry ends with *Original page: "look up" on Wiktionary (its history lists the authors)*. `wiktionaryPage(entry)` in `@ldg/shared` (`dictionary-source-page.ts`) builds it:
- **From the provenance only:** the `ref` of the entry's `wiktionary-kaikki` record, which is the page title. Never from the lemma, and never for another source.
- **The address** is `https://en.wiktionary.org/wiki/<title>#English`: spaces as underscores, everything else percent-encoded, `/` and `:` kept. Case and accents are kept, because "Polish" and "polish" are different pages.
- **No link** when the entry names no page, or the text cannot be a MediaWiki title (`#`, `<`, `[`, `|`, `{`, `_`, control characters, a percent escape, `.` or `..` segments, over 255 bytes). The source and licence are still credited.
- It opens in a new tab (`rel="noopener noreferrer"`), so the look-up stays where it was.
- **Another spelling** ("colour") opens the entry it belongs to ("color"), and the link is to that entry's page: the one the definitions come from.

**A defect this found.** The pipeline wrote the lemma as `ref`. The page title differs for 73 English records (48 words) of the dump, filed by Wiktionary under "Unsupported titles/…": "CS:GO" is at `Unsupported titles/CS:GO`. None is in the selection, so no published data changes, but a larger one would have linked to the wrong page. The build now takes Wiktextract's `original_title` when there is one.

**Checked:** all 2,018 entries get a link, to 1,976 distinct pages. On 2026-12-10 the Wiktionary API found every one of those titles, with none rewritten. Ten addresses were also opened, each with its English section: the spaced, hyphenated, accented, apostrophe, comma, full-stop and slash cases, and `Unsupported titles/CS:GO`.

### 18.2 Attribution and licence

- **The attribution** (register → manifest → page) now ends "The changes made are listed in LICENSE.txt, distributed with the dictionary." It used to name this document, which readers of the app do not have. It also carries the citation Kaikki asks for (Ylonen, LREC 2022), which was only in this document.
- **`LICENSE.txt`** lists the licence with its address, each source with its version and address, the attribution and the changes. The list of changes now also names the quotations left out, the spellings listed as variants, and the brackets removed from translations.
- **On the page:**
  - "About this dictionary" shows the loaded manifest's attribution, and links the source, the licence and `LICENSE.txt` (`SourceCredits`). The text is always that of the version loaded.
  - Each entry links its Wiktionary page, the licence, and `LICENSE.txt` ("adapted: licence and changes").
- **It cannot be left behind:**
  - `validate-dictionary` (and every build) fails when `LICENSE.txt` is missing or is not exactly the text of that manifest;
  - `public-dictionary-files.test.ts` fails when a Dictionary in `apps/client/public` has no `LICENSE.txt`, or one of another version or other sources.
- The dev server serves the pilot's `LICENSE.txt` too, so the link works there.

### 18.3 A page older than the dictionary

The manifest is never cached, so a tab opened before a deploy reads the new one with its old code.

| What the page finds | Kind | What it says | Action |
| --- | --- | --- | --- |
| A manifest with our `format` and an integer `schemaVersion` above the one the app knows | `outdated` (new) | "This page is older than the dictionary." | **Reload the page** |
| A file of the version it was reading is gone (404, or the host's HTML page in its place) | `http` | "A dictionary file couldn't be loaded." The dictionary may have been updated | **Reload the page** |
| Size or sha256 differ, or not JSON | `corrupt` | "A dictionary file arrived damaged." | **Try again** when it can help |
| Anything else that breaks the contract: a missing or wrong `schemaVersion`, an unknown field, a file whose format is not its manifest's | `invalid` | "A dictionary file failed its checks." | None |

- **Only the first two fields decide.** `format` and `schemaVersion` are read before the contract, because a later format may change everything else.
- **No reload loop.** The page never reloads by itself. If the new app is not served yet, the message comes back, and says to wait a few minutes.
- **A reload loses nothing unseen.** The button follows the update banner's rules: disabled while work is in progress, and it names audio not saved in this browser.
- **The cache is kept.** An `outdated` manifest is refused before it is stored, so the files already saved stay valid.
- **An HTML page instead of a file** used to fail the checksum and read as damage. It now counts as a missing file.

### 18.4 `schemaVersion`: the rule

**Version 1 is the first publishable format:** the contracts of `dictionary.ts` as they are now, the optional `spelling` field included. It is not raised before the first publication, because no reader of an earlier shape exists.

**After the first publication:**
- **A change is compatible, and may keep the version, only if the apps already published accept the new files unchanged.** The schemas are strict, so this means new values inside the published contract: more entries, senses, files or sources; new label texts; other attribution wording; adding or dropping the CEFR layer; a field that is already optional.
- **Every other change needs `schemaVersion` + 1,** in `dictionary.ts` and `dictionary.py` together:
  - a new field, even an optional one, because published apps refuse unknown fields;
  - a new value in a closed list (part of speech, region, variety, kind, relation), or a higher limit;
  - a removed or renamed field, or one whose meaning changes;
  - new search-key rules: old apps would look up other keys.
- **How to check:** validate the new build with the contract of the last published commit. If it fails there, raise the version.
- **One version for all the files.** The manifest speaks for them. `format` and an integer `schemaVersion` keep their name, place and meaning in every version: they are how an old app knows it is old.
- **An app newer than the data** (a cached manifest of the previous format, read offline) cannot happen with version 1. Whoever raises the version decides what the loader does with it.

The dictionary's own `version` (0.1.4) is separate: it changes with every build, and tells the cache to replace its files.

### 18.5 The release build

`release-check-02`, version 0.1.4, from `release-check-01`'s registry, without `--cefr`; under `output/` (git-ignored), not published.

| Check | Result |
| --- | --- |
| `release` / `schemaVersion` | true / 1 |
| Sources | Wiktionary via Kaikki only (`approved`, `public`) |
| CEFR | no `cefr.json`, no CEFR source |
| Entries / senses | 2,018 / 10,277 |
| Files | 10 published files, 5,629,730 bytes, `LICENSE.txt` and `manifest.json` included |
| Ids | all 2,018 entries and 10,277 senses kept; none new or retired |
| Against 0.1.3 | entries and indexes identical apart from the version; the manifest's and `LICENSE.txt`'s attribution and changes differ |
| Determinism | two builds gave 13 identical files (256 and 241 s, 229 MB peak) |
| `validate-dictionary` | passes, `LICENSE.txt` included |
| The client's loader, production rules | accepts it and reads every file; refuses pilot 04 (`not-publishable`); reports the same build with `schemaVersion: 2` as `outdated` |

It was checked in the browser with the production build of the app and the production server, on a temporary copy outside the repository: both directions, entries, links, licence, error states, keyboard, dark mode, 1280 and 375 px.

### 18.6 To publish

Not done here; each step is the owner's decision:
1. Choose the version to publish. This build can go as it is; another number needs a new build from its `ids.json`.
2. Copy its `content/dictionary/` to `apps/client/public/content/dictionary/`, `LICENSE.txt` included. `production-build.test.ts` expects no Dictionary files in the production build: it has to change in that same step.
3. Commit the build's `ids.json` with the pipeline (§8): from then on, published ids are permanent.
4. Run the tests, then deploy.

**Remaining limits:**
- The links follow the live Wiktionary: a page can change or be deleted after the dump of 2026-10-01.
- `LICENSE.txt` needs the network. Offline, the page still shows the attribution and the licence's name from the cached manifest.
- The lexical limits of §11 and §16 are unchanged: few translations marked as European Portuguese, most translations not tied to a sense.

## 19. Expansion to 5,000 entries (stage 12)

Build 0.2.0 (`expansion-01`, `release: false`) has 5,000 entries and 30,151 senses. It is under `output/` and is not published. Results, comparison and open problems: `docs/vocabulary-review/dictionary-expansion-phase-1.md`.

**State: not accepted yet.** The automatic gates pass, but the review of 150 new entries found 7 serious errors against a limit of 4 (`dictionary-expansion-review-01.md`). 0.1.4 is still the release candidate. §20 corrects this phase.

### 19.1 Selection without CEFR-J (`select-expansion`)

`dictionary_expansion.py` writes `content/dictionary-selection.json` (format version 2) from:
- the pinned Wiktextract file, read with the build's own rules;
- the Google Books ranks and Open English WordNet, both pinned and approved;
- the id registry of the last version, whose entries are all kept;
- `config/dictionary-phase-1.json`: the target, the quotas and the closed lists.

The groups are filled in this order: published entries; months, days, countries, languages and nationalities; contractions; function words; phrasal verbs; expressions; general words of rank 1–5,000 until the target. The spellings of the chosen entries ("colour") come last and become variants.

- **Quality is a condition, not a score** (`not_eligible`). Only candidates that pass every rule are ordered.
- **Rank is weighted** for general words (`evidence_factor`): it counts less when few languages translate that part of speech.
- **Ties** end in the number of languages, the lemma and the part of speech. There is no random or hash order.
- **A closed-list item with no usable sense stops the command.** Items left out, and why, are noted in the config.

The stage 3 command, `select-dictionary`, is internal. It writes to `output/dictionary/internal/`, and a selection made with a source that is not `approved` can only give a development build. CEFR-J still explains part of the original 2,018 entries, which stay for their ids.

### 19.2 Frequency (`--frequency`)

`frequency` holds the word's position in the Google Books list (books, 1950–2008), for single words only. The manifest credits the list as a second `lexicon` source under CC BY 3.0, and `LICENSE.txt` describes the changes. It only orders search results of the same match quality (§7). It is never described as spoken frequency.

Open before a publication: confirm that CC BY 3.0 ranks may go inside CC BY-SA 4.0 files, or build without the option.

### 19.3 New build rules

- **Names** are published only when the selection gives a category (month, country, language). The entry is a `noun`, its senses are labelled "proper noun", and only meanings and translations of that category are kept (`name-outside-category`).
- **Contractions** are a `verb` or an `abbreviation`, labelled "contraction", with links to the full words. A single Portuguese translation is left out (`contraction-one-translation`).
- **Brazilian-only evidence.** An unmarked translation is left out when the dump's own Portuguese entries say so:
  - `brazilian-only-spelling`: the source calls that spelling the Brazilian one;
  - `brazilian-only-word`: every entry of the word is labelled Brazil and nothing else.
  - The report quotes the evidence. Exceptions checked by hand are in `PORTUGUESE_USED_IN_PORTUGAL`. Looking Brazilian is never a reason.
- **Pronunciations** come only from records with a published sense. Those cut are reported as `limit` (over 10) or `another-word`.
- **Variants** that are another published word are left out (`another-entry`), except UK/US twins and spellings the source declares.
- **Translations** that are an ending ("-íssimo") are left out as `ending`.
- **Postpositions** ("ago") are prepositions labelled "postpositional".

### 19.4 Gates (`check-dictionary`)

It compares a build with the previous version, its selection and a second build of the same inputs. It writes `gate-report.json` and `.md`, and changes nothing. The 14 gates cover contracts, usable senses, inflected forms, translations, duplicates, labels, provenance, ids, limits, sources, the selection, closed lists, determinism and changes. **Any change to a published entry that no rule explains is a failure.**

The gates cannot tell whether a translation is right. That is what the review sample is for (`dictionary_review.py`: 150 new entries in ten risk groups).

### 19.5 Decisions for the owner

1. The findings of the review, and a corrections file to apply them.
2. The pronunciation limit: 10 today, 24 proposed. "real" (noun) is left out because of it.
3. Whether names and contractions get their own part of speech.
4. The licence question of 19.2.

Decisions 2 and 3 change the contract, and 3 also changes ids: take them before the first publication (§18.4).

## 20. Correction of phase 1 (stage 13)

Build 0.2.2 (`expansion-03`, a release build from the pinned dump) has 5,000 entries and 31,345 senses. Its twin `expansion-03-rebuild` is byte-identical, and it passes the 15 gates of `check-dictionary`. Decisions, figures and the gate: `docs/vocabulary-review/dictionary-expansion-correction-01.md`. The official review of 0.2.1: `dictionary-expansion-review-02.md`.

**State: the quality gate for the expansion failed.** The review of 0.2.1 found 7 serious errors in 150 (the limit is 4). They are corrected in 0.2.2, which has not had its own review. The expansion to 10,000 entries has not started.

### 20.1 Decisions about published entries

- `content/dictionary-published-review.json` holds a decision for each of the 211 entries of 0.1.4 that only the old selection explained. Each decision has its rule and its evidence (languages, WordNet, Portuguese, rank). Five are kept and 206 retired.
- `select-expansion --decisions` reads it, and a retired id stays retired in the registry.
- `leaveOut` in the phase config leaves a candidate out with a written reason ("buddy" as a pronoun, "real" as a noun).

### 20.2 Corrections file

`content/dictionary-corrections.json` is read by `build-dictionary --corrections`. Each item names the lemma, the part of speech, a reason and the review finding behind it.

| Kind | What it does |
| --- | --- |
| `translations` | Removes a translation, or adds one; an addition gives the Portuguese page of the source that supports it, and its variety comes from that page |
| `variants` | Removes a spelling variant |
| `senses` | Removes a sense |
| `links` | Removes a link to another entry |
| `labels` | Removes a label from a sense |

- **A stale correction stops the build.** A correction that no longer matches the source (the gloss or the text changed) stops the build: it is never applied silently, and never silently left out.
- **Reporting.** Removed translations are reported as `corrected`, and the gates accept a change to a published entry only when a rule or a correction explains it.

### 20.3 New extraction rules

- **Pre-reform spellings.** A pre-reform Portuguese spelling ("acção") gives way to today's, which is published as `unmarked` with the old page as its reference. It is dropped when today's spelling is already there or is Brazilian only. Reason: `pre-reform-spelling`.
- **Glosses.** They lose notes between editors and wiki markup (`''…''`, `[[…]]`). A gloss that is the title of the table ("Translations") becomes no gloss.
- **Powers of ten.** Translation tables lose superscripts ("1054"), so the power is put back when a definition of the record shows it (10⁵⁴).
- **Remarks on the headword line are not forms.** This covers "of who", "costed (see usage note)" when marked proscribed, and humorous forms.
- **Idioms.** A single word is never an `idiom`, even when one of its senses is idiomatic.

### 20.4 Pronunciations

- **Limit.** 24 for each entry, without duplicates.
- **Labels.** A place without a region code ("Scotland", "Northumbria"), a limit on use ("dated") and the strong or weak form ("strong form") are kept as `labels` on the pronunciation. This field is optional, and is left out when there is none. A transcription reads as the general one only when the source gives it with no place.
  - Before this rule, 1,095 entries showed regional transcriptions as general ones, and "do" had no /duː/.
- **Places in the labels.** A place in `labels` is another place of the same transcription, not a part of `region`: the source lists "General American, Atlantic Canada" together.
- **Left out.** Obsolete, archaic, non-standard, proscribed and Early Modern transcriptions are left out, with the reason `not-standard`.
- **Display.** The page shows each transcription once, with its accents and labels.
- **Contract.** The change adds an optional field. Nothing is published yet, so `schemaVersion` stays 1 (§18.4).

### 20.5 Search

- An apostrophe is optional: "dont" finds "don't".
- Capital letters order the results: "March" finds the month first, and "march" finds the common noun first.
- Among results of the same match quality, an entry translated into more languages comes first. This is the breadth of the entry, not a frequency rank.
- Known limit: "will" (noun) comes before the verb, and "well" and "back" before the adverb.

### 20.6 What is still needed before 10,000

1. Review 150 new entries of 0.2.3, with a new salt, leaving out the entries already read (600, not 450: see §21).
2. If that passes, confirm it on a second sample: three samples gave 2, 1 and 7 serious errors.
3. Read, sense by sense, the translations of nouns, verbs and adjectives with many senses. The serious errors left are translations that have a Portuguese page, but for another sense.
