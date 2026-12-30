"""build-dictionary: Wiktextract JSONL -> the Dictionary files of docs/DICTIONARY.md.

    python -m vocabulary_data build-dictionary --input tests/fixtures/dictionary/wiktextract-sample.jsonl --version 0.1.0 --out sample-1
        -> output/dictionary/sample-1/
             content/dictionary/manifest.json, LICENSE.txt, en-pt/0.1.0/{search-en,search-pt}.json, entries/NNN.json
             ids.json            the updated id registry (kept with the pipeline, never shipped)
             build-report.json   counts, id changes and every exclusion; build-report.md summarises it

The output is deterministic: the same input, registry, version and options give
the same bytes. It is validated against the rules of
packages/shared/src/contracts/dictionary.ts before anything is written; the
TypeScript test dictionary-build.test.ts checks the committed fixture build
with the Zod contracts themselves.

The source register decides whether a build may be published. A release build
needs wiktionary-kaikki `approved` with the input being its pinned file, and
every CEFR source `approved`. Any other input (a fixture, a newer dump), or a
CEFR source approved for internal use only (CEFR-J, whose terms do not address
redistribution), gives a development build: written under output/ only, and
marked so in its report and LICENSE.txt. So does a selection made with a source
that is not `approved`, even when none of its data is in the files: what is
published must be reproducible from sources that may be redistributed.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from .dictionary_cefr import CefrRow, CefrSourceSpec, build_layer
from .dictionary_ids import IdAssignment, RegistryError, assign_ids, parse_version
from .dictionary_keys import code_unit_key, search_key, slug
from .manifest import SourceRegister, sha256_bytes, sha256_file
from .wiktextract import SOURCE_ID, Categories, EntryDraft, ExtractionReport, Translation, extract_entries

DICTIONARY_FORMAT = "linguas-de-gato-dictionary"
ENTRIES_FORMAT = "linguas-de-gato-dictionary-entries"
SEARCH_FORMAT = "linguas-de-gato-dictionary-search"
REPORT_FORMAT = "linguas-de-gato-dictionary-build-report"
CEFR_FORMAT = "linguas-de-gato-dictionary-cefr"
SCHEMA_VERSION = 1
DICTIONARY_ID = "en-pt"
TITLE = "English–Portuguese Dictionary"
LICENCE = {"id": "CC-BY-SA-4.0", "name": "Creative Commons Attribution-ShareAlike 4.0 International", "url": "https://creativecommons.org/licenses/by-sa/4.0/"}
CHANGES = (
    "English entries selected; proper nouns (except months, countries and languages), form-of senses and senses without a "
    "definition left out; current alternative spellings listed as variants; definitions, labels, forms, IPA, examples (no "
    "quotations), synonyms and antonyms reduced to the fields published; Portuguese translations freed of brackets or left "
    "out, classified by variety (Brazilian ones excluded), tied to a sense only when reliable, some corrected by hand from "
    "other Wiktionary pages; records of one word and part of speech merged; languages with a translation counted."
)
FREQUENCY_LICENCE = {"id": "CC-BY-3.0", "name": "Creative Commons Attribution 3.0 Unported", "url": "https://creativecommons.org/licenses/by/3.0/"}
FREQUENCY_CHANGES = (
    "Only a word's position in the lower-case list is used, as `frequency.rank` on the entries of that word. "
    "It counts words in printed books from 1950 to 2008, not spoken English, and does not tell "
    "parts of speech or meanings apart. Expressions, and capitalised words with a lower-case homograph, have no rank."
)
DEFAULT_SHARD_SIZE = 400

Frequency = tuple[dict[str, Any], dict[str, int]]
"""(the register's source, lower-case word -> rank)."""

PARTS_OF_SPEECH = (
    "noun", "verb", "adjective", "adverb", "preposition", "conjunction", "pronoun", "determiner", "interjection", "phrase",
    "numeral", "article", "particle", "prefix", "suffix", "abbreviation",
)
KINDS = ("word", "phrasal_verb", "idiom", "collocation", "expression")
REGIONS = ("UK", "US", "AU", "CA", "IE", "NZ", "ZA", "IN")
VARIETIES = ("pt-PT", "unmarked")
REGISTERS = ("formal", "neutral", "informal")
MATCH_ORDER = {"lemma": 0, "variant": 1, "form": 2}
RELATIONS = {"phrasal_verb": "phrasal_verb", "idiom": "idiom"}
LIMITS = {
    "shards": 500, "entriesPerShard": 1000, "senses": 60, "translations": 20, "examples": 8, "relatedWords": 30, "forms": 40,
    "variants": 10, "pronunciations": 24, "groups": 20, "related": 30, "labels": 12, "lemma": 120, "definition": 600,
    "example": 400, "translation": 120, "label": 40, "key": 160, "gloss": 300, "spellingNote": 200,
}
# Register text copied into each manifest source (the Zod contract has the same limits). Only a release build
# publishes the register's own `version` (a development build writes "unpinned input…"), so the register is tested
# against these limits too.
MANIFEST_SOURCE_TEXT = {"name": 160, "version": 120, "attribution": 600, "changes": 600}


class DictionaryBuildError(ValueError):
    pass


def sense_signature(sense) -> tuple[str, ...]:
    """The labels that tell two equal definitions apart in the id registry: labels, register and region."""
    return tuple(sorted({*sense.labels, *(value for value in (sense.register, sense.region) if value)}))


def _json(value: Any, pretty: bool = False) -> bytes:
    """Shipped data is compact; the manifest, registry and report are indented for review."""
    if pretty:
        return (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
    return (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


# --- Source register ------------------------------------------------------------------------------------


def distribution(source: dict[str, Any]) -> str:
    """`public` only for a source the register approves outright; `approved_internal` (CEFR-J) and a deferred
    source are `internal`: usable in a development build, never redistributed."""
    return "public" if source.get("status") == "approved" else "internal"


def refuse_public_development_build(out_dir: Path, release: bool) -> None:
    """A development build never goes into a folder named `public` (apps/client/public is served as is):
    its data includes sources not approved for redistribution, or an unpinned input."""
    if not release and any(part.lower() == "public" for part in out_dir.resolve().parts):
        raise DictionaryBuildError(f"{out_dir} is inside a public folder; a development build is not for publication. Write it under output/dictionary/.")


def source_status(register: SourceRegister, input_sha256: str) -> tuple[dict[str, Any], bool, str]:
    """(register source, release build?, note). Only an approved source whose pinned file is the
    input may give a release build; another input, or a deferred source with a recorded decision,
    gives a development build."""
    source = register.sources.get(SOURCE_ID)
    if source is None:
        raise DictionaryBuildError(f"Source '{SOURCE_ID}' is not in the register.")
    status = source["status"]
    if status == "approved":
        pinned = {item.get("sha256") for item in source.get("files", [])}
        if input_sha256 not in pinned:
            return source, False, f"Development build: the input (sha256 {input_sha256[:12]}) is not the file pinned for '{SOURCE_ID}' in the register. Not for publication."
        return source, True, "Release build: the input is the pinned source file."
    if status == "deferred" and source.get("decision"):
        return source, False, (
            f"Development build: '{SOURCE_ID}' is deferred in the register until its input file is pinned (version and sha256). "
            "Not for publication."
        )
    raise DictionaryBuildError(f"Source '{SOURCE_ID}' is {status}{'' if source.get('decision') else ' with no recorded decision'}; it cannot be used for the Dictionary.")


# --- Entries --------------------------------------------------------------------------------------------


def _translation_json(translation: Translation) -> dict[str, Any]:
    return {"text": translation.text, "variety": translation.variety, "labels": translation.labels, "provenance": {"source": SOURCE_ID, **({"ref": translation.ref} if translation.ref else {})}}


def _translation_list(translations: list[Translation], draft: EntryDraft, report: ExtractionReport) -> list[dict[str, Any]]:
    """Distinct translations (variety + lower-case text), at most LIMITS['translations']; the rest reported."""
    kept: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    for translation in translations:
        key = (translation.variety, translation.text.lower())
        reason = "duplicate" if key in seen else "limit" if len(kept) == LIMITS["translations"] else None
        if reason:
            report.exclude_translation(draft.lemma, draft.part_of_speech, translation.text, reason, translation.tags, translation.gloss)
            continue
        seen.add(key)
        kept.append(_translation_json(translation))
    return kept


def _ranks(drafts: list[EntryDraft], frequency: Frequency | None) -> list[dict[str, Any] | None]:
    """Each entry's frequency. The list is lower case, so "may" counts the verb: a capitalised lemma takes the rank only
    when no other entry is its lower-case homograph ("English" does, "May" does not)."""
    if frequency is None:
        return [None] * len(drafts)
    source, ranks = frequency
    lemmas = {draft.lemma for draft in drafts}
    found: list[dict[str, Any] | None] = []
    for draft in drafts:
        lower = draft.lemma.lower()
        rank = ranks.get(lower) if draft.lemma == lower or lower not in lemmas else None
        found.append({"rank": rank, "source": source["id"]} if rank is not None else None)
    return found


def _entry_json(draft: EntryDraft, entry_id: str, sense_ids: list[str], related: list[dict[str, str]], report: ExtractionReport, frequency: dict[str, Any] | None = None) -> dict[str, Any]:
    provenance = {"source": SOURCE_ID}
    if len(draft.forms) > LIMITS["forms"]:
        report.counts["forms not used: limit"] += len(draft.forms) - LIMITS["forms"]
    if len(draft.variants) > LIMITS["variants"]:
        report.counts["variants not used: limit"] += len(draft.variants) - LIMITS["variants"]
    senses = []
    for sense, sense_id in zip(draft.senses, sense_ids):
        senses.append(
            {
                "id": sense_id,
                "definition": sense.definition,
                "labels": sense.labels,
                "register": sense.register,
                "region": sense.region,
                "translations": _translation_list(sense.translations, draft, report),
                "examples": [{"text": text, "translation": None, "provenance": provenance} for text in sense.examples],
                "synonyms": sense.synonyms,
                "antonyms": sense.antonyms,
                "provenance": provenance,
            }
        )
    groups = []
    for position, (gloss, translations) in enumerate(draft.unassigned):
        if position >= LIMITS["groups"]:
            for translation in translations:
                report.exclude_translation(draft.lemma, draft.part_of_speech, translation.text, "limit", translation.tags, translation.gloss)
            continue
        groups.append({"gloss": gloss, "translations": _translation_list(translations, draft, report)})
    entry = {
        "id": entry_id,
        "lemma": draft.lemma,
        "partOfSpeech": draft.part_of_speech,
        "kind": draft.kind,
        "forms": [{"text": text, "labels": labels} for text, labels in draft.forms[: LIMITS["forms"]]],
        "variants": [{"text": text, "region": region, "labels": labels, "provenance": provenance} for text, region, labels in draft.variants[: LIMITS["variants"]]],
        "pronunciations": [
            {"ipa": ipa, "region": region, **({"labels": draft.sound_labels[ipa, region]} if (ipa, region) in draft.sound_labels else {}), "provenance": provenance}
            for ipa, region in draft.pronunciations
        ],
        "frequency": frequency,
        "senses": senses,
        "unassignedTranslations": groups,
        "related": related,
        "provenance": [{"source": SOURCE_ID, "ref": draft.page}],
    }
    # Optional (stage 8), written only when there is one, so entries without it keep their bytes.
    if draft.spelling is not None:
        entry["spelling"] = {"labels": list(draft.spelling.labels[: LIMITS["labels"]]), "note": draft.spelling.note}
    return entry


def _limit_senses(drafts: list[EntryDraft], report: ExtractionReport) -> None:
    for draft in drafts:
        for sense in draft.senses[LIMITS["senses"] :]:
            report.exclude_sense(draft.lemma, draft.part_of_speech, sense.definition, "limit")
            for translation in sense.translations:
                report.exclude_translation(draft.lemma, draft.part_of_speech, translation.text, "limit", translation.tags, translation.gloss)
        del draft.senses[LIMITS["senses"] :]


Links = dict[tuple[str, str], list[tuple[str, str]]]
"""(lemma, part of speech) -> the entries it points to ("I'm" -> "I", "be")."""


# A sense that only points elsewhere: "See have to.", "See other (determiner) below.". The definition stays as the
# source gives it (its id is published), and the entry links to the place it points to when that is an entry.
_POINTER_TARGET = re.compile(r"^see(?: also)? (?P<lemma>[^.:;()\u201c\u201d\"]+?)(?: \((?P<pos>[a-z ]+)\))?(?: (?:below|above))?\.?$", re.IGNORECASE)


def _pointer_targets(draft: EntryDraft, by_key: dict[tuple[str, str], str], by_lemma: dict[str, list[tuple[str, str]]]) -> list[str]:
    targets = []
    for sense in draft.senses:
        match = _POINTER_TARGET.match(sense.definition.strip())
        if not match:
            continue
        lemma, pos = match["lemma"].strip(), match["pos"]
        if pos:
            target = by_key.get((lemma, pos.strip()))
            targets += [target] if target else []
        else:
            targets += [target for target, _ in by_lemma.get(lemma, [])]
    return targets


def _related(drafts: list[EntryDraft], entry_ids: list[str], links: Links | None = None) -> list[list[dict[str, str]]]:
    """Derived words that are entries of this build (phrasal verbs, idioms, other derived terms), and the entries the
    selection links a contraction to."""
    by_key = {(draft.lemma, draft.part_of_speech): entry_id for draft, entry_id in zip(drafts, entry_ids)}
    by_lemma: dict[str, list[tuple[str, str]]] = {}
    for draft, entry_id in zip(drafts, entry_ids):
        by_lemma.setdefault(draft.lemma, []).append((entry_id, draft.kind))
    related = []
    for draft, entry_id in zip(drafts, entry_ids):
        targets = {target: RELATIONS.get(kind, "derived") for word in draft.derived for target, kind in by_lemma.get(word, []) if target != entry_id}
        for key in (links or {}).get((draft.lemma, draft.part_of_speech), []):
            if by_key.get(key, entry_id) != entry_id:
                targets.setdefault(by_key[key], "see_also")
        for target in _pointer_targets(draft, by_key, by_lemma):
            if target != entry_id:
                targets.setdefault(target, "see_also")
        related.append([{"entryId": target, "relation": targets[target]} for target in sorted(targets, key=code_unit_key)][: LIMITS["related"]])
    return related


# --- Indexes --------------------------------------------------------------------------------------------


def _english_keys(entries: list[dict[str, Any]]) -> list[list[Any]]:
    keys: dict[str, dict[int, str]] = {}

    def add(text: str, index: int, match: str) -> None:
        key = search_key(text)
        if not key or len(key) > LIMITS["key"]:
            return
        targets = keys.setdefault(key, {})
        if index not in targets or MATCH_ORDER[match] < MATCH_ORDER[targets[index]]:
            targets[index] = match

    for index, entry in enumerate(entries):
        add(entry["lemma"], index, "lemma")
        for variant in entry["variants"]:
            add(variant["text"], index, "variant")
        for form in entry["forms"]:
            add(form["text"], index, "form")
    return [[key, [[index, match] for index, match in sorted(keys[key].items())]] for key in sorted(keys, key=code_unit_key)]


def _portuguese_keys(entries: list[dict[str, Any]]) -> list[list[Any]]:
    """One target per key, entry, translation text and variety: [entry index, the senses it is tied to (empty:
    only in the entry's gloss groups), text, variety]. A translation the source repeats in several senses or
    gloss groups ("facto" five times under "fact") is one search result; the entry keeps every occurrence."""
    keys: dict[str, dict[tuple[int, str, str], set[str]]] = {}

    def add(index: int, sense_id: str | None, translation: dict[str, Any]) -> None:
        key = search_key(translation["text"])
        if key and len(key) <= LIMITS["key"]:
            senses = keys.setdefault(key, {}).setdefault((index, translation["text"], translation["variety"]), set())
            if sense_id:
                senses.add(sense_id)

    for index, entry in enumerate(entries):
        for sense in entry["senses"]:
            for translation in sense["translations"]:
                add(index, sense["id"], translation)
        for group in entry["unassignedTranslations"]:
            for translation in group["translations"]:
                add(index, None, translation)

    def order(item: tuple[tuple[int, str, str], set[str]]) -> tuple[int, bytes, int]:
        (index, text, variety), _ = item
        return index, code_unit_key(text), VARIETIES.index(variety)

    rows = []
    for key in sorted(keys, key=code_unit_key):
        targets = [[index, sorted(senses, key=lambda sense: int(sense[1:])), text, variety] for (index, text, variety), senses in sorted(keys[key].items(), key=order)]
        rows.append([key, targets])
    return rows


# --- Build ----------------------------------------------------------------------------------------------


@dataclass
class DictionaryBuild:
    files: dict[str, bytes]
    """Paths relative to the build folder -> bytes. content/dictionary/... is the shippable tree."""
    manifest: dict[str, Any]
    report: dict[str, Any]
    problems: list[str]


def build_dictionary(
    input_path: Path,
    version: str,
    register: SourceRegister,
    registry: dict[str, Any] | None = None,
    selection: set[tuple[str, str | None]] | None = None,
    shard_size: int = DEFAULT_SHARD_SIZE,
    cefr: tuple[list[tuple[CefrSourceSpec, dict[str, Any]]], list[CefrRow]] | None = None,
    frequency: Frequency | None = None,
    categories: Categories | None = None,
    links: Links | None = None,
    selection_sources: list[str] | None = None,
    development: bool = False,
    corrections: Any = None,
) -> DictionaryBuild:
    """`cefr`: the CEFR sources and rows from dictionary_cefr.load_cefr_sources; None builds no CEFR layer.
    `frequency`: ranks with their source, for a development build only. `categories`, `links` and `selection_sources` come from the
    selection file. `development`: never a release, whatever the sources. `corrections`: a dictionary_corrections.Corrections."""
    parse_version(version)
    # Checked again by assign_ids; here so a wrong version fails at once, not after a pass over the whole input.
    if registry is not None and parse_version(version) <= parse_version(registry["lastVersion"]):
        raise RegistryError(f"Version {version} must be newer than the registry's last version {registry['lastVersion']}.")
    if not 1 <= shard_size <= LIMITS["entriesPerShard"]:
        raise DictionaryBuildError(f"The shard size must be between 1 and {LIMITS['entriesPerShard']}.")
    input_sha256 = sha256_file(input_path)
    source, release, release_note = source_status(register, input_sha256)
    pinned = release
    unapproved = sorted({item for item in selection_sources or [] if register.sources.get(item, {}).get("status") != "approved"})
    if unapproved and release:
        release = False
        release_note = f"Development build: the selection was made with {', '.join(unapproved)}, not approved for redistribution. Not for publication."
    if development and release:
        release = False
        release_note = "Development build, as asked: the input is the pinned source file and every source is approved, but this build is for review. Not for publication."
    if cefr is not None:
        internal = [spec.id for spec, entry in cefr[0] if entry["status"] != "approved"]
        if internal and release:
            release = False
            release_note = (
                f"Development build: the CEFR layer uses {', '.join(internal)}, approved for internal use only "
                "(redistribution of its levels is not confirmed). Not for publication."
            )

    if release and frequency is not None:
        # CC BY 3.0 data inside a CC BY-SA 4.0 file: open until the owner settles it (docs/DICTIONARY.md §19.2).
        raise DictionaryBuildError("A release cannot hold frequency ranks; build without them, or a development build.")

    drafts, report = extract_entries(input_path, selection, categories, corrections)
    publishable = []
    for draft in drafts:
        if slug(draft.lemma):
            publishable.append(draft)
            continue
        for sense in draft.senses:
            for translation in sense.translations:
                report.exclude_translation(draft.lemma, draft.part_of_speech, translation.text, "entry-not-published", translation.tags, translation.gloss)
        for _, translations in draft.unassigned:
            for translation in translations:
                report.exclude_translation(draft.lemma, draft.part_of_speech, translation.text, "entry-not-published", translation.tags, translation.gloss)
        report.exclude_entry(draft.lemma, draft.part_of_speech, "no-slug")
    drafts = publishable
    if not drafts:
        raise DictionaryBuildError("No entry left to publish.")
    _limit_senses(drafts, report)

    ids: IdAssignment = assign_ids(registry, [(draft.lemma, draft.part_of_speech, [(sense.definition, sense_signature(sense)) for sense in draft.senses]) for draft in drafts], version)
    related = _related(drafts, ids.entry_ids, links)
    entries = [_entry_json(draft, *values, report, rank) for draft, *values, rank in zip(drafts, ids.entry_ids, ids.sense_ids, related, _ranks(drafts, frequency))]
    entries.sort(key=lambda entry: (code_unit_key(search_key(entry["lemma"])), code_unit_key(entry["lemma"]), code_unit_key(entry["id"])))

    shards = [entries[start : start + shard_size] for start in range(0, len(entries), shard_size)]
    if len(shards) > LIMITS["shards"]:
        raise DictionaryBuildError(f"{len(shards)} shards; the format allows {LIMITS['shards']}. Use a larger shard size.")
    folder = f"{DICTIONARY_ID}/{version}"
    content: dict[str, bytes] = {}
    index_entries = []
    breadth = {entry_id: draft.breadth for draft, entry_id in zip(drafts, ids.entry_ids)}
    for number, shard in enumerate(shards):
        content[f"{folder}/entries/{number:03d}.json"] = _json(
            {"format": ENTRIES_FORMAT, "schemaVersion": SCHEMA_VERSION, "dictionaryVersion": version, "shard": number, "entries": shard}
        )
        index_entries.extend([entry["id"], entry["lemma"], entry["partOfSpeech"], entry["kind"], number, breadth[entry["id"]]] for entry in shard)
    english_keys, portuguese_keys = _english_keys(entries), _portuguese_keys(entries)
    if not portuguese_keys:
        raise DictionaryBuildError("No Portuguese translation left to index.")
    header = {"format": SEARCH_FORMAT, "schemaVersion": SCHEMA_VERSION, "dictionaryVersion": version}
    content[f"{folder}/search-en.json"] = _json({**header, "direction": "en-pt", "entries": index_entries, "keys": english_keys})
    content[f"{folder}/search-pt.json"] = _json({**header, "direction": "pt-en", "entries": index_entries, "keys": portuguese_keys})

    cefr_layer = None
    if cefr is not None:
        cefr_layer = build_layer(entries, cefr[1])
        content[f"{folder}/cefr.json"] = _json({"format": CEFR_FORMAT, "schemaVersion": SCHEMA_VERSION, "dictionaryVersion": version, "entries": cefr_layer.entries})

    def described(path: str) -> dict[str, Any]:
        return {"path": path, "bytes": len(content[path]), "sha256": sha256_bytes(content[path])}

    manifest = {
        "format": DICTIONARY_FORMAT,
        "schemaVersion": SCHEMA_VERSION,
        "id": DICTIONARY_ID,
        "version": version,
        "release": release,
        "title": TITLE,
        "language": "en",
        "translationLanguage": "pt",
        "licence": LICENCE,
        "sources": [
            {
                "id": SOURCE_ID,
                "name": source["name"],
                "version": source["version"] if pinned else f"unpinned input, sha256 {input_sha256[:12]} (development build)",
                "url": source["url"],
                "layer": "lexicon",
                "distribution": distribution(source),
                "licence": LICENCE,
                "terms": None,
                "attribution": source["attribution"],
                "changes": CHANGES,
                "levels": [],
            },
            *(
                {
                    "id": entry["id"],
                    "name": entry["name"],
                    "version": entry["version"],
                    "url": entry["url"],
                    "layer": "lexicon",
                    "distribution": distribution(entry),
                    "licence": FREQUENCY_LICENCE,
                    "terms": None,
                    "attribution": entry["attribution"],
                    "changes": FREQUENCY_CHANGES,
                    "levels": [],
                }
                for entry in ([frequency[0]] if frequency is not None else [])
            ),
            *(
                {
                    "id": spec.id,
                    "name": entry["name"],
                    "version": spec.version,
                    "url": entry["url"],
                    "layer": "cefr",
                    "distribution": distribution(entry),
                    "licence": spec.licence,
                    "terms": spec.terms,
                    "attribution": entry["attribution"],
                    "changes": spec.changes,
                    "levels": list(spec.levels),
                }
                for spec, entry in (cefr[0] if cefr is not None else [])
            ),
        ],
        "files": {
            "searchEnglish": described(f"{folder}/search-en.json"),
            "searchPortuguese": described(f"{folder}/search-pt.json"),
            "entries": [described(f"{folder}/entries/{number:03d}.json") for number in range(len(shards))],
            # CEFR levels ship in their own file: their sources have their own terms.
            "cefr": described(f"{folder}/cefr.json") if cefr_layer is not None else None,
        },
        "counts": {"entries": len(entries), "senses": sum(len(entry["senses"]) for entry in entries)},
    }
    files = {f"content/dictionary/{path}": data for path, data in content.items()}
    files["content/dictionary/manifest.json"] = _json(manifest, pretty=True)
    files["content/dictionary/LICENSE.txt"] = _licence_text(manifest, release).encode("utf-8")
    files["ids.json"] = _json(ids.registry, pretty=True)
    build_report = _report(version, release, release_note, input_path, input_sha256, source, report, ids, entries, len(shards), english_keys, portuguese_keys, cefr, cefr_layer)
    files["build-report.json"] = _json(build_report, pretty=True)
    files["build-report.md"] = _report_markdown(build_report).encode("utf-8")
    problems = validate_content({path[len("content/dictionary/") :]: data for path, data in files.items() if path.startswith("content/dictionary/")})
    return DictionaryBuild(files, manifest, build_report, problems)


def _licence_text(manifest: dict[str, Any], release: bool) -> str:
    lines = [
        f"{manifest['title']} {manifest['version']}",
        "",
        f"The dictionary entries and search indexes in this folder are licensed under the {LICENCE['name']} licence ({LICENCE['id']}): {LICENCE['url']}",
        "",
        "Sources:",
    ]
    for source in manifest["sources"]:
        lines += [f"- {source['name']} ({source['version']}), {source['url']}", f"  {source['attribution']}", f"  Changes: {source['changes']}"]
        if source["layer"] == "lexicon" and source["licence"]["id"] != LICENCE["id"]:
            # CC BY 3.0 data keeps its own licence: the ranks can be taken from here under it.
            lines += [f"  Licence of this source's data: {source['licence']['name']} ({source['licence']['id']}), {source['licence']['url']}"]
        if source["layer"] == "cefr":
            lines += [f"  CEFR levels {', '.join(source['levels'])}, in cefr.json under {source['licence']['id']}" + (f": {source['terms']}" if source["terms"] else ".")]
    if manifest["files"]["cefr"] is not None:
        lines += ["", "cefr.json is not covered by the licence of the entries: each assessment follows the terms of its source, listed above."]
    if not release:
        lines += ["", "Development build: not for publication."]
    return "\n".join(lines) + "\n"


def _exclusion_order(item: dict[str, Any]) -> tuple[Any, ...]:
    text = item.get("translation") or item.get("variant") or item.get("example") or item.get("ipa") or item.get("definition") or item.get("target") or ""
    return (code_unit_key(item["term"]), item["partOfSpeech"] or "", item["sourcePartOfSpeech"], item["reason"], code_unit_key(text), code_unit_key(item.get("gloss") or ""))


def _report(version, release, release_note, input_path, input_sha256, source, report, ids, entries, shard_count, english_keys, portuguese_keys, cefr=None, cefr_layer=None) -> dict[str, Any]:
    counts = Counter(report.counts)
    counts["published: entries"] = len(entries)
    counts["published: shards"] = shard_count
    counts["published: English keys"] = len(english_keys)
    counts["published: Portuguese keys"] = len(portuguese_keys)
    for entry in entries:
        counts[f"published: entries of kind {entry['kind']}"] += 1
        counts["published: senses"] += len(entry["senses"])
        counts["published: forms"] += len(entry["forms"])
        counts["published: variants"] += len(entry["variants"])
        counts["published: pronunciations"] += len(entry["pronunciations"])
        for sense in entry["senses"]:
            counts["published: examples"] += len(sense["examples"])
            for translation in sense["translations"]:
                counts[f"published: translations on a sense, {translation['variety']}"] += 1
        for group in entry["unassignedTranslations"]:
            for translation in group["translations"]:
                counts[f"published: translations not tied to a sense, {translation['variety']}"] += 1
    sections = {"entries": report.entries, "senses": report.senses, "translations": report.translations, "variants": report.variants, "examples": report.examples, "pronunciations": report.pronunciations}
    published = {(entry["lemma"], entry["partOfSpeech"]) for entry in entries}
    extra: dict[str, Any] = {
        "spellingRelations": sorted(report.spellings, key=lambda item: (code_unit_key(item["spelling"]), item["partOfSpeech"], code_unit_key(item["target"]))),
        # Labels taken off every sense because they describe the spelling (wiktextract.spelling_scope), kept here.
        "spellingScopes": sorted(report.spelling_scopes, key=lambda item: (code_unit_key(item["term"]), item["sourcePartOfSpeech"], item["labels"])),
    }
    if report.corrections:
        extra["corrections"] = {"applied": report.corrections}
    # An entry excluded here may still be published from records of another etymology? No: one entry per lemma and
    # part of speech, so an excluded (lemma, part of speech) is never also published. Checked, as a pipeline bug.
    clash = sorted({(item["term"], item["partOfSpeech"]) for item in report.entries} & published)
    if clash:
        raise DictionaryBuildError(f"Entries both published and excluded (a pipeline bug): {clash[:5]}")
    if cefr is not None and cefr_layer is not None:
        levels: Counter = Counter()
        for item in cefr_layer.entries:
            for assessment in item["assessments"]:
                levels[f"{assessment['source']} {assessment['level']}"] += 1
        extra["cefr"] = {
            "sources": [{"id": spec.id, "status": entry["status"]} for spec, entry in cefr[0]],
            "classifiedEntries": len(cefr_layer.entries),
            "unclassifiedEntries": len(entries) - len(cefr_layer.entries),
            "assessments": dict(sorted(levels.items())),
            "counts": dict(sorted(cefr_layer.counts.items())),
            "conflicts": cefr_layer.conflicts,
        }
    return {
        "format": REPORT_FORMAT,
        "dictionaryVersion": version,
        "release": release,
        "releaseNote": release_note,
        "input": {"file": input_path.name, "bytes": input_path.stat().st_size, "sha256": input_sha256},
        "source": {"id": SOURCE_ID, "status": source["status"]},
        "counts": dict(sorted(counts.items())),
        "otherLanguageTranslations": dict(sorted(report.other_languages.items())),
        "ids": ids.log,
        "exclusionCounts": {name: dict(sorted(Counter(item["reason"] for item in items).items())) for name, items in sections.items()},
        "exclusions": {name: sorted(items, key=_exclusion_order) for name, items in sections.items()},
        **extra,
    }


def _report_markdown(report: dict[str, Any]) -> str:
    lines = [
        f"# Dictionary build {report['dictionaryVersion']}",
        "",
        report["releaseNote"],
        "",
        f"Input: `{report['input']['file']}`, {report['input']['bytes']} bytes, sha256 `{report['input']['sha256']}`.",
        "",
        "## Counts",
        "",
        "| Count | Value |",
        "| --- | --- |",
        *[f"| {name} | {value} |" for name, value in report["counts"].items()],
        "",
        f"Translations into other languages, not used: {sum(report['otherLanguageTranslations'].values())}.",
        "",
        "## Ids",
        "",
        f"- New entries: {len(report['ids']['newEntries'])}; retired entries: {len(report['ids']['retiredEntries'])}.",
        f"- New senses: {report['ids']['newSenses']}; kept: {report['ids']['keptSenses']} (by similarity: {len(report['ids']['keptBySimilarity'])}; repeated definitions whose labels changed: {len(report['ids']['keptByOccurrence'])}); retired: {len(report['ids']['retiredSenses'])}.",
        *[f"- Warning: {warning}" for warning in report["ids"]["warnings"]],
        "",
    ]
    if "cefr" in report:
        cefr = report["cefr"]
        lines += [
            "## CEFR",
            "",
            "Sources: " + ", ".join(f"{item['id']} ({item['status']})" for item in cefr["sources"]) + ".",
            f"Classified entries: {cefr['classifiedEntries']}; unclassified: {cefr['unclassifiedEntries']}.",
            f"Assessments: {', '.join(f'{name}: {value}' for name, value in cefr['assessments'].items())}.",
            f"Entries with more than one level (all kept): {len(cefr['conflicts'])}.",
            *[f"- {item['entryId']}: {', '.join(item['assessments'])}" for item in cefr["conflicts"][:200]],
            "",
        ]
    relations = report["spellingRelations"]
    lines += [
        "## Spelling relations",
        "",
        "Senses that only say the word is a spelling of another (\"Commonwealth and Ireland standard spelling of color.\"). "
        "A standard one makes the word a variant of the other entry, which holds the definitions.",
        "",
        ", ".join(f"{outcome}: {count}" for outcome, count in sorted(Counter(item["outcome"] for item in relations).items())) or "None.",
    ]
    if relations:
        lines += ["", "| Spelling | Part of speech | Points to | Places | Outcome |", "| --- | --- | --- | --- | --- |"]
        lines += [f"| {item['spelling']} | {item['partOfSpeech']} | {item['target']} | {', '.join(item['labels'])} | {item['outcome']} |" for item in relations[:200]]
    lines += [
        "",
        "## Exclusions",
    ]
    limit = 200
    for section, items in report["exclusions"].items():
        lines += ["", f"### {section.capitalize()}", ""]
        counts = report["exclusionCounts"][section]
        lines.append(", ".join(f"{reason}: {count}" for reason, count in counts.items()) or "None.")
        if not items:
            continue
        lines += ["", "| Term | Part of speech (source) | Item | Reason | Tags | Gloss or reference |", "| --- | --- | --- | --- | --- | --- |"]
        for item in items[:limit]:
            text = item.get("translation") or item.get("variant") or item.get("example") or item.get("ipa") or item.get("definition") or (f"→ {item['target']}" if item.get("target") else "")
            pos = f"{item['partOfSpeech'] or '—'} ({item['sourcePartOfSpeech']})"
            note = item.get("evidence") or item.get("gloss") or item.get("reference") or ""
            lines.append(f"| {item['term']} | {pos} | {text} | {item['reason']} | {', '.join(item.get('tags', []))} | {note} |".replace("\n", " ").replace("\r", " "))
        if len(items) > limit:
            lines.append(f"\n{len(items) - limit} more in build-report.json.")
    return "\n".join(lines) + "\n"


def write_build(out_dir: Path, build: DictionaryBuild) -> None:
    if out_dir.exists() and any(out_dir.iterdir()):
        raise DictionaryBuildError(f"{out_dir.name} already contains files; choose a new folder.")
    for path, data in sorted(build.files.items()):
        target = out_dir / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)


# --- Validation: the rules of packages/shared/src/contracts/dictionary.ts ---------------------------------

_SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
_ENTRY_ID = re.compile(r"^en:[a-z0-9]+(?:-[a-z0-9]+)*:[a-z]+(?::(?:[2-9]|[1-9]\d+))?$")
_SENSE_ID = re.compile(r"^s[1-9]\d{0,3}$")
_SOURCE_ID = re.compile(r"^[a-z0-9][a-z0-9._-]*$")
_FORBIDDEN = re.compile(r"[()\[\]/;…]")
_IPA = re.compile(r"^/.+/$|^\[.+\]$")
_JS_SPACE = " \t\n\v\f\r\u0085                 　﻿"


def _text_ok(value: Any, maximum: int) -> bool:
    """Zod `text()`: a string that is not empty once trimmed and fits. We also require it already trimmed."""
    return isinstance(value, str) and 0 < len(value) <= maximum and value == value.strip(_JS_SPACE)


def _labels_problems(where: str, labels: Any) -> list[str]:
    if not isinstance(labels, list) or len(labels) > LIMITS["labels"] or not all(_text_ok(label, LIMITS["label"]) for label in labels):
        return [f"{where}: invalid labels."]
    return []


def _translation_problems(where: str, translation: Any, sources: set[str]) -> list[str]:
    if not isinstance(translation, dict) or set(translation) != {"text", "variety", "labels", "provenance"}:
        return [f"{where}: a translation has exactly text, variety, labels and provenance."]
    problems = _labels_problems(where, translation["labels"]) + _provenance_problems(where, translation["provenance"], sources)
    if not _text_ok(translation["text"], LIMITS["translation"]) or _FORBIDDEN.search(translation["text"]):
        problems.append(f"{where}: invalid translation text {translation['text']!r}.")
    if translation["variety"] not in VARIETIES:
        problems.append(f"{where}: variety {translation['variety']!r} is not pt-PT or unmarked.")
    return problems


def _translations_problems(where: str, translations: Any, sources: set[str], minimum: int = 0) -> list[str]:
    if not isinstance(translations, list) or not minimum <= len(translations) <= LIMITS["translations"]:
        return [f"{where}: between {minimum} and {LIMITS['translations']} translations."]
    problems: list[str] = []
    seen: set[str] = set()
    for translation in translations:
        problems += _translation_problems(where, translation, sources)
        if isinstance(translation, dict) and isinstance(translation.get("text"), str):
            key = f"{translation.get('variety')}:{translation['text'].lower()}"
            if key in seen:
                problems.append(f'{where}: duplicate translation "{translation["text"]}".')
            seen.add(key)
    return problems


def _provenance_problems(where: str, provenance: Any, sources: set[str]) -> list[str]:
    if not isinstance(provenance, dict) or not set(provenance) <= {"source", "ref"} or "source" not in provenance:
        return [f"{where}: invalid provenance."]
    problems = []
    if provenance["source"] not in sources:
        problems.append(f'{where}: "{provenance["source"]}" is not a lexicon source of the manifest.')
    if "ref" in provenance and not _text_ok(provenance["ref"], 200):
        problems.append(f"{where}: invalid provenance ref.")
    return problems


ENTRY_FIELDS = {"id", "lemma", "partOfSpeech", "kind", "forms", "variants", "pronunciations", "frequency", "senses", "unassignedTranslations", "related", "provenance"}
# Fields an entry has only when the source gives them (stage 8: `spelling`).
OPTIONAL_ENTRY_FIELDS = {"spelling"}
SENSE_FIELDS = {"id", "definition", "labels", "register", "region", "translations", "examples", "synonyms", "antonyms", "provenance"}


def validate_entry(entry: Any, sources: set[str]) -> list[str]:
    if not isinstance(entry, dict) or set(entry) - OPTIONAL_ENTRY_FIELDS != ENTRY_FIELDS:
        return [f"{entry.get('id') if isinstance(entry, dict) else '?'}: an entry has exactly the fields {sorted(ENTRY_FIELDS)}, and optionally {sorted(OPTIONAL_ENTRY_FIELDS)}."]
    where = entry["id"]
    problems: list[str] = []
    if not isinstance(where, str) or not _ENTRY_ID.match(where) or len(where) > 160:
        return [f"{where!r}: invalid entry id."]
    if "spelling" in entry:
        spelling = entry["spelling"]
        labels = spelling.get("labels") if isinstance(spelling, dict) else None
        if (
            not isinstance(spelling, dict) or set(spelling) != {"labels", "note"} or not isinstance(labels, list) or not 1 <= len(labels) <= LIMITS["labels"]
            or _labels_problems(where, labels) or len(set(labels)) != len(labels) or not (spelling["note"] is None or _text_ok(spelling["note"], LIMITS["spellingNote"]))
        ):
            problems.append(f"{where}: invalid spelling.")
    if entry["partOfSpeech"] not in PARTS_OF_SPEECH or where.split(":")[2] != entry["partOfSpeech"]:
        problems.append(f"{where}: the id does not end in its part of speech, or the part of speech is unknown.")
    if not _text_ok(entry["lemma"], LIMITS["lemma"]):
        problems.append(f"{where}: invalid lemma.")
    if entry["kind"] not in KINDS:
        problems.append(f"{where}: unknown kind {entry['kind']!r}.")
    if len(entry["forms"]) > LIMITS["forms"] or any(set(form) != {"text", "labels"} or not _text_ok(form["text"], LIMITS["lemma"]) or _labels_problems(where, form["labels"]) for form in entry["forms"]):
        problems.append(f"{where}: invalid forms.")
    for variant in entry["variants"]:
        labels = variant.get("labels")
        if (
            set(variant) != {"text", "region", "labels", "provenance"} or not _text_ok(variant["text"], LIMITS["lemma"]) or variant["region"] not in (*REGIONS, None)
            or not isinstance(labels, list) or len(labels) > LIMITS["labels"] or not all(_text_ok(label, LIMITS["label"]) for label in labels) or len(set(labels)) != len(labels)
        ):
            problems.append(f"{where}: invalid variant.")
        else:
            problems += _provenance_problems(f"{where} variant", variant["provenance"], sources)
    if len(entry["variants"]) > LIMITS["variants"] or len(entry["pronunciations"]) > LIMITS["pronunciations"]:
        problems.append(f"{where}: too many variants or pronunciations.")
    for item in entry["pronunciations"]:
        labels = item.get("labels", ["-"])  # left out when there is none
        if (
            set(item) - {"labels"} != {"ipa", "region", "provenance"} or not isinstance(labels, list) or not 1 <= len(labels) <= LIMITS["labels"]
            or not all(_text_ok(label, LIMITS["label"]) for label in labels) or len(set(labels)) != len(labels) or not _text_ok(item["ipa"], 120) or not _IPA.match(item["ipa"]) or item["region"] not in (*REGIONS, None)
        ):
            problems.append(f"{where}: invalid pronunciation {item.get('ipa')!r}.")
        else:
            problems += _provenance_problems(f"{where} pronunciation", item["provenance"], sources)
    if entry["frequency"] is not None:
        frequency = entry["frequency"]
        if set(frequency) != {"rank", "source"} or not isinstance(frequency["rank"], int) or frequency["rank"] < 1 or frequency["source"] not in sources:
            problems.append(f"{where}: invalid frequency.")
    if not 1 <= len(entry["senses"]) <= LIMITS["senses"]:
        problems.append(f"{where}: between 1 and {LIMITS['senses']} senses.")
    sense_ids: set[str] = set()
    for sense in entry["senses"]:
        if not isinstance(sense, dict) or set(sense) != SENSE_FIELDS:
            problems.append(f"{where}: a sense has exactly the fields {sorted(SENSE_FIELDS)}.")
            continue
        at = f"{where}/{sense['id']}"
        if not isinstance(sense["id"], str) or not _SENSE_ID.match(sense["id"]):
            problems.append(f"{at}: invalid sense id.")
        if sense["id"] in sense_ids:
            problems.append(f'{where}: duplicate sense id "{sense["id"]}".')
        sense_ids.add(sense["id"])
        if not _text_ok(sense["definition"], LIMITS["definition"]):
            problems.append(f"{at}: invalid definition.")
        problems += _labels_problems(at, sense["labels"])
        if sense["register"] not in (*REGISTERS, None) or sense["region"] not in (*REGIONS, None):
            problems.append(f"{at}: invalid register or region.")
        problems += _translations_problems(at, sense["translations"], sources)
        if len(sense["examples"]) > LIMITS["examples"]:
            problems.append(f"{at}: too many examples.")
        for example in sense["examples"]:
            if set(example) != {"text", "translation", "provenance"} or not _text_ok(example["text"], LIMITS["example"]) or example["translation"] is not None:
                problems.append(f"{at}: invalid example.")
            else:
                problems += _provenance_problems(f"{at} example", example["provenance"], sources)
        for name in ("synonyms", "antonyms"):
            if len(sense[name]) > LIMITS["relatedWords"] or not all(_text_ok(word, LIMITS["lemma"]) for word in sense[name]):
                problems.append(f"{at}: invalid {name}.")
        problems += _provenance_problems(at, sense["provenance"], sources)
    if len(entry["unassignedTranslations"]) > LIMITS["groups"]:
        problems.append(f"{where}: too many translation groups.")
    for group in entry["unassignedTranslations"]:
        if set(group) != {"gloss", "translations"} or not (group["gloss"] is None or _text_ok(group["gloss"], LIMITS["gloss"])):
            problems.append(f"{where}: invalid translation group.")
        else:
            problems += _translations_problems(f"{where} unassigned", group["translations"], sources, minimum=1)
    if len(entry["related"]) > LIMITS["related"]:
        problems.append(f"{where}: too many related entries.")
    for item in entry["related"]:
        if set(item) != {"entryId", "relation"} or not _ENTRY_ID.match(item["entryId"]) or item["entryId"] == where or item["relation"] not in ("phrasal_verb", "idiom", "derived", "see_also"):
            problems.append(f"{where}: invalid related entry {item!r}.")
    if not 1 <= len(entry["provenance"]) <= 5:
        problems.append(f"{where}: between 1 and 5 provenance records.")
    for item in entry["provenance"]:
        problems += _provenance_problems(where, item, sources)
    return problems


def _keys_problems(direction: str, index: dict[str, Any], entries: dict[str, dict[str, Any]], shard_count: int) -> list[str]:
    problems: list[str] = []
    rows = index.get("entries")
    if not isinstance(rows, list) or not rows:
        return [f"{direction}: no entries."]
    seen: set[str] = set()
    for row in rows:
        if not isinstance(row, list) or len(row) != 6:
            problems.append(f"{direction}: invalid entry row {row!r}.")
            continue
        entry_id, lemma, pos, kind, shard, breadth = row
        entry = entries.get(entry_id)
        if entry_id in seen:
            problems.append(f'{direction}: duplicate entry id "{entry_id}".')
        seen.add(entry_id)
        if entry is None or (entry["lemma"], entry["partOfSpeech"], entry["kind"], entry["_shard"]) != (lemma, pos, kind, shard):
            problems.append(f"{direction}: the row of {entry_id} does not match its entry.")
        if not isinstance(shard, int) or not 0 <= shard < shard_count or not (breadth is None or (isinstance(breadth, int) and breadth >= 0)):
            problems.append(f"{direction}: {entry_id}: invalid shard or translation breadth.")
    if seen != set(entries):
        problems.append(f"{direction}: the index does not list every entry exactly once.")
    keys = index.get("keys")
    if not isinstance(keys, list) or not keys:
        return problems + [f"{direction}: no keys."]
    previous: str | None = None
    for row in keys:
        key, targets = row
        if not isinstance(key, str) or not 0 < len(key) <= LIMITS["key"] or search_key(key) != key:
            problems.append(f'{direction}: "{key}" is not a normalised search key.')
        if previous is not None and not code_unit_key(previous) < code_unit_key(key):
            problems.append(f'{direction}: keys must be unique and sorted ("{previous}" before "{key}").')
        previous = key
        if not targets:
            problems.append(f'{direction}: "{key}" has no target.')
        seen_targets: set[tuple[Any, ...]] = set()
        for target in targets:
            position = target[0]
            if not isinstance(position, int) or not 0 <= position < len(rows):
                problems.append(f'{direction}: "{key}": entry index {position} is out of range.')
                continue
            entry = entries.get(rows[position][0])
            if entry is None:
                continue
            if direction == "en-pt":
                if len(target) != 2 or target[1] not in MATCH_ORDER:
                    problems.append(f'{direction}: "{key}": invalid target {target!r}.')
            elif len(target) != 4 or target[3] not in VARIETIES or not _text_ok(target[2], LIMITS["translation"]) or _FORBIDDEN.search(target[2]) or search_key(target[2]) != key:
                problems.append(f'{direction}: "{key}": invalid target {target!r}.')
            else:
                _, sense_ids, text, variety = target
                same = lambda translation: translation["text"] == text and translation["variety"] == variety  # noqa: E731
                tied = [sense["id"] for sense in entry["senses"] if any(same(translation) for translation in sense["translations"])]
                grouped = any(same(translation) for group in entry["unassignedTranslations"] for translation in group["translations"])
                # The target lists exactly the senses that hold the translation; with none, a gloss group holds it.
                if not isinstance(sense_ids, list) or sense_ids != tied or (not tied and not grouped):
                    problems.append(f'{direction}: "{key}": {entry["id"]} has no such translation {target!r}, or the target does not list its senses {tied}.')
                if (position, text, variety) in seen_targets:
                    problems.append(f'{direction}: "{key}": {entry["id"]} appears twice for {text!r} ({variety}).')
                seen_targets.add((position, text, variety))
    return problems


def validate_content(files: dict[str, bytes]) -> list[str]:
    """Checks a dictionary content tree (paths relative to content/dictionary/) as the app would:
    the manifest, every file's size and checksum, the licence text, every shard and both indexes."""
    try:
        manifest = json.loads(files["manifest.json"])
    except (KeyError, json.JSONDecodeError) as error:
        return [f"manifest.json: {error}"]
    problems: list[str] = []
    expected_header = {"format": DICTIONARY_FORMAT, "schemaVersion": SCHEMA_VERSION, "id": DICTIONARY_ID, "language": "en", "translationLanguage": "pt"}
    problems += [f"manifest: {key} must be {value!r}." for key, value in expected_header.items() if manifest.get(key) != value]
    version = manifest.get("version")
    if not isinstance(version, str) or not _SEMVER.match(version):
        return problems + ["manifest: invalid version."]
    if manifest.get("licence", {}).get("id") != "CC-BY-SA-4.0":
        problems.append("manifest: the lexicon licence must be CC-BY-SA-4.0.")
    if not isinstance(manifest.get("release"), bool):
        problems.append("manifest: release must be true or false.")
    if any(source.get("distribution") not in ("public", "internal") for source in manifest.get("sources", [])):
        problems.append("manifest: every source is public or internal.")
    if manifest.get("release") is True and any(source.get("distribution") != "public" for source in manifest.get("sources", [])):
        problems.append("manifest: a release build lists only sources that may be redistributed.")
    source_ids = [source.get("id") for source in manifest.get("sources", [])]
    if len(set(source_ids)) != len(source_ids) or not all(isinstance(item, str) and _SOURCE_ID.match(item) for item in source_ids):
        problems.append("manifest: source ids must be unique and well formed.")
    lexicon = {source["id"] for source in manifest.get("sources", []) if source.get("layer") == "lexicon"}
    if not lexicon:
        problems.append("manifest: at least one lexicon source is needed.")
    for source in manifest.get("sources", []):
        for name, maximum in MANIFEST_SOURCE_TEXT.items():
            if not _text_ok(source.get(name), maximum):
                problems.append(f"manifest: source {source.get('id')}: invalid {name}.")
        if (source.get("layer") == "cefr") != bool(source.get("levels")):
            problems.append(f"manifest: source {source.get('id')}: only CEFR sources list levels, and they must.")
        if source.get("terms") is not None and not _text_ok(source.get("terms"), 600):
            problems.append(f"manifest: source {source.get('id')}: invalid terms.")
    described = manifest.get("files", {})
    if (described.get("cefr") is not None) != any(source.get("layer") == "cefr" for source in manifest.get("sources", [])):
        problems.append("manifest: a CEFR file ships exactly when CEFR sources are listed.")
    folder = f"{DICTIONARY_ID}/{version}/"
    expected = [(f"{folder}search-en.json", described.get("searchEnglish")), (f"{folder}search-pt.json", described.get("searchPortuguese"))]
    expected += [(f"{folder}entries/{number:03d}.json", item) for number, item in enumerate(described.get("entries", []))]
    if described.get("cefr") is not None:
        expected.append((f"{folder}cefr.json", described["cefr"]))
    if not described.get("entries"):
        problems.append("manifest: at least one entries file.")
    if not _text_ok(manifest.get("title"), 80) or not all(_text_ok(source.get("url"), 300) for source in manifest.get("sources", [])):
        problems.append("manifest: a title and every source's url are needed.")
    if "LICENSE.txt" not in files:
        problems.append("LICENSE.txt: missing.")
    for path, item in expected:
        if not isinstance(item, dict) or item.get("path") != path:
            problems.append(f'manifest: expected "{path}", found {item.get("path") if isinstance(item, dict) else item!r}.')
            continue
        data = files.get(path)
        if data is None:
            problems.append(f"{path}: missing.")
        elif item.get("bytes") != len(data) or item.get("sha256") != sha256_bytes(data):
            problems.append(f"{path}: size or checksum differs from the manifest.")
    if problems:
        return problems
    # The attribution shown in the app sends readers to this file, so it must be the one of this version and its sources.
    if files["LICENSE.txt"] != _licence_text(manifest, manifest["release"]).encode("utf-8"):
        problems.append("LICENSE.txt: not the licence text of this manifest.")

    entries: dict[str, dict[str, Any]] = {}
    senses = 0
    for number, item in enumerate(described["entries"]):
        shard = json.loads(files[item["path"]])
        if shard.get("format") != ENTRIES_FORMAT or shard.get("schemaVersion") != SCHEMA_VERSION or shard.get("dictionaryVersion") != version or shard.get("shard") != number:
            problems.append(f"{item['path']}: wrong format, version or shard number.")
        if not 1 <= len(shard.get("entries", [])) <= LIMITS["entriesPerShard"]:
            problems.append(f"{item['path']}: between 1 and {LIMITS['entriesPerShard']} entries.")
        for entry in shard.get("entries", []):
            problems += validate_entry(entry, lexicon)
            if isinstance(entry, dict) and isinstance(entry.get("id"), str):
                if entry["id"] in entries:
                    problems.append(f'Duplicate entry id "{entry["id"]}".')
                entries[entry["id"]] = {**entry, "_shard": number}
                senses += len(entry.get("senses", []))
    if manifest.get("counts") != {"entries": len(entries), "senses": senses}:
        problems.append("manifest: counts do not match the entries.")
    for name, direction in (("searchEnglish", "en-pt"), ("searchPortuguese", "pt-en")):
        index = json.loads(files[described[name]["path"]])
        if index.get("format") != SEARCH_FORMAT or index.get("schemaVersion") != SCHEMA_VERSION or index.get("dictionaryVersion") != version or index.get("direction") != direction:
            problems.append(f"{direction}: wrong format, version or direction.")
        problems += _keys_problems(direction, index, entries, len(described["entries"]))
    if described.get("cefr") is not None:
        problems += _cefr_problems(json.loads(files[described["cefr"]["path"]]), manifest, entries)
    return problems


def _cefr_problems(layer: Any, manifest: dict[str, Any], entries: dict[str, dict[str, Any]]) -> list[str]:
    """dictionaryCefrLayerSchema and checkDictionaryCefrLayer, plus: every entry id is an entry of the build."""
    if not isinstance(layer, dict) or layer.get("format") != CEFR_FORMAT or layer.get("schemaVersion") != SCHEMA_VERSION or layer.get("dictionaryVersion") != manifest["version"]:
        return ["cefr: wrong format or version."]
    if set(layer) != {"format", "schemaVersion", "dictionaryVersion", "entries"} or not isinstance(layer.get("entries"), list):
        return ["cefr: unexpected fields."]
    sources = {source["id"]: source for source in manifest["sources"] if source.get("layer") == "cefr"}
    problems: list[str] = []
    seen: set[str] = set()
    previous = None
    for item in layer["entries"]:
        entry_id = item.get("entryId") if isinstance(item, dict) else None
        if not isinstance(entry_id, str) or set(item) != {"entryId", "assessments"}:
            problems.append(f"cefr: invalid item {item!r}.")
            continue
        if entry_id in seen:
            problems.append(f'cefr: "{entry_id}" is listed more than once.')
        seen.add(entry_id)
        if previous is not None and code_unit_key(entry_id) <= code_unit_key(previous):
            problems.append(f'cefr: "{entry_id}" is out of order.')
        previous = entry_id
        if entry_id not in entries:
            problems.append(f'cefr: "{entry_id}" is not an entry of this build.')
        assessments = item["assessments"]
        if not isinstance(assessments, list) or not 1 <= len(assessments) <= 12:
            problems.append(f"cefr: {entry_id}: between 1 and 12 assessments.")
            continue
        pairs: set[tuple[Any, Any]] = set()
        for cefr in assessments:
            if not isinstance(cefr, dict) or not {"level", "source", "sourceVersion", "certainty"} <= set(cefr) <= {"level", "source", "sourceVersion", "certainty", "ref"}:
                problems.append(f"cefr: {entry_id}: invalid assessment {cefr!r}.")
                continue
            if cefr["certainty"] not in ("listed", "estimated") or ("ref" in cefr and not _text_ok(cefr["ref"], 200)):
                problems.append(f"cefr: {entry_id}: invalid certainty or ref.")
            pair = (cefr["source"], cefr["level"])
            if pair in pairs:
                problems.append(f"cefr: {entry_id} has {cefr['source']} {cefr['level']} twice.")
            pairs.add(pair)
            source = sources.get(cefr["source"])
            if source is None:
                problems.append(f'cefr: {entry_id}: "{cefr["source"]}" is not a CEFR source of the manifest.')
            elif cefr["level"] not in source["levels"]:
                problems.append(f"cefr: {entry_id}: {cefr['source']} does not give {cefr['level']}.")
            elif cefr["sourceVersion"] != source["version"]:
                problems.append(f"cefr: {entry_id}: {cefr['source']} version {cefr['sourceVersion']}, the manifest lists {source['version']}.")
    return problems


def validate_dictionary(content_root: Path) -> list[str]:
    """validate_content for a folder on disk (content/dictionary/ of a build)."""
    files = {path.relative_to(content_root).as_posix(): path.read_bytes() for path in content_root.rglob("*") if path.suffix == ".json" or path.name == "LICENSE.txt"}
    return validate_content(files)
