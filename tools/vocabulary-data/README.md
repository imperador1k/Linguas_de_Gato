# Vocabulary data pipeline

Offline tooling that turns raw English frequency lists and lexical references into a **reviewable list of vocabulary candidates**, and a **human-review proposal** for the enrichment pilot, for the future Linguas de Gato library. It is isolated from the app: the app never imports it, it never imports the app, and it adds no JavaScript dependency.

Pipeline version 0.1.0. Python ≥ 3.11 (tested with 3.11.9).

**English only (target language `en`).** The infrastructure is meant to be shared: register, licensing and profiles, acquisition, manifests, validation, reports, pilot and review package. The sources, morphology, exclusion rules and checklists are English adapters. A future language adds its own adapters, sources and licence decisions. See `docs/VOCABULARY_CONTENT_MODEL.md` §8 for the parts that are hardcoded today.

## 1. What it does

1. Verifies each input against the checksum pinned in the source register (`sources/manifest.json`).
2. Reads the sources enabled for the chosen **profile** (§2).
3. Builds one candidate per normalised spelling from the top N of each frequency source.
4. For each candidate, records:
   - every observed spelling;
   - per-source ranks and values (never added together across sources);
   - lexical and morphological analyses with their evidence;
   - parts of speech and where they come from;
   - spelling variants and capitalisation evidence;
   - flags and an **evidence level** (§9);
   - an explicit status: **retained**, **excluded** (with a machine-readable reason) or **folded** (a confirmed form attached to its lemma).
5. Writes deterministic CSV and JSON, a quality report, an attribution file and a run manifest.
6. From a redistributable run, proposes a stratified selection for the enrichment pilot (§7).
7. Screens a pilot review package for an app pack, giving every candidate a decision and a reason (§12).
8. Builds an app pack from hand-written, reviewed content, checks it and writes it into the app (§12).

## 2. Two profiles

| | Profile A: restricted analysis | Profile B: redistributable research |
| --- | --- | --- |
| Configuration | `config/pipeline.json` (the default) | `config/redistributable.json` |
| Sources | wordfreq, Google Books top lists, Open English WordNet, ESDB | Google Books top lists (CC BY 3.0) and Open English WordNet (CC BY 4.0) only |
| Primary ranking | wordfreq (multi-genre) | Google Books rank |
| Morphology | Open English WordNet + ESDB | Open English WordNet only |
| Outputs | `output/restricted/…`, distribution **restricted** | `output/redistributable/…`, distribution **attribution** |
| Use | Local research and comparison; never committed, published or shipped | Candidate research that may be shared with attribution, and the pilot proposal |

How the separation is enforced:
- **Source register:** each source lists the profiles it may be used in. Restricted sources (`approved_internal`) can never list `redistributable`.
- **Configuration checks:** a configuration is refused if it enables a source outside its profile. The pipeline checks again at run time and only calls the loaders of allowed sources, so the redistributable profile never imports wordfreq or opens the ESDB database.
- **Output folders:** a run can only be written under `output/<its profile>/`, never into an existing folder.
- **Validation of redistributable runs:** `validate` fails if any frequency source outside the run's approved sources appears, if any ESDB evidence appears, if restricted package versions are listed, or if any output mentions a restricted source (`wordfreq`, `zipf`, `esdb`, `subtlex`, `opensubtitles`).
- **Attribution:** the attribution file lists exactly the sources the run used. No single licence is claimed for a combination; each source keeps its own.

## 3. What it deliberately does not do

- It does **not** produce translations, definitions, example sentences, accepted answers, topics or CEFR levels. These fields exist only as explicit `null`s with `"status": "not_started"`, and `validate` fails if anything fills them. Pack content is written by hand in `content/` (§12); the tool only checks and exports it.
- It does **not** set a lemma from suffix rules. A suffix rule only ever produces a `possible_regular_inflection` flag.
- It does **not** merge British and American spellings, accented and unaccented spellings, or different parts of speech. It links and flags them.
- It does **not** fold an ambiguous word.
- It does **not** treat absence from a source as evidence.
- It does **not** download or build anything during a run.
- It does **not** delete questionable words. Flags never exclude; exclusions keep the record and its reason.

## 4. Install and acquire the sources

```bash
cd tools/vocabulary-data
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements-wordfreq.txt     # Windows
.venv/bin/python -m pip install -r requirements-wordfreq.txt         # macOS / Linux
```

The core and the tests use only the standard library. `requirements-wordfreq.txt` pins wordfreq 3.1.1 and every transitive dependency; it is only needed for Profile A.

In the examples below, `python` means the environment's interpreter, run from `tools/vocabulary-data`.

```bash
python -m vocabulary_data check-sources                                   # Profile A: register, config, local checksums
python -m vocabulary_data --config config/redistributable.json check-sources
python -m vocabulary_data fetch --all                                     # Google lists and Open English WordNet into raw/
```

- **`fetch`:** downloads only pinned URLs, verifies each SHA-256 and never overwrites a file. **wordfreq** is installed as the pinned package; `check-sources` verifies its data file.

**ESDB (Profile A only) is built by a person, never by this tool.** Its build runs the upstream project's own Python code, so it is a deliberate manual step:

```bash
git -c core.autocrlf=false clone --depth 1 --branch rel-2026.02.25 https://github.com/en-wl/wordlist.git esdb-src
mkdir esdb-build && cp -r esdb-src/combine.py esdb-src/libscowl esdb-src/data esdb-build/
cd esdb-build
env -i PATH="$PATH" SYSTEMROOT="$SYSTEMROOT" python -I -X utf8 combine.py create-db scowl.db
# then copy scowl.db to tools/vocabulary-data/raw/esdb-2026.02.25/scowl.db
```

Notes on the build:
- **Line endings:** `core.autocrlf=false` keeps the published bytes, so the register's input checksums match.
- **UTF-8 mode:** `-X utf8` is needed on Windows, because `combine.py` opens files with the platform's default encoding.
- **What was reviewed:** statically, before the first build. The script uses only the standard library and SQLite, reads only `data/*` and its own `libscowl/*.sql`, writes only the new `scowl.db` (and refuses to overwrite one), and reads three environment variables (`SCOWL_OPTS`, `SCOWL_DB`, `SCOWL_DEBUG_SQL`). It makes no network access, starts no subprocesses and loads no extensions.
- **Duration:** about 2 minutes 15 seconds, with 26 upstream warnings ("could not find match: skipping group" in `data/compounds-auto`).
- **Pinning:** SQLite files differ byte-wise between builds, so the register pins the **content** checksum (the SHA-256 of the database's SQL dump). Two independent builds matched.

## 5. Run, validate, compare

```bash
python -m vocabulary_data run --out r1                                             # -> output/restricted/r1
python -m vocabulary_data --config config/redistributable.json run --out d1        # -> output/redistributable/d1
python -m vocabulary_data validate output/redistributable/d1
python -m vocabulary_data compare output/redistributable/d1 output/redistributable/d2
python -m unittest discover -s tests -t .
```

What each command does:
- **`--out`:** takes a run name (placed under the profile's folder) or a path inside it.
- **`validate`:** checks:
  - output checksums against the run manifest;
  - that the CSV and JSON list the same candidates in the same order;
  - statuses, ranks and evidence levels;
  - attribution;
  - profile isolation;
  - that no machine path appears and nothing is invented.
- **`compare`:** checks that two runs produced byte-identical deterministic outputs.

Each run writes:

| File | Content |
| --- | --- |
| `candidates.csv` / `candidates.json` | One record per candidate, ordered by `combined_rank` (JSON: header plus one candidate per line). |
| `quality-report.md` / `.json` | Evidence levels, counts, flags, exclusion reasons, coverage, morphology (Profile A), samples. |
| `ATTRIBUTION.md` | The sources used, their licences and attribution, the run's distribution status. |
| `run-manifest.json` | Profile, execution date, Python and dependency versions (Profile A), config and register checksums, input checksums, output checksums. The only non-deterministic file. |

## 6. Configuration

The fields of `config/*.json`:
- **`profile`:** `restricted` or `redistributable`.
- **`sources.<id>`:** `enabled`, `pool_top_n` (how many top forms each frequency source contributes to the pool), and file names.
- **`ranking`:**
  - **`method`:** `primary` orders by the primary source's rank, then the secondary's, then the word. `mean_log_rank` uses the geometric mean of the ranks, with equal weights and no calibration; it is offered for comparison only.
  - **Missing words:** a word missing from a ranked list gets the rank just past its end, marked `rank_censored`.
  - **Folded forms:** a lemma with folded forms is ranked on its summed wordfreq frequency (Profile A) or the group's best Google rank. Both values are kept beside the lemma's own.
- **`flags`:**
  - case ratios for names and acronyms;
  - `low_frequency_zipf` (wordfreq only);
  - single letters kept;
  - lexicographer files whose capitalised words are ordinary vocabulary;
  - foreign function words and OCR artefacts;
  - the bases of "'s" contractions.
- **`exclusions.<reason>`:** turn each exclusion rule on or off.
- **`pilot`** (redistributable only):
  - rank bands and core entries per band;
  - the number of irregular lemmas and spelling-variant pairs;
  - the size of each review group.

## 7. The pilot proposal

```bash
python -m vocabulary_data --config config/redistributable.json propose-pilot --run d1 --out pilot-1
python -m vocabulary_data crosscheck-pilot --pilot pilot-1 --run r1 --out crosscheck-1    # restricted, local only
```

`propose-pilot` reads **only a redistributable run** (it refuses anything else) and writes:
- `pilot-proposal.json` / `.csv`;
- `pilot-report.md` / `.json`;
- `ATTRIBUTION.md` and `pilot-manifest.json`.

**What it represents:** a stratified selection for human review, made by evenly spaced picks inside each group and rank band. The groups are:
- core dictionary forms, by rank band;
- lemmas with explicit irregular forms;
- British/American pairs (both members);
- a review group: capitalised ordinary words, acronyms that are dictionary entries, common words that are also names, and explicitly ambiguous forms.

Every entry carries:
- its candidate id and surface form;
- the proposed dictionary form or its readings;
- its parts of speech and their source;
- its Google rank and band;
- its group and the reason it was included;
- its morphology evidence and flags;
- potential false-positive signals;
- its licensing status, per source;
- `review_status: pending_human_review`.

**What it does not represent:** production-ready content, verified linguistics, or a final count. It excludes:
- unverified inflections;
- words without lexical evidence (including function words);
- likely names and abbreviations;
- possible foreign tokens;
- candidates with potential false-positive signals, which are listed in the report.

If a group has fewer eligible candidates than requested, the shortfall is reported and nothing is padded.

**Human-review package** (redistributable only; see `docs/VOCABULARY_PILOT_REVIEW.md`):

```bash
python -m vocabulary_data review-package --pilot pilot-v3-a --run final-c --out pilot-v3-review
python -m vocabulary_data validate-review pilot-v3-review --pilot pilot-v3-a
```

What it writes:
- `review-all.csv`: every pilot candidate once, with provenance columns and empty review columns;
- `review-batch-1..8.csv`: the same rows dealt round-robin into batches;
- `COLUMNS.md`, `pilot-overview.md`;
- `function-word-coverage.md` / `.csv`: measured against `config/function-word-checklist.json`, a review aid, never lexical evidence;
- `ATTRIBUTION.md` and `review-manifest.json`.

How it behaves:
- **Traceability:** the pilot must have been built from the given run (its candidates checksum is checked).
- **Validation:** `validate-review` checks that every candidate appears exactly once (all rows and batches), that checksums and columns match, that review columns are empty, and that no restricted trace appears.
- **`--replace`:** regenerates a package in place, only when the folder holds a package of the same pilot and run.

`crosscheck-pilot` looks up each proposed entry in a restricted run (ESDB readings, everyday frequency) to help reviewers. Its output is restricted, stays under `output/restricted/`, and never feeds back into the proposal.

## 8. Sources and licences

The source register records, for every source evaluated:
- name, URL, publisher, exact version, access date;
- licence with the evidence it was read from;
- the licence questions (commercial use, modification, redistribution, attribution, share-alike);
- status, distribution, profiles, attribution, role and limitations.

| Source | Status / profiles | Licence | Role |
| --- | --- | --- | --- |
| `google-books-top-wordlists` (commit b7585f3) | approved · A, B | CC BY 3.0 (README; Google's dataset page) | Book rank, capitalisation evidence |
| `oewn-2025` | approved · A, B | CC BY 4.0; credit Princeton WordNet and the Open English WordNet team | Lemmas, parts of speech, irregular forms, spelling variants |
| `wordfreq` 3.1.1 | approved_internal · A | Apache-2.0 code; CC BY-SA 4.0 data built from several corpora | Everyday frequency |
| `esdb-2026.02.25` (ESDB, formerly SCOWLv2; tag rel-2026.02.25, commit 7e99eda) | approved_internal · A | ESDB/SCOWL permission notice with conditional notices | Explicit inflections, parts of speech for function words, spelling variants |
| `cefr-j-1.6` (CEFR-J Wordlist 1.6, cefr-j.org) | approved_internal · file pinned (restricted: a Dictionary build with it is a development build) | CEFR-J terms of use: research and commercial use with citation; redistribution not addressed; not CC BY-SA | Dictionary CEFR layer, A1–B2, kept in its own cited file |
| `octanove-c1c2-1.0` | approved · file pinned | CC BY-SA 4.0 | Dictionary CEFR layer, C1–C2 |
| `english-vocabulary-profile`, `oxford-3000-5000` | rejected | proprietary; no open licence found | CEFR candidates assessed in stage 9 (`docs/DICTIONARY.md` §17) |
| `efllex` | rejected | CC BY-NC-SA 4.0 | CEFR candidate: NonCommercial; frequencies per level, not levels |
| `kelly-english` | rejected | unclear (conflicting statements) | CEFR candidate: levels are frequency bands |
| `words-cefr-dataset` | rejected | MIT code; levels derived from CEFR-J | CEFR candidate: inherits CEFR-J's question; estimated levels |
| `subtlex-us` | rejected | unclear | Reaches the pipeline only through wordfreq |
| `wiktionary-kaikki` | approved · `raw-wiktextract-data.jsonl.gz` pinned (enwiktionary dump 2026-10-01, extracted 2026-10-30) | CC BY-SA 4.0 / GFDL (Kaikki states no licence of its own) | Dictionary lexicon: senses, labels, forms, IPA, examples, Portuguese translation candidates |

A `decision` field records what the owner decided about a source that is not usable yet: it stays `deferred` until its inputs are pinned by checksum, because only pinned inputs may be `approved`. The Dictionary's sources and layers are described in `docs/DICTIONARY.md`.

**Why wordfreq is restricted:** its data is CC BY-SA 4.0, built from several corpora, and its README states that converting it to CSV "does not follow the CC-By-SA license", because attribution is lost.

**Why ESDB is restricted:** its Copyright file grants broad permission, but for "results from the database that is not a speller dictionary or generated word list" it says the UKACD and Australian notices "may apply depending on the parts you use", and that the WordNet licence "MIGHT apply" to part-of-speech information. Some data also comes from COCA under an NDA. Which records carry which notice is not documented. Lemma relationships, inflection mappings and parts of speech are exactly that kind of result, so until the author clarifies:
- ESDB-derived fields (`lemma_analyses` relations `esdb_*`, ESDB parts of speech, ESDB-based folding and variant links) stay in restricted outputs;
- they are excluded from Profile B and from the pilot proposal.

This is a statement of uncertainty, not legal advice.

**To add a source:**
1. Add a register entry with every field, verified from a primary source, with pinned inputs and its profiles.
2. Write an adapter, load it in `pipeline.py`, and add its id to `CONFIG_SOURCES`.
3. Enable it in the right profile's config.
4. Add tests, then run, validate and compare.

## 9. Reading the report

**Evidence levels.** No candidate is linguistically verified.

| Level | Meaning |
| --- | --- |
| `automatically_confirmed` | A source lists the spelling as a dictionary form, or as an explicit form of one, with a single reading, and no attention flag was raised. Folded forms count here. |
| `source_confirmed_needs_review` | The same, but an attention flag needs a human look (acronym, capitalisation, not in Open English WordNet…). |
| `ambiguous` | Several readings: a dictionary form and a form of another word, several lemmas, a form that is also listed as a word. |
| `no_evidence` | No source establishes a dictionary form (includes suffix-only suggestions). |
| `excluded` | A non-lexical token, with its reason. |

**Morphology (Profile A).** A regular form is confirmed, and folded, only when all three hold:
- ESDB lists it as a form of exactly one lemma;
- WordNet's rules give that same lemma, which Open English WordNet has;
- neither source lists the form as a word in its own right.

Everything else follows these rules:
- **Several lemmas, or the form also listed as a word:** ambiguous, flagged `inflection_needs_review`.
- **Minor readings** (archaic, uncommon or "no longer used" in ESDB, e.g. "went" as the past of "wend"): recorded, but they never create ambiguity on their own.
- **ESDB lists only the form itself, with no derived reading:** the suffix suggestion is marked `suggestion_contradicted`.
- **Absent from ESDB:** proves nothing.

**Flags, disagreement, duplicates and samples:** as described in the report itself. Counts are not evidence of quality; read the samples.

## 10. Reproducing a run

1. Check out the commit whose `sources/manifest.json` and config match the checksums in `run-manifest.json`.
2. Recreate the environment from `requirements-wordfreq.txt`, and compare with `dependencies` (Profile A).
3. Acquire the sources (§4) and run `check-sources`. Every input must verify, including ESDB's content checksum.
4. Run into a new folder, then `compare` with the old run or check the `outputs[].sha256` values.

## 11. Known limitations

- **Profile B has no explicit regular-inflection source:** "books" or "walked" stay unresolved there, so they are excluded from the pilot rather than merged.
- **Function words lack a part of speech in Profile B** (the, of, which, would); ESDB provides them in Profile A only.
- **No multiword expressions or hyphenated compounds come from the frequency sources.** Open English WordNet holds 53,060 multiword lemmas for a later stage.
- **Profile B's ranking comes from printed books (1950–2008):** everyday and recent words are under-ranked or missing; smartphone is not in the top 100,000.
- **The 2025 base edition of Open English WordNet omits most proper nouns:** names are flagged by capitalisation evidence.
- **Spelling-variant links are deliberately strict:** plough/plow is missed. They can be sense-specific; see `shared_synsets`.
- **ESDB relations are about spelling, not meaning:** sense notes are rare ("media" → "medium" only in the communication sense).

## 12. From candidates to app packs

The whole path, for one pack (Core English B1–B2, `en-core-b1-b2`):

| Step | Command or file | Output |
| --- | --- | --- |
| Collect and normalise | `fetch`, `run` (redistributable profile) | `output/redistributable/final-c/` (60,055 candidates) |
| Deduplicate, rank, sample | `propose-pilot`, `review-package` | `output/redistributable/pilot-v3-review/` (400 candidates) |
| Screen for the pack | `screen-pilot --out core-b1-b2-screening` with `content/pilot-v3-screening.json` | `screening.csv` and `screening.md`: one decision and reason per candidate |
| Write and review content | `content/core-b1-b2.json` (tracked, hand-written) | — |
| Export | `build-pack --run final-c` | `apps/client/public/content/vocabulary/en/core-b1-b2.json` and its `index.json` entry |

```bash
cd tools/vocabulary-data
python -X utf8 -m vocabulary_data screen-pilot --out core-b1-b2-screening
python -X utf8 -m vocabulary_data build-pack --run final-c
```

**Screening.** A candidate whose lemma is an entry of the pack source is `selected`; one already in another shipped pack (the demonstration pack by default) is `in_other_pack`. Every other candidate needs a decision in the screening file, by lemma or by inclusion group: `too_basic`, `name_or_acronym`, `form_not_lemma`, `spelling_variant`, `rare_or_specialist`, `transparent_cognate` or `deferred` (useful, kept for a later set). An undecided candidate, a decision for a lemma that is not in the package, or a source entry marked `"origin": "pilot"` that the package does not contain stops the command.

**The pack source** (`content/*.json`) is compact: per entry `lemma`, `pos`, optional `kind`, `verb` (third person, past, -ing, optional past participle) or `forms`, `variants`, `level`, `difficulty`, `topics`, and the bookkeeping fields `group` (false-friend, confusable, phrasal-verb…) and `origin` (`v0.1`, `pilot`, `author`); per sense `pt` (pt-PT translations, most natural first), `def`, optional `accepted` and `register`, and `ctx` (sentence, answer, optional accepted answers). Translations, definitions and sentences are original; nothing is copied from dictionaries. CEFR levels are written as the author's estimates (`certainty: "estimated"`).

**`build-pack`** expands the source (entry id `en:<lemma>:<pos>`, sense ids `s1…`, context ids `<lemma>-<pos>-<n>`, the same scheme as the first draft), adds the Google Books rank of single-word lemmas from a **redistributable** run (a restricted run is refused) with the source and CC BY 3.0 attribution, and refuses to write if any of these fail:
- app limits (lengths, counts, ids, topics, one `___` per sentence);
- every context answer is the lemma, a listed form or a variant, and is not repeated in its own alternatives;
- no accepted answer is the word itself;
- no definition contains the lemma, a form, a variant or an accepted answer (Definition mode shows the definition as the prompt);
- translations can be typed as written: no brackets, slashes or ellipses (Recognition mode compares them literally);
- no common Brazilian Portuguese forms (`ônibus`, `contato`, `brigar`…), a guard rather than a proof;
- no two senses share a first translation;
- levels, groups and origins are among those the source declares;
- every entry and sense of the pack already in the app is still there and the version is higher, because learners' progress points at those ids (`--allow-removals` overrides this; don't use it lightly).

The same rules run in `tests/test_pack.py` against the tracked source, and the app's `pack-files.test.ts` re-checks the shipped file.

Recommended format additions (not made):
- a per-sense review status and provenance;
- source revision, access date and transformation fields;
- form variants as arrays;
- a `general` topic;
- packs split by band.

## 13. The Dictionary build

The Dictionary is a separate reference library with its own sources and files (`docs/DICTIONARY.md`). Its pipeline is in this folder and reuses the source register. It shares nothing with the trainer's packs.

```bash
cd tools/vocabulary-data
# The fixture (no download needed):
python -X utf8 -m vocabulary_data build-dictionary --input tests/fixtures/dictionary/wiktextract-sample.jsonl --version 0.1.0 --out sample-1
python -X utf8 -m vocabulary_data validate-dictionary sample-1

# Stage 12: 5,000 entries, without CEFR-J (docs/DICTIONARY.md §19). Needs the pinned wiktionary-kaikki, google-books-top-wordlists and oewn-2025 files
python -X utf8 -m vocabulary_data select-expansion --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --registry output/dictionary/release-check-02/ids.json --replace
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.2.0 --out expansion-01 --select content/dictionary-selection.json --registry output/dictionary/release-check-02/ids.json --frequency --development
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.2.0 --out expansion-01-rebuild --select content/dictionary-selection.json --registry output/dictionary/release-check-02/ids.json --frequency --development
python -X utf8 -m vocabulary_data check-dictionary expansion-01 --previous release-check-02 --twin expansion-01-rebuild
# Correction of phase 1 (docs/DICTIONARY.md §20): decisions on the 211 old entries, corrections file, no ranks in the files
python -X utf8 -m vocabulary_data select-expansion --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --registry output/dictionary/release-check-02/ids.json --decisions content/dictionary-published-review.json --replace
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.2.2 --out expansion-03 --select content/dictionary-selection.json --corrections content/dictionary-corrections.json --registry output/dictionary/expansion-02/ids.json
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.2.2 --out expansion-03-rebuild --select content/dictionary-selection.json --corrections content/dictionary-corrections.json --registry output/dictionary/expansion-02/ids.json
python -X utf8 -m vocabulary_data check-dictionary expansion-03 --previous release-check-02 --selection content/dictionary-selection.json --twin expansion-03-rebuild
# Validation of the 5,000 entries (docs/DICTIONARY.md §21): list notes and web-address citations left out, pointer senses linked, semantic audit corrections
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.2.3 --out expansion-04 --select content/dictionary-selection.json --corrections content/dictionary-corrections.json --registry output/dictionary/expansion-03/ids.json
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.2.3 --out expansion-04-rebuild --select content/dictionary-selection.json --corrections content/dictionary-corrections.json --registry output/dictionary/expansion-03/ids.json
python -X utf8 -m vocabulary_data check-dictionary expansion-04 --previous release-check-02 --selection content/dictionary-selection.json --twin expansion-04-rebuild

# History, stages 3-10: the pilot's selection used CEFR-J, so with today's code these are development builds (needs the pinned files: python -m vocabulary_data fetch --source wiktionary-kaikki, cefr-j-1.6, octanove-c1c2-1.0):
python -X utf8 -m vocabulary_data select-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --replace
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.1.0 --out pilot-02 --select output/dictionary/internal/selection-pilot-02-cefr.json --cefr
python -X utf8 -m vocabulary_data validate-dictionary pilot-02
python -X utf8 -m vocabulary_data report-dictionary pilot-02 --selection output/dictionary/internal/selection-pilot-02-cefr.json --review ../../docs/vocabulary-review/dictionary-pilot-01.md
python -X utf8 -m vocabulary_data audit-dictionary pilot-03 --compare pilot-02-stage4 --review ../../docs/vocabulary-review/dictionary-audit-pilot-03.md
# Stage 8: pilot 04 from pilot 03's registry (each rebuild with a registry needs a newer --version)
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.1.2 --out pilot-04 --select output/dictionary/internal/selection-pilot-02-cefr.json --cefr --registry output/dictionary/pilot-03/ids.json
python -X utf8 -m vocabulary_data audit-dictionary pilot-04 --compare pilot-03 --review ../../docs/vocabulary-review/dictionary-audit-pilot-04.md
# Stage 9: the same entries without --cefr give a release build (lexicon only); kept under output/, never published
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.1.3 --out release-check-01 --select output/dictionary/internal/selection-pilot-02-cefr.json --registry output/dictionary/pilot-04/ids.json
# Stage 10: the release build checked for the first publication (docs/DICTIONARY.md §18); also kept under output/
python -X utf8 -m vocabulary_data build-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz --version 0.1.4 --out release-check-02 --select output/dictionary/internal/selection-pilot-02-cefr.json --registry output/dictionary/release-check-01/ids.json
python -X utf8 -m vocabulary_data validate-dictionary release-check-02
```

**Input** is Wiktextract JSONL (plain or `.gz`), read line by line; the 26 GB the Kaikki file holds are never written to disk. Options:
- `--registry` takes the `ids.json` of the previous version, so ids stay stable;
- `--select` limits the build to a selection: `content/dictionary-selection.json`, or a text list of lemmas. With a selection, lines whose `"word"` values include no selected lemma are counted without being parsed;
- `--cefr` adds the CEFR layer from the pinned CEFR-J 1.6 and Octanove C1/C2 1.0 files in `raw/` (refused if a file's sha256 is not the pinned one);
- `--frequency` publishes each single word's Google Books rank and credits the list;
- `--development` never gives a release build, even when every source is approved.

**Output** goes to `output/dictionary/<name>/`:
- `content/dictionary/`: the manifest, search indexes, entries files, `cefr.json` (with `--cefr`) and `LICENSE.txt` (the app links to it: `validate-dictionary` refuses a missing one, or one that is not this manifest's);
- `ids.json`: the updated id registry;
- `build-report.json` and `.md`: counts, id changes, CEFR conflicts, spelling relations, and every excluded entry, sense, Portuguese translation, spelling variant and example, with its reason and the Dictionary part of speech (joinable to the selection);
- `quality-report.json` and `.md` from `report-dictionary`: coverage, Portuguese varieties and repeated translations, CEFR, enrichment and excluded citations, spelling variants and relations, inflected forms, sizes and ids;
- `audit-report.json` and `.md` from `audit-dictionary` (stage 7): problem checks, each naming the entries it found (duplicates, labels by category and unknown labels, pointer-only senses, entries whose senses are all obsolete, variety hints such as Brazilian accent patterns or place labels the variety rules do not read, missing provenance), the counts asked for by a review (entries by part of speech, translations by variety, tied or not, forms and lemmas, homonyms), and sizes per entry. `--compare` lists the metrics that changed against another build; `--review` writes a few findings per check for a person to mark. The audit changes nothing in a build. Labels are sorted into categories by `vocabulary_data/dictionary_labels.py`: add a label there once a person has checked it.

**Selection** (`select-expansion`, stage 12): published entries, closed lists, then groups filled in order, from approved sources only. The target, quotas and lists are in `config/dictionary-phase-1.json`; the rules are in `docs/DICTIONARY.md` §19.1. One pass over the dump takes about 10 minutes and is cached in `output/dictionary/inventory-expansion.jsonl.gz`. It needs about 1.5 GB of memory.

**Decisions and corrections** (§20): `--decisions content/dictionary-published-review.json` keeps or retires each old entry with a reason; `leaveOut` in the config leaves a candidate out with a reason; `--corrections content/dictionary-corrections.json` removes or adds a translation, a variant, a sense, a link or a label, each with its reason, finding and, for an addition, the Portuguese page that supports it. A correction that no longer matches the source stops the build.

**Gates** (`check-dictionary`): 15 checks of a build against the previous version. Any failure, such as a change to a published entry that no rule explains, gives a non-zero exit. The result is in `gate-report.json` and `.md`.

**The pilot's selection** (`select-dictionary`, internal, uses CEFR-J): one streamed inventory pass over the Kaikki file (cached in `output/dictionary/inventory.tsv` with the input's sha256), then strata filled in a fixed order, each in a sha256 order, never alphabetical. Two closing strata add the main entry of every chosen spelling ("colour" → "color") and the lemma of every chosen inflected form ("went" → "go"), because the build publishes those through them. The strata, their targets and what each chose are recorded in the selection file itself.

**Release or development build.** A release build needs `wiktionary-kaikki` approved with the input being its pinned file, and every CEFR source approved. CEFR-J 1.6 is `approved_internal` (its terms do not address redistribution), so a build with `--cefr` is a development build, not for publication. A fixture or any other input also gives a development build. The manifest records it (`release`, and `distribution: public | internal` per source), and `build-dictionary` refuses to write a development build into any folder named `public`: never copy one into `apps/client/public`.

**Tests:** `tests/test_dictionary.py`, `tests/test_dictionary_audit.py` and `tests/test_dictionary_expansion.py`, with the fixtures described in `tests/fixtures/dictionary/README.md` (the CEFR fixtures are synthetic). Run them with `python -m unittest discover -s tests -t .` (without `-t .` the relative imports fail).

## Candidate fields

| Field | Meaning |
| --- | --- |
| `candidate_id` | `en:` + normalised form; stable while normalisation rules are unchanged. |
| `surface_form`, `normalized_form`, `surface_forms` | Display spelling, join key (NFC, lower case, unified apostrophes and hyphens), every observed spelling. |
| `candidate_kind`, `candidate_status` | `word` / `inflected_form` / `non_lexical_token`; `retained` / `excluded` / `folded`. |
| `exclusion_reasons` | contains_digit, initial, non_letter_symbol, single_letter, roman_numeral, ocr_artefact, clitic_fragment, possessive_form. |
| `folded_into`, `folded_forms`, `fold_basis` | The lemma a confirmed form was attached to, and on what basis (`oewn_explicit_form`, `esdb_derived_form+morphy`). |
| `lemma`, `lemma_status`, `evidence_level` | Set only when established; see §9. |
| `lemma_analyses` | Every reading with its relation, part of speech and evidence: `is_lemma`, `explicit_form`, `possible_regular_inflection`, `possible_accent_variant`, and in Profile A `esdb_derived_form` (form type, sense note, minor) and `esdb_lemma`. |
| `part_of_speech`, `part_of_speech_status` | Parts of speech, and the source ids they come from (or `unknown`). |
| `lexicon_lemmas`, `lexfiles`, `spelling_variants` | Matching lexicon spellings, lexicographer files, variants with their evidence. |
| `source_ids`, `source_coverage`, `frequency.<source>` | Where the form was observed; rank, censoring, value, `with_folded_forms`. |
| `combined_rank`, `retained_rank`, `frequency_disagreement`, `capitalization` | Ordering, book-versus-everyday disagreement (Profile A), capitalisation evidence. |
| `flags`, `origin`, `review_status`, `enrichment` | See `vocabulary_data/candidates.py`; `review_status` is always `unreviewed`; `enrichment` is all `null`. |

### Public dictionary levels (0.2.4)

Use `build-dictionary --cefr-source octanove` with the usual build arguments and the pinned CSV under `raw/octanove-c1c2-1.0/`. The older `--cefr` includes the internal CEFR-J list and is for development only. Release 0.2.4 reuses the 0.2.3 lexicon and search indexes with updated version headers and checksums. The new CEFR layer joins exact spelling and part of speech. Both levels are retained when listed. An unlisted word has no inferred level.

### Phase 2 candidate workflow

The second configuration inherits the phase 1 closed lists. It reserves places for expressions, compounds, phrasal verbs, well-attested capitalised entries, common untranslated words with examples and 400 additional advanced headwords if available. The Octanove signal is restricted to approved, checksum-verified data with matching spelling and part of speech. Short pools leave room for more common entries. Frequency and WordNet signals stay in the working selection.

Run from this directory after fetching the pinned Wiktextract, Google Books lower-case list, Open English WordNet and Octanove files. Keep the candidate outside the public directory.

```sh
dump=raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz
selection=output/dictionary/phase-2-selection.json
mkdir -p output/dictionary
python3 -m vocabulary_data select-expansion --input "$dump" --lists config/dictionary-phase-2.json --registry content/dictionary-ids.json --decisions content/dictionary-published-review.json --out "$selection"
for build in phase-2 phase-2-repeat
do
  python3 -m vocabulary_data build-dictionary --input "$dump" --version 0.3.0 --out "$build" --registry content/dictionary-ids.json --select "$selection" --cefr-source octanove --corrections content/dictionary-corrections.json
done
python3 -m vocabulary_data check-dictionary phase-2 --previous ../../apps/client/public --selection "$selection" --twin phase-2-repeat
```

A candidate still needs a review of 150 new entries and the audit findings before publication. The closed lists are exhausted in 0.3.0. Use the selection's `stratum` as the category for `PHASE_TWO_GROUPS`. For a paired check use `freeze_pair` with the same groups and previous IDs. The adapted `REMAINDER_GROUPS` only applies to the exhausted 0.2.5 pool. The odd and even positions within each saved group are the two review lists.

Reserve the phase 2 review once, after automated checks and before inspecting the sample. Keep the 5,000-entry registry for this step.

```python
import json
from pathlib import Path
from vocabulary_data.dictionary_review import PHASE_TWO_GROUPS, freeze_review

root = Path("output/dictionary")
selection = json.loads((root / "phase-2-selection.json").read_text(encoding="utf-8"))
categories = {(e["lemma"], e["partOfSpeech"]): e["stratum"] for e in selection["entries"]}
previous = json.loads(Path("content/dictionary-ids.json").read_text(encoding="utf-8"))
entries = [e for file in (root / "phase-2/content/dictionary/en-pt/0.3.0/entries").glob("*.json")
           for e in json.loads(file.read_text(encoding="utf-8"))["entries"]]
sample = freeze_review(Path("content/dictionary-reviews"), "0.3.0", "dictionary-phase-two-01",
                       entries, {e["id"] for e in previous["entries"]}, categories, PHASE_TWO_GROUPS)
```
