"""report-dictionary: the quality report of a Dictionary build (docs/DICTIONARY.md, stage 3).

    python -m vocabulary_data report-dictionary <build> [--selection content/dictionary-selection.json]
        [--seconds 812] [--peak-mb 950]  -> <build>/quality-report.json and quality-report.md

It only reads a finished build (content, build report, id registry) and the selection; it changes
nothing. Counts measure coverage and shape, not linguistic quality: a translation can be counted as
pt-PT and still be wrong. Time and memory are measured outside the build and passed in.
"""

from __future__ import annotations

import gzip
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

from .dictionary_keys import search_key
from .wiktextract import variant_problem

LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")
QUALITY_FORMAT = "linguas-de-gato-dictionary-quality-report"
# A usage example that looks like a citation: a date or year first, or a line break (author, then text).
_CITATION = re.compile(r"^(?:c\.\s*)?\d{3,4}\b|^(?:January|February|March|April|May|June|July|August|September|October|November|December)\b|\n")
_CIRCULAR = re.compile(r"\b(?:alternative|standard|american|british|us|uk|canadian)\s+(?:form|spelling)s?\s+of\b", re.IGNORECASE)


def _load(build_dir: Path) -> tuple[dict[str, Any], list[dict[str, Any]], dict[str, Any] | None, dict[str, Any], dict[str, bytes]]:
    content = build_dir / "content" / "dictionary"
    manifest = json.loads((content / "manifest.json").read_text(encoding="utf-8"))
    files = {path.relative_to(content).as_posix(): path.read_bytes() for path in content.rglob("*") if path.is_file()}
    entries = [entry for item in manifest["files"]["entries"] for entry in json.loads(files[item["path"]])["entries"]]
    cefr = json.loads(files[manifest["files"]["cefr"]["path"]]) if manifest["files"]["cefr"] else None
    report = json.loads((build_dir / "build-report.json").read_text(encoding="utf-8"))
    return manifest, entries, cefr, report, files


def _share(part: int, whole: int) -> str:
    return f"{part} ({100 * part / whole:.1f}%)" if whole else str(part)


def quality_report(build_dir: Path, selection: dict[str, Any] | None = None, seconds: float | None = None, peak_mb: float | None = None) -> dict[str, Any]:
    manifest, entries, cefr, build, files = _load(build_dir)
    total = len(entries)
    by_id = {entry["id"]: entry for entry in entries}

    # Lexical coverage.
    pos = Counter(entry["partOfSpeech"] for entry in entries)
    kinds = Counter(entry["kind"] for entry in entries)
    lexical = {
        "entries": total,
        "senses": sum(len(entry["senses"]) for entry in entries),
        "distinctLemmas": len({entry["lemma"] for entry in entries}),
        "entriesByPartOfSpeech": dict(pos.most_common()),
        "entriesByKind": dict(kinds.most_common()),
        "multiWordEntries": sum(" " in entry["lemma"] for entry in entries),
        "entriesWithSpellingVariants": sum(bool(entry["variants"]) for entry in entries),
        "spellingVariants": sum(len(entry["variants"]) for entry in entries),
        "sensesPerEntry": {"max": max(len(entry["senses"]) for entry in entries), "entriesWith10OrMore": sum(len(entry["senses"]) >= 10 for entry in entries)},
    }

    # Portuguese coverage.
    tied = Counter()
    grouped = Counter()
    groups_with_gloss = groups_without_gloss = 0
    senses_with_translation = 0
    entries_with = entries_with_sense_tie = entries_with_pt_pt = 0
    for entry in entries:
        has = sense_tie = pt_pt = False
        for sense in entry["senses"]:
            if sense["translations"]:
                senses_with_translation += 1
                has = sense_tie = True
            for translation in sense["translations"]:
                tied[translation["variety"]] += 1
                pt_pt |= translation["variety"] == "pt-PT"
        for group in entry["unassignedTranslations"]:
            if group["gloss"]:
                groups_with_gloss += 1
            else:
                groups_without_gloss += 1
            for translation in group["translations"]:
                has = True
                grouped["by gloss" if group["gloss"] else "no gloss", translation["variety"]] += 1
                pt_pt |= translation["variety"] == "pt-PT"
        entries_with += has
        entries_with_sense_tie += sense_tie
        entries_with_pt_pt += pt_pt
    excluded = build["exclusionCounts"]["translations"]
    portuguese = {
        "entriesWithATranslation": _share(entries_with, total),
        "entriesWithoutTranslations": _share(total - entries_with, total),
        "entriesWithAPtPtTranslation": _share(entries_with_pt_pt, total),
        "entriesWithATranslationTiedToASense": _share(entries_with_sense_tie, total),
        "translationsTiedToASense": {"pt-PT": tied["pt-PT"], "unmarked": tied["unmarked"]},
        "translationsGroupedByGlossOnly": {"pt-PT": grouped["by gloss", "pt-PT"], "unmarked": grouped["by gloss", "unmarked"]},
        "translationsWithNoGlossOrSense": {"pt-PT": grouped["no gloss", "pt-PT"], "unmarked": grouped["no gloss", "unmarked"]},
        "sensesWithATiedTranslation": _share(senses_with_translation, lexical["senses"]),
        "glossGroups": {"withGloss": groups_with_gloss, "withoutGloss": groups_without_gloss},
        "excluded": dict(excluded),
        "note": "Unmarked translations name no variety in Wiktionary: they are not presented as pt-PT. Brazilian and other varieties are excluded, never published.",
    }

    # CEFR.
    cefr_section: dict[str, Any] | None = None
    if cefr is not None:
        levels_of = {item["entryId"]: item["assessments"] for item in cefr["entries"]}
        per_level = Counter()
        sources = Counter()
        between = within = 0
        examples_between: list[str] = []
        by_pos: dict[str, Counter] = defaultdict(Counter)
        for entry in entries:
            assessments = levels_of.get(entry["id"], [])
            levels = sorted({item["level"] for item in assessments}, key=LEVELS.index)
            by_pos[entry["partOfSpeech"]]["classified" if levels else "unclassified"] += 1
            for level in levels:
                per_level[level] += 1
            for item in assessments:
                sources[f"{item['source']} {item['level']}"] += 1
            if len(levels) > 1:
                if len({item["source"] for item in assessments}) > 1:
                    between += 1
                    examples_between.append(f"{entry['id']}: " + ", ".join(f"{item['source']} {item['level']}" for item in assessments))
                else:
                    within += 1
        classified = len(levels_of)
        cefr_section = {
            "classifiedEntries": _share(classified, total),
            "unclassifiedEntries": _share(total - classified, total),
            "entriesPerLevel": {level: per_level[level] for level in LEVELS},
            "assessmentsPerSource": dict(sorted(sources.items())),
            "entriesWithMoreThanOneLevel": {"betweenSources": between, "withinOneSource": within},
            "disagreementsBetweenSources": examples_between[:40],
            "coverageByPartOfSpeech": {name: f"{counts['classified']} of {counts['classified'] + counts['unclassified']}" for name, counts in sorted(by_pos.items(), key=lambda item: -sum(item[1].values()))},
            "note": "An entry with two levels counts once at each. Levels are per lemma and part of speech, never per sense.",
        }

    # Enrichment.
    examples = [example["text"] for entry in entries for sense in entry["senses"] for example in sense["examples"]]
    citation_like = [text for text in examples if _CITATION.search(text)]
    enrichment = {
        "entriesWithIpa": _share(sum(bool(entry["pronunciations"]) for entry in entries), total),
        "entriesWithForms": _share(sum(bool(entry["forms"]) for entry in entries), total),
        "entriesWithExamples": _share(sum(any(sense["examples"] for sense in entry["senses"]) for entry in entries), total),
        "entriesWithSynonyms": _share(sum(any(sense["synonyms"] for sense in entry["senses"]) for entry in entries), total),
        "entriesWithAntonyms": _share(sum(any(sense["antonyms"] for sense in entry["senses"]) for entry in entries), total),
        "entriesWithRelatedEntries": _share(sum(bool(entry["related"]) for entry in entries), total),
        "examples": len(examples),
        "examplesExcluded": dict(build["exclusionCounts"].get("examples", {})),
        "publishedExamplesThatStillLookLikeCitations": len(citation_like),
        "citationLikeSamples": citation_like[:8],
        "note": "Excluded: citations (a date, then an author or a work), examples the source attributes to a work, and notes such as "
                "\"Near-synonyms: …\". Wiktextract quotations (type \"quotation\") were never used. Every exclusion is listed in build-report.json.",
    }

    # Repeated Portuguese translations: the index lists each translation once per entry; entries keep every occurrence.
    index_pt = json.loads(files[manifest["files"]["searchPortuguese"]["path"]])
    targets = [target for _, items in index_pt["keys"] for target in items]
    repeated_targets = sum(count - 1 for _, items in index_pt["keys"] for count in Counter(item[0] for item in items).values() if count > 1)
    occurrences = repeated_in_entries = 0
    for entry in entries:
        seen = Counter((translation["text"], translation["variety"]) for sense in entry["senses"] for translation in sense["translations"])
        seen.update((translation["text"], translation["variety"]) for group in entry["unassignedTranslations"] for translation in group["translations"])
        occurrences += sum(seen.values())
        repeated_in_entries += sum(count - 1 for count in seen.values() if count > 1)
    portuguese["index"] = {
        "keys": len(index_pt["keys"]),
        "targets": len(targets),
        "keysWithTheSameEntryTwice": repeated_targets,
        "targetsTiedToSenses": sum(bool(target[1]) for target in targets),
        "translationOccurrencesInEntries": occurrences,
        "occurrencesRepeatingATranslationOfTheSameEntry": repeated_in_entries,
        "note": "A translation repeated in several senses or gloss groups of one entry is one search result, listing its senses; "
                "the entry keeps every occurrence (the gloss groups are different meanings of the source table).",
    }

    # Spelling variants: published as an entry, as a variant of the main entry, or neither?
    keys = {(entry["lemma"], entry["partOfSpeech"]): entry for entry in entries}
    variant_of: dict[tuple[str, str], list[str]] = defaultdict(list)
    for entry in entries:
        for variant in entry["variants"]:
            variant_of[(variant["text"], entry["partOfSpeech"])].append(entry["lemma"])
    pairs = []
    if selection is not None:
        chosen = [(item["lemma"], item["partOfSpeech"]) for item in selection["entries"] if "spelling-variants" in item["strata"]]
        for lemma, part in chosen:
            entry = keys.get((lemma, part))
            item: dict[str, Any] = {"lemma": lemma, "partOfSpeech": part, "entry": entry is not None, "variantOf": variant_of.get((lemma, part), [])}
            if entry is not None:
                item["senses"] = len(entry["senses"])
                item["variants"] = [variant["text"] for variant in entry["variants"]]
                item["spellingDefinitions"] = [sense["definition"] for sense in entry["senses"] if _CIRCULAR.search(sense["definition"])][:3]
            pairs.append(item)
    suspects = [f"{entry['lemma']} ({entry['partOfSpeech']}): {variant['text']} [{reason}]" for entry in entries for variant in entry["variants"]
                for reason in [variant_problem(entry["lemma"], variant["text"], [])] if reason]
    relations = build.get("spellingRelations", [])
    circular_senses = [f"{entry['lemma']} ({entry['partOfSpeech']}): {sense['definition']}" for entry in entries for sense in entry["senses"] if _CIRCULAR.search(sense["definition"])]
    variants = {
        "publishedVariants": sum(len(entry["variants"]) for entry in entries),
        "excludedVariants": dict(build["exclusionCounts"].get("variants", {})),
        "publishedVariantsFailingTheTextRules": len(suspects),
        "publishedVariantsFailingTheTextRulesSamples": suspects[:20],
        "spellingRelations": dict(sorted(Counter(item["outcome"] for item in relations).items())),
        "ambiguousSpellingRelations": [f"{item['spelling']} ({item['partOfSpeech']}) -> {item['target']}: {item['outcome']}" for item in relations if item["outcome"] in ("also-has-senses", "target-not-selected")],
        "publishedSensesThatAreSpellingPointers": len(circular_senses),
        "publishedSensesThatAreSpellingPointersSamples": circular_senses[:20],
        "selectedSpellings": len(pairs),
        "publishedAsEntries": sum(item["entry"] for item in pairs),
        "publishedAsAVariantOfTheMainEntry": sum(bool(item["variantOf"]) for item in pairs),
        "neither": [f"{item['lemma']} ({item['partOfSpeech']})" for item in pairs if not item["entry"] and not item["variantOf"]],
        "items": pairs,
    }

    # Inflected forms: can each selected form be found through its lemma?
    index_en = json.loads(files[manifest["files"]["searchEnglish"]["path"]])
    english = {key: [(index_en["entries"][position][1], match) for position, match in items] for key, items in index_en["keys"]}
    forms_section = None
    if selection is not None:
        chosen_forms = [item for item in selection["entries"] if item["strata"][0] in ("inflected-forms", "irregular-forms")]
        reachable = []
        unreachable = []
        for item in chosen_forms:
            lemmas = sorted({lemma for lemma, match in english.get(search_key(item["lemma"]), []) if match == "form"})
            (reachable if lemmas else unreachable).append(f"{item['lemma']} -> {', '.join(lemmas)}" if lemmas else item["lemma"])
        added = [item for item in selection["entries"] if item["strata"][0] == "lemma-of-form"]
        spellings = [item for item in selection["entries"] if item["strata"][0] == "main-spelling"]
        forms_section = {
            "selectedInflectedForms": len(chosen_forms),
            "reachableThroughTheirLemma": len(reachable),
            "reachable": reachable,
            "unreachable": unreachable,
            "entriesAddedOnlyForInflectedForms": len(added),
            "entriesAddedOnlyAsMainSpellings": len(spellings),
            "addedSamples": [f"{item['lemma']} ({item['partOfSpeech']}) for {', '.join(item.get('neededBy', []))}" for item in (added + spellings)[:30]],
        }

    # Size and performance.
    sizes = {path: len(data) for path, data in files.items()}
    shards = [item["path"] for item in manifest["files"]["entries"]]
    gzip_total = sum(len(gzip.compress(data, compresslevel=9, mtime=0)) for path, data in files.items() if path.endswith(".json"))
    performance = {
        "contentBytes": sum(sizes.values()),
        "contentBytesGzip": gzip_total,
        "shards": len(shards),
        "largestShardBytes": max(sizes[path] for path in shards),
        "indexBytes": {"search-en": manifest["files"]["searchEnglish"]["bytes"], "search-pt": manifest["files"]["searchPortuguese"]["bytes"]},
        "cefrBytes": manifest["files"]["cefr"]["bytes"] if manifest["files"]["cefr"] else 0,
        "pipelineSeconds": seconds,
        "peakMemoryMb": peak_mb,
    }

    ids = build["ids"]
    id_section = {
        "newEntries": len(ids["newEntries"]),
        "retiredEntries": len(ids["retiredEntries"]),
        "newSenses": ids["newSenses"],
        "keptSenses": ids["keptSenses"],
        "keptBySimilarity": len(ids["keptBySimilarity"]),
        "keptByOccurrenceWithChangedLabels": len(ids.get("keptByOccurrence", [])),
        "retiredSenses": len(ids["retiredSenses"]),
        "ambiguous": len(ids["warnings"]),
    }

    # Selection against the build.
    selection_section = None
    if selection is not None:
        published = {(entry["lemma"], entry["partOfSpeech"]) for entry in entries}
        missing = [item for item in selection["entries"] if (item["lemma"], item["partOfSpeech"]) not in published]
        # Exclusions name the Dictionary part of speech, so they join the selection on (lemma, part of speech).
        excluded_entries: dict[tuple[str, str], str] = {}
        for item in build["exclusions"]["entries"]:
            reason = item["reason"] + (f" -> {item['target']}" if item.get("target") else "")
            excluded_entries.setdefault((item["term"], item["partOfSpeech"]), reason)

        def why(item: dict[str, Any]) -> str:
            reason = excluded_entries.get((item["lemma"], item["partOfSpeech"]))
            if reason:
                return reason
            if (item["lemma"], item["partOfSpeech"]) in variant_of:
                return "published as a variant"
            return "not in the input"

        reasons = Counter(why(item).split(" -> ")[0] for item in missing)
        selection_section = {
            "selected": len(selection["entries"]),
            "published": len(selection["entries"]) - len(missing),
            "notPublished": dict(reasons.most_common()),
            "accountedFor": len(selection["entries"]) - len(missing) + sum(reasons.values()) == len(selection["entries"]),
            "notPublishedItems": [f"{item['lemma']} ({item['partOfSpeech']}): {why(item)}" for item in missing][:80],
            "notPublishedByStratum": dict(Counter(stratum for item in missing for stratum in item["strata"][:1])),
            "publishedOutsideTheSelection": sorted(f"{lemma} ({part})" for lemma, part in published - {(item["lemma"], item["partOfSpeech"]) for item in selection["entries"]})[:20],
        }

    return {
        "format": QUALITY_FORMAT,
        "dictionaryVersion": manifest["version"],
        "release": build["release"],
        "input": build["input"],
        "lexical": lexical,
        "portuguese": portuguese,
        "cefr": cefr_section,
        "enrichment": enrichment,
        "variants": variants,
        "inflectedForms": forms_section,
        "performance": performance,
        "ids": id_section,
        "selection": selection_section,
        "limits": "Counts describe coverage and shape. They do not show that a definition, translation or level is right; see the linguistic review.",
    }


def quality_markdown(report: dict[str, Any]) -> str:
    def block(title: str, values: dict[str, Any] | None) -> list[str]:
        if values is None:
            return []
        lines = [f"## {title}", "", "| Measure | Value |", "| --- | --- |"]
        for name, value in values.items():
            if isinstance(value, (dict, list)):
                value = json.dumps(value, ensure_ascii=False)
            lines.append(f"| {name} | {str(value).replace('|', '/').replace(chr(10), ' ')} |")
        return lines + [""]

    variants = dict(report["variants"])
    items = variants.pop("items")
    lines = [f"# Dictionary {report['dictionaryVersion']}: quality report", "", report["limits"], "",
             f"Input: `{report['input']['file']}`, sha256 `{report['input']['sha256']}`. Release build: {report['release']}.", ""]
    lines += block("Lexical coverage", report["lexical"]) + block("Portuguese coverage", report["portuguese"]) + block("CEFR", report["cefr"])
    lines += block("Enrichment", report["enrichment"]) + block("Spelling variants", variants)
    if items:
        lines += ["| Spelling | Own entry | Variant of | Senses | Its variants | Spelling definitions |", "| --- | --- | --- | --- | --- | --- |"]
        lines += [f"| {item['lemma']} ({item['partOfSpeech']}) | {item['entry']} | {', '.join(item['variantOf'])} | {item.get('senses', '')} | {', '.join(item.get('variants', []))} | {'; '.join(item.get('spellingDefinitions', []))[:160]} |" for item in items]
        lines.append("")
    lines += block("Inflected forms", report["inflectedForms"])
    lines += block("Size and performance", report["performance"]) + block("Ids", report["ids"]) + block("Selection", report["selection"])
    return "\n".join(lines) + "\n"


# --- Review sample ----------------------------------------------------------------------------------------

REVIEW_SALT = "dictionary-pilot-01-review"
# (group, how many, description). Groups are filled in this order; an entry is reviewed once.
REVIEW_GROUPS = (
    ("many-senses", 8, "Entries with 8 or more senses"),
    ("cefr-conflict", 5, "Entries whose CEFR sources disagree"),
    ("advanced", 8, "Entries listed at C1 or C2"),
    ("no-translation", 6, "Entries without any Portuguese translation"),
    ("spelling-variant", 6, "US and UK spellings selected as pairs"),
    ("phrasal-verb", 5, "Phrasal verbs"),
    ("idiom-expression", 5, "Idioms and expressions"),
    ("core-a1-b2", 7, "Other entries, A1 to B2 or unclassified"),
)


def _review_order(entry_id: str) -> bytes:
    import hashlib

    return hashlib.sha256(f"{REVIEW_SALT}\t{entry_id}".encode("utf-8")).digest()


def review_sample(build_dir: Path, selection: dict[str, Any] | None) -> list[tuple[str, dict[str, Any], list[dict[str, Any]]]]:
    """(group, entry, CEFR assessments) for 50 entries, chosen by hash order inside each group."""
    manifest, entries, cefr, _, _ = _load(build_dir)
    levels_of = {item["entryId"]: item["assessments"] for item in (cefr or {"entries": []})["entries"]}
    variant_keys = {(item["lemma"], item["partOfSpeech"]) for item in (selection or {"entries": []})["entries"] if "spelling-variants" in item["strata"]}

    def has_translation(entry):
        return any(sense["translations"] for sense in entry["senses"]) or bool(entry["unassignedTranslations"])

    tests = {
        "many-senses": lambda entry: len(entry["senses"]) >= 8,
        "cefr-conflict": lambda entry: len({item["source"] for item in levels_of.get(entry["id"], [])}) > 1 and len({item["level"] for item in levels_of.get(entry["id"], [])}) > 1,
        "advanced": lambda entry: any(item["level"] in ("C1", "C2") for item in levels_of.get(entry["id"], [])),
        "no-translation": lambda entry: not has_translation(entry),
        "spelling-variant": lambda entry: (entry["lemma"], entry["partOfSpeech"]) in variant_keys,
        "phrasal-verb": lambda entry: entry["kind"] == "phrasal_verb",
        "idiom-expression": lambda entry: entry["kind"] in ("idiom", "expression"),
        "core-a1-b2": lambda entry: True,
    }
    ordered = sorted(entries, key=lambda entry: _review_order(entry["id"]))
    taken: set[str] = set()
    sample = []
    for group, size, _ in REVIEW_GROUPS:
        for entry in [entry for entry in ordered if entry["id"] not in taken and tests[group](entry)][:size]:
            taken.add(entry["id"])
            sample.append((group, entry, levels_of.get(entry["id"], [])))
    return sample


def review_markdown(build_dir: Path, selection: dict[str, Any] | None, title: str) -> str:
    manifest, _, _, build, _ = _load(build_dir)
    sample = review_sample(build_dir, selection)
    lines = [
        f"# {title}",
        "",
        f"Dictionary {manifest['version']}, built from `{build['input']['file']}` (sha256 `{build['input']['sha256'][:12]}…`). "
        f"{len(sample)} entries, chosen by `report-dictionary --review` in fixed groups and a hash order (salt `{REVIEW_SALT}`), not by hand.",
        "",
        "**Status: not reviewed.** The pipeline's tests check structure, provenance and consistency. They do not show that a definition, "
        "a translation, its variety or a CEFR level is right. Each entry below needs a human check; mark the boxes and add notes.",
        "",
        "Legend:",
        "- **pt-PT**: tagged Portugal or European in Wiktionary;",
        "- **unmarked**: no variety in Wiktionary, shown as such and never as pt-PT;",
        "- **on sense sN**: tied to one sense safely;",
        "- **group \"…\"**: only grouped by the translation table's gloss.",
        "",
        "| Group | Entries |",
        "| --- | --- |",
        *[f"| {description} | {sum(1 for item in sample if item[0] == group)} |" for group, _, description in REVIEW_GROUPS],
        "",
    ]
    for number, (group, entry, assessments) in enumerate(sample, 1):
        page = entry["provenance"][0].get("ref") or entry["lemma"]
        url = "https://en.wiktionary.org/wiki/" + page.replace(" ", "_")
        cefr = "; ".join(f"{item['level']} ({item['source']}, {item.get('ref', '')})" for item in assessments) or "Unclassified"
        lines += [
            f"## {number}. {entry['lemma']} ({entry['partOfSpeech']}{', ' + entry['kind'].replace('_', ' ') if entry['kind'] != 'word' else ''})",
            "",
            f"- **Group:** {dict((g, d) for g, _, d in REVIEW_GROUPS)[group]}",
            f"- **Id:** `{entry['id']}`",
            f"- **CEFR:** {cefr}",
            f"- **IPA:** {', '.join(p['ipa'] + (' (' + p['region'] + ')' if p['region'] else '') for p in entry['pronunciations'][:3]) or 'none'}",
            f"- **Variants:** {', '.join(v['text'] + (' (' + (v['region'] or ', '.join(v.get('labels', []))) + ')' if v['region'] or v.get('labels') else '') for v in entry['variants']) or 'none'}",
            f"- **Provenance:** Wiktionary, page [{page}]({url}), enwiktionary dump 2026-10-01 via Kaikki (CC BY-SA 4.0)",
            "",
            f"**Senses ({len(entry['senses'])}):**",
            "",
        ]
        for sense in entry["senses"][:8]:
            tags = ", ".join(dict.fromkeys(filter(None, [*sense["labels"], sense["register"], sense["region"]])))
            lines.append(f"- `{sense['id']}` {('*(' + tags + ')* ') if tags else ''}{sense['definition']}")
            for translation in sense["translations"]:
                lines.append(f"  - PT on sense {sense['id']}: **{translation['text']}** ({translation['variety']}{', ' + ', '.join(translation['labels']) if translation['labels'] else ''})")
            for example in sense["examples"][:1]:
                lines.append(f"  - Example: \"{example['text'].replace(chr(10), ' / ')}\"")
        if len(entry["senses"]) > 8:
            lines.append(f"- … {len(entry['senses']) - 8} more senses in the build")
        lines += ["", "**Portuguese translations not tied to a sense:**", ""]
        groups = entry["unassignedTranslations"]
        if not groups and not any(sense["translations"] for sense in entry["senses"]):
            lines.append("- None: Wiktionary has no usable Portuguese translation for this entry.")
        elif not groups:
            lines.append("- None.")
        for item in groups[:6]:
            texts = ", ".join(f"{t['text']} ({t['variety']}{', ' + ', '.join(t['labels']) if t['labels'] else ''})" for t in item["translations"])
            lines.append(f"- group \"{item['gloss'] or 'no gloss'}\": {texts}")
        if len(groups) > 6:
            lines.append(f"- … {len(groups) - 6} more groups in the build")
        # As a reader would see them: each translation once, with how many places hold it (distinctTranslations).
        places: dict[tuple[str, str], list[str]] = {}
        for sense in entry["senses"]:
            for translation in sense["translations"]:
                places.setdefault((translation["variety"], translation["text"].lower()), []).append(sense["id"])
        for item in groups:
            for translation in item["translations"]:
                places.setdefault((translation["variety"], translation["text"].lower()), []).append("group")
        if any(len(where) > 1 for where in places.values()):
            shown = ", ".join(f"{text} ({variety}, {len(where)} places)" for (variety, text), where in places.items() if len(where) > 1)
            lines += ["", f"Shown once in the interface, though repeated in the source: {shown}."]
        lines += [
            "",
            "Review: [ ] definitions  [ ] translations and their variety  [ ] CEFR level  [ ] examples. Notes: —",
            "",
        ]
    return "\n".join(lines)
