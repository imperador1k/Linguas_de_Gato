"""The sample of new entries a person reviews after an expansion (docs/DICTIONARY.md §19).

150 entries in fixed groups, one for each main risk, plus a general group with none in particular. Inside a group the
order is sha256(salt, group, id), so nobody picks the entries and the same build always gives the same sample.
"""

from __future__ import annotations

import hashlib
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


def _translations(entry: dict[str, Any]) -> list[dict[str, Any]]:
    return [item for place in [*entry["senses"], *entry["unassignedTranslations"]] for item in place["translations"]]


def review_sample(entries: list[dict[str, Any]], published: set[str], categories: dict[tuple[str, str], str], groups: dict[str, int] | None = None, salt: str = REVIEW_SALT) -> dict[str, list[dict[str, Any]]]:
    """Group -> entries. `published`: ids never sampled, those of the last version and of an earlier review. `salt`: names the review, so each draws its own. `categories`: from the selection file."""
    category = lambda entry: categories.get((entry["lemma"], entry["partOfSpeech"]))  # noqa: E731
    homographs = Counter(entry["lemma"].casefold() for entry in entries)
    rules: dict[str, Callable[[dict[str, Any]], bool]] = {
        "contractions": lambda entry: category(entry) == "contraction",
        "proper-nouns": lambda entry: category(entry) in ("month", "country", "language"),
        "pronunciations": lambda entry: len(entry["pronunciations"]) >= 6,
        "regional": lambda entry: any(item["variety"] == "pt-PT" for item in _translations(entry)) or any(item["region"] for item in entry["variants"]),
        "phrasal-verbs": lambda entry: entry["kind"] == "phrasal_verb",
        "expressions": lambda entry: entry["kind"] in ("idiom", "expression", "collocation"),
        "homonyms": lambda entry: homographs[entry["lemma"].casefold()] >= 3,
        "many-senses": lambda entry: len(entry["senses"]) >= 20,
        "ambiguous-translations": lambda entry: len(entry["unassignedTranslations"]) >= 3 and len({item["text"] for item in _translations(entry)}) >= 5,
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
