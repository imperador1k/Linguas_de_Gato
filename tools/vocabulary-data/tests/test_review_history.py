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
