"""Pack source -> app pack, content rules, compatibility and pilot screening."""

from __future__ import annotations

import copy
import json
import tempfile
import unittest
from pathlib import Path

from vocabulary_data.manifest import TOOL_ROOT
from vocabulary_data.outputs import OutputError
from vocabulary_data.pack import (
    build_pack,
    compatibility_problems,
    load_ranks,
    screen_pilot,
    validate_pack,
    validate_source,
    write_pack,
)

APP_VOCABULARY = TOOL_ROOT.parent.parent / "apps" / "client" / "public" / "content" / "vocabulary"

SOURCE = {
    "format": "linguas-de-gato-pack-source",
    "formatVersion": 1,
    "levels": ["B1", "B2"],
    "groups": ["verb", "phrasal-verb"],
    "origins": ["author"],
    "pack": {
        "id": "en-test",
        "version": "1.0.0",
        "language": "en",
        "title": "Test pack",
        "description": "Synthetic content for tests.",
        "demo": False,
        "licence": {"name": "Original content", "url": None, "attribution": "Written for tests."},
        "authorSource": {"id": "ldg-author", "name": "Author", "url": None, "licence": "Original"},
        "frequencySource": {"id": "google-books-top-wordlists", "name": "Ranks", "url": None, "licence": "CC BY 3.0"},
    },
    "entries": [
        {"lemma": "borrow", "pos": "verb", "group": "verb", "origin": "author", "level": "B1", "difficulty": 3, "topics": ["money"],
         "verb": ["borrows", "borrowed", "borrowing"],
         "senses": [{"pt": ["pedir emprestado"], "def": "to take something and give it back later",
                     "ctx": [["Can I ___ your pen?", "borrow"], ["She ___ my car.", "borrowed", ["took"]]]}]},
        {"lemma": "put off", "pos": "verb", "kind": "phrasal_verb", "group": "phrasal-verb", "origin": "author", "level": "B2", "difficulty": 4, "topics": ["work"],
         "verb": ["puts off", "put off", "putting off"],
         "senses": [{"pt": ["adiar"], "def": "to decide to do something later than planned", "accepted": ["postpone"],
                     "ctx": [["Stop ___ your homework.", "putting off", ["postponing"]]]}]},
    ],
}


def built(source: dict | None = None, ranks: dict | None = None) -> dict:
    return build_pack(copy.deepcopy(source or SOURCE), ranks)


class BuildPackTest(unittest.TestCase):
    def test_expands_ids_forms_levels_and_contexts(self) -> None:
        pack = built()
        borrow, put_off = pack["entries"]
        self.assertEqual(borrow["id"], "en:borrow:verb")
        self.assertEqual(put_off["id"], "en:put-off:verb")
        self.assertEqual(borrow["forms"], {"third person": "borrows", "past": "borrowed", "-ing": "borrowing"})
        # A form identical to the lemma ("put off" in the past) is not a separate form.
        self.assertEqual(put_off["forms"], {"third person": "puts off", "-ing": "putting off"})
        self.assertEqual(borrow["cefr"], {"level": "B1", "source": "ldg-author", "certainty": "estimated"})
        self.assertEqual([c["id"] for c in borrow["senses"][0]["contexts"]], ["borrow-v-1", "borrow-v-2"])
        self.assertEqual(borrow["senses"][0]["contexts"][1]["accepted"], ["took"])
        self.assertNotIn("accepted", borrow["senses"][0]["contexts"][0])
        self.assertEqual(put_off["kind"], "phrasal_verb")
        self.assertEqual(validate_pack(pack), [])

    def test_frequency_only_for_single_words_and_only_with_the_source_listed(self) -> None:
        pack = built(ranks={"borrow": 4321, "put off": 99})
        self.assertEqual(pack["entries"][0]["frequency"], {"rank": 4321, "source": "google-books-top-wordlists"})
        self.assertNotIn("frequency", pack["entries"][1])
        self.assertEqual([s["id"] for s in pack["sources"]], ["ldg-author", "google-books-top-wordlists"])
        self.assertEqual([s["id"] for s in built()["sources"]], ["ldg-author"])

    def test_rejects_an_unknown_source_format(self) -> None:
        with self.assertRaises(OutputError):
            build_pack({"format": "other", "formatVersion": 1}, None)


class ContentRulesTest(unittest.TestCase):
    def problems_after(self, change) -> list[str]:
        source = copy.deepcopy(SOURCE)
        change(source)
        return validate_pack(built(source))

    def test_answer_must_be_the_lemma_a_form_or_a_variant(self) -> None:
        problems = self.problems_after(lambda s: s["entries"][0]["senses"][0]["ctx"].append(["He ___ it.", "borowed"]))
        self.assertTrue(any("is not the lemma" in p for p in problems), problems)

    def test_definition_must_not_give_the_answer_away(self) -> None:
        problems = self.problems_after(lambda s: s["entries"][1]["senses"][0].update({"def": "to postpone something"}))
        self.assertTrue(any("gives away 'postpone'" in p for p in problems), problems)
        # A word that merely contains the answer is fine.
        self.assertEqual(self.problems_after(lambda s: s["entries"][0]["senses"][0].update({"def": "to take something; the borrower returns it"})), [])

    def test_translations_must_be_typeable_and_european_portuguese(self) -> None:
        problems = self.problems_after(lambda s: s["entries"][0]["senses"][0].update({"pt": ["pedir emprestado (algo)", "pegar"]}))
        self.assertTrue(any("brackets" in p for p in problems), problems)
        problems = self.problems_after(lambda s: s["entries"][1]["senses"][0].update({"pt": ["adiar", "brigar"]}))
        self.assertTrue(any("Brazilian" in p for p in problems), problems)

    def test_first_translations_are_unique_in_the_pack(self) -> None:
        problems = self.problems_after(lambda s: s["entries"][1]["senses"][0].update({"pt": ["pedir emprestado", "adiar"]}))
        self.assertTrue(any("first translation" in p for p in problems), problems)

    def test_one_gap_and_no_answer_in_its_own_alternatives(self) -> None:
        problems = self.problems_after(lambda s: s["entries"][0]["senses"][0]["ctx"].append(["___ and ___", "borrow", ["borrow"]]))
        self.assertTrue(any("exactly one ___" in p for p in problems), problems)
        self.assertTrue(any("repeated in its accepted list" in p for p in problems), problems)

    def test_accepted_answers_are_not_the_word_itself(self) -> None:
        problems = self.problems_after(lambda s: s["entries"][1]["senses"][0].update({"accepted": ["puts off"]}))
        self.assertTrue(any("is the lemma, a form or a variant" in p for p in problems), problems)

    def test_duplicate_lemma_and_part_of_speech(self) -> None:
        source = copy.deepcopy(SOURCE)
        twin = copy.deepcopy(source["entries"][0])
        twin["senses"][0]["pt"] = ["pedir"]
        source["entries"].append(twin)
        problems = validate_pack(built(source))
        self.assertTrue(any("duplicate entry id" in p for p in problems), problems)
        self.assertTrue(any("appear twice" in p for p in problems), problems)

    def test_source_level_group_and_origin(self) -> None:
        source = copy.deepcopy(SOURCE)
        source["entries"][0].update({"level": "A2", "group": "noun", "origin": "copied"})
        problems = validate_source(source)
        self.assertEqual(len(problems), 3, problems)


class CompatibilityTest(unittest.TestCase):
    def test_new_version_keeps_every_shipped_entry_and_sense(self) -> None:
        previous = built()
        previous["version"] = "0.1.0"
        current = built()
        self.assertEqual(compatibility_problems(previous, current), [])
        current["entries"] = current["entries"][:1]
        self.assertTrue(any("en:put-off:verb" in p for p in compatibility_problems(previous, current)))

    def test_version_must_increase(self) -> None:
        self.assertTrue(any("must be higher" in p for p in compatibility_problems(built(), built())))

    def test_write_pack_refuses_to_drop_entries_and_writes_nothing(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            previous = built()
            previous["version"] = "0.9.0"
            previous["entries"].append({**copy.deepcopy(previous["entries"][0]), "id": "en:lend:verb", "lemma": "lend"})
            (root / "pack.json").write_text(json.dumps(previous), encoding="utf-8")
            (root / "source.json").write_text(json.dumps(SOURCE), encoding="utf-8")
            _, problems = write_pack(root / "source.json", root / "pack.json", None, None)
            self.assertTrue(any("en:lend:verb" in p for p in problems), problems)
            self.assertEqual(json.loads((root / "pack.json").read_text(encoding="utf-8"))["version"], "0.9.0")

    def test_write_pack_writes_pack_and_index(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / "en").mkdir()
            (root / "source.json").write_text(json.dumps(SOURCE), encoding="utf-8")
            index = {"format": "linguas-de-gato-vocabulary-index", "schemaVersion": 1, "packs": [{"id": "en-demo", "version": "1.0.0", "language": "en", "title": "Demo", "description": "d", "demo": True, "entryCount": 1, "path": "en/demo.json"}]}
            (root / "index.json").write_text(json.dumps(index), encoding="utf-8")
            pack, problems = write_pack(root / "source.json", root / "en" / "test.json", root / "index.json", None)
            self.assertEqual(problems, [])
            written = json.loads((root / "index.json").read_text(encoding="utf-8"))["packs"]
            self.assertEqual([p["id"] for p in written], ["en-test", "en-demo"])
            self.assertEqual(written[0]["entryCount"], 2)
            self.assertEqual(written[0]["path"], "en/test.json")


class RanksTest(unittest.TestCase):
    def test_only_redistributable_runs_provide_ranks(self) -> None:
        with tempfile.TemporaryDirectory() as folder:
            run = Path(folder)
            candidates = [{"normalized_form": "borrow", "frequency": {"google-books-top-wordlists": {"rank": 12}}}]
            (run / "candidates.json").write_text(json.dumps({"profile": "redistributable", "candidates": candidates}), encoding="utf-8")
            self.assertEqual(load_ranks(run), {"borrow": 12})
            (run / "candidates.json").write_text(json.dumps({"profile": "restricted", "candidates": candidates}), encoding="utf-8")
            with self.assertRaises(OutputError):
                load_ranks(run)


SCREENING = {
    "format": "linguas-de-gato-pilot-screening",
    "reasons": {"selected": "s", "in_other_pack": "o", "too_basic": "b", "rare_or_specialist": "r", "name_or_acronym": "n"},
    "groupDefaults": {"core:25001-60000": "rare_or_specialist"},
    "decisions": {"too_basic": ["two"], "name_or_acronym": ["june"]},
}


def review_row(lemma: str, group: str, rank: int) -> dict[str, str]:
    return {"pilot_index": "1", "candidate_id": f"en:{lemma}", "proposed_lemma": lemma, "normalized_form": lemma,
            "inclusion_group": group, "part_of_speech": "", "source_rankings": f"google-books-top-wordlists:rank={rank}"}


class ScreeningTest(unittest.TestCase):
    rows = [review_row("therefore", "core:1-1000", 289), review_row("improve", "core:1001-3000", 1500),
            review_row("two", "core:1-1000", 40), review_row("June", "core:1-1000", 900), review_row("militate", "core:25001-60000", 40000)]

    def test_every_candidate_gets_one_decision(self) -> None:
        result, problems = screen_pilot(self.rows, SCREENING, {"therefore"}, {"improve"})
        self.assertEqual(problems, [])
        self.assertEqual([r["decision"] for r in result], ["selected", "in_other_pack", "too_basic", "name_or_acronym", "rare_or_specialist"])
        self.assertEqual(result[0]["google_books_rank"], 289)
        self.assertEqual(result[4]["decided_by"], "group default (core:25001-60000)")

    def test_undecided_candidates_and_unknown_decisions_are_errors(self) -> None:
        rows = self.rows + [review_row("otherwise", "core:1001-3000", 1256)]
        screening = copy.deepcopy(SCREENING)
        screening["decisions"]["too_basic"].append("tow")
        _, problems = screen_pilot(rows, screening, {"therefore"}, {"improve"})
        self.assertTrue(any("'otherwise'" in p and "no decision" in p for p in problems), problems)
        self.assertTrue(any("'tow'" in p for p in problems), problems)

    def test_a_selected_lemma_cannot_also_be_rejected(self) -> None:
        screening = copy.deepcopy(SCREENING)
        screening["decisions"]["too_basic"].append("therefore")
        _, problems = screen_pilot(self.rows, screening, {"therefore"}, set())
        self.assertTrue(any("also has the manual decision" in p for p in problems), problems)


class TrackedContentTest(unittest.TestCase):
    """The committed source must build cleanly and stay compatible with the pack the app ships."""

    def test_core_b1_b2_source_builds_without_problems(self) -> None:
        source = json.loads((TOOL_ROOT / "content" / "core-b1-b2.json").read_text(encoding="utf-8"))
        self.assertEqual(validate_source(source), [])
        pack = build_pack(source, None)
        self.assertEqual(validate_pack(pack), [])
        shipped_path = APP_VOCABULARY / "en" / "core-b1-b2.json"
        if shipped_path.exists():
            shipped = json.loads(shipped_path.read_text(encoding="utf-8"))
            problems = [p for p in compatibility_problems(shipped, pack) if "must be higher" not in p]
            self.assertEqual(problems, [])
            # The shipped file is this source's output (ranks aside): no hand edits that the source would undo.
            for entry in shipped["entries"]:
                entry.pop("frequency", None)
            self.assertEqual(shipped["entries"], pack["entries"])


if __name__ == "__main__":
    unittest.main()
