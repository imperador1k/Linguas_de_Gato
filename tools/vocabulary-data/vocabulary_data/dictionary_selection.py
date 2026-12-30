"""select-dictionary: a stratified, reproducible selection of entries for a Dictionary pilot.

    python -m vocabulary_data select-dictionary --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz \
        --out content/dictionary-selection.json [--inventory output/dictionary/inventory.tsv]

Two steps:
1. **Inventory.** One streamed pass over the Wiktextract file: one row per English record (word, part of
   speech, usable senses, form-of and alternative-spelling senses, phrasal verb and idiom categories,
   Portuguese translations, IPA). It is cached as TSV (output/ is git-ignored) with the input's sha256.
2. **Selection.** Strata are filled in a fixed order; within each, candidates are ordered by a sha256 of
   (salt, stratum, lemma, part of speech), never by the alphabet, so the same inputs always give the same
   list. A candidate chosen by an earlier stratum is not chosen twice. Every selected item records the
   strata that chose it.
3. **Closure.** The build publishes a spelling such as "colour" as a variant of its main entry, and an
   inflected form such as "went" through its lemma's forms; so the main spelling of every selected
   spelling with no sense of its own, and the lemma of every selected inflected form (not obsolete or
   dialectal forms), are added when they are not chosen yet
   (strata `main-spelling` and `lemma-of-form`; each such item records which selected words need it).

Frequency ranks come from the Google Books list (lower case) and are used for selection only.
"""

from __future__ import annotations

import gzip
import hashlib
import json
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Iterable

from .dictionary_cefr import CefrRow
from .dictionary_keys import code_unit_key
from .manifest import sha256_file
from .wiktextract import IDIOM_CATEGORY, PARTS_OF_SPEECH, PHRASAL_VERB_CATEGORY, _strings, spelling_of

SELECTION_FORMAT = "linguas-de-gato-dictionary-selection"
INVENTORY_HEADER = ["word", "pos", "senses", "formOf", "altOf", "formTargets", "altTargets", "spellingTags", "phrasal", "idiom", "phrasebook", "pt", "ipa"]
INVENTORY_VERSION = 3
PHRASEBOOK_CATEGORY = "English phrasebook"
SALT = "dictionary-pilot-01"
_OLD_FORM_TAGS = {"obsolete", "archaic", "dialectal", "nonstandard", "misspelling", "rare", "dated", "eye-dialect", "pronunciation-spelling"}
SPELLING_TAGS = {"US", "UK", "British", "American", "Canada", "Australia", "Commonwealth", "Ireland", "New-Zealand"}

# Core pack part-of-speech names -> dictionary part of speech.
CORE_POS = {"noun": "noun", "verb": "verb", "adjective": "adjective", "adverb": "adverb", "phrasal verb": "verb", "phrasal_verb": "verb",
            "preposition": "preposition", "conjunction": "conjunction", "pronoun": "pronoun", "determiner": "determiner",
            "idiom": "phrase", "expression": "phrase", "phrase": "phrase", "collocation": "phrase", "interjection": "interjection"}


@dataclass(frozen=True)
class InventoryRow:
    word: str
    pos: str  # dictionary part of speech; "" when the pipeline does not publish it (proper nouns, symbols…)
    senses: int  # usable senses: not form-of, alt-of, a spelling pointer or without a definition
    form_of: int
    alt_of: int  # alt-of senses and spelling pointers ("UK standard spelling of analyze.")
    form_targets: str  # lemmas of the form-of senses, "|"-joined
    alt_targets: str  # main spellings of the standard spelling pointers, "|"-joined
    spelling_tags: str
    phrasal: bool
    idiom: bool
    phrasebook: bool
    pt: int
    ipa: bool


def _record_row(record: dict[str, Any]) -> InventoryRow:
    senses = form_of = alt_of = 0
    form_targets: list[str] = []
    alt_targets: list[str] = []
    spelling: set[str] = set()
    categories = set(_strings(record.get("categories")))
    for sense in record.get("senses") or []:
        if not isinstance(sense, dict):
            continue
        tags = set(_strings(sense.get("tags")))
        categories.update(_strings(sense.get("categories")))
        glosses = _strings(sense.get("glosses"))
        definition = glosses[-1].strip() if glosses else ""
        if sense.get("form_of") or "form-of" in tags:
            form_of += 1
            # An obsolete or dialectal form ("bad", past of bid) does not need its lemma in a learner's dictionary.
            if not tags & _OLD_FORM_TAGS:
                links = [item.get("word").strip() for item in sense.get("form_of") or [] if isinstance(item, dict) and isinstance(item.get("word"), str)]
                form_targets.extend(link for link in links if link and link not in form_targets)
        elif (pointer := spelling_of(definition, sorted(tags), sense.get("alt_of"), record["word"])) is not None:
            alt_of += 1
            spelling.update(tags & SPELLING_TAGS)
            spelling.update(label for label in pointer.labels if label in SPELLING_TAGS)
            if pointer.standard and pointer.target not in alt_targets:
                alt_targets.append(pointer.target)
        elif sense.get("alt_of") or "alt-of" in tags:
            alt_of += 1
            spelling.update(tags & SPELLING_TAGS)
        elif glosses and "no-gloss" not in tags:
            senses += 1
    pt = sum(1 for item in record.get("translations") or [] if isinstance(item, dict) and item.get("lang_code") == "pt")
    ipa = any(isinstance(item, dict) and item.get("ipa") for item in record.get("sounds") or [])
    return InventoryRow(
        word=record["word"], pos=PARTS_OF_SPEECH.get(record.get("pos"), ""), senses=senses, form_of=form_of, alt_of=alt_of,
        form_targets="|".join(form_targets[:5]), alt_targets="|".join(alt_targets[:5]), spelling_tags="|".join(sorted(spelling)), phrasal=PHRASAL_VERB_CATEGORY in categories,
        idiom=IDIOM_CATEGORY in categories, phrasebook=PHRASEBOOK_CATEGORY in categories, pt=pt, ipa=ipa,
    )


def build_inventory(path: Path, counts: Counter) -> list[InventoryRow]:
    """One row per English record. Lines that cannot hold `"lang_code": "en"` are not parsed."""
    opener = gzip.open if path.suffix == ".gz" else open
    rows = []
    with opener(path, "rt", encoding="utf-8") as handle:
        for line in handle:
            counts["lines"] += 1
            if '"en"' not in line:
                continue
            record = json.loads(line)
            if record.get("lang_code") != "en" or not isinstance(record.get("word"), str) or not record.get("pos"):
                continue
            counts["English records"] += 1
            rows.append(_record_row(record))
    return rows


def write_inventory(path: Path, input_sha256: str, rows: list[InventoryRow]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(f"# inventory {INVENTORY_VERSION}, input sha256 {input_sha256}\n" + "\t".join(INVENTORY_HEADER) + "\n")
        for row in rows:
            values = [row.word, row.pos, row.senses, row.form_of, row.alt_of, row.form_targets, row.alt_targets, row.spelling_tags, int(row.phrasal), int(row.idiom), int(row.phrasebook), row.pt, int(row.ipa)]
            handle.write("\t".join(str(value).replace("\t", " ").replace("\n", " ") for value in values) + "\n")


def read_inventory(path: Path, input_sha256: str) -> list[InventoryRow] | None:
    """The cached inventory, or None when it was made from another input."""
    if not path.is_file():
        return None
    with path.open(encoding="utf-8") as handle:
        if handle.readline().strip() != f"# inventory {INVENTORY_VERSION}, input sha256 {input_sha256}":
            return None
        handle.readline()
        rows = []
        for line in handle:
            word, pos, senses, form_of, alt_of, form_targets, alt_targets, spelling, phrasal, idiom, phrasebook, pt, ipa = line.rstrip("\n").split("\t")
            rows.append(InventoryRow(word, pos, int(senses), int(form_of), int(alt_of), form_targets, alt_targets, spelling, phrasal == "1", idiom == "1", phrasebook == "1", int(pt), ipa == "1"))
        return rows


# --- Selection ----------------------------------------------------------------------------------------


@dataclass
class Candidate:
    lemma: str
    pos: str
    senses: int
    form_of: int
    alt_of: int
    form_targets: set[str]
    alt_targets: set[str]
    spelling_tags: set[str]
    phrasal: bool
    idiom: bool
    phrasebook: bool
    pt: int
    ipa: bool


def _split(value: str) -> set[str]:
    return set(filter(None, value.split("|")))


def merge_inventory(rows: Iterable[InventoryRow]) -> dict[tuple[str, str], Candidate]:
    """One candidate per lemma and dictionary part of speech, as the build merges records."""
    merged: dict[tuple[str, str], Candidate] = {}
    for row in rows:
        if not row.pos:
            continue
        key = (row.word, row.pos)
        candidate = merged.get(key)
        if candidate is None:
            merged[key] = Candidate(row.word, row.pos, row.senses, row.form_of, row.alt_of, _split(row.form_targets), _split(row.alt_targets),
                                    _split(row.spelling_tags), row.phrasal, row.idiom, row.phrasebook, row.pt, row.ipa)
            continue
        candidate.senses += row.senses
        candidate.form_of += row.form_of
        candidate.alt_of += row.alt_of
        candidate.form_targets.update(_split(row.form_targets))
        candidate.alt_targets.update(_split(row.alt_targets))
        candidate.spelling_tags.update(_split(row.spelling_tags))
        candidate.phrasal |= row.phrasal
        candidate.idiom |= row.idiom
        candidate.phrasebook |= row.phrasebook
        candidate.pt += row.pt
        candidate.ipa |= row.ipa
    return merged


def regular_inflection(form: str, lemma: str) -> bool:
    """Whether `form` is a regular English inflection of `lemma` (-s, -es, -ed, -ing, -er, -est, with the usual
    spelling changes). Anything else is irregular: went/go, children/child, mice/mouse, better/good."""
    f, l = form.lower(), lemma.lower()
    regular = {l + ending for ending in ("s", "es", "ed", "d", "ing", "er", "r", "est", "st")}
    if l.endswith("e"):
        regular |= {l[:-1] + "ing", l[:-1] + "ed", l[:-1] + "er", l[:-1] + "est"}
    if l.endswith("y"):
        regular |= {l[:-1] + ending for ending in ("ies", "ied", "ier", "iest")}
    if l.endswith("ie"):
        regular.add(l[:-2] + "ying")
    if len(l) >= 3:
        regular |= {l + l[-1] + ending for ending in ("ed", "ing", "er", "est")}
    return f in regular


def _order(stratum: str, key: tuple[str, str]) -> bytes:
    return hashlib.sha256(f"{SALT}\t{stratum}\t{key[0]}\t{key[1]}".encode("utf-8")).digest()


@dataclass(frozen=True)
class Stratum:
    id: str
    description: str
    target: int | None  # None: every candidate


def select(
    candidates: dict[tuple[str, str], Candidate],
    ranks: dict[str, int],
    cefr_rows: list[CefrRow],
    core: list[tuple[str, str]],
    spelling_sets: list[tuple[tuple[str, ...], str]] = (),
) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """(selected items, strata report). Only candidates with a usable sense can be published, so only they
    are chosen, except in the inflected-forms stratum, which is there to show how form-of entries behave."""
    usable = {key: candidate for key, candidate in candidates.items() if candidate.senses > 0}
    chosen: dict[tuple[str, str], list[str]] = {}
    report: list[dict[str, Any]] = []

    def rank(candidate: Candidate) -> int | None:
        return ranks.get(candidate.lemma.lower()) if " " not in candidate.lemma else None

    def take(stratum: Stratum, pool: Iterable[tuple[str, str]], note: str = "", listed_as: dict[tuple[str, str], tuple[str, str]] | None = None) -> None:
        # `listed_as`: the key a candidate was listed under (colour for color), so a substitution keeps the order.
        pool = sorted(set(pool), key=lambda key: _order(stratum.id, (listed_as or {}).get(key, key)))
        fresh = [key for key in pool if key not in chosen]
        picked = fresh if stratum.target is None else fresh[: stratum.target]
        for key in picked:
            chosen[key] = [stratum.id]
        # A candidate already chosen elsewhere also counts for this stratum (its composition is reported).
        also = [key for key in pool if key in chosen and key not in picked]
        for key in also:
            if stratum.id not in chosen[key]:
                chosen[key].append(stratum.id)
        report.append({"id": stratum.id, "description": stratum.description, "target": stratum.target, "candidates": len(pool),
                       "newlyChosen": len(picked), "alreadyChosen": len(also), **({"note": note} if note else {})})

    core_keys, substitutes, unmatched = [], [], []
    for lemma, pos in core:
        key = (lemma, CORE_POS.get(pos, pos))
        if key in usable:
            core_keys.append(key)
            continue
        # The pack's part of speech differs from Wiktionary's ("on purpose": adverb / phrase), or the pack uses a
        # spelling Wiktionary treats as an alternative form ("summarise" -> "summarize"): take that entry instead.
        other = sorted(candidate_key for candidate_key in usable if candidate_key[0] == lemma)
        target = candidates.get(key)
        spelled = sorted((name, key[1]) for name in (target.alt_targets if target is not None else ()) if (name, key[1]) in usable)
        if other or spelled:
            substitutes.append(f"{lemma} ({pos}) -> {', '.join(f'{a} ({b})' for a, b in (other or spelled))}")
            core_keys.extend(other or spelled)
        else:
            unmatched.append(f"{lemma} ({pos})")
    take(Stratum("core-b1-b2", "Every Core English B1-B2 term with a publishable entry: same lemma and part of speech, else the same lemma in another part of speech or the entry its spelling points to.", None), core_keys,
         f"{len(core)} terms in the pack; {len(core) - len(substitutes) - len(unmatched)} matched directly; substituted: {'; '.join(substitutes) or 'none'}; no publishable entry: {', '.join(unmatched) or 'none'}.")
    def main_spellings(key: tuple[str, str]) -> list[tuple[str, str]]:
        """A listed word whose only senses say it is a spelling of another ("colour" -> "color") stands for that entry:
        the build publishes the spelling as its variant."""
        if key in usable:
            return [key]
        candidate = candidates.get(key)
        if candidate is None or candidate.senses:
            return []
        return [(name, key[1]) for name in sorted(candidate.alt_targets, key=code_unit_key) if (name, key[1]) in usable]

    for source, level, target in (("cefr-j-1.6", "A1", 110), ("cefr-j-1.6", "A2", 130), ("cefr-j-1.6", "B1", 190), ("cefr-j-1.6", "B2", 230),
                                  ("octanove-c1c2-1.0", "C1", 150), ("octanove-c1c2-1.0", "C2", 150)):
        rows_here = [(row.headword, row.pos) for row in cefr_rows if row.source == source and row.level == level]
        pool = [resolved for key in rows_here for resolved in main_spellings(key)]
        # An entry listed under several spellings (colour/color is one CEFR-J item) takes the best place of them.
        listed_as: dict[tuple[str, str], tuple[str, str]] = {}
        for key in sorted(set(rows_here), key=lambda key: _order(f"cefr-{level.lower()}", key)):
            for resolved in main_spellings(key):
                listed_as.setdefault(resolved, key)
        spelled = sorted({f"{key[0]} -> {main_spellings(key)[0][0]}" for key in rows_here if key not in usable and main_spellings(key)})
        take(Stratum(f"cefr-{level.lower()}", f"Listed at {level} by {source}; a listed spelling with no sense of its own stands for its main spelling, in the listed spelling's place in the order.", target), pool,
             f"Main spellings for listed spellings: {', '.join(spelled)}." if spelled else "", listed_as)
    listed = {(row.headword, row.pos) for row in cefr_rows}
    unlisted = {key for key in usable if key not in listed}
    for low, high, target in ((1, 5000, 110), (5001, 20000, 170), (20001, 100000, 170)):
        pool = [key for key in unlisted if key[0].islower() and (r := rank(usable[key])) is not None and low <= r <= high and usable[key].pos != "phrase"]
        take(Stratum(f"frequency-{low}-{high}", f"Not in a CEFR list; Google Books rank {low}-{high}; one lower-case word (no names or acronyms).", target), pool)
    listed_verbs = {row.headword for row in cefr_rows if row.source == "cefr-j-1.6" and row.pos == "verb"}
    pool = [key for key, candidate in usable.items() if candidate.phrasal and candidate.pos == "verb" and candidate.lemma.split(" ")[0] in listed_verbs]
    take(Stratum("phrasal-verbs", "In 'English phrasal verbs', on a base verb CEFR-J lists (A1-B2).", 130), pool)

    def common_words(lemma: str) -> bool:
        words = [word.strip(",.!?'").lower() for word in lemma.split(" ")]
        return all(ranks.get(word, 10**9) <= 10000 for word in words if word)

    pool = [key for key, candidate in usable.items() if candidate.idiom and " " in candidate.lemma and not candidate.phrasebook and common_words(candidate.lemma)]
    take(Stratum("idioms", "In 'English idioms': several words, each in the Google Books top 10,000.", 80), pool)
    pool = [key for key, candidate in usable.items() if candidate.pos == "phrase" and not candidate.idiom and not candidate.phrasebook and " " in candidate.lemma and common_words(candidate.lemma)]
    take(Stratum("expressions", "Phrases, proverbs and set expressions that are not idioms and not phrasebook entries, each word in the Google Books top 10,000.", 40), pool)
    pool = [key for key, candidate in usable.items() if candidate.senses >= 15 and (r := rank(candidate)) is not None and r <= 20000]
    take(Stratum("polysemous", "At least 15 senses, Google Books rank 1-20000.", 70), pool)
    sets = []
    for spellings, pos in spelling_sets:
        keys = [(spelling, pos) for spelling in spellings]
        if len(keys) == 2 and all(spelling.isalpha() and spelling.islower() for spelling in spellings) and all(key in candidates for key in keys) and any(key in usable for key in keys):
            sets.append(tuple(keys))
    ordered = sorted(set(sets), key=lambda keys: _order("spelling-variants", keys[0]))
    take(Stratum("spelling-variants", "UK and US spellings listed together in CEFR-J (colour/color), both in Wiktionary: 30 pairs, alternative-form spellings included.", None),
         [key for keys in ordered[:30] for key in keys], f"{len(ordered)} pairs available.")
    inflected = [key for key, candidate in candidates.items() if candidate.senses == 0 and candidate.form_of > 0 and (r := ranks.get(candidate.lemma.lower())) is not None and r <= 5000 and " " not in candidate.lemma]
    take(Stratum("inflected-forms", "Words whose only senses are form-of (went, mice): the build leaves them out and finds them through their lemma's forms.", 30), inflected)
    irregular = [key for key, candidate in candidates.items() if candidate.senses == 0 and candidate.form_of > 0 and " " not in candidate.lemma and candidate.lemma.islower()
                 and candidate.form_targets and not any(regular_inflection(candidate.lemma, target) for target in candidate.form_targets)
                 and (r := ranks.get(candidate.lemma.lower())) is not None and r <= 10000]
    take(Stratum("irregular-forms", "Irregular inflected forms whose only senses are form-of (went, children, better), Google Books rank 1-10000: the closure adds their lemmas.", 40), irregular)

    # Closure: what the build needs to publish the chosen spellings and forms (see the module docstring).
    needed_by: dict[tuple[str, str], list[str]] = defaultdict(list)

    def close(stratum: Stratum, targets_of, known_only: bool = False) -> None:
        pool: list[tuple[str, str]] = []
        for key in sorted(chosen, key=lambda key: (code_unit_key(key[0]), key[1])):
            for name in sorted(targets_of(candidates[key]), key=code_unit_key):
                target = (name, key[1])
                # A lemma with no frequency rank and in no CEFR list is a dialect or obsolete verb ("made" -> "myek").
                if known_only and ranks.get(name.lower()) is None and target not in listed:
                    continue
                if target in usable and target != key:
                    pool.append(target)
                    if key[0] not in needed_by[target]:
                        needed_by[target].append(key[0])
        take(stratum, pool, "Added only when not chosen by another stratum; the others are counted as already chosen.")

    # Only spellings with no sense of their own: the build turns those into variants, so without their main entry
    # they would vanish. A word with senses of its own ("grey" has a slang sense) is published anyway.
    close(Stratum("main-spelling", "The main entry of a chosen spelling whose only senses say it is a spelling of that entry (colour -> color): the build publishes the spelling as its variant.", None),
          lambda candidate: candidate.alt_targets if candidate.senses == 0 else set())
    close(Stratum("lemma-of-form", "The lemma of a chosen word with form-of senses (went -> go, better -> good): the build finds the form through its lemma's forms.", None),
          lambda candidate: candidate.form_targets, known_only=True)
    items = []
    for (lemma, pos), strata in chosen.items():
        item = {"lemma": lemma, "partOfSpeech": pos, "strata": strata}
        if (lemma, pos) in needed_by:
            item["neededBy"] = sorted(needed_by[(lemma, pos)], key=code_unit_key)
        items.append(item)
    items.sort(key=lambda item: (code_unit_key(item["lemma"]), item["partOfSpeech"]))
    return items, report


def selection_document(items, report, inputs: dict[str, Any]) -> dict[str, Any]:
    return {
        "format": SELECTION_FORMAT,
        "formatVersion": 1,
        "id": SALT,
        "description": (
            "Dictionary pilot 01: a stratified selection of English lemma and part-of-speech pairs. Strata are filled in order; "
            "inside each, candidates are ordered by sha256(salt, stratum, lemma, part of speech), so the list is reproducible and "
            "not alphabetical. Frequency ranks are used for selection only."
        ),
        "salt": SALT,
        "inputs": inputs,
        "strata": report,
        "counts": {"entries": len(items), **dict(sorted(Counter(item["partOfSpeech"] for item in items).items()))},
        "entries": items,
    }


def run_selection(input_path: Path, inventory_path: Path, register, raw_dir: Path, core_path: Path) -> tuple[dict[str, Any], Counter]:
    """Inventory (cached) + CEFR rows + Google Books ranks + the Core pack -> the selection document."""
    from .adapters import rank_list
    from .dictionary_cefr import load_cefr_sources

    counts: Counter = Counter()
    input_sha256 = sha256_file(input_path)
    rows = read_inventory(inventory_path, input_sha256)
    if rows is None:
        rows = build_inventory(input_path, counts)
        write_inventory(inventory_path, input_sha256, rows)
    else:
        counts["inventory: read from cache"] = 1
    counts["inventory: English records"] = len(rows)
    _, cefr_rows, _ = load_cefr_sources(register, raw_dir)
    google = register.sources["google-books-top-wordlists"]
    lower = next(item for item in google["files"] if item["name"].startswith("top_english_words_lower"))
    lower_path = raw_dir / "google-books-top-wordlists" / lower["name"]
    if sha256_file(lower_path) != lower["sha256"]:
        raise ValueError(f"{lower['name']} is not the pinned file.")
    ranked = rank_list("google-books-top-wordlists", lower_path.read_text(encoding="utf-8").splitlines())
    ranks = {form: entry.rank for form, entry in ranked.entries.items()}
    core_data = json.loads(core_path.read_text(encoding="utf-8"))
    core = [(entry["lemma"], entry["pos"]) for entry in core_data["entries"]]
    from .dictionary_cefr import CEFR_J, OCTANOVE, cefr_j_spelling_sets

    spelling_sets = cefr_j_spelling_sets(raw_dir / CEFR_J.id / CEFR_J.file)
    spelling_sets += [(tuple(row.ref.split(" (")[0].split("/")), row.pos) for row in cefr_rows if row.source == OCTANOVE.id and "/" in row.ref.split(" (")[0]]
    items, report = select(merge_inventory(rows), ranks, cefr_rows, core, spelling_sets)
    inputs = {
        "wiktextract": {"source": "wiktionary-kaikki", "file": input_path.name, "sha256": input_sha256},
        "cefr": [{"source": spec_id, "sha256": next(item["sha256"] for item in register.sources[spec_id]["files"])} for spec_id in ("cefr-j-1.6", "octanove-c1c2-1.0")],
        "frequency": {"source": "google-books-top-wordlists", "file": lower["name"], "sha256": lower["sha256"]},
        "core": {"pack": core_data["pack"]["id"], "version": core_data["pack"]["version"], "file": core_path.name, "sha256": sha256_file(core_path)},
    }
    return selection_document(items, report, inputs), counts
