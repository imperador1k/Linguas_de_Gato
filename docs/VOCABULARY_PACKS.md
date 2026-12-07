# Vocabulary packs: content contract

Static, versioned vocabulary content for the Vocabulary Trainer. The contract is `vocabularyPackSchema` and `vocabularyPackIndexSchema` in `packages/shared/src/contracts/vocabulary-pack.ts`; this page explains it for whoever prepares content.

## Where packs live

```
apps/client/public/content/vocabulary/
  index.json                 catalogue: id, version, language, title, entryCount, path
  en/core-b1-b2.json         Core English B1–B2 1.0.1: 195 reviewed, original entries
  en/demo-everyday.json      the demonstration pack (47 entries, mostly A1–B1)
```

- **Loading:** packs are plain static files, copied to `dist/content/vocabulary/` by the build.
  - The app fetches the catalogue when the Library opens, and a pack only when it is chosen (`features/vocabulary/library/pack-loader.ts`).
  - Packs are never part of the JavaScript bundle and never requested from `/api/`.
  - Packs are never copied into IndexedDB. Only what the learner trains joins their collection.
- **Validation:** every pack is validated twice.
  - At load time: an invalid pack is reported and not used.
  - In tests: `pack-files.test.ts` checks every file listed in the catalogue.

## Model

| Level | Field | Notes |
| --- | --- | --- |
| Pack | `id`, `version` (semver), `language`, `title`, `description`, `demo` | `language` must be supported by the app (`LANGUAGE_CODES`, English only today). |
| | `licence` `{ name, url, attribution }`, `sources[]` `{ id, name, url, licence }` | Every CEFR or frequency claim names a source id. |
| Entry | `id` | Stable across versions (e.g. `en:book:verb`). One entry per **lemma + part of speech**. |
| | `lemma`, `partOfSpeech`, `kind` | `kind` reuses the collection's kinds (word, phrasal_verb, idiom, collocation, expression). |
| | `forms` | Inflected forms by label (`past`, `plural`…). Listed, never guessed; used to recognise "right word, wrong form". |
| | `variants` | Other correct spellings of the lemma (British/American…). |
| | `topics` | From `VOCABULARY_TOPICS`. |
| | `cefr` `{ level, source, certainty }` or `null` | Optional. `certainty` is `listed` (from a named list) or `estimated`. Never required. |
| | `frequency` `{ rank, source }` or `null` | Optional. |
| | `difficulty` 1–5 | Exercise difficulty, independent of CEFR. |
| Sense | `id`, `translations['pt-PT']`, `definition`, `accepted`, `register` | One meaning. `accepted` lists true synonyms accepted for the Spelling and Definition prompts. |
| | `contexts[]` `{ id, sentence, answer, accepted, clue, difficulty }` | The sentence has **exactly one** `___`. `answer` is the form the sentence needs (must be the lemma, a listed form or a variant). Nothing else is accepted unless listed in `accepted`. |
| | `audio` | Reserved for recorded pronunciations (Audio mode, later). |

## Exercise availability

| Mode | Needs |
| --- | --- |
| Spelling | a pt-PT translation |
| Definition | a definition |
| Context | at least one context sentence |
| Audio | reserved; not offered yet |

Entries without the data for a mode are simply not used for it.

## Answer checking (what content authors should know)

- **Ignored:** case, spacing, quote styles, final punctuation, and hyphen-versus-space differences ("well known" = "well-known").
- **Accents:** optional in English ("cafe" = "café"); any other language gets strict rules by default.
- **Only listed answers count:**
  - the expected answer;
  - the context's `accepted`;
  - for Spelling and Definition, the entry's `variants` and the sense's `accepted`.
- **"Almost" is never counted correct:** a small typo (one edit in words of 4–8 letters, two in longer words; none in shorter words) or a missing accent where accents matter.
- **Right word, wrong form:** typing another listed form of the word is recognised and explained, but not accepted.
- **When a correct answer is rejected,** add it to the list; don't rely on the matcher to guess.

- **Translations are answers too:** in Recognition mode the first pt-PT translation is the expected answer and the others are accepted, compared as written. Write each alternative separately, without brackets or slashes ("colega", "colega de trabalho", not "colega (de trabalho)").
- **Definitions are prompts:** in Definition mode the learner sees the definition, so it must not contain the word, its forms or an accepted synonym.

## Core English B1–B2

The main pack: 195 entries, 202 senses and 310 context sentences for a Portuguese speaker working from B1–B2 towards C1.

| Group | Entries | Examples |
| --- | ---: | --- |
| False friends | 29 | actually, eventually, pretend, college, lecture, novel, sympathetic, retire, assume |
| Commonly confused | 19 | borrow / lend, raise / rise, steal / rob, affect / effect, advice / advise, miss |
| Phrasal verbs | 27 | carry out, find out, turn out, bring up, get over, keep up with, sort out |
| Collocations and expressions | 19 | make a decision, take part in, pay attention to, take for granted, get rid of |
| Linking words | 19 | although, whereas, despite, therefore, moreover, otherwise, as long as, in case |
| Verbs | 27 | achieve, require, persuade, manage, deserve, deny, owe, ensure, prevent |
| Nouns | 27 | issue, approach, research, behaviour, purpose, lack, shortage, survey, trend |
| Adjectives | 22 | aware, worth, affordable, suitable, familiar, upset, anxious, willing, accurate |
| Adverbs | 6 | apparently, definitely, gradually, slightly, rather, properly |

- **Levels:** 96 entries B1, 99 B2. These are the author's pedagogical estimates (`certainty: "estimated"`), not taken from an official CEFR list.
- **Frequency:** 142 single-word entries carry their Google Books rank (printed books, 1950–2008), useful for ordering but not a measure of everyday or spoken use. Multiword entries have none.
- **Where the words come from:** 49 entries of the 0.1.0 draft, reviewed; 14 chosen from the 400-candidate pipeline pilot; 132 chosen by the author for the groups above. The pilot was screened candidate by candidate (`tools/vocabulary-data`, `screen-pilot`): most of its words are too basic, names, rare or transparent cognates for this level.
- **How it is built:** the content lives in `tools/vocabulary-data/content/core-b1-b2.json` and is exported with `build-pack`, which checks the rules above and refuses to drop an entry or sense an earlier version shipped. Edit the source and rebuild; don't edit the shipped JSON by hand (a test compares them).
- **Words already in the collection follow the pack.** A trained pack sense is stored in the collection with its own copy of the text. When the app ships a newer version of the pack, each such sense is updated from it the next time a vocabulary page opens (`refreshLibraryWords`, matched by the stable entry and sense ids):
  - **Updated:** meanings, examples, register, CEFR and Portuguese explanation always; translations, accepted answers, forms and part of speech unless the learner changed them in the edit form (`personalised`, or recognised from older edits).
  - **Never touched:** learning evidence and review schedules, notes, the date added, and the entry itself (no merges, no deletions). A sense whose entry left the pack keeps its old text.
  - **Rounds in progress** keep their questions: a round copies them when it starts.
  - **Safe to repeat:** each entry is rewritten in its own transaction, and a second run changes nothing.
- **Linguistic review** of the entries new in 1.0.0 happens in batches in `docs/vocabulary-review/`. Approved changes go into the pack source, with a version bump and `build-pack`. Batch 1 (25 of the 146 new entries) is applied in **1.0.1**; 121 remain.
- **No labels on accepted answers:** an accepted answer cannot be marked as a regional variant (for example *take a decision*, more common in British English), and a definition must not name it, because Definition mode shows the definition as the prompt.

## Licensing

Before importing any external list, check its licence: many well-known CEFR and frequency lists can't be redistributed. Record the source and licence in `sources` and the pack `licence`.

- Translations, definitions and example sentences in both packs are original content written for this project, not copied from dictionaries, and their CEFR levels are the author's estimates.
- Frequency ranks in Core English B1–B2 come from the Google Books Ngram dataset (English, version 20120701, Google, CC BY 3.0) via [top-english-wordlists](https://github.com/david47k/top-english-wordlists) by David Atkinson (CC BY 3.0, commit b7585f3), through the pipeline's redistributable profile: years 1950–2008 summed, ranks only. The pack names the source and carries the attribution. The repository's automatic part-of-speech lists are not used.
- Restricted research sources (wordfreq, ESDB) never reach a pack: the export refuses restricted runs and any mention of them.

## Growing the content

Content grows in small, reviewed sets, never by bulk import (a test caps the shipped total at 400 entries). A pack that is neither demonstration content nor reviewed says "(draft)" in its title; a test lists the reviewed packs. To add a set: add entries to the pack source, raise its version, run `build-pack`, then the tests. Good candidates for the next set: the pilot's `deferred` words (cause, regard, estimate, recovery, grief, certainty…), the words met in Reading and Speaking feedback, and more of each group above.
