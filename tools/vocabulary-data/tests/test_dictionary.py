"""build-dictionary: reading Wiktextract JSONL, varieties, ids, keys, output and determinism.

The fixture (tests/fixtures/dictionary/wiktextract-sample.jsonl) holds trimmed real
records from kaikki.org plus two records marked SYNTHETIC; see its README.
Other synthetic records are built in the tests below and say so.
"""

from __future__ import annotations

import copy
import gzip
import io
import json
import random
import tempfile
import unittest
import zipfile
from collections import Counter
from pathlib import Path

from vocabulary_data.cli import main
from vocabulary_data.dictionary import MANIFEST_SOURCE_TEXT, DictionaryBuildError, build_dictionary, validate_content, validate_dictionary, validate_entry, write_build
from vocabulary_data.dictionary_cefr import CEFR_J, OCTANOVE, CefrInputError, CefrRow, build_layer, load_cefr_sources, read_cefr_j, read_octanove
from vocabulary_data.dictionary_quality import quality_markdown, quality_report
from vocabulary_data.dictionary_selection import Candidate, build_inventory, read_inventory, select, write_inventory
from vocabulary_data.dictionary_ids import RegistryError, assign_ids, match_senses, validate_registry
from vocabulary_data.dictionary_keys import code_unit_key, fold_accents, gloss_key, normalize_search_text, search_key, slug
from vocabulary_data.manifest import TOOL_ROOT, SourceRegister, load_register, sha256_bytes
from vocabulary_data.wiktextract import (
    DictionaryInputError, ExtractionReport, classify_variety, european_twin, extract_entries, extract_record, format_rule, read_records,
    translation_format, translation_variety,
)

FIXTURES = Path(__file__).parent / "fixtures" / "dictionary"
SAMPLE = FIXTURES / "wiktextract-sample.jsonl"
EXPECTED = FIXTURES / "expected"
VECTORS = TOOL_ROOT.parent.parent / "packages" / "shared" / "src" / "domain" / "dictionary-search-vectors.json"
REGISTER = load_register(TOOL_ROOT / "sources" / "manifest.json")
CEFR_RAW = FIXTURES / "cefr"

# SYNTHETIC CEFR rows in the shape of CEFR-J 1.6 (sheet ALL_sep) and Octanove C1/C2 1.0.
# The levels are invented for the tests and say nothing about the real lists.
CEFR_J_ROWS = [
    ("book", "noun", "A1"), ("book", "verb", "A2"), ("breakfast", "noun", "A1"), ("bus", "noun", "A1"),
    ("colour", "noun", "A1"), ("color", "noun", "A1"), ("fact", "noun", "A2"), ("toilet", "noun", "A2"),
    ("cafe", "noun", "A2"), ("look", "verb", "A1"), ("can", "modal auxiliary", "A1"), ("one", "number", "A1"),
]
OCTANOVE_ROWS = [
    ("fact", "noun", "C1", "synthetic: disagrees with the CEFR-J row"),
    ("breakfast", "verb", "C1", "synthetic: first meaning"),
    ("breakfast", "verb", "C2", "synthetic: second meaning"),
    ("favorable/favourable", "adjective", "C1", ""),
    ("batter", "", "C1", "one who bats"),
    ("exterior ", "noun", "C1", ""),
    ("harbour", "vern", "C2", ""),
]


def cefr_j_workbook(rows) -> bytes:
    """A minimal CEFR-J-shaped zip: one xlsx with a README sheet and an ALL_sep sheet (inline strings).
    Stored, not deflated, with fixed dates, so the bytes never depend on the zlib version."""
    def stored(entries: dict[str, str | bytes]) -> bytes:
        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_STORED) as archive:
            for name, data in entries.items():
                info = zipfile.ZipInfo(name, date_time=(2020, 3, 24, 0, 0, 0))
                info.create_system = 0  # Match the committed DOS-format ZIP headers on every host.
                archive.writestr(info, data)
        return buffer.getvalue()

    main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
    rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"

    def cell(column: str, row: int, value: str) -> str:
        escaped = value.replace("&", "&amp;").replace("<", "&lt;")
        return f'<c r="{column}{row}" t="inlineStr"><is><t>{escaped}</t></is></c>'

    def sheet(lines) -> str:
        body = "".join(f'<row r="{number}">' + "".join(cell(column, number, value) for column, value in zip("ABC", line)) + "</row>" for number, line in enumerate(lines, 1))
        return f'<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="{main}"><sheetData>{body}</sheetData></worksheet>'

    workbook = stored({
        "[Content_Types].xml": '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>',
        "xl/workbook.xml": f'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="{main}" xmlns:r="{rel}"><sheets>'
        '<sheet name="README" sheetId="1" r:id="rId1"/><sheet name="ALL_sep" sheetId="2" r:id="rId2"/></sheets></workbook>',
        "xl/_rels/workbook.xml.rels": '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
        '<Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="worksheets/sheet2.xml"/></Relationships>',
        "xl/worksheets/sheet1.xml": sheet([("Synthetic test workbook: not CEFR-J data.",)]),
        "xl/worksheets/sheet2.xml": sheet([("headword", "pos", "CEFR"), *rows]),
    })
    return stored({"CEFR-J Wordlist Ver1.6.xlsx": workbook})


def octanove_csv(rows) -> bytes:
    return ("headword,pos,CEFR,notes\n" + "".join(",".join(row) + "\n" for row in rows)).encode("utf-8")


def fixture_register(raw: Path = CEFR_RAW) -> SourceRegister:
    """The real register with the CEFR files pinned to the synthetic fixtures."""
    data = copy.deepcopy(REGISTER.data)
    for source in data["sources"]:
        for spec in (CEFR_J, OCTANOVE):
            if source["id"] == spec.id:
                source["files"] = [{**source["files"][0], "sha256": sha256_bytes((raw / spec.id / spec.file).read_bytes())}]
    return SourceRegister(data)


def fixture_cefr(raw: Path = CEFR_RAW):
    sources, rows, _ = load_cefr_sources(fixture_register(raw), raw)
    return sources, rows


def write_jsonl(folder: Path, records: list[dict], name: str = "input.jsonl") -> Path:
    path = folder / name
    path.write_text("".join(json.dumps(record, ensure_ascii=False) + "\n" for record in records), encoding="utf-8", newline="\n")
    return path


def sample_records() -> list[dict]:
    return [json.loads(line) for line in SAMPLE.read_text(encoding="utf-8").splitlines() if line.strip()]


def english(word: str, pos: str, senses: list[dict], **extra) -> dict:
    """A SYNTHETIC English record in the Wiktextract shape."""
    return {"word": word, "pos": pos, "lang": "English", "lang_code": "en", "senses": senses, **extra}


def pt(word: str | None, sense: str | None = None, tags: list[str] | None = None) -> dict:
    item = {"lang": "Portuguese", "lang_code": "pt"}
    if word is not None:
        item["word"] = word
    if sense is not None:
        item["sense"] = sense
    if tags:
        item["tags"] = tags
    return item


def entries_by_id(build) -> dict[str, dict]:
    entries = {}
    for path, data in build.files.items():
        if "/entries/" in path:
            for entry in json.loads(data)["entries"]:
                entries[entry["id"]] = entry
    return entries


def fixture_build(**options):
    options.setdefault("cefr", fixture_cefr())
    return build_dictionary(SAMPLE, "0.1.0", fixture_register(), shard_size=4, **options)


class SearchKeyTests(unittest.TestCase):
    def test_shared_vectors_match_the_typescript(self):
        vectors = json.loads(VECTORS.read_text(encoding="utf-8"))
        for value, text, key in vectors["cases"]:
            with self.subTest(value=value):
                self.assertEqual(normalize_search_text(value), text)
                self.assertEqual(search_key(value), key)

    def test_keys_sort_by_utf16_code_unit_like_javascript(self):
        order = json.loads(VECTORS.read_text(encoding="utf-8"))["order"]
        self.assertEqual(sorted(reversed(order), key=code_unit_key), order)
        # Python's own order differs above U+FFFF, which is why the code-unit key exists.
        self.assertNotEqual(sorted(order), order)

    def test_reflexive_se_is_never_removed(self):
        self.assertEqual(search_key("Lembrar-se"), "lembrar-se")
        self.assertNotEqual(search_key("lembrar-se"), search_key("lembrar"))
        self.assertNotEqual(search_key("lembrar-se"), search_key("lembrar se"))

    def test_slugs_fold_accents_first(self):
        cases = {"café": "cafe", "Café": "cafe", "résumé": "resume", "look up": "look-up", "o'clock": "o-clock", "well-known": "well-known",
                 "Straße": "stra-e", "İstanbul": "istanbul", "!!!": "", "  -x-  ": "x"}
        for lemma, expected in cases.items():
            with self.subTest(lemma=lemma):
                self.assertEqual(slug(lemma), expected)
        self.assertEqual(fold_accents("ação"), "acao")

    def test_gloss_keys_ignore_case_brackets_and_final_punctuation(self):
        self.assertEqual(gloss_key("To obtain information about (something)."), gloss_key("to obtain information about something"))
        self.assertNotEqual(gloss_key("to reserve"), gloss_key("to reserve a table"))


class ReadingTests(unittest.TestCase):
    def test_reads_english_word_records_and_counts_the_rest(self):
        report = ExtractionReport()
        records = list(read_records(SAMPLE, report.counts))
        self.assertEqual({record["lang_code"] for record in records}, {"en"})
        self.assertNotIn("livro", {record["word"] for record in records})
        self.assertEqual(report.counts["records skipped: not English"], 1)
        self.assertEqual(report.counts["records skipped: not a word entry"], 1)
        self.assertEqual(report.counts["English records"], len(records))
        self.assertEqual(report.counts["lines"], len(sample_records()))

    def test_gzip_input_gives_the_same_records_and_blank_lines_are_ignored(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "sample.jsonl.gz"
            with gzip.open(path, "wt", encoding="utf-8", newline="") as handle:
                handle.write(SAMPLE.read_text(encoding="utf-8").replace("\n", "\n\n"))
            self.assertEqual(list(read_records(path, ExtractionReport().counts)), list(read_records(SAMPLE, ExtractionReport().counts)))

    def test_invalid_json_names_the_line(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "broken.jsonl"
            path.write_text('{"word": "en"}\n{not json "en"\n', encoding="utf-8")
            with self.assertRaisesRegex(DictionaryInputError, "line 2"):
                list(read_records(path, ExtractionReport().counts))

    def test_a_non_english_record_mentioning_en_is_parsed_and_still_skipped(self):
        # SYNTHETIC: a French entry with an English translation, so the quick filter cannot skip it.
        record = {"word": "livre", "pos": "noun", "lang": "French", "lang_code": "fr", "senses": [{"glosses": ["book"]}], "translations": [{"lang_code": "en", "word": "book"}]}
        with tempfile.TemporaryDirectory() as folder:
            counts = ExtractionReport().counts
            self.assertEqual(list(read_records(write_jsonl(Path(folder), [record]), counts)), [])
            self.assertEqual(counts["records skipped: not English"], 1)


class ExtractionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.build = fixture_build()
        cls.entries = entries_by_id(cls.build)
        cls.report = cls.build.report

    def translations(self, entry_id: str) -> list[tuple[str | None, str, str, list[str]]]:
        """(sense id or None, text, variety, labels) for every published translation of an entry."""
        entry = self.entries[entry_id]
        rows = [(sense["id"], item["text"], item["variety"], item["labels"]) for sense in entry["senses"] for item in sense["translations"]]
        rows += [(None, item["text"], item["variety"], item["labels"]) for group in entry["unassignedTranslations"] for item in group["translations"]]
        return rows

    def excluded(self, term: str) -> list[tuple[str, str]]:
        return [(item["translation"], item["reason"]) for item in self.report["exclusions"]["translations"] if item["term"] == term]

    def test_entries_by_lemma_and_part_of_speech(self):
        self.assertEqual(
            sorted(self.entries),
            sorted(["en:book:noun", "en:book:verb", "en:break-a-leg:interjection", "en:breakfast:noun", "en:breakfast:verb", "en:bus:noun", "en:bus:verb",
                    "en:cafe:noun", "en:color:noun", "en:fact:noun", "en:look-up:verb", "en:toilet:noun"]),
        )
        self.assertEqual(len(self.entries["en:book:noun"]["senses"]), 21)
        self.assertEqual(self.entries["en:book:noun"]["senses"][0]["id"], "s1")
        self.assertEqual(self.entries["en:book:noun"]["senses"][-1]["id"], "s21")

    def test_records_of_one_word_and_part_of_speech_are_merged_in_etymology_order(self):
        # bus (verb) has two etymologies: 3 + 2 senses.
        self.assertEqual(len(self.entries["en:bus:verb"]["senses"]), 5)
        # book (verb): the second record is a form-of entry; its sense is excluded and reported.
        self.assertEqual(len(self.entries["en:book:verb"]["senses"]), 9)
        self.assertEqual(self.report["exclusionCounts"]["senses"]["form-of"], 1)

    def test_pt_pt_only_when_a_tag_says_so(self):
        breakfast = self.translations("en:breakfast:noun")
        self.assertIn((None, "pequeno-almoço", "pt-PT", []), breakfast)
        self.assertIn((None, "desjejum", "unmarked", ["rare"]), breakfast)
        self.assertIn((None, "horário", "pt-PT", ["Madeira"]), self.translations("en:bus:noun"))
        self.assertIn((None, "autocarro", "pt-PT", ["masculine"]), self.translations("en:bus:noun"))
        self.assertIn((None, "livro", "unmarked", ["masculine"]), self.translations("en:book:noun"))

    def test_variety_rules(self):
        self.assertEqual(classify_variety(["Portugal", "masculine"]), ("pt-PT", None))
        self.assertEqual(classify_variety(["European"]), ("pt-PT", None))
        self.assertEqual(classify_variety(["Brazil", "Portugal"]), ("pt-PT", None))
        self.assertEqual(classify_variety(["Azores"]), ("pt-PT", None))
        self.assertEqual(classify_variety(["Brazil"]), (None, "brazilian"))
        self.assertEqual(classify_variety(["Brazilian"]), (None, "brazilian"))
        self.assertEqual(classify_variety(["Angola", "Mozambique"]), (None, "other-variety"))
        self.assertEqual(classify_variety(["masculine"]), ("unmarked", None))
        self.assertEqual(classify_variety([]), ("unmarked", None))

    def test_brazilian_and_other_varieties_are_excluded_and_reported(self):
        self.assertIn(("café da manhã", "brazilian"), self.excluded("breakfast"))
        self.assertIn(("mata-bicho", "other-variety"), self.excluded("breakfast"))
        self.assertIn(("ônibus", "brazilian"), self.excluded("bus"))
        self.assertEqual(self.excluded("fact").count(("fato", "brazilian")), 6)
        published = [text for entry_id in self.entries for _, text, _, _ in self.translations(entry_id)]
        for text in ("café da manhã", "ônibus", "fato", "banheiro", "privada", "vaso sanitário", "mata-bicho", "machimbombo"):
            self.assertNotIn(text, published)
        item = next(item for item in self.report["exclusions"]["translations"] if item["translation"] == "ônibus")
        self.assertEqual(item, {"term": "bus", "partOfSpeech": "noun", "sourcePartOfSpeech": "noun", "translation": "ônibus", "reason": "brazilian", "tags": ["Brazil", "masculine"],
                                "gloss": "vehicle", "source": "wiktionary-kaikki", "ref": "bus"})
        self.assertEqual(self.report["exclusionCounts"]["translations"], {"brazilian": 12, "other-variety": 2})

    def test_no_portuguese_translation_is_dropped_silently(self):
        source = sum(1 for record in sample_records() if record.get("lang_code") == "en" for item in record.get("translations", []) if item.get("lang_code") == "pt")
        published = sum(len(self.translations(entry_id)) for entry_id in self.entries)
        self.assertEqual(published + len(self.report["exclusions"]["translations"]), source)
        self.assertGreater(sum(self.report["otherLanguageTranslations"].values()), 0)

    def test_translations_are_tied_to_a_sense_only_when_reliable(self):
        # The translation table's gloss is the sense's definition.
        self.assertEqual({text for sense, text, _, _ in self.translations("en:breakfast:verb") if sense == "s1"}, {"desjejuar", "tomar o pequeno-almoço"})
        # A single-sense entry.
        self.assertEqual({sense for sense, _, _, _ in self.translations("en:break-a-leg:interjection")}, {"s1"})
        # Otherwise grouped by the source's gloss, several translations per group.
        look_up = self.entries["en:look-up:verb"]["unassignedTranslations"]
        self.assertEqual([[item["text"] for item in group["translations"]] for group in look_up], [["buscar", "pesquisar", "consultar"]])
        self.assertEqual(look_up[0]["gloss"], "to obtain information about something from a text source")
        # The "— see also …" cross-reference is not part of the gloss.
        self.assertEqual(self.entries["en:toilet:noun"]["unassignedTranslations"][0]["gloss"], "room used for urination and defecation")

    def test_ipa_forms_variants_and_examples(self):
        book = self.entries["en:book:noun"]
        self.assertEqual([item["region"] for item in book["pronunciations"] if item["ipa"] == "/bʊk/"], ["AU", "UK", "US"])  # one for each region named
        self.assertNotIn("/-lɪt/", [item["ipa"] for item in self.entries["en:toilet:noun"]["pronunciations"]])
        # A transcription with a note (a special use) is left out.
        self.assertNotIn("/ˈbɹeɪkˌfæst/", [item["ipa"] for item in self.entries["en:breakfast:noun"]["pronunciations"]])
        self.assertEqual(self.entries["en:cafe:noun"]["pronunciations"], [
            {"ipa": "/ˌkæˈfeɪ/", "region": "US", "provenance": {"source": "wiktionary-kaikki"}},
            {"ipa": "/ˈkæfeɪ/", "region": "UK", "provenance": {"source": "wiktionary-kaikki"}},
        ])
        verb_forms = {form["text"]: form["labels"] for form in self.entries["en:book:verb"]["forms"]}
        self.assertEqual(verb_forms, {"books": ["present", "singular", "third-person"], "booking": ["participle", "present"], "booked": ["participle", "past"]})
        self.assertEqual([form["text"] for form in book["forms"]], ["books"])  # obsolete "boke" and archaic "booke" left out
        # "colour" is a variant of "color" with its places; the "usage notes" heading Wiktextract took for a form is not.
        self.assertEqual([(item["text"], item["region"], item["labels"]) for item in self.entries["en:color:noun"]["variants"]], [("colour", None, ["Commonwealth", "Ireland"])])
        self.assertNotIn("caff", [item["text"] for item in self.entries["en:cafe:noun"]["variants"]])  # informal spelling
        examples = [example for sense in book["senses"] for example in sense["examples"]]
        self.assertTrue(examples)
        self.assertTrue(all(example["translation"] is None and example["provenance"] == {"source": "wiktionary-kaikki"} for example in examples))
        self.assertGreater(self.report["counts"]["examples not used: quotation"], 0)

    def test_phrasal_verbs_and_multi_word_expressions(self):
        look_up = self.entries["en:look-up:verb"]
        self.assertEqual((look_up["lemma"], look_up["kind"]), ("look up", "phrasal_verb"))
        self.assertIn("looked up", [form["text"] for form in look_up["forms"]])
        leg = self.entries["en:break-a-leg:interjection"]
        self.assertEqual((leg["lemma"], leg["kind"], leg["forms"]), ("break a leg", "idiom", []))  # the "canonical" form is not an inflection

    def test_entry_without_translations_and_entry_without_definition(self):
        self.assertEqual(self.translations("en:bus:verb"), [])
        self.assertNotIn("en:glossless:noun", self.entries)
        self.assertIn({"term": "glossless", "partOfSpeech": "noun", "sourcePartOfSpeech": "noun", "reason": "no-usable-sense", "source": "wiktionary-kaikki", "ref": "glossless"}, self.report["exclusions"]["entries"])

    def test_a_spelling_with_no_sense_of_its_own_is_a_variant_of_the_main_entry(self):
        # colour (noun): "Commonwealth and Ireland standard spelling of color." is a pointer, not a meaning.
        self.assertNotIn("en:colour:noun", self.entries)
        self.assertIn({"term": "colour", "partOfSpeech": "noun", "sourcePartOfSpeech": "noun", "reason": "spelling-of", "target": "color", "source": "wiktionary-kaikki", "ref": "colour"},
                      self.report["exclusions"]["entries"])
        self.assertIn({"term": "colour", "partOfSpeech": "noun", "sourcePartOfSpeech": "noun", "definition": "Commonwealth and Ireland standard spelling of color.", "reason": "spelling-of",
                       "source": "wiktionary-kaikki", "ref": "colour"}, self.report["exclusions"]["senses"])
        self.assertEqual([(item["spelling"], item["target"], item["labels"], item["outcome"]) for item in self.report["spellingRelations"]],
                         [("colour", "color", ["Commonwealth", "Ireland"], "variant-of-target")])
        self.assertFalse(any("spelling of" in sense["definition"] for entry in self.entries.values() for sense in entry["senses"]))

    def test_variants_that_are_not_spellings_are_reported(self):
        excluded = {(item["term"], item["variant"]): item["reason"] for item in self.report["exclusions"]["variants"]}
        self.assertEqual(excluded[("color", "usage notes")], "editorial-note")
        self.assertEqual(excluded[("book", "boke")], "non-standard")
        self.assertEqual(excluded[("café", "caff")], "non-standard")
        self.assertTrue(all(item["partOfSpeech"] in ("noun", "verb") for item in self.report["exclusions"]["variants"]))
        self.assertIn("no-definition", self.report["exclusionCounts"]["senses"])

    def test_registers_regions_and_labels_come_from_the_tags(self):
        cafe = self.entries["en:cafe:noun"]["senses"]
        self.assertEqual([sense["region"] for sense in cafe], [None, "CA"])
        self.assertTrue(all(sense["register"] in (None, "formal", "informal") for entry in self.entries.values() for sense in entry["senses"]))
        self.assertIn("transitive", self.entries["en:book:verb"]["senses"][0]["labels"] + self.entries["en:book:verb"]["senses"][1]["labels"])

    def test_problem_translations_and_unpublished_entries_are_reported(self):
        # SYNTHETIC records.
        records = [
            english("reserve", "verb", [{"glosses": ["To keep back."]}], translations=[
                pt("reservar (lugar)"), pt("guardar / poupar"), pt(None), pt("guardar"), pt("Guardar"), pt("guardar", tags=["Brazil"]),
            ]),
            english("Lisbon", "name", [{"glosses": ["The capital of Portugal."]}], translations=[pt("Lisboa")]),
            english("don't", "contraction", [{"glosses": ["Do not."]}]),
        ]
        with tempfile.TemporaryDirectory() as folder:
            build = build_dictionary(write_jsonl(Path(folder), records), "0.1.0", REGISTER)
        reasons = {(item["term"], item["translation"], item["reason"]) for item in build.report["exclusions"]["translations"]}
        # Stage 7: "reservar (lugar)" is published as "reservar" with the qualifier as a label; slashes have their own reason.
        self.assertEqual(reasons, {
            ("reserve", "guardar / poupar", "alternatives-with-slash"), ("reserve", None, "no-text"),
            ("reserve", "Guardar", "duplicate"), ("reserve", "guardar", "brazilian"), ("Lisbon", "Lisboa", "entry-not-published"),
        })
        self.assertEqual({(item["term"], item["reason"]) for item in build.report["exclusions"]["entries"]}, {("Lisbon", "proper-noun"), ("don't", "part-of-speech-contraction")})
        self.assertEqual(self.translations_of(build, "en:reserve:verb"), [("s1", "reservar", "unmarked"), ("s1", "guardar", "unmarked")])
        sense = entries_by_id(build)["en:reserve:verb"]["senses"][0]
        self.assertEqual(sense["translations"][0]["labels"], ["lugar"])
        self.assertEqual(build.report["counts"]["translations: bracketed qualifier kept as a label"], 1)

    def test_translation_format_rules(self):
        # One trailing qualifier: kept, as a label. Nothing else is split, expanded or read as a variety.
        self.assertEqual(translation_format("pescar (com linha)"), (None, "pescar", ["com linha"]))
        self.assertEqual(translation_format("uma em ponto (hora)"), (None, "uma em ponto", ["hora"]))
        self.assertEqual(translation_format("péni (P)"), ("inline-variety-marker", "péni (P)", []))
        self.assertEqual(translation_format("pêni (B)")[0], "inline-variety-marker")
        self.assertEqual(translation_format("comboio (Portugal)")[0], "inline-variety-marker")
        self.assertEqual(translation_format("pedir desculpas/perdão")[0], "alternatives-with-slash")
        self.assertEqual(translation_format("bola de vôlei/vólei")[0], "alternatives-with-slash")
        self.assertEqual(translation_format("atual (br)")[0], "inline-variety-marker")
        # A marker that only repeats the source's Portugal tag is dropped; one that contradicts it is not.
        self.assertEqual(translation_format("lançamento do peso (pt)", "pt-PT"), (None, "lançamento do peso", []))
        self.assertEqual(translation_format("pêni (B)", "pt-PT")[0], "inline-variety-marker")
        self.assertEqual(translation_format("péni (P)", "unmarked")[0], "inline-variety-marker")
        # A slash inside the brackets is not an alternative: "móvel (/ˈmɔ.vew/)" is a pronunciation.
        self.assertEqual(translation_format("móvel (/ˈmɔ.vew/)")[0], "format")
        # Stage 8: an optional ending gives the citation form the editor wrote; other bracketed letters stay excluded.
        self.assertEqual(translation_format("sentir saudade(s) de"), (None, "sentir saudade de", []))
        self.assertEqual(translation_format("indignado(a)"), (None, "indignado", []))
        self.assertEqual(translation_format("tira(s)"), (None, "tira", []))
        self.assertEqual(translation_format("brasileir(o)")[0], "optional-letters")
        # Stage 8: a leading optional subject pronoun or article is left out; any other leading bracket may be a
        # qualifier ("(macOS)", "(de um rio)") and stays excluded.
        self.assertEqual(translation_format("(eu) adoro-te"), (None, "adoro-te", []))
        self.assertEqual(translation_format("(o) teu"), (None, "teu", []))
        self.assertEqual(translation_format("(macOS) proteção de ecrã")[0], "optional-words")
        self.assertEqual(translation_format("(de um rio) nascente")[0], "optional-words")
        self.assertEqual(translation_format("(eu) gosto de (você)")[0], "optional-words")
        self.assertEqual(translation_format("a (b) c")[0], "optional-words")
        self.assertEqual(translation_format("(por exemplo) ex.")[0], "optional-words")
        self.assertEqual(format_rule("pescar (com linha)", ["com linha"]), "bracketed qualifier kept as a label")
        self.assertEqual(format_rule("lançamento do peso (pt)", []), "variety marker repeating the tags dropped")
        self.assertEqual(format_rule("indignado(a)", []), "optional ending left out")
        self.assertEqual(format_rule("(eu) adoro-te", []), "optional pronoun or article left out")
        self.assertEqual(translation_format("fórum m [de discussão]")[0], "format")
        self.assertEqual(translation_format("sem sorte; ferrado")[0], "format")
        self.assertEqual(translation_format("x (" + "q" * 41 + ")")[0], "format")

    def test_european_twin_follows_the_ao90_accent_pair_only(self):
        self.assertEqual(european_twin("quilômetro"), "quilómetro")
        self.assertEqual(european_twin("zona econômica exclusiva"), "zona económica exclusiva")
        self.assertEqual(european_twin("você"), None)  # ê not before m or n
        self.assertEqual(european_twin("pôr"), None)
        self.assertEqual(european_twin("comboio"), None)

    def test_a_brazilian_spelling_with_its_european_twin_in_the_same_group_is_left_out(self):
        # SYNTHETIC record shaped like the real "abdomen": the table lists abdômen and abdómen, both unmarked.
        record = english("belly-like", "noun", [{"glosses": ["The belly."]}, {"glosses": ["A cavity."]}], translations=[
            pt("abdômen", "belly", ["masculine"]), pt("abdómen", "belly", ["masculine"]),
            # No twin in this group: kept, only a hint for the audit (estômago is pt-PT too).
            pt("estômago", "cavity", ["masculine"]),
            # The twin is in another group: not evidence for this one.
            pt("abdômen", "cavity", ["masculine"]),
            # An explicit Portugal tag always wins.
            pt("fenômeno", "belly", ["Portugal"]), pt("fenómeno", "belly"),
        ])
        report = ExtractionReport()
        draft = extract_record(record, report)
        published = sorted((item.text, item.variety, item.gloss) for item in draft.unassigned)
        self.assertEqual(published, [("abdómen", "unmarked", "belly"), ("abdômen", "unmarked", "cavity"), ("estômago", "unmarked", "cavity"),
                                     ("fenómeno", "unmarked", "belly"), ("fenômeno", "pt-PT", "belly")])
        self.assertEqual([(item["translation"], item["reason"]) for item in report.translations], [("abdômen", "brazilian-spelling")])

    def test_translation_notes_and_raw_tags_are_kept_and_a_note_may_name_the_variety(self):
        def noted(word, note, tags=None, raw_tags=None):
            item = pt(word, "a gloss", tags)
            item["note"] = note
            if raw_tags:
                item["raw_tags"] = raw_tags
            return item
        record = english("pseudonym-like", "noun", [{"glosses": ["A name."]}, {"glosses": ["Another."]}], translations=[
            noted("costas", "of a person", ["feminine", "plural"]),
            noted("pseudônimo", "Brazilian spelling", ["masculine"]),
            noted("pseudónimo", "European Portuguese spelling", ["masculine"]),
            noted("síndroma", "used in pt-pt only"),
            # Tags win over a note.
            noted("rapariga", "European spelling", ["Brazil"]),
            noted("tu", "x" * 41, raw_tags=["in Portugal", "in most of Brazil"]),
        ])
        report = ExtractionReport()
        draft = extract_record(record, report)
        published = {item.text: (item.variety, item.labels) for item in draft.unassigned}
        self.assertEqual(published, {
            "costas": ("unmarked", ["feminine", "plural", "of a person"]),
            "pseudónimo": ("pt-PT", ["masculine"]),
            "síndroma": ("pt-PT", []),
            "tu": ("unmarked", ["in Portugal", "in most of Brazil"]),
        })
        self.assertEqual(sorted((item["translation"], item["reason"]) for item in report.translations), [("pseudônimo", "brazilian"), ("rapariga", "brazilian")])
        self.assertEqual(report.counts["translations: variety named by the source's note"], 3)
        self.assertEqual(report.counts["translation notes not used: too long"], 1)
        self.assertEqual(translation_variety([], "of a person"), ("unmarked", None))
        self.assertEqual(translation_variety(["Brazil"], "European spelling"), (None, "brazilian"))

    def test_the_spelling_scope_is_published_on_the_entry(self):
        head = [{"name": "en-noun", "expansion": "centre-like (plural centre-likes)"}, {"name": "tlb", "expansion": "(American spelling)"},
                {"name": "tlb", "expansion": "(Canadian spelling, alternative)"}]
        center = english("centre-like", "noun", [
            {"glosses": ["The middle point."], "tags": ["Canada", "US", "alternative"]},
            {"glosses": ["A ring in a game."], "tags": ["Canada", "US", "alternative"]},
        ], head_templates=head, translations=[pt("centro", "The middle point.", ["masculine"])])
        with tempfile.TemporaryDirectory() as folder:
            build = build_dictionary(write_jsonl(Path(folder), [center]), "0.1.0", REGISTER)
            entry = entries_by_id(build)["en:centre-like:noun"]
            self.assertEqual(entry["spelling"], {"labels": ["Canada", "US", "alternative"], "note": "American spelling; Canadian spelling, alternative"})
            self.assertEqual(build.report["spellingScopes"][0]["note"], "American spelling; Canadian spelling, alternative")
            content = {path[len("content/dictionary/"):]: data for path, data in build.files.items() if path.startswith("content/dictionary/")}
            self.assertEqual(validate_content(content), [])
            # Two etymologies that disagree: the entry says nothing, so no sense gets another record's scope.
            other = english("centre-like", "noun", [{"glosses": ["A third thing."], "tags": ["UK"]}], etymology_number=2)
            build = build_dictionary(write_jsonl(Path(folder), [center, other], "two.jsonl"), "0.1.0", REGISTER)
            self.assertNotIn("spelling", entries_by_id(build)["en:centre-like:noun"])
            self.assertEqual(build.report["counts"]["spelling scope not published: records differ"], 1)
        plain = entries_by_id(build)["en:centre-like:noun"]
        self.assertEqual(validate_entry({**plain, "spelling": {"labels": [], "note": None}}, {"wiktionary-kaikki"}), ["en:centre-like:noun: invalid spelling."])
        self.assertEqual(validate_entry({**plain, "spelling": {"labels": ["US", "US"], "note": None}}, {"wiktionary-kaikki"}), ["en:centre-like:noun: invalid spelling."])
        self.assertEqual(validate_entry({**plain, "spelling": {"labels": ["US"], "note": None}}, {"wiktionary-kaikki"}), [])

    def test_a_spelling_scope_on_every_sense_is_taken_off_and_kept_in_the_report(self):
        # SYNTHETIC records shaped like the real "center" and "apologize": Wiktextract copies the headword's spelling
        # qualifier onto every sense.
        center = english("centre-like", "noun", [
            {"glosses": ["The middle point."], "tags": ["Canada", "US", "alternative"]},
            {"glosses": ["A ring in a game."], "tags": ["Australia", "Canada", "New-Zealand", "US", "alternative"]},
        ])
        report = ExtractionReport()
        draft = extract_record(center, report)
        self.assertEqual([sense.labels for sense in draft.senses], [[], ["Australia", "New-Zealand"]])
        self.assertEqual([sense.region for sense in draft.senses], [None, None])
        self.assertEqual(report.spelling_scopes[0]["labels"], ["Canada", "US", "alternative"])
        # Canada and US on both senses; "alternative" is counted apart, as a bookkeeping tag.
        self.assertEqual(report.counts["sense labels moved to the spelling scope"], 4)
        self.assertEqual(report.counts["labels not used: source bookkeeping tag"], 2)
        oxford = english("organize-like", "verb", [{"glosses": ["To arrange."], "tags": ["British", "English", "Oxford", "US", "transitive"]}])
        draft = extract_record(oxford, report := ExtractionReport())
        self.assertEqual(draft.senses[0].labels, ["transitive"])
        self.assertEqual(report.spelling_scopes[0]["labels"], ["British", "English", "Oxford", "US"])

    def test_places_without_a_spelling_marker_stay_on_the_senses(self):
        # "faucet" is American on every sense because the word is: no marker, nothing is taken.
        faucet = english("faucet-like", "noun", [{"glosses": ["A tap."], "tags": ["US"]}, {"glosses": ["A spigot."], "tags": ["US", "countable"]}])
        draft = extract_record(faucet, report := ExtractionReport())
        self.assertEqual([sense.labels for sense in draft.senses], [["US"], ["US", "countable"]])
        self.assertEqual([sense.region for sense in draft.senses], ["US", "US"])
        self.assertEqual(report.spelling_scopes, [])
        # A marker on only some senses is not a scope either.
        mixed = english("mixed", "noun", [{"glosses": ["One."], "tags": ["US", "alternative"]}, {"glosses": ["Two."], "tags": ["US"]}])
        draft = extract_record(mixed, report := ExtractionReport())
        # "alternative" is a bookkeeping tag: never a label, even when it marks no scope.
        self.assertEqual([sense.labels for sense in draft.senses], [["US"], ["US"]])
        self.assertEqual(report.counts["labels not used: source bookkeeping tag"], 1)

    def test_labels_drop_extraction_errors_and_count_what_they_leave_out(self):
        # SYNTHETIC record: an error tag, an over-long raw tag and more labels than the limit.
        many = [f"tag{number}" for number in range(14)]
        record = english("probe", "noun", [{"glosses": ["A test."], "tags": ["error-unknown-tag", *many], "raw_tags": ["x" * 41]}],
                         forms=[{"form": "probes", "tags": ["plural", "error-unknown-tag"]}],
                         translations=[pt("sonda", tags=["error-unknown-tag", "feminine"])])
        report = ExtractionReport()
        draft = extract_record(record, report)
        self.assertNotIn("error-unknown-tag", draft.senses[0].labels)
        self.assertEqual(len(draft.senses[0].labels), 12)
        self.assertEqual(draft.forms, [("probes", ["plural"])])
        # One sense left: the translation is tied to it.
        self.assertEqual([item.labels for item in draft.senses[0].translations + draft.unassigned], [["feminine"]])
        self.assertEqual(report.counts["labels not used: extraction error tag"], 3)
        self.assertEqual(report.counts["labels not used: too long"], 1)
        self.assertEqual(report.counts["labels not used: limit"], 2)

    @staticmethod
    def translations_of(build, entry_id):
        entry = entries_by_id(build)[entry_id]
        return [(sense["id"], item["text"], item["variety"]) for sense in entry["senses"] for item in sense["translations"]]

    def test_selection_list(self):
        with tempfile.TemporaryDirectory() as folder:
            selection = Path(folder) / "select.txt"
            selection.write_text("# lemmas\nbook\nbus\tverb\n\n", encoding="utf-8")
            from vocabulary_data.wiktextract import load_selection
            build = build_dictionary(SAMPLE, "0.1.0", REGISTER, selection=load_selection(selection))
        self.assertEqual(sorted(entries_by_id(build)), ["en:book:noun", "en:book:verb", "en:bus:verb"])
        self.assertGreater(build.report["counts"]["records skipped: not selected"], 0)


class ExtractionRuleTests(unittest.TestCase):
    def test_variant_rules(self):
        from vocabulary_data.wiktextract import variant_problem

        kept = [
            ("toenail", "toe-nail", []), ("toenail", "toe nail", []), ("forever", "for e'er", []), ("e.g.", "e. g.", []),
            ("father-in-law", "father in law", []), ("colour", "color", ["US"]), ("aluminium", "aluminum", ["Canada", "Philippines", "US"]),
            ("café", "cafe", []), ("rock 'n' roll", "rock and roll", []),
        ]
        for word, text, tags in kept:
            with self.subTest(text=text):
                self.assertIsNone(variant_problem(word, text, ["alternative", *tags]))
        excluded = [
            ("color", "usage notes", [], "editorial-note"), ("aluminium", "§ Usage notes", [], "editorial-note"),
            ("connection", "connex.", ["abbreviation"], "not-a-spelling"), ("cit", "cit.", [], "abbreviation-like"),
            ("dog", "doggo", ["childish"], "not-a-spelling"), ("forever", "Forever", ["noun", "poetic"], "not-a-spelling"),
            ("book", "Book", [], "case-only"), ("connection", "connexion", ["dated"], "non-standard"),
            ("highway", "hwy", ["abbreviation"], "not-a-spelling"), ("color", "colo(u)r", [], "format"), ("and", "and/or", [], "format"),
        ]
        for word, text, tags, reason in excluded:
            with self.subTest(text=text):
                self.assertEqual(variant_problem(word, text, ["alternative", *tags]), reason)

    def test_spelling_pointer_rules(self):
        from vocabulary_data.wiktextract import spelling_of

        cases = {
            "Commonwealth and Ireland standard spelling of color.": ("color", None, ("Commonwealth", "Ireland"), True),
            "UK standard spelling of analyze.": ("analyze", "UK", ("UK",), True),
            "Standard spelling of harbor.": ("harbor", None, (), True),
            "Australia, UK, Canada, Ireland, New Zealand, and South Africa standard spelling of center.":
                ("center", None, ("Australia", "UK", "Canada", "Ireland", "New Zealand", "South Africa"), True),
            "Obsolete spelling of colour.": ("colour", None, (), False),
        }
        for definition, expected in cases.items():
            with self.subTest(definition=definition):
                pointer = spelling_of(definition, [], None)
                self.assertEqual((pointer.target, pointer.region, pointer.labels, pointer.standard), expected)
        # Not pointers: a misspelling (excluded as alt-of elsewhere), a definition about spelling, a real meaning.
        for definition in ("Misspelling of license.", "The way a word is spelled.", "The spelling of a word.", "A colour between black and white."):
            with self.subTest(definition=definition):
                self.assertIsNone(spelling_of(definition, [], None))
        # Wiktextract's alt_of with the "alternative" tag is a pointer too, with its region tags.
        # "standard spelling" in the definition outweighs Wiktextract's "nonstandard" tag (summarise, apologise in the 2026-10 dump).
        pointer = spelling_of("Non-Oxford British English standard spelling of summarize.", ["UK", "alt-of", "nonstandard"], [{"word": "summarize"}])
        self.assertEqual((pointer.target, pointer.standard), ("summarize", True))
        self.assertFalse(spelling_of("Alternative spelling of colour.", ["alt-of", "nonstandard"], [{"word": "colour"}]).standard)
        pointer = spelling_of("Alternative spelling of center.", ["UK", "alt-of", "alternative"], [{"word": "center"}])
        self.assertEqual((pointer.target, pointer.region, pointer.standard), ("center", "UK", True))
        # "Alternative form of" is not a spelling pointer (archaic forms, other words): no variant link.
        self.assertIsNone(spelling_of("Alternative form of peak.", ["alt-of", "alternative"], [{"word": "peak"}], "pea"))
        # …unless the two words are spelling twins (summarise in the 2026-10 dump).
        pointer = spelling_of("Alternative form of summarize.", ["UK", "alt-of", "alternative"], [{"word": "summarize"}], "summarise")
        self.assertEqual((pointer.target, pointer.region, pointer.standard), ("summarize", "UK", True))

    def test_a_place_alone_makes_a_spelling_pointer(self):
        from vocabulary_data.wiktextract import spelling_of

        # "digitalise" (verb) in the 2026-10 dump: no "standard", only places.
        pointer = spelling_of("Non-Oxford British spelling of digitalize.", [], None)
        self.assertEqual((pointer.target, pointer.standard, pointer.labels), ("digitalize", True, ("Non-Oxford British",)))
        self.assertEqual(spelling_of("US spelling of practise.", [], None).target, "practise")
        # A sense that only mentions spelling is not a pointer.
        self.assertIsNone(spelling_of("The British spelling of words is odd.", [], None))
        self.assertIsNone(spelling_of("Spelling bee of the town.", [], None))

    def test_spelling_twins(self):
        from vocabulary_data.wiktextract import spelling_twins

        for a, b in (("summarise", "summarize"), ("colour", "color"), ("centre", "center"), ("travelling", "traveling"), ("encyclopaedia", "encyclopedia"),
                     ("catalogue", "catalog"), ("licence", "license"), ("programme", "program"), ("e-mail", "email"), ("toe nail", "toenail")):
            self.assertTrue(spelling_twins(a, b), (a, b))
        for a, b in (("pea", "peak"), ("pop", "pope"), ("room", "roum"), ("color", "color"), ("stem", "steem")):
            self.assertFalse(spelling_twins(a, b), (a, b))

    def test_citation_rules(self):
        from vocabulary_data.wiktextract import example_problem

        citations = [
            "1853, Thomas De Quincey, Autobiographic Sketches, Boston: Ticknor, p. 254,\n[…] in the adequate sense",
            "2014, Andy Paul, Amp Up Your Sales, AMACOM Books",
            "14thC, Geoffrey Chaucer, The Pardoner's Prologue and Tale in The Canterbury Tales,\nThese cookes how they stamp",
            '1917 rev. 1925 Ezra Pound, "Canto I"\nwinds from sternward',
            "c. 1440, Markaryte Paston, letter to John Paston\nThe time is come",
            "1973 December, \"Books Noted\", in Black World, Johnson Publishing,\nA dialogue",
            "Published in 1999, London,\nThe text of the quotation",
            # Missed in pilot 02, all real:
            "February 22, 1685, Robert South, All Contingences under the Direction of God's Providence (sermon preached at Westminster Abbey)",
            '2012 August 2, "Children rescued after getting into difficulties in Donegal" BBC Online',
            "13 March 1962, John F. Kennedy, speech at the White House\nThose who make peaceful revolution impossible",
            "June 18 1714, Alexander Pope, letter to Jonathan Swift\nThe top of my own ambition",
            "1563, 2nd Tome Homelyes, sig. Hh.i\nAll notable Bishops were then called popes.",
            "1485 \u2013 Thomas Malory. Le Morte Darthur, Book X, Chapter xxxvi, leaf 235v\nSoo was Alysander purposed",
            "quoted in 1818, Christopher Kelly, History of the French Revolution\nThe French cavalry",
            "Lord Baden-Powell of Gilwell (1920), Aids To Scoutmastership, page 6: \u201cIt is the Patrol System that makes the Troop",
            "Judges 5:7, KJV.\nThe inhabitants of the villages ceased",
            "1 Corinthians 13:4, NIV.\nLove is patient",
            "A. Woodley, Trio: 3 short stories\nGabe said that as Derry had only caught part of the conversation",
            ", Book II, Chapter III\nThe text of the quotation",
        ]
        for text in citations:
            with self.subTest(text=text[:30]):
                self.assertEqual(example_problem({}, text), "citation")
        self.assertEqual(example_problem({"ref": "a 1799, John Parkhurst, A Hebrew and English lexicon"}, "An adjective denotes some quality."), "attributed-quotation")
        self.assertEqual(example_problem({}, "Near-synonyms: get, turn, go, come"), "not-an-example")
        # Sentences with dates and names are examples.
        sentences = [
            "1990 was a good year for us.", "1990, the year we met, was cold.", "In 1990, Paris, London and Rome agreed.",
            "She was born in 1990 in Lisbon, Portugal.", "Shakespeare wrote Hamlet around 1600.", "The meeting is on 12 May, at noon.",
            "1984 is a novel by George Orwell.", "We met John, Mary and Peter in 2012.",
            "June 18, 1990, Paris hosted the summit.", "The May 1918 issue of US 24-cent stamps became famous.", "1999 saw the release of many great films.",
            "212 degrees Fahrenheit is equal to 100 degrees Celsius.", "In 2012, there were 28 living holders of the Victoria Cross.",
            "Smith (1990) argues that the page is wrong.",
            "School is out tomorrow due to snow.\nWhen college is out for the summer, I'll head home.",
            "when school gets out today\nAfter school's out, I go to the library.",
            "Mr. Smith, the teacher, is here.", "J. K. Rowling wrote it, and I read it.",
        ]
        for text in sentences:
            with self.subTest(text=text):
                self.assertIsNone(example_problem({}, text))

    def test_citations_are_left_out_and_reported_in_a_build(self):
        record = {"word": "accident", "pos": "noun", "lang": "English", "lang_code": "en", "senses": [{"glosses": ["An unexpected event."], "examples": [
            {"text": "It was an accident.", "type": "example"},
            {"text": "c.1861-1863, Richard Chevenix Trench, Letters and memorials, Volume 1,\nThou cam'st not to thy place by accident", "type": "example"},
            {"text": "A quality or accident of the substance.", "type": "example", "ref": "a 1799, John Parkhurst, A Hebrew and English lexicon"},
        ]}]}  # synthetic, in the shape of the real "accident" record
        report = ExtractionReport()
        draft = extract_record(record, report)
        self.assertEqual(draft.senses[0].examples, ["It was an accident."])
        self.assertEqual([(item["reason"], item["reference"]) for item in report.examples],
                         [("citation", None), ("attributed-quotation", "a 1799, John Parkhurst, A Hebrew and English lexicon")])

    def test_a_web_address_line_before_the_text_is_a_citation(self):
        from vocabulary_data.wiktextract import example_problem

        # Real "name" and "culture" examples of the pinned dump.
        for text in ("p. 2002, second edition of, 2002, Graham Richards, Putting Psychology in its Place, \u2192ISBN, page 287 http://books.google.com/books?id=7bxvJIs5_wsC&pg=PA287&dq=names\nLater British psychologists interested in this topic include such major names",
                     "http://counties.cce.cornell.edu/suffolk/grownet/flowers/sprgbulb.htm\nThe Culture of Spring-Flowering Bulbs"):
            self.assertEqual(example_problem({}, text), "citation")
        # An address inside an example sentence is part of the example.
        for text in ("Visit a location, call, or click www.example.com.", "The URL www.example.com/home#recent ends with a fragment."):
            self.assertIsNone(example_problem({}, text))

    def test_thesaurus_headings_are_not_synonyms(self):
        from vocabulary_data.wiktextract import list_note

        for text in ("Sorted by number of Google hits", "Sorted alphabetically", "Informal and slang terms", "Formal terms",
                     'Any of Thesaurus:copulate + "with"', "Any from Thesaurus:untangle", "NB: All terms are usually pejorative unless stated otherwise.",
                     "Note: All terms are idiomatic unless stated otherwise.", "See: Thesaurus:remote place", "See burial mound \u00a7 Synonyms",
                     "toilet and Thesaurus:bathroom", "Entries in Thesaurus:leave", "See storehouse"):
            self.assertTrue(list_note(text), text)
        for text in ("see red", "see to", "see-through", "in terms of", "come to terms with", "also-ran", "any", "sortie", "thingy"):
            self.assertFalse(list_note(text), text)
        record = {"word": "jazz", "pos": "noun", "lang": "English", "lang_code": "en", "senses": [{"glosses": ["Unspecified things."],
                  "synonyms": [{"word": "Sorted by number of Google hits", "source": "Thesaurus:thingy"}, {"word": "stuff", "source": "Thesaurus:thingy"}]}]}
        report = ExtractionReport()
        draft = extract_record(record, report)  # synthetic, in the shape of the real "jazz" record
        self.assertEqual(draft.senses[0].synonyms, ["stuff"])
        self.assertEqual(report.counts["related words not used: list heading or note"], 1)

    def test_a_pointer_sense_links_to_the_entry_it_points_to(self):
        from vocabulary_data.dictionary import _related
        from vocabulary_data.wiktextract import merge_records

        def record(word, pos, glosses):
            return {"word": word, "pos": pos, "lang": "English", "lang_code": "en", "senses": [{"glosses": [gloss]} for gloss in glosses]}

        report = ExtractionReport()
        drafts = [merge_records([extract_record(record(*item), report)], report) for item in (
            ("have", "verb", ["To possess.", "See have to."]),
            ("have to", "verb", ["To be obliged to."]),
            ("other", "adj", ["See other (determiner) below."]),
            ("other", "det", ["Not the one referred to."]),
            ("other", "noun", ["An other person."]),
            ("light", "noun", ["Brightness.", "See lights (\u201clungs\u201d)."]),
            ("word", "noun", ["A unit of language.", "See words."]),
        )]
        related = _related(drafts, ["en:have:verb", "en:have-to:verb", "en:other:adjective", "en:other:determiner", "en:other:noun", "en:light:noun", "en:word:noun"])
        self.assertEqual(related[0], [{"entryId": "en:have-to:verb", "relation": "see_also"}])
        # The part of speech in brackets chooses one entry of the lemma.
        self.assertEqual(related[2], [{"entryId": "en:other:determiner", "relation": "see_also"}])
        # "lights" and "words" are not entries: nothing to link to, and the sense stays as the source gives it.
        self.assertEqual((related[5], related[6]), ([], []))
        self.assertEqual(drafts[6].senses[1].definition, "See words.")

    def test_spelling_relations_with_other_senses_or_a_missing_target(self):
        def record(word, pos, glosses):
            return {"word": word, "pos": pos, "lang": "English", "lang_code": "en", "senses": [{"glosses": [gloss]} for gloss in glosses]}

        # Synthetic, in the shape of grey (adjective) and harbour (noun) in the 2026-10 dump.
        lines = [
            record("gray", "adj", ["Of a colour between black and white."]),
            record("grey", "adj", ["Commonwealth standard spelling of gray.", "Synonym of coloured."]),
            record("harbour", "noun", ["Standard spelling of harbor."]),
        ]
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "sample.jsonl"
            path.write_text("".join(json.dumps(line) + "\n" for line in lines), encoding="utf-8")
            entries, report = extract_entries(path)
        by_key = {(entry.lemma, entry.part_of_speech): entry for entry in entries}
        self.assertEqual(by_key[("gray", "adjective")].variants, [("grey", None, ["Commonwealth"])])
        self.assertEqual([sense.definition for sense in by_key[("grey", "adjective")].senses], ["Synonym of coloured."])
        self.assertNotIn(("harbour", "noun"), by_key)
        self.assertEqual({(item["spelling"], item["outcome"]) for item in report.spellings}, {("grey", "also-has-senses"), ("harbour", "target-not-selected")})

    def test_exclusions_use_the_dictionary_part_of_speech(self):
        report = ExtractionReport()
        extract_record({"word": "Lisbon", "pos": "name", "lang": "English", "lang_code": "en", "senses": [{"glosses": ["A city."]}]}, report)
        extract_record({"word": "glossy", "pos": "adj", "lang": "English", "lang_code": "en", "senses": [{"glosses": ["simple past of glow"], "form_of": [{"word": "glow"}]}]}, report)
        self.assertEqual([(item["term"], item["partOfSpeech"], item["sourcePartOfSpeech"]) for item in report.entries], [("Lisbon", None, "name")])
        self.assertEqual([(item["term"], item["partOfSpeech"], item["sourcePartOfSpeech"]) for item in report.senses], [("glossy", "adjective", "adj")])


class IdTests(unittest.TestCase):
    def test_first_build_numbers_senses_in_order(self):
        result = assign_ids(None, [("book", "verb", ["To reserve.", "To record."])], "0.1.0")
        self.assertEqual((result.entry_ids, result.sense_ids), (["en:book:verb"], [["s1", "s2"]]))
        entry = result.registry["entries"][0]
        self.assertEqual((entry["nextSense"], entry["introducedIn"], entry["status"]), (3, "0.1.0", "active"))
        self.assertEqual(validate_registry(result.registry), [])

    def test_unchanged_and_lightly_edited_definitions_keep_their_ids(self):
        first = assign_ids(None, [("book", "verb", ["To reserve a place, a ticket or a table in advance.", "To record the name of an offender.", "To travel very fast."])], "0.1.0")
        second = assign_ids(first.registry, [("book", "verb", [
            "To travel very fast",  # punctuation only
            "To reserve a place, ticket or table in advance.",  # a small edit
            "to record the name of an offender.",  # case only
        ])], "0.2.0")
        self.assertEqual(second.sense_ids, [["s3", "s1", "s2"]])
        self.assertEqual([item["sense"] for item in second.log["keptBySimilarity"]], ["s1"])
        self.assertEqual(second.log["warnings"], [])

    def test_removed_senses_are_retired_and_their_numbers_never_return(self):
        first = assign_ids(None, [("bus", "noun", ["A road vehicle.", "An electrical conductor.", "A network topology."])], "0.1.0")
        second = assign_ids(first.registry, [("bus", "noun", ["A road vehicle.", "A network topology.", "An ambulance."])], "0.2.0")
        self.assertEqual(second.sense_ids, [["s1", "s3", "s4"]])
        senses = {sense["id"]: sense for sense in second.registry["entries"][0]["senses"]}
        self.assertEqual((senses["s2"]["status"], senses["s2"]["retiredIn"]), ("retired", "0.2.0"))
        third = assign_ids(second.registry, [("bus", "noun", ["A road vehicle.", "An electrical conductor."])], "0.3.0")
        self.assertEqual(third.sense_ids, [["s1", "s5"]])  # the old s2 definition is back, with a new id
        self.assertEqual(third.registry["entries"][0]["nextSense"], 6)

    def test_ambiguous_changes_get_a_new_id_and_a_warning(self):
        first = assign_ids(None, [("pet", "noun", ["A small dog kept at home.", "A small cat kept at home."])], "0.1.0")
        second = assign_ids(first.registry, [("pet", "noun", ["A small dog or cat kept at home."])], "0.2.0")
        self.assertEqual(second.sense_ids, [["s3"]])
        self.assertEqual(len(second.log["warnings"]), 1)
        self.assertIn("not safe to reuse", second.log["warnings"][0])
        self.assertEqual({item["sense"] for item in second.log["retiredSenses"]}, {"s1", "s2"})

    # "loud" (adjective) in the 2026-10 dump: "Of great intensity." of a sound and of an odour.
    LOUD = [("Of great intensity.", ("of a sound",)), ("Noisy.", ("of a person",)), ("Of great intensity.", ("of an odor",))]

    def test_repeated_definitions_keep_their_ids_on_identical_data(self):
        first = assign_ids(None, [("loud", "adjective", self.LOUD)], "0.1.0")
        second = assign_ids(first.registry, [("loud", "adjective", self.LOUD)], "0.2.0")
        self.assertEqual(second.sense_ids, first.sense_ids)
        self.assertEqual((second.log["newSenses"], second.log["retiredSenses"], second.log["warnings"]), (0, [], []))
        self.assertEqual(second.registry["entries"], [dict(first.registry["entries"][0])])

    def test_repeated_definitions_are_told_apart_by_their_labels(self):
        first = assign_ids(None, [("loud", "adjective", self.LOUD)], "0.1.0")
        # The odour sense now comes first: its labels, not its position, keep its id.
        moved = [self.LOUD[2], self.LOUD[1], self.LOUD[0]]
        second = assign_ids(first.registry, [("loud", "adjective", moved)], "0.2.0")
        self.assertEqual(second.sense_ids, [["s3", "s2", "s1"]])
        self.assertEqual(second.log["keptByOccurrence"], [])

    def test_repeated_definitions_from_a_registry_without_labels_are_paired_in_order(self):
        first = assign_ids(None, [("we", "pronoun", ["Us.", "People in general.", "Us."])], "0.1.0")
        for entry in first.registry["entries"]:
            for sense in entry["senses"]:
                del sense["labels"]  # a registry written before labels were recorded
        self.assertEqual(validate_registry(first.registry), [])
        second = assign_ids(first.registry, [("we", "pronoun", [("Us.", ("archaic",)), ("People in general.", ()), ("Us.", ("Geordie",))])], "0.2.0")
        self.assertEqual(second.sense_ids, [["s1", "s2", "s3"]])
        self.assertEqual(second.log["warnings"], [])
        self.assertEqual([sense["labels"] for sense in second.registry["entries"][0]["senses"]], [["archaic"], [], ["Geordie"]])

    def test_a_changed_label_on_a_repeated_definition_keeps_the_id_and_is_logged(self):
        first = assign_ids(None, [("loud", "adjective", self.LOUD)], "0.1.0")
        changed = [self.LOUD[0], self.LOUD[1], ("Of great intensity.", ("of a smell",))]
        second = assign_ids(first.registry, [("loud", "adjective", changed)], "0.2.0")
        self.assertEqual(second.sense_ids, [["s1", "s2", "s3"]])
        self.assertEqual(second.log["keptByOccurrence"], [{
            "entry": "en:loud:adjective", "sense": "s3", "definition": "Of great intensity.", "labelsBefore": ["of an odor"], "labelsNow": ["of a smell"],
        }])

    def test_an_added_duplicate_gets_a_new_id_and_the_others_keep_theirs(self):
        first = assign_ids(None, [("loud", "adjective", self.LOUD)], "0.1.0")
        added = [self.LOUD[0], ("Of great intensity.", ("of a colour",)), self.LOUD[1], self.LOUD[2]]
        second = assign_ids(first.registry, [("loud", "adjective", added)], "0.2.0")
        self.assertEqual(second.sense_ids, [["s1", "s4", "s2", "s3"]])
        self.assertEqual(second.log["retiredSenses"], [])
        self.assertIn("2 time(s) before; 2 kept, 1 new, 0 retired.", second.log["warnings"][0])

    def test_a_removed_duplicate_retires_only_its_own_id(self):
        first = assign_ids(None, [("loud", "adjective", self.LOUD)], "0.1.0")
        second = assign_ids(first.registry, [("loud", "adjective", [self.LOUD[1], self.LOUD[2]])], "0.2.0")
        self.assertEqual(second.sense_ids, [["s2", "s3"]])
        self.assertEqual([item["sense"] for item in second.log["retiredSenses"]], ["s1"])
        self.assertIn("2 time(s) before; 1 kept, 0 new, 1 retired.", second.log["warnings"][0])
        # The retired number never returns, even when the sense comes back unchanged.
        third = assign_ids(second.registry, [("loud", "adjective", self.LOUD)], "0.3.0")
        self.assertEqual(third.sense_ids, [["s4", "s2", "s3"]])

    def test_a_small_change_to_one_of_two_equal_definitions(self):
        first = assign_ids(None, [("mama", "noun", [("Synonym of mother.", ("US",)), ("A wife.", ()), ("Synonym of mother.", ("ZA",))])], "0.1.0")
        edited = [("Synonym of mother.", ("US",)), ("A wife.", ()), ("A synonym of mother.", ("ZA",))]
        second = assign_ids(first.registry, [("mama", "noun", edited)], "0.2.0")
        # The unchanged occurrence keeps s1 by its labels; the edited one is similar to s3 only.
        self.assertEqual(second.sense_ids, [["s1", "s2", "s3"]])
        self.assertEqual([item["sense"] for item in second.log["keptBySimilarity"]], ["s3"])
        self.assertIn("1 kept, 0 new, 0 retired.", second.log["warnings"][0])

    def test_repeated_definitions_pair_whatever_the_order_of_entries(self):
        drafts = [("loud", "adjective", self.LOUD), ("we", "pronoun", [("Us.", ("archaic",)), ("Us.", ("Geordie",))])]
        first = assign_ids(None, drafts, "0.1.0")
        second = assign_ids(first.registry, list(reversed(drafts)), "0.2.0")
        self.assertEqual(second.sense_ids, list(reversed(first.sense_ids)))
        self.assertEqual(second.log["newSenses"], 0)

    def test_retired_entry_ids_are_never_given_out_again(self):
        first = assign_ids(None, [("bus", "noun", ["A vehicle."]), ("coach", "noun", ["A long-distance bus."])], "0.1.0")
        second = assign_ids(first.registry, [("coach", "noun", ["A long-distance bus."])], "0.2.0")
        self.assertEqual(second.log["retiredEntries"], ["en:bus:noun"])
        third = assign_ids(second.registry, [("bus", "noun", ["A vehicle."]), ("coach", "noun", ["A long-distance bus."])], "0.3.0")
        self.assertEqual(third.entry_ids, ["en:bus:noun:2", "en:coach:noun"])
        self.assertTrue(any("returns after its id was retired" in warning for warning in third.log["warnings"]))

    def test_shared_slugs_are_numbered_the_same_whatever_the_input_order(self):
        drafts = [("us", "noun", ["We."]), ("US", "noun", ["The United States."]), ("résumé", "noun", ["A CV."]), ("resume", "noun", ["A CV."])]
        forward = assign_ids(None, drafts, "0.1.0")
        backward = assign_ids(None, list(reversed(drafts)), "0.1.0")
        self.assertEqual(dict(zip([d[0] for d in drafts], forward.entry_ids)), dict(zip([d[0] for d in reversed(drafts)], backward.entry_ids)))
        self.assertEqual(dict(zip([d[0] for d in drafts], forward.entry_ids)), {"US": "en:us:noun", "us": "en:us:noun:2", "resume": "en:resume:noun", "résumé": "en:resume:noun:2"})
        self.assertEqual(forward.registry, backward.registry)

    def test_versions_only_move_forward(self):
        first = assign_ids(None, [("book", "noun", ["A text."])], "0.2.0")
        for version in ("0.2.0", "0.1.9", "1.0"):
            with self.subTest(version=version), self.assertRaises(RegistryError):
                assign_ids(first.registry, [("book", "noun", ["A text."])], version)

    def test_a_build_refuses_an_old_version_before_reading_its_input(self):
        # Stage 7: the pilot found this after an 8-minute pass. The input path does not exist: the version fails first.
        registry = assign_ids(None, [("book", "noun", ["A text."])], "0.1.0").registry
        with self.assertRaises(RegistryError):
            build_dictionary(Path("does-not-exist.jsonl"), "0.1.0", REGISTER, registry=registry)

    def test_registry_rules(self):
        registry = assign_ids(None, [("book", "noun", ["A text.", "A ledger."])], "0.1.0").registry
        broken = copy.deepcopy(registry)
        broken["entries"][0]["senses"][0]["status"] = "retired"
        self.assertTrue(any("retired id records the version" in problem for problem in validate_registry(broken)))
        broken = copy.deepcopy(registry)
        broken["entries"][0]["nextSense"] = 2
        self.assertTrue(any("not below nextSense" in problem for problem in validate_registry(broken)))

    def test_builds_keep_ids_when_the_input_lines_are_reordered(self):
        lines = SAMPLE.read_text(encoding="utf-8").splitlines(keepends=True)
        random.Random(7).shuffle(lines)
        first = fixture_build()
        registry = json.loads(first.files["ids.json"])
        with tempfile.TemporaryDirectory() as folder:
            shuffled = Path(folder) / "shuffled.jsonl"
            shuffled.write_text("".join(lines), encoding="utf-8", newline="\n")
            again = build_dictionary(shuffled, "0.2.0", REGISTER, registry, shard_size=4)
        self.assertEqual(again.report["ids"]["newSenses"], 0)
        self.assertEqual(again.report["ids"]["retiredSenses"], [])
        self.assertEqual(again.report["ids"]["newEntries"], [])
        ids = lambda build: {(entry["id"], sense["id"], sense["definition"]) for entry in entries_by_id(build).values() for sense in entry["senses"]}
        self.assertEqual(ids(again), ids(first))


class BuildTests(unittest.TestCase):
    def test_the_fixture_build_matches_the_committed_expected_files(self):
        build = fixture_build()
        self.assertEqual(build.problems, [])
        expected = {path.relative_to(EXPECTED).as_posix(): path.read_bytes() for path in EXPECTED.rglob("*") if path.is_file()}
        self.assertEqual(sorted(build.files), sorted(expected))
        for path, data in build.files.items():
            with self.subTest(path=path):
                self.assertEqual(data, expected[path])

    def test_two_builds_are_byte_identical_and_input_order_does_not_matter(self):
        first, second = fixture_build(), fixture_build()
        self.assertEqual(first.files, second.files)
        lines = SAMPLE.read_text(encoding="utf-8").splitlines(keepends=True)
        random.Random(3).shuffle(lines)
        with tempfile.TemporaryDirectory() as folder:
            shuffled = Path(folder) / "wiktextract-sample.jsonl"
            shuffled.write_text("".join(lines), encoding="utf-8", newline="\n")
            reordered = build_dictionary(shuffled, "0.1.0", fixture_register(), shard_size=4, cefr=fixture_cefr())
        # Only the report's input checksum and the manifest's development version (which names it) may differ.
        for path in first.files:
            if path.startswith("content/dictionary/en-pt/") or path == "ids.json":
                self.assertEqual(reordered.files[path], first.files[path], path)

    def test_the_output_is_valid_and_only_from_the_documented_source(self):
        build = fixture_build()
        manifest = build.manifest
        self.assertEqual([(source["id"], source["layer"]) for source in manifest["sources"]], [("wiktionary-kaikki", "lexicon"), ("cefr-j-1.6", "cefr"), ("octanove-c1c2-1.0", "cefr")])
        self.assertEqual(manifest["licence"]["id"], "CC-BY-SA-4.0")
        self.assertEqual(manifest["counts"], {"entries": 12, "senses": 83})
        self.assertEqual([item["path"] for item in manifest["files"]["entries"]], [f"en-pt/0.1.0/entries/00{n}.json" for n in range(3)])
        self.assertFalse(build.report["release"])
        self.assertIn("development build", manifest["sources"][0]["version"])
        self.assertIn("Development build: not for publication.", build.files["content/dictionary/LICENSE.txt"].decode("utf-8"))
        for path, data in build.files.items():
            text = data.decode("utf-8")
            for marker in ("C:\\", "C:/", "/home/", "Users"):
                self.assertNotIn(marker, text, path)

    def test_indexes_point_at_lemmas_variants_forms_and_senses(self):
        build = fixture_build()
        english = json.loads(build.files["content/dictionary/en-pt/0.1.0/search-en.json"])
        portuguese = json.loads(build.files["content/dictionary/en-pt/0.1.0/search-pt.json"])
        rows = english["entries"]
        keys = {key: [(rows[index][0], match) for index, match in targets] for key, targets in english["keys"]}
        self.assertEqual(keys["looked up"], [("en:look-up:verb", "form")])
        self.assertEqual(keys["cafe"], [("en:cafe:noun", "lemma")])  # "café" folded; the "cafe" variant is the same key
        self.assertEqual(keys["color"], [("en:color:noun", "lemma")])
        self.assertEqual(keys["colour"], [("en:color:noun", "variant")])
        self.assertEqual(keys["book"], [("en:book:noun", "lemma"), ("en:book:verb", "lemma")])
        self.assertEqual(keys["books"], [("en:book:noun", "form"), ("en:book:verb", "form")])
        self.assertEqual([key for key, _ in english["keys"]], sorted((key for key, _ in english["keys"]), key=code_unit_key))
        pt_keys = {key: [(rows[index][0], senses, text, variety) for index, senses, text, variety in targets] for key, targets in portuguese["keys"]}
        self.assertEqual(pt_keys["pequeno-almoco"], [("en:breakfast:noun", [], "pequeno-almoço", "pt-PT")])
        self.assertEqual(pt_keys["tomar o pequeno-almoco"], [("en:breakfast:verb", ["s1"], "tomar o pequeno-almoço", "pt-PT")])
        self.assertEqual(pt_keys["retrete"], [("en:toilet:noun", [], "retrete", "pt-PT")])
        # "cor" is in five of color's gloss groups: one target, and the entry keeps all five.
        self.assertEqual(pt_keys["cor"], [("en:color:noun", [], "cor", "unmarked")])
        color = entries_by_id(build)["en:color:noun"]
        self.assertEqual(sum(translation["text"] == "cor" for group in color["unassignedTranslations"] for translation in group["translations"]), 5)
        for key, targets in portuguese["keys"]:
            self.assertEqual(len(targets), len({(index, text, variety) for index, _, text, variety in targets}), key)
        self.assertNotIn("onibus", pt_keys)
        self.assertNotIn("cafe da manha", pt_keys)

    def test_validation_catches_contract_breaks(self):
        build = fixture_build()
        content = {path[len("content/dictionary/"):]: data for path, data in build.files.items() if path.startswith("content/dictionary/")}
        shard_path = "en-pt/0.1.0/entries/000.json"

        def reseal(files: dict[str, bytes], path: str, value: dict) -> dict[str, bytes]:
            files = dict(files)
            files[path] = (json.dumps(value, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
            manifest = json.loads(files["manifest.json"])
            for item in [manifest["files"]["searchEnglish"], manifest["files"]["searchPortuguese"], *manifest["files"]["entries"]]:
                if item["path"] == path:
                    item.update(bytes=len(files[path]), sha256=sha256_bytes(files[path]))
            files["manifest.json"] = json.dumps(manifest).encode("utf-8")
            return files

        self.assertEqual(validate_content(content), [])
        tampered = dict(content)
        tampered[shard_path] = content[shard_path].replace(b"livro", b"livra")
        self.assertIn(f"{shard_path}: size or checksum differs from the manifest.", validate_content(tampered))

        shard = json.loads(content[shard_path])
        breakfast = next(entry for entry in shard["entries"] if entry["id"] == "en:breakfast:noun")
        breakfast["unassignedTranslations"][0]["translations"][0]["variety"] = "pt-BR"
        self.assertTrue(any("is not pt-PT or unmarked" in problem for problem in validate_content(reseal(content, shard_path, shard))))

        shard = json.loads(content[shard_path])
        shard["entries"][0]["senses"][1]["id"] = "s1"
        self.assertTrue(any("duplicate sense id" in problem for problem in validate_content(reseal(content, shard_path, shard))))

        index_path = "en-pt/0.1.0/search-en.json"
        index = json.loads(content[index_path])
        index["keys"].reverse()
        self.assertTrue(any("unique and sorted" in problem for problem in validate_content(reseal(content, index_path, index))))
        index = json.loads(content[index_path])
        index["keys"][0][0] = index["keys"][0][0].upper()
        self.assertTrue(any("not a normalised search key" in problem for problem in validate_content(reseal(content, index_path, index))))

    def test_the_register_decides_whether_a_build_is_allowed(self):
        def register_with(**changes) -> SourceRegister:
            data = copy.deepcopy(REGISTER.data)
            source = next(source for source in data["sources"] if source["id"] == "wiktionary-kaikki")
            source.update(changes)
            for key, value in changes.items():
                if value is None:
                    source.pop(key)
            return SourceRegister(data)

        kaikki = REGISTER.sources["wiktionary-kaikki"]
        self.assertEqual((kaikki["status"], [item["name"] for item in kaikki["files"]]), ("approved", ["raw-wiktextract-data.jsonl.gz"]))
        # Approved, but the input is not the pinned file: a development build.
        build = build_dictionary(SAMPLE, "0.1.0", REGISTER, cefr=None)
        self.assertFalse(build.report["release"])
        self.assertIn("is not the file pinned", build.report["releaseNote"])
        self.assertTrue(build.files["content/dictionary/LICENSE.txt"].decode().endswith("Development build: not for publication.\n"))
        # The pinned file gives a release build, unless a CEFR source is only approved for internal use.
        pinned = register_with(files=[{"name": "sample.jsonl", "url": "https://example.org/sample.jsonl", "sha256": sha256_bytes(SAMPLE.read_bytes())}])
        release = build_dictionary(SAMPLE, "0.1.0", pinned)
        self.assertTrue(release.report["release"])
        self.assertEqual((release.manifest["release"], [source["distribution"] for source in release.manifest["sources"]]), (True, ["public"]))
        # Only a release build publishes the register's own text: it must fit the manifest (stage 9 found a
        # 160-character `version` that made every real release build fail validation).
        self.assertEqual(release.problems, [])
        self.assertEqual(release.manifest["sources"][0]["version"], kaikki["version"])
        long_version = register_with(files=pinned.sources["wiktionary-kaikki"]["files"], version="x" * (MANIFEST_SOURCE_TEXT["version"] + 1))
        self.assertIn("manifest: source wiktionary-kaikki: invalid version.", build_dictionary(SAMPLE, "0.1.0", long_version).problems)
        for source_id in ("wiktionary-kaikki", "cefr-j-1.6", "octanove-c1c2-1.0"):
            source = REGISTER.sources[source_id]
            for field in ("name", "version", "attribution"):
                self.assertLessEqual(len(source[field]), MANIFEST_SOURCE_TEXT[field], f"{source_id}.{field}")
        self.assertEqual(REGISTER.sources["cefr-j-1.6"]["status"], "approved_internal")
        data = copy.deepcopy(pinned.data)
        for source in data["sources"]:
            if source["id"] in ("cefr-j-1.6", "octanove-c1c2-1.0"):
                source["files"] = fixture_register().sources[source["id"]]["files"]
        with_cefr = build_dictionary(SAMPLE, "0.1.0", SourceRegister(data), cefr=fixture_cefr())
        self.assertFalse(with_cefr.report["release"])
        self.assertIn("cefr-j-1.6, approved for internal use only", with_cefr.report["releaseNote"])
        # The manifest says so, so the client's public loader can refuse it: CEFR-J is internal, Octanove public.
        self.assertFalse(with_cefr.manifest["release"])
        self.assertEqual({source["id"]: source["distribution"] for source in with_cefr.manifest["sources"]},
                         {"wiktionary-kaikki": "public", "cefr-j-1.6": "internal", "octanove-c1c2-1.0": "public"})
        # A deferred source gives a development build only with a recorded decision; a rejected one never.
        self.assertFalse(build_dictionary(SAMPLE, "0.1.0", register_with(status="deferred")).report["release"])
        with self.assertRaisesRegex(DictionaryBuildError, "no recorded decision"):
            build_dictionary(SAMPLE, "0.1.0", register_with(status="deferred", decision=None))
        with self.assertRaisesRegex(DictionaryBuildError, "rejected"):
            build_dictionary(SAMPLE, "0.1.0", register_with(status="rejected"))

    def test_cli_builds_validates_and_refuses_to_overwrite(self):
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / "build"
            sources = Path(folder) / "sources.json"
            sources.write_text(json.dumps(fixture_register().data), encoding="utf-8")
            args = ["--sources", str(sources), "build-dictionary", "--input", str(SAMPLE), "--version", "0.1.0", "--out", str(out), "--shard-size", "4", "--cefr", "--raw-dir", str(CEFR_RAW)]
            self.assertEqual(main(args), 0)
            self.assertEqual(main(["validate-dictionary", str(out)]), 0)
            self.assertEqual((out / "content/dictionary/manifest.json").read_bytes(), (EXPECTED / "content/dictionary/manifest.json").read_bytes())
            self.assertEqual(main(args), 2)
            registry = out / "ids.json"
            self.assertEqual(main(["build-dictionary", "--input", str(SAMPLE), "--version", "0.1.0", "--out", str(Path(folder) / "again"), "--registry", str(registry)]), 2)
            # The real register pins the real CEFR files, not the fixtures: refused, nothing written.
            self.assertEqual(main(["build-dictionary", "--input", str(SAMPLE), "--version", "0.1.0", "--out", str(Path(folder) / "real"), "--cefr", "--raw-dir", str(CEFR_RAW)]), 2)
            self.assertFalse((Path(folder) / "real").exists())
            # A development build is never written into a public folder (apps/client/public is served as is).
            public = Path(folder) / "apps" / "client" / "public" / "dictionary"
            self.assertEqual(main([*args[:args.index("--out") + 1], str(public), *args[args.index("--out") + 2:]]), 2)
            self.assertFalse(public.exists())

    def test_the_licence_file_ships_with_the_build_and_lists_the_changes_the_attribution_points_to(self):
        for build in (fixture_build(), build_dictionary(SAMPLE, "0.1.0", REGISTER, shard_size=4)):
            licence = build.files["content/dictionary/LICENSE.txt"].decode("utf-8")
            self.assertTrue(licence.startswith(f"{build.manifest['title']} {build.manifest['version']}\n"))
            self.assertIn("https://creativecommons.org/licenses/by-sa/4.0/", licence)
            for source in build.manifest["sources"]:
                with self.subTest(source=source["id"]):
                    self.assertIn(source["attribution"], licence)
                    self.assertIn(f"Changes: {source['changes']}", licence)
                    # The reader has the published files, not this repository.
                    self.assertNotIn("docs/", source["attribution"])
        lexicon = build.manifest["sources"][0]["attribution"]
        for needed in ("Wiktionary contributors", "https://en.wiktionary.org/", "CC BY-SA 4.0", "Tatu Ylonen", "LREC 2022", "https://kaikki.org/", "LICENSE.txt"):
            self.assertIn(needed, lexicon)
        # The rules of docs/DICTIONARY.md §9 that alter or drop source text, said in the published list of changes.
        for change in ("quotations", "alternative spellings", "brackets", "Brazilian", "merged"):
            self.assertIn(change, build.manifest["sources"][0]["changes"])

    def test_the_provenance_names_the_wiktionary_page_even_when_its_title_is_not_the_word(self):
        # Titles MediaWiki cannot hold are filed elsewhere; Wiktextract then gives the page in `original_title`.
        def record(word, **more):
            return {"word": word, "pos": "noun", "lang": "English", "lang_code": "en", "senses": [{"glosses": [f"Synthetic sense of {word}."]}], "translations": [{"lang_code": "pt", "word": "jogo"}], **more}

        records = [record("CS:GO", original_title="Unsupported titles/CS:GO"), record("look-in"), record("odd", original_title="  ")]
        with tempfile.TemporaryDirectory() as folder:
            build = build_dictionary(write_jsonl(Path(folder), records), "0.1.0", REGISTER)
        self.assertEqual(build.problems, [])
        refs = {entry["lemma"]: entry["provenance"] for entry in entries_by_id(build).values()}
        self.assertEqual(refs["CS:GO"], [{"source": "wiktionary-kaikki", "ref": "Unsupported titles/CS:GO"}])
        self.assertEqual(refs["look-in"], [{"source": "wiktionary-kaikki", "ref": "look-in"}])
        self.assertEqual(refs["odd"], [{"source": "wiktionary-kaikki", "ref": "odd"}])

    def test_the_validator_refuses_a_missing_or_outdated_licence_file(self):
        build = fixture_build()
        files = {path[len("content/dictionary/"):]: data for path, data in build.files.items() if path.startswith("content/dictionary/")}
        self.assertEqual(validate_content(files), [])
        self.assertIn("LICENSE.txt: missing.", validate_content({path: data for path, data in files.items() if path != "LICENSE.txt"}))
        other = files["LICENSE.txt"].replace(b"0.1.0", b"0.0.9")
        self.assertIn("LICENSE.txt: not the licence text of this manifest.", validate_content({**files, "LICENSE.txt": other}))
        with tempfile.TemporaryDirectory() as folder:
            for path, data in files.items():
                target = Path(folder) / path
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(data)
            self.assertEqual(validate_dictionary(Path(folder)), [])
            (Path(folder) / "LICENSE.txt").unlink()
            self.assertEqual(validate_dictionary(Path(folder)), ["LICENSE.txt: missing."])

    def test_the_validator_refuses_a_release_with_internal_sources(self):
        build = fixture_build()
        files = {path[len("content/dictionary/"):]: data for path, data in build.files.items() if path.startswith("content/dictionary/")}
        manifest = json.loads(files["manifest.json"])
        manifest["release"] = True
        self.assertIn("manifest: a release build lists only sources that may be redistributed.", validate_content({**files, "manifest.json": json.dumps(manifest).encode()}))
        manifest["release"] = False
        manifest["sources"][1]["distribution"] = "unknown"
        self.assertIn("manifest: every source is public or internal.", validate_content({**files, "manifest.json": json.dumps(manifest).encode()}))


class CefrTests(unittest.TestCase):
    def test_the_committed_fixtures_are_the_synthetic_rows(self):
        self.assertEqual((CEFR_RAW / CEFR_J.id / CEFR_J.file).read_bytes(), cefr_j_workbook(CEFR_J_ROWS))
        self.assertEqual((CEFR_RAW / OCTANOVE.id / OCTANOVE.file).read_bytes(), octanove_csv(OCTANOVE_ROWS))

    def test_readers_map_parts_of_speech_split_slashes_and_correct_known_defects(self):
        cefr_j = read_cefr_j(CEFR_RAW / CEFR_J.id / CEFR_J.file)
        self.assertIn(CefrRow("can", "verb", "A1", "cefr-j-1.6", "can (modal auxiliary)"), cefr_j.rows)
        self.assertIn(CefrRow("one", "numeral", "A1", "cefr-j-1.6", "one (number)"), cefr_j.rows)
        octanove = read_octanove(CEFR_RAW / OCTANOVE.id / OCTANOVE.file)
        self.assertEqual([row.headword for row in octanove.rows if row.pos == "adjective"], ["favorable", "favourable"])
        self.assertIn(CefrRow("batter", "noun", "C1", "octanove-c1c2-1.0", "batter (no part of speech); one who bats"), octanove.rows)
        self.assertIn("exterior", [row.headword for row in octanove.rows])
        self.assertIn(("harbour", "verb"), [(row.headword, row.pos) for row in octanove.rows])
        self.assertEqual(octanove.counts["corrected: part of speech"], 2)

    def test_every_assessment_is_kept_and_conflicts_are_reported(self):
        layer = build_layer(
            [{"id": "en:fact:noun", "lemma": "fact", "partOfSpeech": "noun"}, {"id": "en:breakfast:verb", "lemma": "breakfast", "partOfSpeech": "verb"},
             {"id": "en:cafe:noun", "lemma": "café", "partOfSpeech": "noun"}, {"id": "en:colour:noun", "lemma": "colour", "partOfSpeech": "noun"}],
            fixture_cefr()[1],
        )
        by_id = {item["entryId"]: [(a["source"], a["level"]) for a in item["assessments"]] for item in layer.entries}
        self.assertEqual(by_id["en:fact:noun"], [("cefr-j-1.6", "A2"), ("octanove-c1c2-1.0", "C1")])
        self.assertEqual(by_id["en:breakfast:verb"], [("octanove-c1c2-1.0", "C1"), ("octanove-c1c2-1.0", "C2")])
        # Exact lemma and part of speech only: "cafe" is not "café"; the row "color" does not classify "colour" twice.
        self.assertNotIn("en:cafe:noun", by_id)
        self.assertEqual(by_id["en:colour:noun"], [("cefr-j-1.6", "A1")])
        self.assertEqual(layer.counts, {"entries with more than one level": 2, "of which between sources": 1, "of which within one source": 1})

    def test_the_layer_ships_in_its_own_file_with_the_sources_terms(self):
        build = fixture_build()
        self.assertEqual(build.problems, [])
        manifest = build.manifest
        self.assertEqual([(source["id"], source["layer"], source["licence"]["id"]) for source in manifest["sources"]],
                         [("wiktionary-kaikki", "lexicon", "CC-BY-SA-4.0"), ("cefr-j-1.6", "cefr", "CEFR-J-terms"), ("octanove-c1c2-1.0", "cefr", "CC-BY-SA-4.0")])
        self.assertEqual(manifest["files"]["cefr"]["path"], "en-pt/0.1.0/cefr.json")
        licence = build.files["content/dictionary/LICENSE.txt"].decode()
        self.assertIn("cefr.json is not covered by the licence of the entries", licence)
        self.assertIn("Not CC BY-SA.", licence)
        self.assertEqual(build.report["cefr"]["unclassifiedEntries"], build.report["counts"]["published: entries"] - build.report["cefr"]["classifiedEntries"])
        self.assertIsNone(build_dictionary(SAMPLE, "0.1.0", REGISTER, shard_size=4).manifest["files"]["cefr"])

    def test_validation_catches_cefr_breaks(self):
        build = fixture_build()
        content = {path[len("content/dictionary/") :]: data for path, data in build.files.items() if path.startswith("content/dictionary/")}

        def broken(change) -> list[str]:
            layer = json.loads(content["en-pt/0.1.0/cefr.json"])
            change(layer)
            data = (json.dumps(layer, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")
            manifest = json.loads(content["manifest.json"])
            manifest["files"]["cefr"].update(bytes=len(data), sha256=sha256_bytes(data))
            return validate_content({**content, "en-pt/0.1.0/cefr.json": data, "manifest.json": json.dumps(manifest).encode("utf-8")})

        self.assertEqual(broken(lambda layer: None), [])
        self.assertTrue(any("twice" in problem for problem in broken(lambda layer: layer["entries"][0]["assessments"].append(layer["entries"][0]["assessments"][0]))))
        self.assertTrue(any("does not give C1" in problem for problem in broken(lambda layer: layer["entries"][0]["assessments"][0].update(level="C1", source="cefr-j-1.6"))))
        self.assertTrue(any("version 1.5" in problem for problem in broken(lambda layer: layer["entries"][0]["assessments"][0].update(sourceVersion="1.5"))))
        self.assertTrue(any("not an entry of this build" in problem for problem in broken(lambda layer: layer["entries"].append({"entryId": "en:zzz:noun", "assessments": layer["entries"][0]["assessments"]}))))
        self.assertTrue(any("more than once" in problem for problem in broken(lambda layer: layer["entries"].append(layer["entries"][-1]))))

    def test_public_octanove_layer_needs_no_internal_files(self):
        with tempfile.TemporaryDirectory() as folder:
            raw = Path(folder)
            (raw / OCTANOVE.id).mkdir()
            path = raw / OCTANOVE.id / OCTANOVE.file
            path.write_bytes((CEFR_RAW / OCTANOVE.id / OCTANOVE.file).read_bytes())
            sources, rows, _ = load_cefr_sources(fixture_register(), raw, octanove_only=True)
            self.assertEqual([spec.id for spec, _ in sources], [OCTANOVE.id])
            self.assertEqual({row.source for row in rows}, {OCTANOVE.id})
            path.write_bytes(b"changed")
            with self.assertRaisesRegex(CefrInputError, "not the pinned"):
                load_cefr_sources(fixture_register(), raw, octanove_only=True)

    def test_a_cefr_file_that_is_not_the_pinned_one_is_refused(self):
        with tempfile.TemporaryDirectory() as folder:
            raw = Path(folder)
            for spec, data in ((CEFR_J, cefr_j_workbook(CEFR_J_ROWS)), (OCTANOVE, octanove_csv(OCTANOVE_ROWS))):
                (raw / spec.id).mkdir()
                (raw / spec.id / spec.file).write_bytes(data)
            register = fixture_register(raw)
            (raw / OCTANOVE.id / OCTANOVE.file).write_bytes(octanove_csv(OCTANOVE_ROWS[:-1]))
            with self.assertRaisesRegex(CefrInputError, "not the pinned"):
                load_cefr_sources(register, raw)
            (raw / CEFR_J.id / CEFR_J.file).unlink()
            with self.assertRaisesRegex(CefrInputError, "missing"):
                load_cefr_sources(register, raw)


class SelectionAndQualityTests(unittest.TestCase):
    def test_the_inventory_reads_english_records_and_round_trips(self):
        counts = Counter()
        rows = build_inventory(SAMPLE, counts)
        self.assertEqual(counts["English records"], 16)  # 15 real, 1 synthetic; livro is Portuguese
        bus = [row for row in rows if row.word == "bus" and row.pos == "verb"]
        self.assertEqual(len(bus), 2)  # two etymologies, merged later
        book_verb = [row for row in rows if row.word == "book" and row.pos == "verb"]
        self.assertTrue(any(row.form_of and row.senses == 0 for row in book_verb))
        self.assertTrue(next(row for row in rows if row.word == "look up").phrasal)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "inventory.tsv"
            write_inventory(path, "a" * 64, rows)
            self.assertEqual(read_inventory(path, "a" * 64), rows)
            self.assertIsNone(read_inventory(path, "b" * 64))

    def test_selection_is_stratified_reproducible_and_not_alphabetical(self):
        def candidate(lemma, pos="noun", senses=1, **extra):
            values = {"form_of": 0, "alt_of": 0, "form_targets": set(), "alt_targets": set(), "spelling_tags": set(), "phrasal": False, "idiom": False, "phrasebook": False, "pt": 1, "ipa": True}
            values.update(extra)
            return (lemma, pos), Candidate(lemma, pos, senses, **values)

        words = [f"word{n:03d}" for n in range(300)]
        candidates = dict(candidate(word) for word in words)
        candidates.update([candidate("color", alt_of=1, alt_targets={"colour"}, spelling_tags={"US"}), candidate("colour"),
                           candidate("went", "verb", senses=0, form_of=1, form_targets={"go"}), candidate("give up", "verb", phrasal=True),
                           candidate("give", "verb", senses=20), candidate("go", "verb", senses=3), candidate("gave", "verb", senses=0, form_of=1, form_targets={"give"}),
                           candidate("harbour", senses=0, alt_of=1, alt_targets={"harbor"}), candidate("harbor"),
                           candidate("pea", senses=3, alt_of=1, alt_targets={"peak"}), candidate("peak")])
        ranks = {word: n + 1 for n, word in enumerate(words)} | {"color": 900, "colour": 950, "went": 100, "give": 80, "go": 50}
        rows = [CefrRow("word007", "noun", "A1", "cefr-j-1.6", "word007 (noun)"), CefrRow("give", "verb", "A1", "cefr-j-1.6", "give (verb)"), CefrRow("word008", "noun", "C2", "octanove-c1c2-1.0", "word008 (noun)")]
        first, report = select(candidates, ranks, rows, [("give up", "phrasal verb"), ("missing", "noun")], [(("colour", "color"), "noun")])
        second, _ = select(dict(reversed(list(candidates.items()))), ranks, rows, [("give up", "phrasal verb"), ("missing", "noun")], [(("colour", "color"), "noun")])
        self.assertEqual(first, second)
        strata = {item["lemma"]: item["strata"] for item in first}
        self.assertEqual(strata["give up"], ["core-b1-b2", "phrasal-verbs"])
        self.assertEqual(strata["word007"], ["cefr-a1"])
        self.assertEqual(strata["word008"], ["cefr-c2"])
        self.assertTrue("spelling-variants" in strata["color"] and "spelling-variants" in strata["colour"])
        # Closure: the lemma of a chosen form, once, saying which forms need it; an entry chosen already is not added twice.
        by_lemma = {item["lemma"]: item for item in first}
        self.assertEqual((by_lemma["go"]["strata"], by_lemma["go"]["neededBy"]), (["lemma-of-form"], ["went"]))
        # went is irregular, so the irregular-forms stratum lists it too; gave is irregular but unranked.
        self.assertEqual(strata["went"], ["inflected-forms", "irregular-forms"])
        self.assertNotIn("harbor", by_lemma)  # harbour was not chosen, so nothing needs harbor
        # A lemma with no frequency rank and in no CEFR list (a dialect verb) is not added for a form.
        unranked = select({**candidates}, {key: value for key, value in ranks.items() if key != "go"}, rows, [], [])[0]
        self.assertNotIn("go", {item["lemma"] for item in unranked})
        # A spelling with senses of its own does not pull in what it points to.
        pea = select({**candidates}, ranks | {"pea": 5}, rows + [CefrRow("pea", "noun", "A1", "cefr-j-1.6", "pea (noun)")], [], [])[0]
        self.assertNotIn("peak", {item["lemma"] for item in pea if "main-spelling" in item["strata"]})
        # A CEFR row on a spelling with no sense of its own chooses the main spelling.
        listed = select({**candidates}, ranks, rows + [CefrRow("harbour", "noun", "A1", "cefr-j-1.6", "harbour (noun)")], [], [])
        self.assertIn("cefr-a1", next(item for item in listed[0] if item["lemma"] == "harbor")["strata"])
        self.assertIn("harbour -> harbor", next(stratum for stratum in listed[1] if stratum["id"] == "cefr-a1")["note"])
        # A spelling with no sense of its own does: harbour (chosen with its pair) records that harbor is needed for it.
        pair = select({**candidates}, ranks, rows, [], [(("harbour", "harbor"), "noun")])[0]
        harbor = next(item for item in pair if item["lemma"] == "harbor")
        self.assertEqual((harbor["strata"], harbor["neededBy"]), (["spelling-variants", "main-spelling"], ["harbour"]))
        self.assertIn("polysemous", strata["give"])
        frequency = [item["lemma"] for item in first if item["strata"] == ["frequency-1-5000"]]
        self.assertEqual(len(frequency), 108)  # target 110; color and colour were chosen in the same band and joined spelling-variants
        self.assertNotEqual(frequency, sorted(words)[: len(frequency)])
        self.assertIn("no publishable entry: missing (noun)", report[0]["note"])

    def test_regular_and_irregular_inflections(self):
        from vocabulary_data.dictionary_selection import regular_inflection

        for form, lemma in (("plays", "play"), ("stopped", "stop"), ("making", "make"), ("cried", "cry"), ("dying", "die"), ("highest", "high"), ("argues", "argue")):
            self.assertTrue(regular_inflection(form, lemma), form)
        for form, lemma in (("went", "go"), ("threw", "throw"), ("wives", "wife"), ("better", "good"), ("children", "child"), ("mice", "mouse")):
            self.assertFalse(regular_inflection(form, lemma), form)

    def test_the_quality_report_of_the_fixture_build(self):
        build = fixture_build()
        with tempfile.TemporaryDirectory() as folder:
            out = Path(folder) / "build"
            write_build(out, build)
            selection = {"entries": [{"lemma": "colour", "partOfSpeech": "noun", "strata": ["spelling-variants"]}, {"lemma": "nonesuch", "partOfSpeech": "noun", "strata": ["cefr-b2"]}]}
            report = quality_report(out, selection, seconds=1.5, peak_mb=20)
            self.assertIn("|", quality_markdown(report))
        self.assertEqual(report["lexical"]["entries"], 12)
        self.assertEqual(report["lexical"]["entriesByKind"]["phrasal_verb"], 1)
        self.assertEqual(report["portuguese"]["excluded"], {"brazilian": 12, "other-variety": 2})
        self.assertEqual(report["cefr"]["entriesWithMoreThanOneLevel"], {"betweenSources": 1, "withinOneSource": 1})
        self.assertEqual(report["cefr"]["entriesPerLevel"]["A1"], 4)
        # colour is not an entry of its own any more: it is a variant of color.
        self.assertEqual((report["variants"]["items"][0]["entry"], report["variants"]["items"][0]["variantOf"]), (False, ["color"]))
        self.assertEqual(report["variants"]["spellingRelations"], {"variant-of-target": 1})
        self.assertEqual(report["variants"]["publishedSensesThatAreSpellingPointers"], 0)
        self.assertEqual(report["selection"]["notPublished"], {"spelling-of": 1, "not in the input": 1})
        self.assertTrue(report["selection"]["accountedFor"])
        self.assertEqual(report["portuguese"]["index"]["keysWithTheSameEntryTwice"], 0)
        self.assertEqual(report["ids"]["newEntries"], 12)
        self.assertEqual(report["performance"]["shards"], 3)


if __name__ == "__main__":
    unittest.main()
