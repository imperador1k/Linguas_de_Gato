"""Protect the published review from drift between the ledger, frozen sample and build rules."""
import csv
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
HISTORY = CONTENT / "dictionary-reviews"


class ReviewHistoryTests(unittest.TestCase):
    def test_review_03(self):
        def read(path):
            return json.loads(path.read_text(encoding="utf-8"))

        sample = read(HISTORY / "dictionary-expansion-review-03.json")
        legacy = read(HISTORY / "legacy.json")
        excluded = {item for group in legacy["groups"].values() for item in group}
        excluded.update(row["id"] for row in read(CONTENT / "dictionary-ids.json")["entries"] if row["introducedIn"] == "0.1.0")
        expected = [(group, item) for group, items in sample["groups"].items() for item in items]
        self.assertEqual(len(expected), 150)
        ids = {item for _, item in expected}
        self.assertEqual(len(ids), 150)
        self.assertFalse(ids & excluded)
        path = ROOT.parents[1] / "docs/vocabulary-review/dictionary-expansion-review-03.tsv"
        with path.open(encoding="utf-8", newline="") as handle:
            rows = list(csv.DictReader(handle, delimiter="\t"))
        self.assertEqual([(row["group"], row["entryId"]) for row in rows], expected)
        rules = {r["finding"]: r for r in read(CONTENT / "dictionary-corrections.json")["translations"]
                 if r["finding"].startswith("review-03 #")}
        self.assertEqual(len(rules), 7)
        for number, row in enumerate(rows, 1):
            self.assertEqual(row["number"], str(number))
            rule = rules.pop(f"review-03 #{number}", None)
            if rule is None:
                self.assertEqual((row["removed"], row["reason"]), ("—", "—"))
            else:
                self.assertEqual(rule["remove"], [row["removed"]])
                self.assertEqual(rule["reason"], row["reason"])
        self.assertFalse(rules)

    def test_pair_04_is_disjoint_and_matches_the_review_ledger(self):
        from vocabulary_data.dictionary_review import REMAINDER_GROUPS
        pair = HISTORY / "dictionary-expansion-pair-04.json"
        groups = json.loads(pair.read_text(encoding="utf-8"))["groups"]
        self.assertEqual({name: len(ids) for name, ids in groups.items()}, {k: 2 * n for k, n in REMAINDER_GROUPS.items()})
        ids = {eid for group in groups.values() for eid in group}
        self.assertEqual(len(ids), 300)
        for name in ("legacy", "dictionary-expansion-review-03"):
            prior = json.loads((HISTORY / f"{name}.json").read_text(encoding="utf-8"))
            self.assertFalse(ids.intersection(eid for group in prior["groups"].values() for eid in group))
        registry = json.loads((CONTENT / "dictionary-ids.json").read_text(encoding="utf-8"))
        self.assertFalse(ids.intersection(e["id"] for e in registry["entries"] if e["introducedIn"] == "0.1.0"))
        path = ROOT.parents[1] / "docs/vocabulary-review/dictionary-expansion-pair-04.tsv"
        with path.open(encoding="utf-8", newline="") as handle:
            rows = list(csv.DictReader(handle, delimiter="\t"))
        for index, name in enumerate(("a", "b")):
            expected = [(key, eid) for key, items in groups.items() for eid in items[index::2]]
            self.assertEqual([(r["group"], r["entryId"]) for r in rows if r["sample"] == name], expected)

    def test_phase_two_sample_and_findings(self):
        from vocabulary_data.dictionary_review import PHASE_TWO_GROUPS
        name = "dictionary-phase-two-01"
        groups = json.loads((HISTORY / f"{name}.json").read_text(encoding="utf-8"))["groups"]
        self.assertEqual({key: len(ids) for key, ids in groups.items()}, PHASE_TWO_GROUPS)
        expected = [(group, eid) for group, ids in groups.items() for eid in ids]
        ids = {eid for _, eid in expected}
        self.assertEqual(len(ids), 150)
        registry = json.loads((CONTENT / "dictionary-ids.json").read_text(encoding="utf-8"))
        self.assertFalse(ids.intersection(e["id"] for e in registry["entries"] if e["introducedIn"].startswith("0.2.") or e["introducedIn"] == "0.1.0"))
        path = ROOT.parents[1] / "docs/vocabulary-review" / f"{name}.tsv"
        with path.open(encoding="utf-8", newline="") as handle:
            rows = list(csv.DictReader(handle, delimiter="\t"))
        self.assertEqual([(r["group"], r["entryId"]) for r in rows], expected)
        self.assertEqual([r["number"] for r in rows if r["finding"] == "sentido"], ["55", "121", "130", "141"])
