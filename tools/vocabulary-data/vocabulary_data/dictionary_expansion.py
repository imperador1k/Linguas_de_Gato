"""select-expansion: which entries the Dictionary publishes, from sources that may be redistributed (docs/DICTIONARY.md §19).

    python -m vocabulary_data select-expansion --input raw/wiktionary-kaikki/raw-wiktextract-data.jsonl.gz \
        --registry output/dictionary/release-check-02/ids.json

It writes content/dictionary-selection.json, which build-dictionary reads. The steps:
1. **Inventory.** One pass over the dump with the build's own extraction rules: one row per English record that has a
   usable sense or only points to another spelling. Cached under output/ (git-ignored), keyed by the input's sha256.
2. **Published entries.** Every active entry of the id registry, by name: an id that exists is never dropped here.
3. **Closed lists** (config/dictionary-phase-1.json): months, days, countries, languages, nationalities, contractions.
4. **Strata.** Function words, phrasal verbs, expressions, then general words until the target is reached. A candidate
   must first pass every rule of `not_eligible`; only then is it ordered.
5. **Spellings.** Every standard spelling with no sense of its own that points to a chosen entry ("colour" -> "color"), so
   that the build lists it as a variant.

The signals are Wiktionary itself (senses, labels, translations), the Google Books word list (rank) and Open English
WordNet (does the lemma exist in this part of speech). Phase 2 also uses approved Octanove headword and part-of-speech pairs. There is no random or hash order: every tie ends in the lemma.
"""

from __future__ import annotations

import gzip
import hashlib
import json
import re
from collections import Counter
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any, Iterable
from xml.etree import ElementTree

from .dictionary_audit import _LITERAL_SENSE, _POINTER_ONLY, _SYNONYM_POINTER
from .dictionary_keys import code_unit_key
from .manifest import SourceRegister, sha256_file
from .wiktextract import (
    EXPRESSION_POS, IDIOM_CATEGORY, MAX_SOUNDS, PHRASAL_VERB_CATEGORY, SOURCE_ID, Categories, ExtractionReport, PortugueseEvidence,
    PORTUGUESE_USED_IN_PORTUGAL, RecordDraft, extract_record, read_records, spelling_twins,
)

SELECTION_FORMAT = "linguas-de-gato-dictionary-selection"
SELECTION_VERSION = 2
INVENTORY_VERSION = 1
FREQUENCY_SOURCE = "google-books-top-wordlists"
WORDNET_SOURCE = "oewn-2025"
SIGNAL_SOURCES = (SOURCE_ID, FREQUENCY_SOURCE, WORDNET_SOURCE)
PHRASEBOOK_CATEGORY = "English phrasebook"

OPEN_CLASSES = ("noun", "verb", "adjective", "adverb")
_OLD = frozenset({"obsolete", "archaic"})
_WEAK = _OLD | {"rare", "dated", "historical", "dialectal", "nonce-word", "nonstandard", "uncommon", "misspelling", "pronunciation-spelling"}
_OFFENSIVE = frozenset({"vulgar", "offensive", "slur", "derogatory", "ethnic"})
GENERAL_RANK = 5_000
UNRANKED = 10**9


class SelectionError(ValueError):
    pass


# --- Inventory ------------------------------------------------------------------------------------------


@dataclass
class Row:
    """What one English record offers, after the build's own rules."""

    lemma: str
    pos: str
    raw_pos: str
    senses: int
    old: int  # senses labelled obsolete or archaic
    weak: int  # those, and rare, dated, dialectal, historical or nonstandard ones
    empty: int  # literal senses and "See X."
    synonym: int  # "Synonym of X."
    offensive: bool  # every sense
    form_of: bool  # the record also has an inflected-form sense
    languages: int  # languages with a translation
    examples: int
    translations: list[list[str]]  # [text, variety], as a build would publish them
    variants: list[str]
    spelling_of: list[str]  # standard spelling pointers
    phrasal: bool
    idiom: bool
    expression: bool
    phrasebook: bool
    sounds: list[str]  # at most MAX_SOUNDS, as the build keeps them


def _row(record: dict[str, Any], draft: RecordDraft, report: ExtractionReport) -> Row | None:
    pointers = sorted({pointer.target for pointer in draft.spelling_of if pointer.standard})
    if not draft.senses and not pointers:
        return None
    tags = [set(sense.source_tags) for sense in draft.senses]
    definitions = [sense.definition.strip() for sense in draft.senses]
    translations = [item for sense in draft.senses for item in sense.translations] + draft.unassigned
    return Row(
        lemma=draft.word, pos=draft.part_of_speech, raw_pos=draft.raw_pos, senses=len(draft.senses),
        old=sum(bool(item & _OLD) for item in tags), weak=sum(bool(item & _WEAK) for item in tags),
        empty=sum(bool(_LITERAL_SENSE.match(text) or _POINTER_ONLY.match(text)) for text in definitions),
        synonym=sum(bool(_SYNONYM_POINTER.match(text)) for text in definitions),
        offensive=bool(tags) and all(item & _OFFENSIVE for item in tags),
        form_of=report.counts["senses excluded: form-of"] > 0,
        languages=len(draft.languages), examples=sum(len(sense.examples) for sense in draft.senses),
        translations=[[item.text, item.variety] for item in translations],
        variants=[variant[0] for variant in draft.variants], spelling_of=pointers,
        phrasal=draft.part_of_speech == "verb" and PHRASAL_VERB_CATEGORY in draft.categories, idiom=IDIOM_CATEGORY in draft.categories,
        expression=draft.raw_pos in EXPRESSION_POS, phrasebook=PHRASEBOOK_CATEGORY in draft.categories,
        sounds=[f"{ipa} {region or ''}" for ipa, region in draft.sounds[:MAX_SOUNDS]] if draft.senses else [],
    )


def _inventory_header(input_sha256: str, categories: Categories) -> str:
    """The cache is valid for one input, one set of categories and the rules as they are: the rule modules are hashed too."""
    rules = hashlib.sha256()
    for name in ("wiktextract.py", "dictionary_expansion.py", "dictionary_audit.py"):
        rules.update((Path(__file__).parent / name).read_bytes().replace(b"\r\n", b"\n"))
    rules.update(json.dumps(sorted([*key, value] for key, value in categories.items()), ensure_ascii=False).encode("utf-8"))
    return f"# expansion inventory {INVENTORY_VERSION}, input sha256 {input_sha256}, rules {rules.hexdigest()}"


def read_inventory(path: Path, categories: Categories, cache: Path, input_sha256: str | None = None) -> list[Row]:
    header = _inventory_header(input_sha256 or sha256_file(path), categories)
    if cache.is_file():
        with gzip.open(cache, "rt", encoding="utf-8") as handle:
            if handle.readline().rstrip("\n") == header:
                return [Row(*json.loads(line)) for line in handle]
    evidence = PortugueseEvidence()
    rows = []
    for record in read_records(path, Counter(), None, evidence):
        report = ExtractionReport()
        draft = extract_record(record, report, categories)
        row = _row(record, draft, report) if draft else None
        if row:
            rows.append(row)
    # The build leaves out what is used in Brazil alone, and that is known only once the whole file is read.
    for row in rows:
        row.translations = [
            item for item in row.translations
            if item[1] != "unmarked" or item[0] in PORTUGUESE_USED_IN_PORTUGAL or evidence.brazilian_only(item[0], row.raw_pos) is None
        ]
    cache.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(cache, "wt", encoding="utf-8", newline="\n", compresslevel=3) as handle:
        handle.write(header + "\n")
        for row in rows:
            handle.write(json.dumps(list(asdict(row).values()), ensure_ascii=False) + "\n")
    return rows


@dataclass
class Candidate:
    """Every record of one lemma and part of speech, merged as the build merges them."""

    lemma: str
    pos: str
    senses: int = 0
    old: int = 0
    weak: int = 0
    empty: int = 0
    synonym: int = 0
    offensive: bool = True
    form_of: bool = False
    languages: int = 0
    examples: int = 0
    portuguese: int = 0
    variants: set[str] = field(default_factory=set)
    spelling_of: set[str] = field(default_factory=set)
    phrasal: bool = False
    idiom: bool = False
    expression: bool = False
    phrasebook: bool = False
    sounds: set[str] = field(default_factory=set)

    @property
    def key(self) -> tuple[str, str]:
        return self.lemma, self.pos


def merge_rows(rows: Iterable[Row]) -> dict[tuple[str, str], Candidate]:
    merged: dict[tuple[str, str], Candidate] = {}
    for row in rows:
        item = merged.setdefault((row.lemma, row.pos), Candidate(row.lemma, row.pos))
        for name in ("senses", "old", "weak", "empty", "synonym", "examples"):
            setattr(item, name, getattr(item, name) + getattr(row, name))
        item.offensive &= row.offensive or not row.senses
        for name in ("form_of", "phrasal", "idiom", "expression", "phrasebook"):
            setattr(item, name, getattr(item, name) or getattr(row, name))
        item.languages = max(item.languages, row.languages)
        item.portuguese += len(row.translations)
        item.variants.update(row.variants)
        item.spelling_of.update(row.spelling_of)
        item.sounds.update(row.sounds)
    return merged


# --- Signals --------------------------------------------------------------------------------------------


def _pinned(register: SourceRegister, source_id: str, prefix: str, raw_dir: Path) -> tuple[Path, dict[str, Any]]:
    item = next(item for item in register.sources[source_id]["files"] if item["name"].startswith(prefix))
    path = raw_dir / source_id / item["name"]
    if not path.is_file() or sha256_file(path) != item["sha256"]:
        raise SelectionError(f"{source_id}: {item['name']} is missing or is not the pinned file (run fetch --source {source_id}).")
    return path, {"source": source_id, "file": item["name"], "sha256": item["sha256"]}


def load_ranks(register: SourceRegister, raw_dir: Path) -> tuple[dict[str, int], dict[str, Any]]:
    """Lower-case word -> position in the Google Books list (printed books, 1950-2008)."""
    from .adapters import rank_list

    path, described = _pinned(register, FREQUENCY_SOURCE, "top_english_words_lower", raw_dir)
    return {form: entry.rank for form, entry in rank_list(FREQUENCY_SOURCE, path.read_text(encoding="utf-8").splitlines()).entries.items()}, described


def load_wordnet(register: SourceRegister, raw_dir: Path) -> tuple[set[tuple[str, str]], dict[str, Any]]:
    """(lemma, part of speech) pairs of Open English WordNet. Nothing else of it is read."""
    path, described = _pinned(register, WORDNET_SOURCE, "english-wordnet", raw_dir)
    parts = {"n": "noun", "v": "verb", "a": "adjective", "s": "adjective", "r": "adverb"}
    found = set()
    with gzip.open(path, "rb") as handle:
        for _, element in ElementTree.iterparse(handle):
            if element.tag == "Lemma":
                found.add((element.get("writtenForm"), parts[element.get("partOfSpeech")]))
            elif element.tag in ("LexicalEntry", "Synset"):
                element.clear()
    return found, described


# --- Rules ----------------------------------------------------------------------------------------------


def not_eligible(item: Candidate, rank: int | None, in_wordnet: bool) -> str | None:
    """Why an entry may not be added, or None. Quality is a condition, not a score: a high rank cannot buy it."""
    rank = rank or UNRANKED
    attested = item.portuguese > 0 and item.languages >= 20
    if not item.senses:
        return "no usable sense"
    if item.old >= item.senses:
        return "every sense obsolete or archaic"
    if item.weak >= item.senses and not attested:
        return "every sense rare, dated, dialectal or historical"
    if item.empty >= item.senses:
        return "only literal or pointer senses"
    if item.synonym >= item.senses and not item.portuguese and not (rank <= 10_000 and in_wordnet):
        return "only 'Synonym of X' senses"
    if item.offensive and rank > 20_000 and item.languages < 15:
        return "only offensive senses, not common"
    if item.pos in ("prefix", "suffix") and not attested:
        return "affix with little evidence"
    # Sentences of Wiktionary's phrasebook are translated widely by design ("I live in Melbourne": 72 languages).
    if item.phrasebook and not (item.portuguese and item.languages >= 100):
        return "phrasebook"
    if not re.search(r"[a-zA-Z]{2}", item.lemma) and item.lemma not in ("a", "I"):
        return "symbol or letter"
    if item.lemma[:1].isupper() and item.lemma != "I" and not attested:
        return "capitalised, little evidence"
    if item.form_of and not (item.portuguese and (in_wordnet or item.languages >= 20)):
        return "inflected form without its own translation"
    if item.pos in OPEN_CLASSES and " " not in item.lemma and not in_wordnet and item.languages < 5:
        return "no evidence for this part of speech"
    if len(item.sounds) > MAX_SOUNDS:
        return "too many pronunciations for the contract"
    return None


def evidence_factor(languages: int, best: int) -> float:
    """How much a general word's rank is worth, by how widely Wiktionary's editors translated this part of speech. The
    list ranks spellings, so "blood" gives its rank to the noun and to the verb. `best` is the lemma's best attested part of
    speech: one far below it is a secondary use, unless 50 languages attest it by itself ("iron", the verb)."""
    attested = 1.0 if languages >= 20 else 1.5 if languages >= 10 else 2.5
    if languages >= 50:
        return 1.0
    share = languages / best if best else 1.0
    return max(attested, 8.0 if share < 0.1 else 4.0 if share < 0.2 else 2.0 if share < 0.3 else 1.0)


STRATA = {
    "published": "The active entries of the id registry that pass the rules, or that a written decision keeps.",
    "function-words": "Prepositions, conjunctions, pronouns, determiners, articles, numerals and particles: with Portuguese or rank 1-5,000, and rank 1-20,000 or 10 languages. One with no translation at all needs 3 examples, or no other part of speech that has translations. Numerals of one unhyphenated word. By rank.",
    "phrasal-verbs": "In 'English phrasal verbs', made of words ranked 1-20,000, with Portuguese, or with an example and 3 languages or WordNet. Portuguese first, then languages.",
    "expressions": "Idioms, phrases and other expressions of several words ranked 1-20,000, not nouns, adjectives, numerals or phrasal verbs, with Portuguese and 5 languages. By languages.",
    "advanced": "Octanove C1/C2, exact lemma and part of speech with Portuguese. Prefer new headwords.",
    "compounds": "Multiword nouns and adjectives with Portuguese, at least five languages and common components.",
    "capitalised": "Capitalised entries with Portuguese and at least twenty languages.",
    "without-portuguese": "Common words with WordNet support and an example, no Portuguese in any part of speech.",
    "general": "One lower-case word, within the configured rank range, with Portuguese. By rank times evidence_factor: 1 with 20 languages, 1.5 with 10, 2.5 below; 2, 4 or 8 when the lemma's best attested part of speech has over 3, 5 or 10 times more languages (not from 50 languages up).",
    "spelling": "A standard spelling with no sense of its own whose entry is chosen, if it is in the frequency list, has the same letters as its entry ('health-care') or is its UK or US spelling. Not an entry: the build makes it a variant.",
}


def select_expansion(
    candidates: dict[tuple[str, str], Candidate], ranks: dict[str, int], wordnet: set[tuple[str, str]], published: set[tuple[str, str]], config: dict[str, Any],
    decisions: dict[tuple[str, str], dict[str, str]] | None = None,
    advanced: set[tuple[str, str]] | None = None,
) -> dict[str, Any]:
    """The selection document, without its inputs. `decisions`: what was decided, one by one, about published entries
    (content/dictionary-published-review.json). One that the rules refuse stays only with a written reason: the pilot was
    chosen partly with an internal source, and an id alone does not justify an entry."""
    decisions = decisions or {}
    items: dict[tuple[str, str], dict[str, Any]] = {}
    skipped: dict[tuple[str, str], str] = {}
    strata: list[dict[str, Any]] = []

    def rank_of(lemma: str) -> int:
        return ranks.get(lemma.lower(), UNRANKED) if " " not in lemma else UNRANKED

    def hardest_word(lemma: str) -> int:
        return max((ranks.get(re.sub(r"[^\w'-]", "", word).lower(), UNRANKED) for word in lemma.split()), default=UNRANKED)

    def reason(item: Candidate) -> str | None:
        rank = rank_of(item.lemma)
        return not_eligible(item, None if rank == UNRANKED else rank, item.key in wordnet)

    reasons = {key: reason(item) for key, item in candidates.items()}
    retired = {key for key in published if decisions.get(key, {}).get("decision") == "retire"}
    left_out = {(item["lemma"], item["partOfSpeech"]) for item in config.get("leaveOut", [])}
    undecided = sorted(key for key in published if reasons.get(key) and key not in decisions)
    if undecided:
        raise SelectionError(f"{len(undecided)} published entries fail the rules and have no decision: {', '.join(f'{lemma} ({pos})' for lemma, pos in undecided[:10])}.")
    unknown = sorted((left_out - set(candidates)) | (set(decisions) - published))
    if unknown:
        raise SelectionError(f"Decisions about entries that are not there: {unknown[:5]}.")
    allowed = {key: item for key, item in candidates.items() if reasons[key] is None and key not in retired | left_out}

    def main_spelling(item: Candidate) -> tuple[str, str] | None:
        """The entry that already lists this word as one of its spellings: publishing both would split one word in two."""
        for name in sorted(item.spelling_of | {name for name in item.variants if spelling_twins(name, item.lemma)}, key=code_unit_key):
            other = candidates.get((name, item.pos))
            if other is None or item.lemma not in other.variants:
                continue
            # "story" is better attested than "storey", which only one of its etymologies spells: it keeps its own entry.
            if other.languages < item.languages and not spelling_twins(name, item.lemma):
                continue
            if other.key in items or (name in item.spelling_of and other.key in allowed):
                return other.key
        return None

    def add(key: tuple[str, str], stratum: str, **extra: Any) -> None:
        item = candidates[key]
        rank = rank_of(key[0])
        items[key] = {
            "lemma": key[0], "partOfSpeech": key[1], "stratum": stratum, **extra,
            "evidence": {"rank": None if rank == UNRANKED else rank, "languages": item.languages, "wordnet": key in wordnet, "portuguese": item.portuguese > 0},
        }

    def fill(stratum: str, pool: list[Candidate], quota: int | None) -> None:
        taken = 0
        for item in pool:
            if quota is not None and taken >= quota:
                break
            if item.key in items:
                continue
            main = main_spelling(item)
            if main is not None:
                skipped[item.key] = f"spelling of {main[0]}"
                if main in items:
                    continue
            key = main or item.key
            add(key, stratum)
            taken += 1
        strata.append({"id": stratum, "description": STRATA[stratum], "quota": quota, "candidates": len(pool), "chosen": taken})

    missing = sorted(published - set(candidates))
    if missing:
        raise SelectionError(f"Published entries with no usable sense in the input: {missing[:5]}.")
    for key in published - retired:
        add(key, "published", **({"keptBecause": decisions[key]["reason"]} if reasons[key] else {}))
    failing = Counter(reasons[key] for key in published - retired if reasons[key])
    strata.append({
        "id": "published", "description": STRATA["published"], "quota": None, "candidates": len(published), "chosen": len(published - retired),
        "wouldPassTheRules": len(published - retired) - sum(failing.values()), "keptDespite": dict(sorted(failing.items())),
    })

    absent = []
    for name, closed in config["closedLists"].items():
        chosen = 0
        for lemma in closed["items"]:
            for pos in closed["partsOfSpeech"]:
                key = (lemma, pos)
                if pos == "adjective" and lemma in closed.get("onlyNoun", []):
                    continue
                if key not in candidates or not candidates[key].senses:
                    absent.append(f"{lemma} ({pos})")
                    continue
                extra = {"category": closed["category"]} if closed["category"] and pos == "noun" else {}
                if key in items:
                    items[key].update(extra)
                else:
                    add(key, name, **extra)
                    chosen += 1
        strata.append({"id": name, "description": closed["criterion"], "quota": None, "candidates": len(closed["items"]) * len(closed["partsOfSpeech"]), "chosen": chosen})
    chosen = 0
    for lemma, value in config["contractions"]["items"].items():
        # "I'm" has a record of its own kind; "don't" is a verb, and its "contraction" record is an archaic "done it".
        key = next(((lemma, pos) for pos in ("abbreviation", "verb") if (lemma, pos) in candidates and candidates[lemma, pos].senses), None)
        if key is None:
            absent.append(f"{lemma} (contraction)")
            continue
        extra = {"category": "contraction", "expansions": value["expansions"], "links": value["links"]}
        if key in items:
            items[key].update(extra)
        else:
            add(key, "contractions", **extra)
            chosen += 1
    if config["contractions"]["items"]:
        strata.append({"id": "contractions", "description": config["contractions"]["criterion"], "quota": None, "candidates": len(config["contractions"]["items"]), "chosen": chosen})
    if absent:
        raise SelectionError(f"Items of the closed lists with no usable sense in the input: {', '.join(absent)}.")

    def by_rank(item: Candidate) -> tuple[Any, ...]:
        return rank_of(item.lemma), -item.languages, code_unit_key(item.lemma), item.pos

    def by_languages(item: Candidate) -> tuple[Any, ...]:
        return -item.languages, hardest_word(item.lemma), code_unit_key(item.lemma), item.pos

    best: dict[str, int] = {}
    for item in candidates.values():
        best[item.lemma] = max(best.get(item.lemma, 0), item.languages)

    def function_word(item: Candidate) -> bool:
        if item.pos in other or not (item.portuguese or rank_of(item.lemma) <= GENERAL_RANK) or not (rank_of(item.lemma) <= 20_000 or item.languages >= 10):
            return False
        if item.pos == "numeral" and not item.lemma.isalpha():
            return False
        # "belong" is a preposition only in a dialect; "as" (conjunction) has no translation table, but 23 examples.
        return item.languages > 0 or (item.pos != "particle" and (item.examples >= 3 or not best[item.lemma]))

    def in_use(spelling: str, target: str) -> bool:
        return rank_of(spelling) != UNRANKED or spelling_twins(spelling, target) or (re.sub(r"[ -]", "", spelling) == re.sub(r"[ -]", "", target) and re.search(r"[ -]", spelling) is not None)

    everyone = list(allowed.values())
    other = (*OPEN_CLASSES, "phrase", "interjection", "prefix", "suffix", "abbreviation")
    quotas = config["quotas"]
    fill("function-words", sorted(filter(function_word, everyone), key=by_rank), quotas["function-words"])
    fill("phrasal-verbs", sorted((item for item in everyone if item.phrasal and hardest_word(item.lemma) <= 20_000
                                  and (item.portuguese or (item.examples and (item.languages >= 3 or item.key in wordnet)))),
                                 key=lambda item: (not item.portuguese, *by_languages(item))), quotas["phrasal-verbs"])
    fill("expressions", sorted((item for item in everyone if " " in item.lemma and not item.phrasal and item.pos not in ("noun", "adjective", "numeral")
                                and item.portuguese and item.languages >= 5 and hardest_word(item.lemma) <= 20_000), key=by_languages), quotas["expressions"])
    priority = config.get("priority", [])
    if priority:
        before = len(items)
        for lemma, pos in priority:
            key = lemma, pos
            if key in items:
                continue
            if key not in allowed or main_spelling(allowed[key]) is not None:
                raise SelectionError(f"Priority entry {lemma} ({pos}) does not qualify.")
            add(key, "priority")
        strata.append({"id": "priority", "description": "Explicit study targets that pass the eligibility rules.",
                       "quota": len(priority), "candidates": len(priority), "chosen": len(items) - before})
    if quotas.get("advanced"):
        if not advanced:
            raise SelectionError("Advanced selection requires the pinned Octanove source.")
        represented = {lemma for lemma, pos in items if (lemma, pos) in advanced}
        preferred = {}
        eligible = (item for item in everyone if item.key in advanced and item.portuguese)
        for item in sorted(eligible, key=by_languages):
            if item.lemma not in represented and main_spelling(item) is None:
                preferred.setdefault(item.lemma, item)
        fill("advanced", list(preferred.values()), quotas["advanced"])
    if quotas.get("compounds"):
        fill("compounds", sorted((item for item in everyone if " " in item.lemma and item.pos in ("noun", "adjective")
                                  and item.portuguese and item.languages >= 5 and hardest_word(item.lemma) <= 20_000),
                                 key=by_languages), quotas["compounds"])
    if quotas.get("capitalised"):
        fill("capitalised", sorted((item for item in everyone if item.lemma[:1].isupper() and item.portuguese
                                    and item.languages >= 20), key=by_languages), quotas["capitalised"])
    max_rank = config.get("generalMaxRank", GENERAL_RANK)
    general = [item for item in everyone if " " not in item.lemma and item.lemma.islower() and rank_of(item.lemma) <= max_rank]
    if quotas.get("without-portuguese"):
        translated = {item.lemma for item in candidates.values() if item.portuguese}
        fill("without-portuguese", sorted((item for item in general if item.lemma not in translated and item.key in wordnet
                                          and item.examples and item.pos in OPEN_CLASSES), key=by_rank), quotas["without-portuguese"])
    # Preserve the priority of the first 5,000 even for lightly attested parts of speech.
    fill("general", sorted((item for item in general if item.portuguese),
                           key=lambda item: (rank_of(item.lemma) > GENERAL_RANK, rank_of(item.lemma) * evidence_factor(item.languages, best[item.lemma]), *by_rank(item))),
         max(0, config["target"] - len(items)))
    if "generalMaxRank" in config and len(items) != config["target"]:
        raise SelectionError(f"Expected {config['target']} entries, selected {len(items)}.")

    entries = len(items)
    spellings = sorted((key for key, item in candidates.items() if not item.senses and any((name, key[1]) in items and in_use(key[0], name) for name in item.spelling_of)), key=lambda key: (code_unit_key(key[0]), key[1]))
    for lemma, pos in spellings:
        items[lemma, pos] = {"lemma": lemma, "partOfSpeech": pos, "stratum": "spelling", "spellingOf": sorted((name for name in candidates[lemma, pos].spelling_of if (name, pos) in items), key=code_unit_key)}
    strata.append({"id": "spelling", "description": STRATA["spelling"], "quota": None, "candidates": len(spellings), "chosen": len(spellings)})
    held = sorted((key for key in candidates if reasons[key] == "too many pronunciations for the contract" and key not in items and rank_of(key[0]) <= GENERAL_RANK), key=lambda key: (code_unit_key(key[0]), key[1]))
    order = lambda item: (code_unit_key(item["lemma"]), item["partOfSpeech"])  # noqa: E731
    return {
        "format": SELECTION_FORMAT,
        "formatVersion": SELECTION_VERSION,
        "id": config["id"],
        "description": "The entries of the Dictionary: published ones first, then closed lists, then strata in order (docs/DICTIONARY.md §19).",
        "target": config["target"],
        "strata": strata,
        "counts": {"entries": entries, "spellings": len(spellings), "byStratum": dict(sorted(Counter(item["stratum"] for item in items.values()).items()))},
        "rejected": dict(sorted(Counter(value for value in reasons.values() if value).items())),
        "retired": [{"lemma": lemma, "partOfSpeech": pos, "reason": decisions[lemma, pos]["reason"]} for lemma, pos in sorted(retired, key=lambda key: (code_unit_key(key[0]), key[1]))],
        "leftOut": sorted(config.get("leaveOut", []), key=lambda item: (code_unit_key(item["lemma"]), item["partOfSpeech"])),
        "held": [{"lemma": lemma, "partOfSpeech": pos, "pronunciations": len(candidates[lemma, pos].sounds)} for lemma, pos in held],
        "skipped": [{"lemma": lemma, "partOfSpeech": pos, "reason": skipped[lemma, pos]} for lemma, pos in sorted(skipped, key=lambda key: (code_unit_key(key[0]), key[1]))],
        "entries": sorted(items.values(), key=order),
    }


# --- The command ----------------------------------------------------------------------------------------


def config_categories(config: dict[str, Any]) -> Categories:
    """Every category the inventory must look for; a contraction may be a verb or a record of its own kind."""
    found = {(lemma, "noun"): closed["category"] for closed in config["closedLists"].values() if closed["category"] for lemma in closed["items"]}
    for lemma in config["contractions"]["items"]:
        found[lemma, "abbreviation"] = found[lemma, "verb"] = "contraction"
    return found


def selection_sources(path: Path) -> list[str]:
    """Every source a JSON selection file says it was made with (both format versions)."""
    if path.suffix != ".json":
        return []
    found: set[str] = set()

    def walk(value: Any) -> None:
        if isinstance(value, dict):
            if isinstance(value.get("source"), str):
                found.add(value["source"])
            for item in value.values():
                walk(item)
        elif isinstance(value, list):
            for item in value:
                walk(item)

    walk(json.loads(path.read_text(encoding="utf-8")).get("inputs"))
    return sorted(found)


def selection_links(path: Path) -> dict[tuple[str, str], list[tuple[str, str]]]:
    if path.suffix != ".json":
        return {}
    return {(item["lemma"], item["partOfSpeech"]): [tuple(link) for link in item["links"]] for item in json.loads(path.read_text(encoding="utf-8"))["entries"] if item.get("links")}


def load_decisions(path: Path) -> dict[tuple[str, str], dict[str, str]]:
    return {(item["lemma"], item["partOfSpeech"]): {"decision": item["decision"], "reason": item["reason"]} for item in json.loads(path.read_text(encoding="utf-8"))["entries"]}


def run_expansion(input_path: Path, registry_path: Path, config_path: Path, cache: Path, register: SourceRegister, raw_dir: Path, decisions_path: Path | None = None) -> dict[str, Any]:
    for source in SIGNAL_SOURCES:
        if register.sources[source]["status"] != "approved":
            raise SelectionError(f"'{source}' is {register.sources[source]['status']}: it cannot decide what is published.")
    config = json.loads(config_path.read_text(encoding="utf-8"))
    extra_inputs = []
    advanced = None
    base_meta = {}
    if "base" in config:
        if config["base"] != "dictionary-phase-1.json":
            raise SelectionError("Only the phase 1 closed lists are supported.")
        base_path = config_path.with_name(config["base"])
        config = {**json.loads(base_path.read_text(encoding="utf-8")), **config}
        base_meta = {"base": {"file": base_path.name, "sha256": hashlib.sha256(base_path.read_bytes().replace(b"\r\n", b"\n")).hexdigest()}}
    if config["quotas"].get("advanced"):
        from .dictionary_cefr import OCTANOVE, load_cefr_sources
        if register.sources[OCTANOVE.id]["status"] != "approved":
            raise SelectionError("Octanove is not approved for public selection.")
        _, levels, _ = load_cefr_sources(register, raw_dir, octanove_only=True)
        advanced = {(row.headword, row.pos) for row in levels}
        extra_inputs.append({"source": OCTANOVE.id, "file": OCTANOVE.file, "sha256": sha256_file(raw_dir / OCTANOVE.id / OCTANOVE.file)})
    input_sha256 = sha256_file(input_path)
    ranks, frequency = load_ranks(register, raw_dir)
    wordnet, lexicon = load_wordnet(register, raw_dir)
    registry = json.loads(registry_path.read_text(encoding="utf-8"))
    published = {(item["lemma"], item["partOfSpeech"]) for item in registry["entries"] if item["status"] == "active"}
    decisions = load_decisions(decisions_path) if decisions_path else {}
    if base_meta:
        # Only carry over decisions for still-active ids. Closed lists were explicitly
        # curated and already have their own inclusion criteria in the base config.
        decisions = {key: value for key, value in decisions.items() if key in published}
        closed = config_categories(config)
        # Extraction categories mark only proper nouns. Retention also covers other
        # explicitly listed forms such as nationality adjectives and weekdays.
        for name, group in config["closedLists"].items():
            for lemma in group["items"]:
                for pos in group["partsOfSpeech"]:
                    if pos != "adjective" or lemma not in group.get("onlyNoun", []):
                        closed.setdefault((lemma, pos), name)
        for key in published.intersection(closed):
            decisions.setdefault(key, {"decision": "keep", "reason": f"Published closed list: {closed[key]}"})
    candidates = merge_rows(read_inventory(input_path, config_categories(config), cache, input_sha256))
    document = select_expansion(candidates, ranks, wordnet, published, config, decisions, advanced)
    entries = document.pop("entries")
    return {
        **document,
        "inputs": [{"source": SOURCE_ID, "file": input_path.name, "sha256": input_sha256}, frequency, lexicon, *extra_inputs],
        "attribution": {source: register.sources[source]["attribution"] for source in (FREQUENCY_SOURCE, WORDNET_SOURCE, *(item["source"] for item in extra_inputs))},
        "registry": {"lastVersion": registry["lastVersion"], "entries": len(published), "sha256": sha256_file(registry_path)},
        "config": {**base_meta, "file": config_path.name, "sha256": hashlib.sha256(config_path.read_bytes().replace(b"\r\n", b"\n")).hexdigest()},
        "entries": entries,
    }
