"""Corrections to the source, one by one, each with a reason (content/dictionary-corrections.json, docs/DICTIONARY.md §20).

The build applies them to the merged entries, before ids are given. Nothing is written from memory: a translation is added
only when a page of the same dump shows it, and the build looks that page up and compares the quoted gloss:
- a Portuguese page ("tonalidade", noun: "tonality, tone, shade, hue") shows the word it is about;
- an English page shows a translation it lists ("enter", verb, "to type into a computer": introduzir).
A correction that no longer fits the source stops the build, so none can go stale unseen.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from .wiktextract import BRAZIL_TAGS, PORTUGAL_TAGS, REGIONS, EntryDraft, ExtractionReport, PortugueseEvidence, Translation, dictionary_pos, _HEDGES, _one_region, _strings

CORRECTIONS_FORMAT = "linguas-de-gato-dictionary-corrections"
_EUROPEAN_GLOSS = re.compile(r"^European Portuguese (?:standard )?(?:spelling|form) of \S")


class CorrectionError(ValueError):
    """A correction that does not fit the source: the build stops."""


def load_corrections(path: Path) -> "Corrections":
    data = json.loads(path.read_text(encoding="utf-8"))
    if data.get("format") != CORRECTIONS_FORMAT:
        raise CorrectionError(f"{path.name} is not a dictionary corrections file.")
    return Corrections(data)


class Corrections:
    def __init__(self, data: dict[str, Any]) -> None:
        self.translations: list[dict[str, Any]] = data["translations"]
        self.senses: list[dict[str, Any]] = data["senses"]
        self.variants: list[dict[str, Any]] = data["variants"]
        self.links: list[dict[str, Any]] = data.get("links", [])
        self.labels: list[dict[str, Any]] = data.get("labels", [])
        self.duplicates: list[dict[str, Any]] = data.get("duplicates", [])
        self._kept = {(item["lemma"], item["partOfSpeech"], item["keep"]) for item in self.senses}
        quoted = [item["evidence"] for correction in self.translations for item in [*correction["add"], correction] if item.get("evidence")]
        self._pages: dict[tuple[str, str], list[dict[str, Any]]] = {(item["language"], item["page"]): [] for item in quoted}

    @property
    def english_pages(self) -> set[str]:
        return {page for language, page in self._pages if language == "en"}

    def observe(self, record: dict[str, Any]) -> None:
        """Keep a record that a correction quotes."""
        page = self._pages.get((record["lang_code"], record["word"].strip()))
        if page is not None:
            page.append(record)

    def keeps(self, word: str, pos: str | None, definition: str) -> bool:
        return (word, pos, definition) in self._kept

    # --- Evidence ---

    def _quoted_tags(self, where: str, evidence: dict[str, Any], text: str | None) -> set[str]:
        """The tags of the quoted sense or translation; an error when the page does not say what is quoted."""
        records = [record for record in self._pages[evidence["language"], evidence["page"]] if record["pos"] == evidence["partOfSpeech"]]
        if evidence["language"] == "pt":
            found = [raw for record in records for raw in record.get("senses") or [] if isinstance(raw, dict) and (_strings(raw.get("glosses")) or [""])[-1].strip() == evidence["gloss"]]
            if text is not None and text != evidence["page"]:
                found = []
        else:
            found = [item for record in records for item in record.get("translations") or []
                     if isinstance(item, dict) and (item.get("lang_code") or item.get("code")) == "pt" and item.get("word") == text and item.get("sense") == evidence["gloss"]]
        if not found:
            raise CorrectionError(f"{where}: the evidence for {text or 'the removal'} is not in the source ({json.dumps(evidence, ensure_ascii=False)}).")
        return set(_strings(found[0].get("tags")))

    def _added(self, where: str, item: dict[str, Any], gloss: str | None, portuguese: PortugueseEvidence) -> Translation:
        text, variety, evidence = item["text"], item.get("variety", "unmarked"), item["evidence"]
        tags = self._quoted_tags(where, evidence, text)
        european = bool(tags & PORTUGAL_TAGS) or (evidence["language"] == "pt" and _EUROPEAN_GLOSS.match(evidence["gloss"]) is not None)
        if variety == "pt-PT" and not european:
            raise CorrectionError(f"{where}: {text} is not marked European in the source, so it cannot be pt-PT.")
        if (tags & BRAZIL_TAGS and not tags & (_HEDGES | PORTUGAL_TAGS)) or portuguese.brazilian_only(text, evidence["partOfSpeech"]):
            raise CorrectionError(f"{where}: the source gives {text} as used in Brazil alone.")
        return Translation(text, variety, list(item.get("labels", [])), gloss, [], evidence["page"])

    # --- Applying ---

    def apply(self, entries: list[EntryDraft], portuguese: PortugueseEvidence, report: ExtractionReport) -> None:
        by_key = {(entry.lemma, entry.part_of_speech): entry for entry in entries}
        kinds = (("sense", self.senses, self._check_sense), ("variant", self.variants, self._variant), ("link", self.links, self._link),
                 ("label", self.labels, self._label), ("translation", self.translations, self._translation),
                 ("duplicate", self.duplicates, self._duplicate))
        for kind, items, change in kinds:
            for item in items:
                entry = by_key.get((item["lemma"], item["partOfSpeech"]))
                if entry is None:
                    report.counts["corrections: entry not in this build"] += 1
                    continue
                change(f"Correction of {entry.lemma} ({entry.part_of_speech}), {item['finding']}", item, entry, portuguese, report)
                report.counts[f"corrections: {kind}"] += 1
                report.corrections.append({"kind": kind, **item})
        for entry in entries:
            entry.unassigned = [(gloss, items) for gloss, items in entry.unassigned if items]

    @staticmethod
    def _duplicate(where: str, item: dict[str, Any], entry: EntryDraft, portuguese: PortugueseEvidence, report: ExtractionReport) -> None:
        matches = [(i, s) for i, s in enumerate(entry.senses)
                   if s.definition == item["definition"] and s.labels == item["labels"]]
        if len(matches) < 2 or len(matches) != item["copies"]:
            raise CorrectionError(f"{where}: unexpected duplicate count.")
        first = matches[0][1]
        for _, sense in matches[1:]:
            if (sense.examples or sense.translations or sense.synonyms or sense.antonyms
                    or (sense.register, sense.region) != (first.register, first.region)):
                raise CorrectionError(f"{where}: duplicate has additional information.")
        for index, _ in reversed(matches[1:]):
            del entry.senses[index]

    @staticmethod
    def _check_sense(where: str, item: dict[str, Any], entry: EntryDraft, portuguese: PortugueseEvidence, report: ExtractionReport) -> None:
        if not any(sense.definition == item["keep"] for sense in entry.senses):
            raise CorrectionError(f"{where}: no such sense in the source.")

    @staticmethod
    def _variant(where: str, item: dict[str, Any], entry: EntryDraft, portuguese: PortugueseEvidence, report: ExtractionReport) -> None:
        missing = set(item["remove"]) - {variant[0] for variant in entry.variants}
        if missing:
            raise CorrectionError(f"{where}: {', '.join(sorted(missing))} is not a variant of it.")
        for variant in entry.variants:
            if variant[0] in item["remove"]:
                report.exclude_variant(entry.lemma, entry.part_of_speech, variant[0], "corrected", variant[2])
        entry.variants = [variant for variant in entry.variants if variant[0] not in item["remove"]]

    @staticmethod
    def _link(where: str, item: dict[str, Any], entry: EntryDraft, portuguese: PortugueseEvidence, report: ExtractionReport) -> None:
        if not set(item["remove"]) <= set(entry.derived):
            raise CorrectionError(f"{where}: {', '.join(item['remove'])} is not linked from it.")
        entry.derived = [word for word in entry.derived if word not in item["remove"]]

    @staticmethod
    def _label(where: str, item: dict[str, Any], entry: EntryDraft, portuguese: PortugueseEvidence, report: ExtractionReport) -> None:
        sense = next((sense for sense in entry.senses if sense.definition == item["sense"]), None)
        if sense is None or not set(item["remove"]) <= set(sense.labels):
            raise CorrectionError(f"{where}: no such label on that sense.")
        sense.labels = [label for label in sense.labels if label not in item["remove"]]
        sense.region = _one_region([tag for tag in sense.source_tags if tag not in item["remove"]], REGIONS)

    def _translation(self, where: str, item: dict[str, Any], entry: EntryDraft, portuguese: PortugueseEvidence, report: ExtractionReport) -> None:
        gloss = item["gloss"]
        places = [(sense.definition, sense.translations) for sense in entry.senses] + entry.unassigned
        if item.get("evidence"):
            self._quoted_tags(where, item["evidence"], None)

        def here(name: str | None, translation: Translation) -> bool:
            return gloss is None or gloss in (name, translation.gloss)

        for text in item["remove"]:
            if not any(translation.text == text and here(name, translation) for name, items in places for translation in items):
                raise CorrectionError(f"{where}: {text} is not one of its translations there.")
        target, position = None, None
        if item["add"]:
            name = item.get("sense")
            if name is None and gloss is None and len(entry.senses) == 1:
                name = entry.senses[0].definition
            if name is not None:
                target = next((sense.translations for sense in entry.senses if sense.definition == name), None)
            else:
                target = next((items for place, items in places if gloss is not None and (place == gloss or any(value.gloss == gloss for value in items))), None)
            if target is None:
                raise CorrectionError(f"{where}: no sense or gloss group to add to.")
            position = next((index for index, value in enumerate(target) if value.text in item["remove"]), len(target))
            new = [self._added(where, value, gloss, portuguese) for value in item["add"]]
        for name, items in places:
            gone = [value for value in items if value.text in item["remove"] and here(name, value)]
            for value in gone:
                report.exclude_translation(entry.lemma, entry.part_of_speech, value.text, "corrected", value.tags, value.gloss, evidence=item["reason"])
            if items is target:
                items[position:position] = new
            items[:] = [value for value in items if not any(value is other for other in gone)]
        if target is not None:
            repeated = {value.text for value in new if sum(other.text.lower() == value.text.lower() for other in target) > 1}
            if repeated:
                raise CorrectionError(f"{where}: {', '.join(sorted(repeated))} is already there.")
