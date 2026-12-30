"""The Dictionary audit (dictionary_audit.py, docs/DICTIONARY.md §15) on the fixture build, clean and with problems
written into it. The injected problems are SYNTHETIC: they test the checks, not the source."""

from __future__ import annotations

import json
import tempfile
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

from tests.test_dictionary import fixture_build
from vocabulary_data.cli import main
from vocabulary_data.dictionary_audit import CHECKS, audit_markdown, audit_report, compare_audits, review_markdown
from vocabulary_data.dictionary_labels import label_category


def write_build(folder: Path, files: dict[str, bytes]) -> Path:
    for path, data in files.items():
        target = folder / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    return folder


def edit_entries(folder: Path, change) -> None:
    """Apply `change(entry)` to every entry of every entries file (checksums are not the audit's concern)."""
    content = folder / "content" / "dictionary"
    manifest = json.loads((content / "manifest.json").read_text(encoding="utf-8"))
    for item in manifest["files"]["entries"]:
        path = content / item["path"]
        document = json.loads(path.read_text(encoding="utf-8"))
        for entry in document["entries"]:
            change(entry)
        path.write_text(json.dumps(document, ensure_ascii=False), encoding="utf-8")


class AuditTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = fixture_build().files

    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.build = write_build(Path(self.folder.name), self.files)

    def test_the_clean_fixture_has_its_counts_and_only_the_expected_findings(self):
        report = audit_report(self.build)
        self.assertEqual(report["overview"]["entries"], 12)
        self.assertEqual(report["overview"]["senses"], 83)
        self.assertEqual(report["overview"]["entriesByPartOfSpeech"], {"noun": 7, "verb": 4, "interjection": 1})
        self.assertEqual(report["overview"]["translations"], {"pt-PT": {"tiedToASense": 2, "notTied": 12}, "unmarked": {"tiedToASense": 3, "notTied": 34}})
        self.assertEqual(report["overview"]["entriesWithoutTranslations"], 1)
        # The literal sense of "look up" (Wiktionary's {{&lit}}) is a real sense, a note since stage 8: no problem is left.
        problems = {check: item["findings"] for check, item in report["checks"].items() if item["kind"] == "problem" and item["findings"]}
        self.assertEqual(problems, {})
        self.assertEqual(report["checks"]["literal-sense"]["samples"], ["en:look-up:verb: s1: Used other than figuratively or idiomatically: see look, up."])
        self.assertEqual(report["labels"]["unknownLabels"], 0)
        self.assertEqual(report["completeness"]["itemsWithoutValidProvenance"], 0)
        self.assertEqual(report["summary"]["entriesWithAVarietyFinding"], 0)

    def test_each_check_finds_what_it_is_for(self):
        def damage(entry):
            if entry["id"] == "en:fact:noun":
                entry["senses"][0]["labels"] += ["zzz-tag", "error-unknown-tag", "translation-hub", "usually"]
                entry["senses"][1]["definition"] = entry["senses"][0]["definition"]
                entry["senses"][2]["definition"] = "See truth."
                entry["senses"][3]["definition"] = "Synonym of truth."
                entry["senses"][4]["provenance"] = {"source": "somewhere-else"}
                entry["unassignedTranslations"][0]["translations"] += [
                    {"text": "quilômetro", "variety": "unmarked", "labels": [], "provenance": {"source": "wiktionary-kaikki"}},
                    {"text": "quilómetro", "variety": "unmarked", "labels": [], "provenance": {"source": "wiktionary-kaikki"}},
                    {"text": "fenômeno", "variety": "unmarked", "labels": [], "provenance": {"source": "wiktionary-kaikki"}},
                    {"text": "busão", "variety": "unmarked", "labels": ["São-Paulo"], "provenance": {"source": "wiktionary-kaikki"}},
                    {"text": "comboio", "variety": "pt-PT", "labels": ["Africa"], "provenance": {"source": "wiktionary-kaikki"}},
                    {"text": "comboio", "variety": "unmarked", "labels": [], "provenance": {"source": "wiktionary-kaikki"}},
                    {"text": "Comboio", "variety": "unmarked", "labels": [], "provenance": {"source": "wiktionary-kaikki"}},
                ]
                entry["variants"] = [{"text": "book", "region": None, "labels": [], "provenance": {"source": "wiktionary-kaikki"}}]
                entry["partOfSpeech"] = "noun"
            if entry["id"] == "en:toilet:noun":
                for sense in entry["senses"]:
                    sense["labels"] = ["obsolete"]
            if entry["id"] == "en:book:verb":
                # Dated and historical senses are still in use or name past things: not obsolete (stage 8).
                for sense in entry["senses"]:
                    sense["labels"] = ["dated", "historical"]
            if entry["id"] == "en:cafe:noun":
                entry["lemma"] = "café"  # folds to the same key as "cafe"? Only with a second entry: see below.

        edit_entries(self.build, damage)
        report = audit_report(self.build)
        found = {check: item["findings"] for check, item in report["checks"].items() if item["findings"]}
        self.assertEqual(found["unknown-label"], 1)
        self.assertEqual(found["error-label"], 1)
        self.assertEqual(found["meta-label"], 1)
        self.assertEqual(found["fragment-label"], 1)
        self.assertEqual(found["repeated-definition"], 1)
        self.assertEqual(found["pointer-only-sense"], 1)  # "See truth."
        self.assertEqual(found["literal-sense"], 1)  # look up's literal sense
        self.assertEqual(found["synonym-pointer"], 1)
        self.assertEqual(found["missing-provenance"], 1)
        self.assertEqual(found["brazilian-spelling-with-european-twin"], 1)
        self.assertEqual(found["possible-brazilian-spelling"], 1)
        self.assertEqual(found["place-label-without-variety"], 1)
        self.assertEqual(found["pt-pt-with-another-place"], 1)
        self.assertEqual(found["two-varieties"], 1)
        self.assertEqual(found["repeated-translation"], 1)  # comboio and Comboio, unmarked, in one group
        self.assertEqual(found["variant-also-an-entry"], 1)  # fact lists "book" as a spelling; book (noun) is an entry
        self.assertEqual(found["all-senses-obsolete"], 1)  # toilet, not book (verb)
        self.assertIn("en:fact:noun: group 1 quilômetro", report["checks"]["brazilian-spelling-with-european-twin"]["samples"])

    def test_entries_that_differ_only_in_case_or_accents_are_duplicates(self):
        def rename(entry):
            if entry["id"] == "en:book:noun":
                entry["lemma"] = "Bóok"
        edit_entries(self.build, rename)
        found = audit_report(self.build)["checks"]["duplicate-entry"]
        self.assertEqual(found["findings"], 0)  # book (noun) and book (verb): different parts of speech
        def same_part(entry):
            if entry["id"] == "en:book:verb":
                entry["partOfSpeech"] = "noun"
        edit_entries(self.build, same_part)
        self.assertEqual(audit_report(self.build)["checks"]["duplicate-entry"]["findings"], 2)

    def test_a_capital_that_makes_another_word_is_not_a_duplicate(self):
        # "Polish" and "polish", "May" and "may": two words, each with its own id.
        def rename(entry):
            if entry["id"] == "en:book:verb":
                entry.update(lemma="Book", partOfSpeech="noun")
        edit_entries(self.build, rename)
        self.assertEqual(audit_report(self.build)["checks"]["duplicate-entry"]["findings"], 0)

    def test_the_audit_is_deterministic_and_compares_two_builds(self):
        first = json.dumps(audit_report(self.build), sort_keys=False)
        self.assertEqual(first, json.dumps(audit_report(self.build), sort_keys=False))
        with tempfile.TemporaryDirectory() as other:
            after = write_build(Path(other), self.files)
            edit_entries(after, lambda entry: entry["senses"][0]["labels"].append("zzz-tag") if entry["id"] == "en:fact:noun" else None)
            changes = compare_audits(audit_report(self.build), audit_report(after))
        metrics = {key: (before, now) for key, before, now in changes}
        self.assertEqual(metrics["labels.unknownLabels"], (0, 1))
        self.assertEqual(metrics["checks.unknown-label.findings"], (0, 1))
        self.assertNotIn("overview.entries", metrics)

    def test_markdown_and_review_sample(self):
        report = audit_report(self.build)
        markdown = audit_markdown(report)
        for check in CHECKS:
            self.assertIn(f"`{check}`", markdown)
        review = review_markdown(report, per_check=2)
        self.assertIn("## `literal-sense` (note): 1 findings in 1 entries", review)
        self.assertIn("- [ ] en:look-up:verb: s1:", review)
        self.assertNotIn("`duplicate-entry`", review)  # no findings, no section

    def test_cli_writes_the_reports(self):
        with tempfile.TemporaryDirectory() as other:
            after = write_build(Path(other), self.files)
            with redirect_stdout(StringIO()):
                self.assertEqual(main(["audit-dictionary", str(after), "--compare", str(self.build), "--review", str(Path(other) / "review.md")]), 0)
            written = json.loads((after / "audit-report.json").read_text(encoding="utf-8"))
            self.assertEqual(written["comparedWith"]["changes"], [])
            self.assertTrue((after / "audit-report.md").is_file())
            self.assertTrue((Path(other) / "review.md").is_file())


class LabelCategoryTests(unittest.TestCase):
    def test_categories(self):
        cases = {
            "error-unknown-tag": "error", "error-lua-exec": "error", "alternative": "meta", "translation-hub": "meta", "usually": "fragment",
            "countable": "grammar", "with-of": "grammar", "obsolete": "usage", "slang": "register", "figuratively": "semantic", "US": "place",
            "Scotland": "place", "São-Paulo": "place", "Europe": "place", "Madeira": "place", "Northumbria": "proper", "Hinduism": "proper",
            "of a vehicle": "qualifier", "with for": "qualifier", "zzz": "unknown", "em": "grammar", "hora": "qualifier", "minuto": "unknown",
        }
        self.assertEqual({label: label_category(label) for label in cases}, cases)


if __name__ == "__main__":
    unittest.main()
