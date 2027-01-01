"""The sample of new entries a person reviews after an expansion (docs/DICTIONARY.md §19).

150 entries in fixed groups, one for each main risk, plus a general group with none in particular. Inside a group the
order is sha256(salt, group, id), so nobody picks the entries and the same build always gives the same sample.
"""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path
from collections import Counter
from typing import Any, Callable

REVIEW_SALT = "dictionary-expansion-review-01"
REVIEW_GROUPS = {
    "contractions": 10,
    "proper-nouns": 15,
    "pronunciations": 10,
    "regional": 15,
    "phrasal-verbs": 20,
    "expressions": 15,
    "homonyms": 15,
    "many-senses": 15,
    "ambiguous-translations": 20,
    "general": 15,
}


# The previous release already contains the closed lists. Review the new strata instead.
PHASE_TWO_GROUPS = {
    "advanced": 25, "compounds": 10, "capitalised": 10, "phrasal-verbs": 20,
    "expressions": 15, "pronunciations": 10, "regional": 10, "many-senses": 10,
    "homonyms": 10, "ambiguous-translations": 15, "general": 15,
}


def _translations(entry: dict[str, Any]) -> list[dict[str, Any]]:
    return [item for place in [*entry["senses"], *entry["unassignedTranslations"]] for item in place["translations"]]


def review_sample(entries: list[dict[str, Any]], published: set[str], categories: dict[tuple[str, str], str], groups: dict[str, int] | None = None, salt: str = REVIEW_SALT) -> dict[str, list[dict[str, Any]]]:
    """Group -> entries. `published`: ids never sampled, those of the last version and of an earlier review. `salt`: names the review, so each draws its own. `categories`: from the selection file."""
    category = lambda entry: categories.get((entry["lemma"], entry["partOfSpeech"]))  # noqa: E731
    homographs = Counter(entry["lemma"].casefold() for entry in entries)
    rules: dict[str, Callable[[dict[str, Any]], bool]] = {
        "advanced": lambda entry: category(entry) == "advanced",
        "compounds": lambda entry: category(entry) == "compounds",
        "capitalised": lambda entry: category(entry) == "capitalised",
        "contractions": lambda entry: category(entry) == "contraction",
        "proper-nouns": lambda entry: category(entry) in ("month", "country", "language"),
        "pronunciations": lambda entry: len(entry["pronunciations"]) >= 6,
        "regional": lambda entry: any(item["variety"] == "pt-PT" for item in _translations(entry)) or any(item["region"] for item in entry["variants"]),
        "phrasal-verbs": lambda entry: entry["kind"] == "phrasal_verb",
        "expressions": lambda entry: entry["kind"] in ("idiom", "expression", "collocation"),
        "homonyms": lambda entry: homographs[entry["lemma"].casefold()] >= 3,
        "many-senses": lambda entry: len(entry["senses"]) >= 20,
        "ambiguous-translations": lambda entry: len(entry["unassignedTranslations"]) >= 3 and len({item["text"] for item in _translations(entry)}) >= 5,
        "polysemy": lambda entry: entry["partOfSpeech"] in {"noun", "verb", "adjective"} and len(entry["senses"]) >= 5 and len(_translations(entry)) >= 2,
        "general": lambda entry: True,
    }
    taken: set[str] = set()
    sample: dict[str, list[dict[str, Any]]] = {}
    for group, size in (groups or REVIEW_GROUPS).items():
        pool = [entry for entry in entries if entry["id"] not in published and entry["id"] not in taken and rules[group](entry)]
        if len(pool) < size:
            raise ValueError(f"{group}: {len(pool)} new entries for a sample of {size}.")
        pool.sort(key=lambda entry: hashlib.sha256(f"{salt}\0{group}\0{entry['id']}".encode("utf-8")).digest())
        sample[group] = pool[:size]
        taken.update(entry["id"] for entry in sample[group])
    return sample


def freeze_review(directory: Path, version: str, salt: str, entries: list[dict[str, Any]], published: set[str],
                  categories: dict[tuple[str, str], str], groups: dict[str, int] | None = None) -> dict[str, list[dict[str, Any]]]:
    """Draw once, excluding earlier snapshots even when the underlying lexicon changes."""
    if not re.fullmatch(r"[a-z0-9][a-z0-9-]*", salt):
        raise ValueError("Use lowercase letters, digits and hyphens for the review name.")
    directory.mkdir(parents=True, exist_ok=True)
    excluded = set(published)
    for path in sorted(directory.glob("*.json")):
        record = json.loads(path.read_text(encoding="utf-8"))
        if record["salt"] == salt:
            raise ValueError(f"Review already frozen: {salt}")
        for ids in record["groups"].values():
            if not isinstance(ids, list) or not all(isinstance(item, str) and item for item in ids):
                raise ValueError(f"Invalid review ids in {path.name}")
            excluded.update(ids)
    sample = review_sample(entries, excluded, categories, groups, salt)
    record = {"version": version, "salt": salt, "groups": {name: [e["id"] for e in rows] for name, rows in sample.items()}}
    with (directory / f"{salt}.json").open("x", encoding="utf-8") as handle:
        json.dump(record, handle, ensure_ascii=False, indent=2)
        handle.write("\n")
    return sample

# Only for the remaining 0.2.5 pool. Keep the original protocol for future expansions.
REMAINDER_GROUPS = {
    "contractions": 5, "proper-nouns": 15, "phrasal-verbs": 20,
    "many-senses": 15, "ambiguous-translations": 20, "homonyms": 15,
    "pronunciations": 10, "polysemy": 25, "general": 25,
}


def freeze_pair(directory: Path, version: str, salt: str, entries: list[dict[str, Any]], published: set[str],
                categories: dict[tuple[str, str], str], groups: dict[str, int]) -> tuple[dict, dict]:
    """Reserve both samples before reading either one. Within a group, alternate by hash order.

    One snapshot keeps the existing exclusion format. A shortage fails before writing either half.
    """
    if not groups or any(type(n) is not int or n < 1 for n in groups.values()):
        raise ValueError("A pair requires positive group sizes.")
    if len({e["id"] for e in entries}) != len(entries):
        raise ValueError("Duplicate dictionary entry ids.")
    combined = freeze_review(directory, version, salt, entries, published, categories, {k: 2 * n for k, n in groups.items()})
    return ({k: rows[::2] for k, rows in combined.items()}, {k: rows[1::2] for k, rows in combined.items()})
