"""Stable dictionary ids: the versioned registry (docs/DICTIONARY.md §8).

Learners' saved words will point at these ids, so an id never changes meaning:
- an entry id is `en:<slug>:<part of speech>[:<n ≥ 2>]`, given once to one lemma
  in one part of speech; a retired id is never given out again, not even to
  the same lemma when it returns;
- sense ids are `s1`, `s2`… per entry, from `nextSense`, which only grows;
- a sense keeps its id when its definition is unchanged (after normalisation),
  including a definition repeated inside the entry (paired by labels, then in
  order of occurrence), or changed only a little and the match is unambiguous;
  any doubt gives a new id and a warning in the build report. Wiktionary sense ids are not used:
  they are not stable across dumps.

The registry mirrors `dictionaryIdRegistrySchema` (packages/shared/src/contracts/dictionary.ts).
"""

from __future__ import annotations

import copy
import json
import re
from collections import Counter
from dataclasses import dataclass, field
from difflib import SequenceMatcher
from pathlib import Path
from typing import Any

from .dictionary_keys import code_unit_key, gloss_key, slug

REGISTRY_FORMAT = "linguas-de-gato-dictionary-ids"
SCHEMA_VERSION = 1
DICTIONARY_ID = "en-pt"

# A changed definition keeps its sense id only when it is at least this similar to one old
# definition (difflib ratio on the normalised text) and ahead of every other candidate, on both
# sides, by at least MARGIN. From PLAUSIBLE up, an unmatched pair is reported as ambiguous.
SIMILAR = 0.75
MARGIN = 0.1
PLAUSIBLE = 0.5

_SEMVER = re.compile(r"^\d+\.\d+\.\d+$")
_ENTRY_ID = re.compile(r"^en:[a-z0-9]+(?:-[a-z0-9]+)*:[a-z]+(?::(?:[2-9]|[1-9]\d+))?$")
_SENSE_ID = re.compile(r"^s[1-9]\d{0,3}$")


class RegistryError(ValueError):
    pass


def parse_version(value: str) -> tuple[int, int, int]:
    if not isinstance(value, str) or not _SEMVER.match(value):
        raise RegistryError(f"Use a version like 1.0.0 (got {value!r}).")
    major, minor, patch = (int(part) for part in value.split("."))
    return major, minor, patch


def validate_registry(data: Any) -> list[str]:
    """The rules of dictionaryIdRegistrySchema."""
    if not isinstance(data, dict):
        return ["The registry must be a JSON object."]
    problems: list[str] = []
    expected = {"format": REGISTRY_FORMAT, "schemaVersion": SCHEMA_VERSION, "dictionaryId": DICTIONARY_ID}
    for key, value in expected.items():
        if data.get(key) != value:
            problems.append(f"{key} must be {value!r}.")
    if set(data) - {"format", "schemaVersion", "dictionaryId", "lastVersion", "entries"}:
        problems.append(f"Unknown fields: {sorted(set(data) - {'format', 'schemaVersion', 'dictionaryId', 'lastVersion', 'entries'})}.")
    if not isinstance(data.get("lastVersion"), str) or not _SEMVER.match(data["lastVersion"]):
        problems.append("lastVersion must be a version like 1.0.0.")
    ids: set[str] = set()
    for entry in data.get("entries") if isinstance(data.get("entries"), list) else []:
        where = entry.get("id") if isinstance(entry, dict) else "?"
        if not isinstance(entry, dict) or not isinstance(entry.get("id"), str) or not _ENTRY_ID.match(entry["id"]):
            problems.append(f"{where}: not a valid entry id.")
            continue
        if entry["id"] in ids:
            problems.append(f'Duplicate entry id "{entry["id"]}".')
        ids.add(entry["id"])
        if entry["id"].split(":")[2] != entry.get("partOfSpeech"):
            problems.append(f"{where}: the id does not end in its part of speech.")
        problems.extend(f"{where}: {problem}" for problem in _lifecycle_problems(entry))
        next_sense = entry.get("nextSense")
        if not isinstance(next_sense, int) or next_sense < 1:
            problems.append(f"{where}: nextSense must be a positive integer.")
            continue
        sense_ids: set[str] = set()
        for sense in entry.get("senses") or []:
            sense_id = sense.get("id") if isinstance(sense, dict) else None
            if not isinstance(sense_id, str) or not _SENSE_ID.match(sense_id):
                problems.append(f"{where}: invalid sense id {sense_id!r}.")
                continue
            if sense_id in sense_ids:
                problems.append(f'{where}: duplicate sense id "{sense_id}".')
            sense_ids.add(sense_id)
            if int(sense_id[1:]) >= next_sense:
                problems.append(f'{where}: "{sense_id}" is not below nextSense {next_sense}.')
            problems.extend(f"{where}/{sense_id}: {problem}" for problem in _lifecycle_problems(sense))
            if entry.get("status") == "retired" and sense.get("status") != "retired":
                problems.append(f"{where}: a retired entry has only retired senses.")
            if not isinstance(sense.get("gloss"), str) or not sense["gloss"].strip():
                problems.append(f"{where}/{sense_id}: missing gloss.")
            labels = sense.get("labels", [])
            if not isinstance(labels, list) or len(labels) > 16 or not all(isinstance(label, str) and label.strip() for label in labels) or labels != sorted(set(labels)):
                problems.append(f"{where}/{sense_id}: labels must be distinct, sorted strings.")
    return problems


def _lifecycle_problems(item: dict[str, Any]) -> list[str]:
    problems = []
    if item.get("status") not in ("active", "retired"):
        problems.append("status must be active or retired.")
    if not isinstance(item.get("introducedIn"), str) or not _SEMVER.match(item["introducedIn"]):
        problems.append("introducedIn must be a version.")
    if (item.get("status") == "retired") != (item.get("retiredIn") is not None):
        problems.append("a retired id records the version it was retired in, and only a retired one does.")
    return problems


def load_registry(path: Path) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as error:
        raise RegistryError(f"Cannot read the id registry {path.name}: {error}") from error
    problems = validate_registry(data)
    if problems:
        raise RegistryError("Invalid id registry:\n- " + "\n- ".join(problems))
    return data


@dataclass
class SenseMatch:
    """For each new sense, the old sense id it keeps (or None), and what the report needs to say."""

    old_ids: list[str | None]
    by_similarity: list[dict[str, Any]] = field(default_factory=list)
    by_occurrence: list[dict[str, Any]] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


Definition = tuple[str, tuple[str, ...]]
"""A sense as the registry compares it: its definition and its labels (labels, register, region), sorted."""


def _definition(value: str | Definition) -> Definition:
    return (value, ()) if isinstance(value, str) else (value[0], tuple(value[1]))


def match_senses(entry_id: str, old: list[tuple[str, str] | tuple[str, str, tuple[str, ...] | None]], new: list[str | Definition]) -> SenseMatch:
    """Pairs new definitions with old senses, never guessing between different meanings.

    `old` holds (id, gloss) or (id, gloss, labels) in registry order; labels are None for a sense
    recorded before labels were kept. `new` holds definitions, or (definition, labels), in the
    entry's sense order, which does not depend on the order of input lines.

    1. **Same definition** (gloss_key). Inside each group of equal definitions:
       a. senses with the same labels too (the canonical signature) are paired in order of occurrence;
       b. the rest of the group are paired in order of occurrence, up to the smaller count. Equal
          definitions say the same thing, so keeping an id here never changes what it means; a label
          change is logged.
       Occurrences left over on either side (a duplicate added or removed) go on to step 2.
    2. **Similar definition:** the pair is each other's best candidate by at least MARGIN and
       scores at least SIMILAR.
    Anything else is unmatched: the new sense gets a new id and the old one is retired.
    Plausible but unsafe pairs are reported as warnings.
    """
    new_items = [_definition(item) for item in new]
    old_items = [(item[0], item[1], item[2] if len(item) > 2 else None) for item in old]
    new_keys = [gloss_key(text) for text, _ in new_items]
    old_keys = [gloss_key(gloss) for _, gloss, _ in old_items]
    result = SenseMatch([None] * len(new_items))
    open_new = set(range(len(new_items)))
    open_old = set(range(len(old_items)))
    uneven: list[tuple[str, list[int], list[int]]] = []
    for key in sorted(set(new_keys) & set(old_keys)):
        news = [index for index, value in enumerate(new_keys) if value == key]
        olds = [index for index, value in enumerate(old_keys) if value == key]
        paired_new: set[int] = set()
        paired_old: set[int] = set()
        by_labels: dict[tuple[str, ...], list[int]] = {}
        for index in olds:
            if old_items[index][2] is not None:
                by_labels.setdefault(tuple(old_items[index][2]), []).append(index)
        for index in news:
            candidates = [j for j in by_labels.get(new_items[index][1], []) if j not in paired_old]
            if candidates:
                result.old_ids[index] = old_items[candidates[0]][0]
                paired_new.add(index)
                paired_old.add(candidates[0])
        rest_new = [index for index in news if index not in paired_new]
        rest_old = [index for index in olds if index not in paired_old]
        for index, j in zip(rest_new, rest_old):
            result.old_ids[index] = old_items[j][0]
            if old_items[j][2] is not None:
                result.by_occurrence.append({
                    "entry": entry_id, "sense": old_items[j][0], "definition": new_items[index][0],
                    "labelsBefore": list(old_items[j][2]), "labelsNow": list(new_items[index][1]),
                })
        paired_new.update(rest_new[: len(rest_old)])
        paired_old.update(rest_old[: len(rest_new)])
        if len(news) != len(olds):
            uneven.append((new_items[news[0]][0], news, olds))
        # Occurrences left over (a duplicate added or removed) go on to step 2, so a lightly
        # edited copy of a repeated definition can still keep its id.
        open_new.difference_update(paired_new)
        open_old.difference_update(paired_old)
    news, olds = sorted(open_new), sorted(open_old)
    scores = {(i, j): SequenceMatcher(None, new_keys[i], old_keys[j], autojunk=False).ratio() for i in news for j in olds}
    for i in news:
        if not olds:
            break
        ranked = sorted(olds, key=lambda j: (-scores[(i, j)], j))
        best = ranked[0]
        score = scores[(i, best)]
        rivals = [scores[(i, j)] for j in olds if j != best] + [scores[(k, best)] for k in news if k != i]
        if score >= SIMILAR and score - max(rivals, default=0.0) >= MARGIN:
            result.old_ids[i] = old_items[best][0]
            result.by_similarity.append({"entry": entry_id, "sense": old_items[best][0], "before": old_items[best][1], "now": new_items[i][0], "score": round(score, 3)})
        elif score >= PLAUSIBLE:
            candidates = ", ".join(f"{old_items[j][0]} ({scores[(i, j)]:.2f})" for j in ranked if scores[(i, j)] >= PLAUSIBLE)
            result.warnings.append(f'{entry_id}: "{new_items[i][0]}" could be {candidates}; not safe to reuse, so it gets a new id.')
    kept_ids = {old_id for old_id in result.old_ids if old_id is not None}
    for definition, group_new, group_old in uneven:
        added = sum(1 for index in group_new if result.old_ids[index] is None)
        removed = sum(1 for index in group_old if old_items[index][0] not in kept_ids)
        result.warnings.append(
            f'{entry_id}: the definition "{definition}" appears {len(group_new)} time(s) now and {len(group_old)} time(s) before; '
            f"{len(group_new) - added} kept, {added} new, {removed} retired."
        )
    # Two new senses never keep one old id (step 2 can pick the same best old sense twice only if MARGIN is 0).
    seen: set[str] = set()
    for index, old_id in enumerate(result.old_ids):
        if old_id is not None:
            if old_id in seen:
                raise RegistryError(f"{entry_id}: {old_id} was matched twice (a pipeline bug).")
            seen.add(old_id)
    return result


@dataclass
class IdAssignment:
    entry_ids: list[str]
    sense_ids: list[list[str]]
    registry: dict[str, Any]
    log: dict[str, Any]


def _sort_key(entry: dict[str, Any]) -> bytes:
    return code_unit_key(entry["id"])


def assign_ids(registry: dict[str, Any] | None, drafts: list[tuple[str, str, list[str | Definition]]], version: str) -> IdAssignment:
    """Ids for `drafts` ([(lemma, part of speech, [definition or (definition, labels)])]) in `version`,
    and the updated registry. Each sense's labels are recorded in the registry, so later versions can
    tell equal definitions apart.

    Every draft must have a non-empty slug (the caller reports the others).
    """
    parse_version(version)
    if registry is not None and parse_version(version) <= parse_version(registry["lastVersion"]):
        raise RegistryError(f"Version {version} must be newer than the registry's last version {registry['lastVersion']}.")
    entries: dict[str, dict[str, Any]] = {entry["id"]: copy.deepcopy(entry) for entry in (registry or {}).get("entries", [])}
    active = {(entry["lemma"], entry["partOfSpeech"]): entry["id"] for entry in entries.values() if entry["status"] == "active"}
    retired = {(entry["lemma"], entry["partOfSpeech"]) for entry in entries.values() if entry["status"] == "retired"}
    log: dict[str, Any] = {"newEntries": [], "retiredEntries": [], "newSenses": 0, "keptSenses": 0, "keptBySimilarity": [], "keptByOccurrence": [], "retiredSenses": [], "warnings": []}
    entry_ids: list[str | None] = [None] * len(drafts)

    # New lemmas in a fixed order, so the ":2" of two lemmas sharing a slug does not depend on input order.
    order = sorted(range(len(drafts)), key=lambda index: (f"en:{slug(drafts[index][0])}:{drafts[index][1]}", code_unit_key(drafts[index][0])))
    for index in order:
        lemma, pos, _ = drafts[index]
        if not slug(lemma):
            raise RegistryError(f'"{lemma}" has no slug.')
        existing = active.get((lemma, pos))
        if existing:
            entry_ids[index] = existing
            continue
        base = f"en:{slug(lemma)}:{pos}"
        candidate, number = base, 1
        while candidate in entries:
            number += 1
            candidate = f"{base}:{number}"
        if (lemma, pos) in retired:
            log["warnings"].append(f'"{lemma}" ({pos}) returns after its id was retired; it gets the new id {candidate}.')
        entries[candidate] = {"id": candidate, "lemma": lemma, "partOfSpeech": pos, "status": "active", "introducedIn": version, "retiredIn": None, "nextSense": 1, "senses": []}
        active[(lemma, pos)] = candidate
        entry_ids[index] = candidate
        log["newEntries"].append(candidate)

    sense_ids: list[list[str]] = []
    for index, (lemma, pos, definitions) in enumerate(drafts):
        entry = entries[entry_ids[index]]
        old = [(sense["id"], sense["gloss"], tuple(sense["labels"]) if "labels" in sense else None) for sense in entry["senses"] if sense["status"] == "active"]
        items = [_definition(definition) for definition in definitions]
        match = match_senses(entry["id"], old, items)
        log["keptBySimilarity"].extend(match.by_similarity)
        log["keptByOccurrence"].extend(match.by_occurrence)
        log["warnings"].extend(match.warnings)
        senses = {sense["id"]: sense for sense in entry["senses"]}
        ids: list[str] = []
        for (definition, labels), old_id in zip(items, match.old_ids):
            if old_id is None:
                old_id = f"s{entry['nextSense']}"
                entry["nextSense"] += 1
                senses[old_id] = {"id": old_id, "gloss": definition, "labels": list(labels), "status": "active", "introducedIn": version, "retiredIn": None}
                log["newSenses"] += 1
            else:
                senses[old_id].update(gloss=definition, labels=list(labels))
                log["keptSenses"] += 1
            ids.append(old_id)
        kept = set(ids)
        for sense_id, *_ in old:
            if sense_id not in kept:
                senses[sense_id].update(status="retired", retiredIn=version)
                log["retiredSenses"].append({"entry": entry["id"], "sense": sense_id, "gloss": senses[sense_id]["gloss"]})
        entry["senses"] = sorted(senses.values(), key=lambda sense: int(sense["id"][1:]))
        sense_ids.append(ids)

    published = set(entry_ids)
    for entry in entries.values():
        if entry["status"] == "active" and entry["id"] not in published:
            entry.update(status="retired", retiredIn=version)
            for sense in entry["senses"]:
                if sense["status"] == "active":
                    sense.update(status="retired", retiredIn=version)
            log["retiredEntries"].append(entry["id"])

    log["newEntries"].sort(key=code_unit_key)
    log["retiredEntries"].sort(key=code_unit_key)
    updated = {
        "format": REGISTRY_FORMAT,
        "schemaVersion": SCHEMA_VERSION,
        "dictionaryId": DICTIONARY_ID,
        "lastVersion": version,
        "entries": sorted(entries.values(), key=_sort_key),
    }
    problems = validate_registry(updated)
    if problems:
        raise RegistryError("The updated registry is invalid (a pipeline bug):\n- " + "\n- ".join(problems))
    return IdAssignment([entry_id for entry_id in entry_ids if entry_id is not None], sense_ids, updated, log)
