# Dictionary fixtures

Small inputs for `build-dictionary` (docs/DICTIONARY.md). No full dataset is used or downloaded by the tests.

## wiktextract-sample.jsonl

Eighteen lines in the Wiktextract format for the English Wiktionary edition:
- sixteen are real records, trimmed;
- two are synthetic and marked as such.

**Real records.** Taken from kaikki.org per-word JSONL pages, fetched 2026-12-07 (enwiktionary dump 2026-10-01, extracted 2026-10-30):

| Page | Records |
| --- | --- |
| `English/meaning/b/bo/book.jsonl` | book (noun); book (verb), two records, the second a form-of entry |
| `English/meaning/b/br/breakfast.jsonl` | breakfast (noun, verb) |
| `English/meaning/b/bu/bus.jsonl` | bus (noun); bus (verb), two etymologies |
| `English/meaning/l/lo/look up.jsonl` | look up (verb) |
| `English/meaning/b/br/break a leg.jsonl` | break a leg (interjection) |
| `English/meaning/c/ca/café.jsonl` | café (noun) |
| `English/meaning/c/co/colour.jsonl` | colour (noun): a spelling pointer ("Commonwealth and Ireland standard spelling of color.") |
| `English/meaning/c/co/color.jsonl` | color (noun), its first five senses: the main entry of colour, with "cor" under five translation glosses and a "usage notes" form. Taken from the pinned dump file itself (same dump), stage 3.1 |
| `English/meaning/t/to/toilet.jsonl` | toilet (noun) |
| `English/meaning/f/fa/fact.jsonl` | fact (noun) |
| `Portuguese/meaning/l/li/livro.jsonl` | livro (Portuguese noun): the non-English case |

**Trimming.** Values are unchanged; only fields and list items were removed:
- **Fields kept:**
  - record: `word`, `pos`, `lang`, `lang_code`, `etymology_number`, `forms`, `sounds` (only `ipa`, `tags`, `note`; at most 4), `senses`, `translations`;
  - sense: `glosses`, `tags`, `raw_tags`, `qualifier`, `form_of`, `alt_of`, `senseid`, `examples` (only `text`, `type`; at most 2 per sense), `synonyms` and `antonyms` (at most 5);
  - categories: only "English phrasal verbs" and "English idioms", at record and sense level.
- **Translations:** every Portuguese one is kept, plus at most four Spanish or French ones per record. The other languages show that only Portuguese is used.
- **Dropped:** audio, etymology, templates, links, Wikidata and the other linkages.

**Synthetic records** (each carries a `_fixture` field saying so):
- `glossless`: an English entry whose only sense has no definition (the `no-gloss` shape);
- a record with no word, part of speech or language, like a redirect page.

Other synthetic records are built inside `tests/test_dictionary.py` and are commented as such:
- translations with brackets, slashes, no text or duplicates;
- a proper noun and a contraction;
- slug collisions;
- definition changes between versions.

**Licence.** Wiktionary content is CC BY-SA 4.0 (Wiktionary contributors), extracted with wiktextract by Tatu Ylonen (https://kaikki.org/). These excerpts are kept for testing only.

## cefr/

**Synthetic** stand-ins for the two CEFR sources, in their real shapes, so the CEFR layer is tested without the real files:
- `cefr-j-1.6/CEFRJ_wordlist_ver1.6.zip`: a zip holding one `.xlsx` with a `README` sheet and an `ALL_sep` sheet (inline strings), stored without compression and with fixed dates;
- `octanove-c1c2-1.0/octanove-vocabulary-profile-c1c2-1.0.csv`: the Octanove columns.

**The levels are invented** and say nothing about the real lists. The rows are chosen to cover: a conflict between sources (fact: A2 and C1), two levels in one source (breakfast, verb: C1 and C2), parts of speech that need mapping (modal auxiliary, number), a slash headword, the known Octanove defects (empty part of speech, "vern", a trailing space), and rows that match no entry (cafe, color, look).

Both files are written by `cefr_j_workbook()` and `octanove_csv()` in `tests/test_dictionary.py` from `CEFR_J_ROWS` and `OCTANOVE_ROWS`; a test checks that the committed bytes are what those functions give. The tests pin them in a copy of the register (`fixture_register()`); the real register pins the real files.

## expected/

The output of the fixture build with the synthetic CEFR layer (`fixture_build()` in `tests/test_dictionary.py`; on the command line, with a register copy that pins the files in `cefr/`):

```
python -m vocabulary_data --sources <register copy> build-dictionary --input tests/fixtures/dictionary/wiktextract-sample.jsonl --version 0.1.0 --shard-size 4 --cefr --raw-dir tests/fixtures/dictionary/cefr --out <folder>
```

- `tests/test_dictionary.py` checks that a new build is byte-identical to these files.
- `packages/shared/src/contracts/dictionary-build.test.ts` validates them with the Zod contracts and searches them with the app's search functions.
- **Regenerate** after an intended change by writing `fixture_build().files` into the folder. Review the diff before keeping it.
- `.gitattributes` turns off line-ending conversion here, because the manifest holds the exact bytes and sha256 of each file.
