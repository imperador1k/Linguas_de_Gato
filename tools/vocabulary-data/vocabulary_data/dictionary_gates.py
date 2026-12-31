"""check-dictionary: the quality gates of an expansion (docs/DICTIONARY.md §19). It reads builds and changes nothing.

    python -m vocabulary_data check-dictionary expansion-01 --previous release-check-02 --twin expansion-01-rebuild

Each gate lists failures (they block the build) and notes (for a person to read). Entries already published are held to
the rules about integrity, but not to the selection rules added since: their ids must stay, so what they miss is a note.
The last gate compares every old entry with its new version, field by field; a change that no rule explains is a failure.
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from .dictionary import LIMITS, validate_dictionary
from .dictionary_audit import _LITERAL_SENSE, _POINTER_ONLY, _places
from .dictionary_labels import label_category
from .dictionary_quality import _load
from .dictionary_cefr import OCTANOVE
from .manifest import SourceRegister
from .wiktextract import _SOUND_FORM, MAX_RELATED_WORDS, MAX_SOUNDS, PROPER_NOUN_LABEL, example_problem, list_note, spelling_twins

GATES_FORMAT = "linguas-de-gato-dictionary-gates"
GATES = {
    "contracts": "The files match the contracts: manifest, checksums, entry fields, limits, indexes.",
    "usable-senses": "Every new entry has a sense that is not obsolete, archaic, literal-only or a pointer.",
    "inflected-forms": "No new entry is only an inflected form of another word.",
    "translations": "No translation is malformed or repeated in its sense or gloss group, and none that a rule excluded is published.",
    "duplicates": "No two entries share a lemma and part of speech, no new entry is another entry's spelling, no new entry repeats a definition.",
    "labels": "Every label is in the vocabulary of dictionary_labels.py, and none is Wiktextract bookkeeping.",
    "provenance": "Every entry, sense, translation, pronunciation, variant and example names a source of the manifest, and every entry its Wiktionary page.",
    "ids": "Every published entry and sense id is still there, for the same word and the same definition, unless the selection retires the entry and says why.",
    "limits": "No published list was cut at a contract limit without being reported.",
    "sources": "Every source in the manifest and behind the selection is approved for redistribution, with its licence and attribution; only public Octanove C1/C2 level metadata is accepted.",
    "public-data": "No frequency rank, frequency list or internal learner-scale data is in the public files, and the number in the search indexes is the count of languages.",
    "selection": "The build holds exactly the entries of the selection.",
    "closed-lists": "Months, countries and languages are marked as proper nouns and keep their capital; each contraction shows its expanded form and never a single Portuguese equivalent.",
    "determinism": "A second build from the same inputs is identical, byte for byte.",
    "changes": "Every change to an entry published before is explained by a rule.",
}
_OLD = {"obsolete", "archaic"}
_NOT_PUBLIC = re.compile(r"google|n-?gram|wordfreq|cefr|octanove", re.IGNORECASE)
_INFLECTED = re.compile(
    r"^(?:(?:simple |alternative )?(?:plural|singular|past(?: tense| participle)?|present participle|gerund|comparative|superlative|third-person singular[\w ]*)"
    r"(?: form)?(?: and (?:past|present) participle)?|inflection|(?:first|second|third)-person [\w -]+) (?:form )?of \S+", re.IGNORECASE)
_BAD_TRANSLATION = re.compile(r"[/()\[\]{}<>|=;:*_]|\s{2}|^\s|\s$|^-|\d{2}|\s(?:m|f|fna)(?=\s|$)")


def _files(folder: Path) -> dict[str, bytes]:
    return {path.relative_to(folder).as_posix(): path.read_bytes() for path in sorted((folder / "content").rglob("*")) if path.is_file()}


def _translations(entry: dict[str, Any]) -> Counter:
    return Counter(f"{item['text']} [{item['variety']}]" for _, items in _places(entry) for item in items)


def _expansion_shown(definition: str, expansion: str) -> bool:
    """"Contraction of is + not", "do not", "I am": the words of the expansion, in order, whatever joins them."""
    words = [re.escape(word) for word in expansion.split()]
    return re.search(r"\b" + r"\b[\s+“”\"'’,]+".join(words) + r"\b", definition, re.IGNORECASE) is not None


def _explain(field: str, old: dict[str, Any], new: dict[str, Any], removed: list[str], added: list[str], context: dict[str, Any]) -> str | None:
    """The rule behind a change to a published entry, or None."""
    key = (old["lemma"], old["partOfSpeech"])
    excluded = context["excluded"]
    if field == "related":
        if all(item.split(" ", 1)[1] in context["new"] for item in added) and all(item.split(" ", 1)[1] in context["retired"] for item in removed):
            return "; ".join([*(["links to entries new in this version"] if added else []), *(["links to retired entries"] if removed else [])])
        return None
    if field == "kind":
        return "one word is not an idiom" if (old["kind"], new["kind"]) == ("idiom", "word") and " " not in old["lemma"] else None
    if field == "forms":
        kept = [item for item in old["forms"] if not item["text"].startswith("of ") and not item["text"].endswith("(see usage note)")]
        return "remarks of the headword line are not forms" if kept == new["forms"] else None
    if field == "translations":
        reasons = {excluded["translations"].get((*key, item.rsplit(" [", 1)[0])) for item in removed}
        if None in reasons or not all(reason.startswith("brazilian-only") or reason in ("corrected", "pre-reform-spelling") for reason in reasons) or any((*key, item.rsplit(" [", 1)[0]) not in context["corrected"] for item in added):
            return None
        return "; ".join([*(["left out by rule: " + ", ".join(sorted(reasons))] if removed else []), *(["added by a correction or in today's spelling, with its page"] if added else [])])
    if field == "synonyms":
        # A synonym list is cut at a limit: the words that follow take the places the notes left, sense by sense.
        senses = lambda items: Counter(item.split(" ", 1)[0] for item in items)  # noqa: E731
        notes_only = all(list_note(item.split(" ", 1)[1]) for item in removed)
        filled = all(senses(added)[sense] <= senses(removed)[sense] for sense in senses(added))
        full = all(sum(1 for sense in new["senses"] if sense["id"] == sense_id and len(sense["synonyms"]) == MAX_RELATED_WORDS) for sense_id in senses(added))
        if notes_only and (not added or (filled and full)):
            return "; ".join(["headings and notes of thesaurus lists are not synonyms", *(["the next words of the list take their places"] if added else [])])
        return None
    if field == "examples":
        texts = [json.loads(item)[1]["text"] for item in removed]
        return "a quotation's web address is not an example" if not added and all(example_problem({}, text) == "citation" for text in texts) else None
    if field == "pronunciation labels":
        return "the source's own labels for a transcription" if not removed else None
    if field == "pronunciations":
        forms = {item["ipa"] for item in new["pronunciations"] if any(_SOUND_FORM.match(label) for label in item.get("labels", []))}
        known = {item["ipa"] for item in old["pronunciations"]} | forms
        split = {item.rsplit(" ", 1)[0] for item in added}
        reasons = {excluded["pronunciations"].get((*key, item.rsplit(" ", 1)[0])) or ("one item for each region" if item.rsplit(" ", 1)[0] in split else None) for item in removed}
        if None in reasons or (split - known and len(old["pronunciations"]) < 10):
            return None
        return "; ".join(sorted({*reasons, *(["one item for each region"] if split & known else []), *(["the limit is now 24"] if split - known else []), *(["strong or weak form, with the note of the source"] if split & forms else [])}))
    if field == "variants":
        reasons = {excluded["variants"].get((*key, item)) for item in removed}
        spellings = context["spellings"]
        if None not in reasons and all((item, *key) in spellings for item in added):
            return "; ".join([*(["left out by rule: " + ", ".join(sorted(reasons))] if removed else []), *(["spelling the source declares, added by the new selection"] if added else [])])
    return None


def _field_changes(old: dict[str, Any], new: dict[str, Any]) -> list[tuple[str, list[str], list[str]]]:
    def lists(entry: dict[str, Any]) -> dict[str, Counter]:
        return {
            "translations": _translations(entry),
            "pronunciations": Counter(f"{item['ipa']} {item['region'] or '-'}" for item in entry["pronunciations"]),
            "pronunciation labels": Counter(f"{item['ipa']} {item['region'] or '-'} {', '.join(item['labels'])}" for item in entry["pronunciations"] if item.get("labels")),
            "variants": Counter(item["text"] for item in entry["variants"]),
            "related": Counter(f"{item['relation']} {item['entryId']}" for item in entry["related"]),
            "kind": Counter([entry["kind"]]),
            "forms": Counter(" ".join([item["text"], *item["labels"]]) for item in entry["forms"]),
            "other": Counter(
                [json.dumps([name, entry.get(name)], ensure_ascii=False, sort_keys=True) for name in ("lemma", "partOfSpeech", "spelling", "provenance")]
                + [json.dumps([sense["id"], {key: value for key, value in sense.items() if key not in ("translations", "synonyms", "examples")}], ensure_ascii=False, sort_keys=True) for sense in entry["senses"]]
            ),
            "synonyms": Counter(f"{sense['id']} {item}" for sense in entry["senses"] for item in sense["synonyms"]),
            "examples": Counter(json.dumps([sense["id"], item], ensure_ascii=False, sort_keys=True) for sense in entry["senses"] for item in sense["examples"]),
        }

    before, after = lists(old), lists(new)
    return [(name, sorted((before[name] - after[name]).elements()), sorted((after[name] - before[name]).elements())) for name in before if before[name] != after[name]]


def gate_report(build_dir: Path, previous_dir: Path, selection: dict[str, Any], register: SourceRegister, twin_dir: Path | None) -> dict[str, Any]:
    manifest, entries, cefr, build, _ = _load(build_dir)
    # The previously deployed public folder has no private build report.
    previous = previous_dir / "content" / "dictionary"
    previous_manifest = json.loads((previous / "manifest.json").read_bytes())
    old_entries = [entry for file in previous_manifest["files"]["entries"]
                   for entry in json.loads((previous / file["path"]).read_bytes())["entries"]]
    old_by_id = {entry["id"]: entry for entry in old_entries}
    by_id = {entry["id"]: entry for entry in entries}
    new = [entry for entry in entries if entry["id"] not in old_by_id]
    chosen = {(item["lemma"], item["partOfSpeech"]): item for item in selection["entries"]}
    failures: dict[str, list[str]] = defaultdict(list)
    notes: dict[str, list[str]] = defaultdict(list)

    failures["contracts"] = validate_dictionary(build_dir / "content" / "dictionary")
    failures["contracts"].extend(f"previous: {issue}" for issue in validate_dictionary(previous))

    for entry in entries:
        usable = [sense for sense in entry["senses"] if not (_OLD & set(sense["labels"]) or _LITERAL_SENSE.match(sense["definition"].strip()) or _POINTER_ONLY.match(sense["definition"].strip()))]
        if not usable:
            (notes if entry["id"] in old_by_id else failures)["usable-senses"].append(entry["id"])
        if entry["senses"] and all(_INFLECTED.match(sense["definition"]) for sense in entry["senses"]):
            (notes if entry["id"] in old_by_id else failures)["inflected-forms"].append(f"{entry['id']}: {entry['senses'][0]['definition']}")

    excluded: dict[str, dict[tuple[str, str | None, str], str]] = {"translations": {}, "pronunciations": {}, "variants": {}}
    for kind, name in (("translations", "translation"), ("pronunciations", "ipa"), ("variants", "variant")):
        for item in build["exclusions"].get(kind, []):
            excluded[kind][item["term"], item["partOfSpeech"], item[name]] = item["reason"]
    by_rule = {(item["term"], item["partOfSpeech"], item["translation"]) for item in build["exclusions"]["translations"] if item["reason"].startswith("brazilian-only")}
    for entry in entries:
        for where, items in _places(entry):
            seen = Counter((item["text"].casefold(), item["variety"]) for item in items)
            failures["translations"] += [f"{entry['id']} {where}: {text} repeated" for (text, _), count in seen.items() if count > 1]
            for item in items:
                if _BAD_TRANSLATION.search(item["text"].removeprefix("-") if entry["partOfSpeech"] == "suffix" else item["text"]):
                    failures["translations"].append(f"{entry['id']} {where}: {item['text']!r} malformed")
                if item["variety"] == "unmarked" and (entry["lemma"], entry["partOfSpeech"], item["text"]) in by_rule:
                    failures["translations"].append(f"{entry['id']} {where}: {item['text']} was excluded and is published")

    keys = Counter((entry["lemma"], entry["partOfSpeech"]) for entry in entries)
    failures["duplicates"] += [f"{lemma} ({pos}) {count} times" for (lemma, pos), count in keys.items() if count > 1]
    for entry in entries:
        target = failures if entry["id"] not in old_by_id else notes
        for variant in entry["variants"]:
            if (variant["text"], entry["partOfSpeech"]) in keys:
                twin = next(item for item in entries if item["lemma"] == variant["text"] and item["partOfSpeech"] == entry["partOfSpeech"])
                # "story" is also a spelling of "storey" (the source says so), and a word of its own.
                declared = any((item["spelling"], item["target"], item["partOfSpeech"], item["outcome"]) == (variant["text"], entry["lemma"], entry["partOfSpeech"], "also-has-senses")
                               for item in build["spellingRelations"])
                both_old = twin["id"] in old_by_id and entry["id"] in old_by_id
                (notes if both_old or declared else failures)["duplicates"].append(f"{entry['id']} lists {variant['text']}, published as {twin['id']}" + (" (spelling pair)" if spelling_twins(variant["text"], entry["lemma"]) else ""))
        repeated = Counter((sense["definition"].casefold(), tuple(sense["labels"])) for sense in entry["senses"])
        target["duplicates"] += [f"{entry['id']}: {count}× {definition[:80]}" for (definition, _), count in repeated.items() if count > 1]

    sources = {source["id"] for source in manifest["sources"]}
    for entry in entries:
        labels = [label for sense in entry["senses"] for label in sense["labels"]] + [label for _, items in _places(entry) for item in items for label in item["labels"]]
        for label in labels + [label for item in entry["variants"] + entry["forms"] for label in item["labels"]]:
            if label_category(label) in ("error", "meta", "unknown"):
                failures["labels"].append(f"{entry['id']}: {label}")
        parts = [*entry["provenance"], *(item.get("provenance") for item in entry["variants"] + entry["pronunciations"] + entry["senses"]),
                 *(item.get("provenance") for _, items in _places(entry) for item in items), *(item.get("provenance") for sense in entry["senses"] for item in sense["examples"])]
        if any(not part or part.get("source") not in sources for part in parts):
            failures["provenance"].append(f"{entry['id']}: an item without a known source")
        if not any(part.get("ref") == entry["lemma"] for part in entry["provenance"]):
            failures["provenance"].append(f"{entry['id']}: no Wiktionary page")
        if len(entry["pronunciations"]) == MAX_SOUNDS or len(entry["senses"]) == LIMITS["senses"]:
            notes["limits"].append(f"{entry['id']}: {len(entry['pronunciations'])} pronunciations, {len(entry['senses'])} senses")
    for kind, items in build["exclusions"].items():
        notes["limits"] += [f"cut and reported: {count} {kind} of {lemma} ({pos})" for (lemma, pos), count in sorted(Counter((item["term"], item["sourcePartOfSpeech"]) for item in items if item["reason"] == "limit").items())]

    retired = {(item["lemma"], item["partOfSpeech"]) for item in selection.get("retired", []) if item["reason"]}
    for entry_id, old in old_by_id.items():
        entry = by_id.get(entry_id)
        if entry is None and (old["lemma"], old["partOfSpeech"]) in retired:
            notes["ids"].append(f"{entry_id}: retired")
            continue
        if entry is None or (entry["lemma"], entry["partOfSpeech"]) != (old["lemma"], old["partOfSpeech"]):
            failures["ids"].append(f"{entry_id}: missing, or another word")
            continue
        definitions = {sense["id"]: sense["definition"] for sense in entry["senses"]}
        failures["ids"] += [f"{entry_id}#{sense['id']}: missing, or another definition" for sense in old["senses"] if definitions.get(sense["id"]) != sense["definition"]]
        failures["ids"] += [f"{entry_id}#{sense_id}: a new sense in an old entry" for sense_id in definitions.keys() - {sense["id"] for sense in old["senses"]}]

    behind = {item["source"] for item in selection["inputs"]} if isinstance(selection["inputs"], list) else {"(old selection format)"}
    for source_id in sorted(sources | behind):
        status = register.sources.get(source_id, {}).get("status")
        if status != "approved":
            failures["sources"].append(f"{source_id}: {status or 'not in the register'}")
    for source in manifest["sources"]:
        if not source["attribution"] or urlsplit(source["licence"]["url"]).scheme != "https" or source["distribution"] != "public":
            failures["sources"].append(f"{source['id']}: attribution, licence or distribution missing")
        if source["layer"] == "cefr":
            if (source["id"] != OCTANOVE.id or source["version"] != OCTANOVE.version
                    or source["levels"] != list(OCTANOVE.levels) or source["licence"] != OCTANOVE.licence
                    or source["attribution"] != register.sources[OCTANOVE.id]["attribution"]):
                failures["sources"].append(f"{source['id']}: unapproved CEFR metadata")
    if OCTANOVE.id in behind and not cefr:
        failures["sources"].append("Octanove selection requires the public level layer")

    public = build_dir / "content" / "dictionary"
    for where, text in (("LICENSE.txt", (public / "LICENSE.txt").read_text(encoding="utf-8")), ("manifest.json sources", json.dumps(manifest["sources"]))):
        # Octanove's required attribution links to the shared olp-en-cefrj repository.
        if cefr:
            text = text.replace("https://github.com/openlanguageprofiles/olp-en-cefrj", "")
        forbidden = re.compile(r"google|n-?gram|wordfreq|cefr[-_ ]?j", re.IGNORECASE) if cefr else _NOT_PUBLIC
        failures["public-data"] += [f"{where}: {word}" for word in sorted(set(forbidden.findall(text)))]
    for entry in entries:
        if entry["frequency"] is not None:
            failures["public-data"].append(f"{entry['id']}: a frequency rank")
        labels = {label for item in [*entry["senses"], *entry["variants"], *entry["forms"], *(item for _, items in _places(entry) for item in items)] for label in item["labels"]}
        failures["public-data"] += [f"{entry['id']}: label {label}" for label in sorted(labels) if _NOT_PUBLIC.search(label)]
    for item in ("searchEnglish", "searchPortuguese"):
        for row in json.loads((public / manifest["files"][item]["path"]).read_text(encoding="utf-8"))["entries"]:
            languages = chosen.get((row[1], row[2]), {}).get("evidence", {}).get("languages")
            # The selection counts the best etymology and the build all of them, so the build's number is never smaller.
            if row[5] is None or (languages is not None and row[5] < languages):
                failures["public-data"].append(f"{item} {row[0]}: {row[5]} is not the count of languages")

    expected = {key for key, item in chosen.items() if item["stratum"] != "spelling"}
    if "target" in selection and len(expected) != selection["target"]:
        failures["selection"].append(f"Expected {selection['target']} selected entries, found {len(expected)}.")
    classified = {row["entryId"] for row in (cefr or {}).get("entries", [])}
    for entry in entries:
        assigned = chosen.get((entry["lemma"], entry["partOfSpeech"]), {})
        if assigned.get("stratum") == "advanced" and entry["id"] not in classified:
            failures["selection"].append(f"{entry['id']}: advanced entry without a published CEFR match")
    failures["selection"] += [f"{lemma} ({pos}) is selected and not built" for lemma, pos in sorted(expected - set(keys))]
    failures["selection"] += [f"{lemma} ({pos}) is built and not selected" for lemma, pos in sorted(set(keys) - expected)]

    for entry in entries:
        item = chosen.get((entry["lemma"], entry["partOfSpeech"]), {})
        category = item.get("category")
        if category == "contraction":
            text = " | ".join([sense["definition"] for sense in entry["senses"]] + [group["gloss"] or "" for group in entry["unassignedTranslations"]])
            missing = [value for value in item["expansions"] if not _expansion_shown(text, value)]
            if len(missing) == len(item["expansions"]):
                failures["closed-lists"].append(f"{entry['id']}: no definition or gloss shows {' or '.join(missing)}")
            elif missing:
                notes["closed-lists"].append(f"{entry['id']}: no definition shows {', '.join(missing)}")
            if any(len(items) == 1 for _, items in _places(entry)):
                failures["closed-lists"].append(f"{entry['id']}: a single Portuguese equivalent")
            linked = {link["entryId"] for link in entry["related"]}
            notes["closed-lists"] += [f"{entry['id']}: {lemma} ({pos}) is not an entry to link to" for lemma, pos in item["links"]
                                      if not any(by_id[target]["lemma"] == lemma and by_id[target]["partOfSpeech"] == pos for target in linked if target in by_id)]
        elif category:
            named = [sense for sense in entry["senses"] if PROPER_NOUN_LABEL in sense["labels"]]
            if not entry["lemma"][0].isupper() or (category != "language" and len(named) != len(entry["senses"])):
                failures["closed-lists"].append(f"{entry['id']}: not marked as a proper noun, or without its capital")
            elif not named:
                notes["closed-lists"].append(f"{entry['id']}: the source gives the language as a common noun")

    if twin_dir is None:
        notes["determinism"].append("not checked: no second build was given")
    else:
        first, second = _files(build_dir), _files(twin_dir)
        failures["determinism"] += [name for name in sorted(first.keys() | second.keys()) if first.get(name) != second.get(name)]
        failures["determinism"] += [name for name in ("ids.json", "build-report.json") if (build_dir / name).read_bytes() != (twin_dir / name).read_bytes()]

    applied = build.get("corrections", {}).get("applied", [])
    context = {"excluded": excluded, "new": {entry["id"] for entry in new}, "retired": old_by_id.keys() - by_id.keys(),
               "corrected": {(item["lemma"], item["partOfSpeech"], value["text"]) for item in applied if item["kind"] == "translation" for value in item["add"]}
               | {(item["term"], item["partOfSpeech"], item["replacedBy"]) for item in build["exclusions"]["translations"] if item.get("replacedBy")},
               "spellings": {(item["lemma"], target, item["partOfSpeech"]) for item in selection["entries"] for target in item.get("spellingOf", [])}}
    changes = []
    for entry_id, old in old_by_id.items():
        if entry_id not in by_id:
            continue
        for field, removed, added in _field_changes(old, by_id[entry_id]):
            reason = _explain(field, old, by_id[entry_id], removed, added, context)
            changes.append({"entry": entry_id, "field": field, "removed": removed, "added": added, "reason": reason})
            if reason is None:
                failures["changes"].append(f"{entry_id} {field}: removed {removed[:3]}, added {added[:3]}")

    return {
        "format": GATES_FORMAT,
        "build": manifest["version"],
        "previous": previous_manifest["version"],
        "passed": not any(failures.values()),
        "counts": {"entries": len(entries), "new": len(new), "kept": len(entries) - len(new), "senses": sum(len(entry["senses"]) for entry in entries)},
        "gates": [{"id": gate, "description": text, "failures": failures[gate], "notes": notes[gate]} for gate, text in GATES.items()],
        "changes": changes,
    }


def gates_markdown(report: dict[str, Any]) -> str:
    lines = [
        f"# Dictionary {report['build']}: quality gates",
        "",
        f"Compared with {report['previous']}. {report['counts']['entries']} entries ({report['counts']['new']} new), {report['counts']['senses']} senses. "
        + ("**Every gate passes.**" if report["passed"] else "**FAIL: at least one gate blocks this build.**"),
        "",
        "| Gate | Result | Notes | What it checks |",
        "| --- | --- | ---: | --- |",
        *[f"| `{gate['id']}` | {'FAIL: ' + str(len(gate['failures'])) if gate['failures'] else 'pass'} | {len(gate['notes'])} | {gate['description']} |" for gate in report["gates"]],
    ]
    for gate in report["gates"]:
        for title, items in (("failures", gate["failures"]), ("notes", gate["notes"])):
            if items:
                lines += ["", f"## `{gate['id']}`: {title} ({len(items)})", "", *[f"- {item}" for item in items]]
    lines += ["", f"## Changes to published entries ({len(report['changes'])})", "", "| Entry | Field | Removed | Added | Reason |", "| --- | --- | --- | --- | --- |"]
    cell = lambda items: "; ".join(items)[:400].replace("|", "\\|")  # noqa: E731
    lines += [f"| `{item['entry']}` | {item['field']} | {cell(item['removed'])} | {cell(item['added'])} | {item['reason'] or '**unexplained**'} |" for item in report["changes"]]
    return "\n".join(lines) + "\n"
