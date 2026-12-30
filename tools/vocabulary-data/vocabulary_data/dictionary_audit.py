"""Audit of a finished Dictionary build (docs/DICTIONARY.md §15, stage 7).

`report-dictionary` (dictionary_quality.py) measures coverage and shape against the selection. The audit looks for
problems: each check names the entries it found, so a person can go straight to them instead of reading the whole
dataset. It reads the published files and the build report only, changes nothing, and is deterministic: the same
build gives the same bytes. Counts say where to look; they do not prove that a definition or translation is right.

`audit-dictionary <build> [--review FILE] [--compare OTHER]`:
- `audit-report.json` and `audit-report.md` in the build folder;
- `--review`: a Markdown sample of each problem, a few entries per check, in a fixed hash order;
- `--compare`: the metrics that changed against another build (before and after a rule change).
"""

from __future__ import annotations

import hashlib
import json
import re
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from .dictionary_labels import BRAZILIAN_PLACES, OTHER_PORTUGUESE_PLACES, PLACES, PORTUGUESE_VARIETY_TAGS, label_category
from .dictionary_quality import _load, _share
from .wiktextract import BRAZILIAN_ACCENT

AUDIT_FORMAT = "linguas-de-gato-dictionary-audit"
SAMPLES = 25
REVIEW_SALT = "dictionary-audit-review"

# "Used other than figuratively or idiomatically: see bring, up." is what Wiktionary's {{&lit}} template writes: the
# literal, word-by-word sense of an expression, pointing to the words it is made of. A real sense, often with examples
# (stage 8): a note, not a problem. With a definition after the list it has its own content and is not counted.
_LITERAL_SENSE = re.compile(r"^used other than (?:figuratively or idiomatically|with a figurative or idiomatic meaning)\s*:?\s*see [^:]+\.?$", re.IGNORECASE)
# A sense that only says "See X.": no content of its own.
_POINTER_ONLY = re.compile(r"^see(?: also)? [^.:;]+\.?$", re.IGNORECASE)
_SYNONYM_POINTER = re.compile(r"^synonym of\b", re.IGNORECASE)
# ê/ô before m or n and a vowel (wiktextract.BRAZILIAN_ACCENT): a hint for review, never a classification here.
_BRAZILIAN_ACCENT = BRAZILIAN_ACCENT
# Wiktionary's labels: "obsolete" is no longer used, "archaic" no longer in ordinary use. "Dated" words are still
# understood and used, and "historical" ones name things of the past ("surrey", "sou"): neither makes a sense old.
_OLD = {"obsolete", "archaic"}

# Each check: what it means, and whether it is a problem to fix or a note about the source.
CHECKS: dict[str, tuple[str, str]] = {
    "duplicate-entry": ("problem", "Two entries whose lemmas differ in accents (and perhaps case), in one part of speech. A capital alone makes another word (Polish, polish)."),
    "variant-also-an-entry": ("problem", "A spelling variant of this entry is also published as its own entry in the same part of speech."),
    "repeated-definition": ("problem", "The same definition appears twice in the entry."),
    "repeated-translation": ("problem", "The same translation (text and variety) appears twice in one sense or gloss group."),
    "error-label": ("problem", "A Wiktextract error tag (error-…) is published as a label."),
    "meta-label": ("problem", "A Wiktextract bookkeeping tag (alternative, translation-hub…) is published as a label."),
    "unknown-label": ("problem", "A label outside the vocabulary of dictionary_labels.py: check it, then list it or fix the rule."),
    "fragment-label": ("note", "A qualifying word (usually, often, also…) among the labels. Wiktextract sorts tags, so which label it qualified is lost."),
    "pointer-only-sense": ("problem", "A sense whose definition only says \"See X.\": no content of its own."),
    "all-senses-obsolete": ("problem", "Every sense is obsolete or archaic: kept (ids), but a selection rule may leave such entries out."),
    "missing-provenance": ("problem", "An item without provenance, or naming a source the manifest does not list."),
    "place-label-without-variety": ("variety", "An unmarked translation labelled with a place (São-Paulo): the variety rules do not read it."),
    "possible-brazilian-spelling": ("variety", "An unmarked translation with a Brazilian accent pattern (ê/ô before m or n): a hint for review."),
    "brazilian-spelling-with-european-twin": ("variety", "As above, and the European spelling (é/ó) is also in the entry: strong evidence."),
    "two-varieties": ("variety", "The same text is published as pt-PT and as unmarked in one entry: the source lists it twice."),
    "pt-pt-with-another-place": ("variety", "A pt-PT translation also labelled with another place (Africa): used there too."),
    "literal-sense": ("note", "Wiktionary's literal sense of an expression (\"Used other than figuratively or idiomatically: see X, Y.\")."),
    "synonym-pointer": ("note", "A sense defined as \"Synonym of X\": content, but only through another entry."),
    "no-translation": ("note", "No Portuguese translation at all."),
    "translations-not-tied": ("note", "Translations only in gloss groups: none is tied to a sense."),
    "single-word-without-ipa": ("note", "A one-word entry without a pronunciation."),
    "no-example": ("note", "No sense has an example."),
}


def _fold(text: str) -> str:
    return "".join(char for char in unicodedata.normalize("NFKD", text.casefold()) if not unicodedata.combining(char))


def _order(entry_id: str, check: str) -> bytes:
    return hashlib.sha256(f"{REVIEW_SALT}\0{check}\0{entry_id}".encode("utf-8")).digest()


def _places(entry: dict[str, Any]) -> list[tuple[str, list[dict[str, Any]]]]:
    """Every place that holds translations: each sense, then each gloss group."""
    return [(f"sense {sense['id']}", sense["translations"]) for sense in entry["senses"]] + [
        (f"group {position + 1}", group["translations"]) for position, group in enumerate(entry["unassignedTranslations"])
    ]


def audit_report(build_dir: Path) -> dict[str, Any]:
    manifest, entries, _cefr, build, files = _load(build_dir)
    total = len(entries)
    sources = {source["id"] for source in manifest["sources"]}
    flags: dict[str, list[tuple[str, str]]] = defaultdict(list)

    def flag(check: str, entry: dict[str, Any], detail: str) -> None:
        flags[check].append((entry["id"], detail))

    # --- Overview -------------------------------------------------------------------------------------------
    translations = Counter()
    entries_with_translation = entries_with_tie = entries_with_pt_pt = 0
    senses_with_tie = 0
    for entry in entries:
        tied = sum(len(sense["translations"]) for sense in entry["senses"])
        grouped = sum(len(group["translations"]) for group in entry["unassignedTranslations"])
        for sense in entry["senses"]:
            senses_with_tie += bool(sense["translations"])
            for translation in sense["translations"]:
                translations[translation["variety"], "tied to a sense"] += 1
        for group in entry["unassignedTranslations"]:
            for translation in group["translations"]:
                translations[translation["variety"], "not tied"] += 1
        entries_with_translation += bool(tied or grouped)
        entries_with_tie += bool(tied)
        entries_with_pt_pt += any(item["variety"] == "pt-PT" for _, items in _places(entry) for item in items)
        if not tied and not grouped:
            flag("no-translation", entry, "")
        elif not tied:
            flag("translations-not-tied", entry, f"{grouped} in {len(entry['unassignedTranslations'])} gloss groups")
    senses_total = sum(len(entry["senses"]) for entry in entries)
    overview = {
        "entries": total,
        "senses": senses_total,
        "entriesByPartOfSpeech": dict(sorted(Counter(entry["partOfSpeech"] for entry in entries).items(), key=lambda item: (-item[1], item[0]))),
        "entriesByKind": dict(sorted(Counter(entry["kind"] for entry in entries).items(), key=lambda item: (-item[1], item[0]))),
        "entriesWithATranslation": entries_with_translation,
        "entriesWithoutTranslations": total - entries_with_translation,
        "entriesWithATranslationTiedToASense": entries_with_tie,
        "entriesWithAPtPtTranslation": entries_with_pt_pt,
        "translations": {
            variety: {"tiedToASense": translations[variety, "tied to a sense"], "notTied": translations[variety, "not tied"]} for variety in ("pt-PT", "unmarked")
        },
        "sensesWithATiedTranslation": senses_with_tie,
        "entriesWithVariants": sum(bool(entry["variants"]) for entry in entries),
        "variants": sum(len(entry["variants"]) for entry in entries),
        "entriesWithForms": sum(bool(entry["forms"]) for entry in entries),
        "forms": sum(len(entry["forms"]) for entry in entries),
        "pronunciations": sum(len(entry["pronunciations"]) for entry in entries),
        "examples": sum(len(sense["examples"]) for entry in entries for sense in entry["senses"]),
    }

    # --- Duplicates and homonyms ----------------------------------------------------------------------------
    by_folded: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)
    for entry in entries:
        by_folded[_fold(entry["lemma"]), entry["partOfSpeech"]].append(entry)
    for group in by_folded.values():
        if len({entry["lemma"].casefold() for entry in group}) > 1:
            for entry in group:
                flag("duplicate-entry", entry, " / ".join(item["lemma"] for item in group))
    lemmas = {(entry["lemma"], entry["partOfSpeech"]) for entry in entries}
    for entry in entries:
        for variant in entry["variants"]:
            if (variant["text"], entry["partOfSpeech"]) in lemmas:
                flag("variant-also-an-entry", entry, variant["text"])
        definitions = Counter(sense["definition"].strip().casefold() for sense in entry["senses"])
        for definition, count in definitions.items():
            if count > 1:
                flag("repeated-definition", entry, f"{count}× {definition[:80]}")
        for where, items in _places(entry):
            seen = Counter((item["text"].casefold(), item["variety"]) for item in items)
            for (text, variety), count in seen.items():
                if count > 1:
                    flag("repeated-translation", entry, f"{where}: {text} [{variety}]")
    parts_by_lemma: dict[str, list[str]] = defaultdict(list)
    for entry in entries:
        parts_by_lemma[entry["lemma"]].append(entry["partOfSpeech"])
    homonyms = {lemma: parts for lemma, parts in parts_by_lemma.items() if len(parts) > 1}
    duplicates = {
        "entriesSharingAFoldedLemmaAndPartOfSpeech": len(flags["duplicate-entry"]),
        "variantsAlsoPublishedAsEntries": len(flags["variant-also-an-entry"]),
        "entriesWithARepeatedDefinition": len({entry_id for entry_id, _ in flags["repeated-definition"]}),
        "repeatedTranslationsInOnePlace": len(flags["repeated-translation"]),
        "homonymLemmas": len(homonyms),
        "entriesInHomonymGroups": sum(len(parts) for parts in homonyms.values()),
        "homonymSamples": [f"{lemma}: {', '.join(sorted(parts))}" for lemma, parts in sorted(homonyms.items())[:SAMPLES]],
        "note": "Homonyms (one lemma, several parts of speech) are separate entries by design; they are listed, not flagged.",
    }

    # --- Forms and lemmas -----------------------------------------------------------------------------------
    owners: dict[str, set[str]] = defaultdict(set)
    for entry in entries:
        for form in entry["forms"]:
            owners[form["text"]].add(entry["id"])
    entry_lemmas = {entry["lemma"] for entry in entries}
    shared = sorted((text, sorted(ids)) for text, ids in owners.items() if len(ids) > 1)
    also_entries = sorted(text for text in owners if text in entry_lemmas)
    forms = {
        "forms": overview["forms"],
        "distinctFormTexts": len(owners),
        "formsListedByMoreThanOneEntry": len(shared),
        "formsListedByMoreThanOneEntrySamples": [f"{text}: {', '.join(ids)}" for text, ids in shared[:SAMPLES]],
        "formsThatAreAlsoEntryLemmas": len(also_entries),
        "formsThatAreAlsoEntryLemmasSamples": also_entries[:SAMPLES],
        "note": "A form shared by entries (\"left\": leave, left) is normal; search ranks the lemma first. Listed so ranking can be checked.",
    }

    # --- Labels ---------------------------------------------------------------------------------------------
    categories: dict[str, Counter] = {"senses": Counter(), "forms": Counter(), "translations": Counter(), "variants": Counter()}
    unknown: Counter = Counter()
    errors: Counter = Counter()
    meta: Counter = Counter()
    orphans = 0

    def look(where: str, labels: list[str], entry: dict[str, Any], detail: str) -> None:
        nonlocal orphans
        for label in labels:
            category = label_category(label)
            categories[where][category] += 1
            if category == "unknown":
                unknown[f"{where}: {label}"] += 1
                flag("unknown-label", entry, f"{detail}: {label}")
            elif category == "error":
                errors[f"{where}: {label}"] += 1
                flag("error-label", entry, f"{detail}: {label}")
            elif category == "meta":
                meta[f"{where}: {label}"] += 1
                flag("meta-label", entry, f"{detail}: {label}")
        if any(label_category(label) == "fragment" for label in labels):
            orphans += 1
            flag("fragment-label", entry, f"{detail}: {', '.join(labels)}")

    for entry in entries:
        for sense in entry["senses"]:
            look("senses", sense["labels"], entry, f"sense {sense['id']}")
        for form in entry["forms"]:
            look("forms", form["labels"], entry, f"form {form['text']}")
        for variant in entry["variants"]:
            look("variants", variant["labels"], entry, f"variant {variant['text']}")
        for where, items in _places(entry):
            for item in items:
                look("translations", item["labels"], entry, f"{where} {item['text']}")
    labels = {
        "byCategory": {where: dict(sorted(counts.items())) for where, counts in categories.items()},
        "unknownLabels": len(unknown),
        "unknownLabelOccurrences": sum(unknown.values()),
        "unknownLabelSamples": [f"{label} ({count})" for label, count in unknown.most_common(60)],
        "errorLabels": dict(errors),
        "metaLabels": dict(sorted(meta.items())),
        "labelListsWithAFragment": orphans,
        "note": "Free-text qualifiers (\"of a vehicle\", \"with for\") are valid context from the source. Countable and uncountable "
                "together, or transitive and intransitive, describe two uses and are not contradictions.",
    }

    # --- Senses ---------------------------------------------------------------------------------------------
    for entry in entries:
        old = 0
        for sense in entry["senses"]:
            definition = sense["definition"].strip()
            if _LITERAL_SENSE.match(definition):
                flag("literal-sense", entry, f"{sense['id']}: {definition[:100]}")
            elif _POINTER_ONLY.match(definition):
                flag("pointer-only-sense", entry, f"{sense['id']}: {definition[:100]}")
            elif _SYNONYM_POINTER.match(definition):
                flag("synonym-pointer", entry, f"{sense['id']}: {definition[:100]}")
            old += bool(_OLD & set(sense["labels"]))
        if entry["senses"] and old == len(entry["senses"]):
            flag("all-senses-obsolete", entry, f"{old} senses")
    senses = {
        "senses": senses_total,
        "pointerOnlySenses": len(flags["pointer-only-sense"]),
        "literalSenses": len(flags["literal-sense"]),
        "synonymPointerSenses": len(flags["synonym-pointer"]),
        "entriesWhoseSensesAreAllObsolete": len(flags["all-senses-obsolete"]),
        "sensesWithExamples": sum(bool(sense["examples"]) for entry in entries for sense in entry["senses"]),
        "sensesWithSynonyms": sum(bool(sense["synonyms"]) for entry in entries for sense in entry["senses"]),
        "note": "Literal and pointer-only senses are kept: removing a sense retires its id. Literal senses are real senses; \"See X.\" senses are listed for review.",
    }

    # --- Portuguese varieties -------------------------------------------------------------------------------
    for entry in entries:
        varieties: dict[str, set[str]] = defaultdict(set)
        texts: dict[str, set[str]] = defaultdict(set)
        for where, items in _places(entry):
            for item in items:
                varieties[item["text"].casefold()].add(item["variety"])
                texts[item["variety"]].add(item["text"].casefold())
                # Places the variety rules do not read: Madeira and Azores already made the translation pt-PT.
                places = [label for label in item["labels"] if (label in BRAZILIAN_PLACES or label in OTHER_PORTUGUESE_PLACES or label in PLACES)
                          and label not in PORTUGUESE_VARIETY_TAGS]
                if item["variety"] == "unmarked" and places:
                    flag("place-label-without-variety", entry, f"{where} {item['text']}: {', '.join(places)}")
                if item["variety"] == "pt-PT" and places:
                    flag("pt-pt-with-another-place", entry, f"{where} {item['text']}: {', '.join(places)}")
                if item["variety"] == "unmarked" and _BRAZILIAN_ACCENT.search(item["text"]):
                    twin = item["text"].casefold().replace("ê", "é").replace("ô", "ó")
                    found = any(twin in values for values in texts.values()) or any(
                        other["text"].casefold() == twin for _, others in _places(entry) for other in others
                    )
                    flag("brazilian-spelling-with-european-twin" if found else "possible-brazilian-spelling", entry, f"{where} {item['text']}")
        for text, kinds in varieties.items():
            if len(kinds) > 1:
                flag("two-varieties", entry, text)
    excluded = build["exclusionCounts"].get("translations", {})
    varieties_section = {
        "translations": overview["translations"],
        "excluded": dict(sorted(excluded.items())),
        "unmarkedWithAPlaceLabel": len(flags["place-label-without-variety"]),
        "possibleBrazilianSpellings": len(flags["possible-brazilian-spelling"]),
        "brazilianSpellingsWithAEuropeanTwin": len(flags["brazilian-spelling-with-european-twin"]),
        "sameTextAsPtPtAndUnmarked": len(flags["two-varieties"]),
        "ptPtAlsoLabelledWithAnotherPlace": len(flags["pt-pt-with-another-place"]),
        "note": "Nothing here changes a variety. pt-PT needs an explicit tag in the source; unmarked stays unmarked. "
                "The accent pattern is a hint: ê/ô before m or n is Brazilian in most words but not all.",
    }

    # --- Completeness and provenance ------------------------------------------------------------------------
    for entry in entries:
        if " " not in entry["lemma"] and "-" not in entry["lemma"] and not entry["pronunciations"]:
            flag("single-word-without-ipa", entry, "")
        if not any(sense["examples"] for sense in entry["senses"]):
            flag("no-example", entry, "")
        items = [("entry", item) for item in entry["provenance"]]
        items += [(f"sense {sense['id']}", sense["provenance"]) for sense in entry["senses"]]
        items += [(f"translation {item['text']}", item["provenance"]) for _, translations in _places(entry) for item in translations]
        items += [("pronunciation", item["provenance"]) for item in entry["pronunciations"]]
        items += [(f"variant {item['text']}", item["provenance"]) for item in entry["variants"]]
        for where, provenance in items:
            if not isinstance(provenance, dict) or provenance.get("source") not in sources:
                flag("missing-provenance", entry, where)
    multiword = sum(" " in entry["lemma"] for entry in entries)
    completeness = {
        "entriesWithoutIpa": sum(not entry["pronunciations"] for entry in entries),
        "singleWordEntriesWithoutIpa": len(flags["single-word-without-ipa"]),
        "multiWordEntries": multiword,
        "entriesWithoutExamples": len(flags["no-example"]),
        "entriesWithoutTranslations": len(flags["no-translation"]),
        "entriesWithTranslationsOnlyInGlossGroups": len(flags["translations-not-tied"]),
        "itemsWithoutValidProvenance": len(flags["missing-provenance"]),
        "sources": sorted(sources),
    }

    # --- Size, for the expansion ----------------------------------------------------------------------------
    shards = [item for item in manifest["files"]["entries"]]
    english = manifest["files"]["searchEnglish"]["bytes"]
    portuguese = manifest["files"]["searchPortuguese"]["bytes"]
    size = {
        "shards": len(shards),
        "entriesPerShard": {"max": max(len(json.loads(files[item["path"]])["entries"]) for item in shards)},
        "shardBytes": {"max": max(item["bytes"] for item in shards), "min": min(item["bytes"] for item in shards)},
        "indexBytes": {"search-en": english, "search-pt": portuguese},
        "bytesPerEntry": {
            "entries": round(sum(item["bytes"] for item in shards) / total),
            "search-en": round(english / total),
            "search-pt": round(portuguese / total),
        },
    }

    # --- Flags ----------------------------------------------------------------------------------------------
    problem_checks = [check for check, (kind, _) in CHECKS.items() if kind == "problem"]
    variety_checks = [check for check, (kind, _) in CHECKS.items() if kind == "variety"]
    flagged = lambda checks: len({entry_id for check in checks for entry_id, _ in flags.get(check, [])})  # noqa: E731
    checks = {
        check: {
            "kind": kind,
            "means": means,
            "findings": len(flags.get(check, [])),
            "entries": len({entry_id for entry_id, _ in flags.get(check, [])}),
            "samples": [f"{entry_id}: {detail}" if detail else entry_id for entry_id, detail in sorted(flags.get(check, []), key=lambda item: _order(item[0], check))[:SAMPLES]],
        }
        for check, (kind, means) in CHECKS.items()
    }
    return {
        "format": AUDIT_FORMAT,
        "dictionaryVersion": manifest["version"],
        "release": manifest.get("release"),
        "overview": overview,
        "duplicates": duplicates,
        "forms": forms,
        "labels": labels,
        "senses": senses,
        "varieties": varieties_section,
        "completeness": completeness,
        "size": size,
        "summary": {
            "entriesWithAProblem": flagged(problem_checks),
            "entriesWithAVarietyFinding": flagged(variety_checks),
            "shareWithAProblem": _share(flagged(problem_checks), total),
        },
        "checks": checks,
        "flags": {check: [[entry_id, detail] for entry_id, detail in sorted(items)] for check, items in sorted(flags.items())},
        "limits": "The checks find shapes, not errors of meaning. A flagged entry may be right; an unflagged one may be wrong.",
    }


def _flat(value: Any, prefix: str = "") -> dict[str, float]:
    if isinstance(value, bool) or value is None:
        return {}
    if isinstance(value, (int, float)):
        return {prefix: value}
    if isinstance(value, dict):
        flat: dict[str, float] = {}
        for key, item in value.items():
            if key in ("flags", "samples") or key.endswith("Samples"):
                continue
            flat.update(_flat(item, f"{prefix}.{key}" if prefix else key))
        return flat
    return {}


def compare_audits(before: dict[str, Any], after: dict[str, Any]) -> list[tuple[str, float | None, float | None]]:
    """Every number that differs between two audits: (metric, before, after); None where one side has no value."""
    old, new = _flat(before), _flat(after)
    return [(key, old.get(key), new.get(key)) for key in sorted(old.keys() | new.keys()) if old.get(key) != new.get(key)]


def audit_markdown(report: dict[str, Any], comparison: list[tuple[str, Any, Any]] | None = None, against: str | None = None) -> str:
    lines = [f"# Dictionary audit: version {report['dictionaryVersion']}", "", report["limits"], ""]
    summary = report["summary"]
    lines += [f"Entries with a problem: {summary['entriesWithAProblem']} ({summary['shareWithAProblem']}); with a variety finding: {summary['entriesWithAVarietyFinding']}.", ""]
    lines += ["## Checks", "", "| Check | Kind | Findings | Entries | Means |", "| --- | --- | ---: | ---: | --- |"]
    for check, item in report["checks"].items():
        lines.append(f"| `{check}` | {item['kind']} | {item['findings']} | {item['entries']} | {item['means']} |")
    for title in ("overview", "duplicates", "forms", "labels", "senses", "varieties", "completeness", "size"):
        lines += ["", f"## {title[0].upper()}{title[1:]}", ""]
        for key, value in report[title].items():
            if isinstance(value, list):
                lines.append(f"- **{key}** ({len(value)}):" + ("" if value else " none"))
                lines += [f"  - {item}" for item in value]
            else:
                lines.append(f"- **{key}**: {json.dumps(value, ensure_ascii=False) if isinstance(value, dict) else value}")
    if comparison is not None:
        lines += ["", f"## Changes against {against}", "", "| Metric | Before | After |", "| --- | ---: | ---: |"]
        lines += [f"| {key} | {before if before is not None else '—'} | {after if after is not None else '—'} |" for key, before, after in comparison] or ["| (none) | | |"]
    return "\n".join(lines) + "\n"


def review_markdown(report: dict[str, Any], per_check: int = 6, title: str = "Dictionary audit: review sample") -> str:
    """A few findings per check, in a fixed hash order: what a person reviews before a rule is changed or a list updated."""
    lines = [
        f"# {title}",
        "",
        f"Version {report['dictionaryVersion']}. Up to {per_check} findings per check, chosen by a hash of the entry id (`{REVIEW_SALT}`), "
        "so the sample is the same on every run. Mark each one: confirmed, false positive, or rule to change.",
    ]
    for check, item in report["checks"].items():
        if not item["findings"]:
            continue
        lines += ["", f"## `{check}` ({item['kind']}): {item['findings']} findings in {item['entries']} entries", "", item["means"], ""]
        lines += [f"- [ ] {sample}" for sample in item["samples"][:per_check]]
    return "\n".join(lines) + "\n"
