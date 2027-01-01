"""Quality correction of the expansion (docs/DICTIONARY.md §20): pronunciations, variants, corrections, no public ranks,
and the published entries that only an internal source explained.

Every record here is SYNTHETIC, written in the Wiktextract shape after real records of the pinned dump.
"""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path

from tests.test_dictionary import REGISTER, english, entries_by_id, pt, write_jsonl
from tests.test_dictionary_expansion import GOOGLE, WORDS, build, configuration, extract, portuguese, row, sense, texts
from vocabulary_data.dictionary import DictionaryBuildError, build_dictionary, write_build
from vocabulary_data.dictionary_corrections import CorrectionError, Corrections, load_corrections
from vocabulary_data.dictionary_expansion import SIGNAL_SOURCES, SelectionError, merge_rows, select_expansion
from vocabulary_data.dictionary_gates import _explain, gate_report
from vocabulary_data.manifest import TOOL_ROOT
from vocabulary_data.wiktextract import MAX_SOUNDS


def alternative(text: str, *tags: str) -> dict:
    return {"form": text, "tags": ["alternative", *tags]}


def points_to(word: str, target: str, gloss: str, *tags: str, pos: str = "adj") -> dict:
    return english(word, pos, [sense(gloss, "alt-of", *tags, alt_of=[{"word": target}])])


class PronunciationTests(unittest.TestCase):
    def sounds(self, *sounds):
        entries, report = extract([english("real", "adj", [sense("True.")], sounds=list(sounds))])
        return entries["real", "adjective"].pronunciations, report

    def test_there_is_room_for_24(self):
        self.assertEqual(MAX_SOUNDS, 24)
        kept, report = self.sounds(*({"ipa": f"/r{'i' * n}l/"} for n in range(1, 27)))
        self.assertEqual((len(kept), [item["reason"] for item in report.pronunciations]), (24, ["limit", "limit"]))

    def test_the_limit_is_the_entry_s_and_not_each_etymology_s(self):
        records = [english("real", "noun", [sense(f"Meaning {number}.")], etymology_number=number, sounds=[{"ipa": f"/{number}{'i' * n}/"} for n in range(1, 16)]) for number in (1, 2)]
        entries, report = extract(records)
        self.assertEqual((len(entries["real", "noun"].pronunciations), len(report.pronunciations)), (24, 6))

    def test_a_transcription_of_several_regions_is_kept_for_each(self):
        kept, _ = self.sounds({"ipa": "/ɹiːl/", "tags": ["US", "Received-Pronunciation"]})
        self.assertEqual(kept, [("/ɹiːl/", "UK"), ("/ɹiːl/", "US")])

    def test_the_same_transcription_without_a_region_adds_nothing(self):
        kept, report = self.sounds({"ipa": "/ɹiːl/"}, {"ipa": "/ɹiːl/", "tags": ["UK"]}, {"ipa": "/ɹɪl/"})
        self.assertEqual(kept, [("/ɹiːl/", "UK"), ("/ɹɪl/", None)])
        self.assertEqual([(item["ipa"], item["reason"]) for item in report.pronunciations], [("/ɹiːl/", "duplicate")])

    def labelled(self, *sounds):
        entries, report = extract([english("do", "verb", [sense("To act.")], sounds=list(sounds))])
        entry = entries["do", "verb"]
        return [(ipa, region, entry.sound_labels.get((ipa, region), [])) for ipa, region in entry.pronunciations], report

    def test_a_place_without_a_region_code_is_a_label_and_never_a_general_pronunciation(self):
        kept, _ = self.labelled({"ipa": "/duː/"}, {"ipa": "/diː/", "tags": ["Northumbria"]}, {"ipa": "/dy/", "tags": ["UK", "Scotland"]}, {"ipa": "/du/", "tags": ["General-South-African"]})
        self.assertEqual(kept, [("/duː/", None, []), ("/diː/", None, ["Northumbria"]), ("/dy/", "UK", ["Scotland"]), ("/du/", "ZA", [])])

    def test_the_strong_and_the_weak_form_are_kept_with_their_note(self):
        kept, _ = self.labelled({"ipa": "/də/", "note": "weak form, before a consonant"}, {"ipa": "/duː/", "note": "strong form"}, {"ipa": "/dy/", "note": "some accents in Irish English"})
        self.assertEqual(kept, [("/də/", None, ["weak form, before a consonant"]), ("/duː/", None, ["strong form"])])

    def test_a_pronunciation_out_of_use_is_left_out_and_reported(self):
        kept, report = self.labelled({"ipa": "/duː/"}, {"ipa": "/doː/", "tags": ["obsolete"]}, {"ipa": "/dɔ/", "tags": ["Early", "Modern"]}, {"ipa": "/dʌ/", "tags": ["proscribed"]})
        self.assertEqual([item[0] for item in kept], ["/duː/"])
        self.assertEqual([(item["ipa"], item["reason"]) for item in report.pronunciations], [("/doː/", "not-standard"), ("/dɔ/", "not-standard"), ("/dʌ/", "not-standard")])

    def test_one_plain_mention_makes_a_transcription_general_and_a_labelled_one_survives_a_region(self):
        kept, _ = self.labelled({"ipa": "/duː/", "tags": ["Wales"]}, {"ipa": "/duː/"})
        self.assertEqual(kept, [("/duː/", None, [])])
        kept, _ = self.labelled({"ipa": "/duː/", "tags": ["UK"]}, {"ipa": "/duː/", "tags": ["Wales"]})
        self.assertEqual(kept, [("/duː/", "UK", []), ("/duː/", None, ["Wales"])])


class VariantTests(unittest.TestCase):
    def variants(self, lemma, forms, *others):
        entries, report = extract([english(lemma, "adj", [sense("A meaning.")], forms=forms), *others], selection={(lemma, "adjective")})
        return [item[0] for item in entries[lemma, "adjective"].variants], {item["variant"]: item["reason"] for item in report.variants}

    def test_a_spelling_its_own_page_calls_obsolete_is_left_out(self):
        kept, left = self.variants("opposite", [alternative("opposit")], points_to("opposit", "opposite", "Archaic form of opposite.", "archaic"))
        self.assertEqual((kept, left), ([], {"opposit": "non-standard-on-its-page"}))

    def test_a_spelling_its_own_page_gives_as_current_is_kept(self):
        kept, _ = self.variants("eccentric", [alternative("excentric")], points_to("excentric", "eccentric", "Alternative form of eccentric.", "alternative"))
        self.assertEqual(kept, ["excentric"])

    def test_a_spelling_nothing_shows_in_use_is_left_out(self):
        self.assertEqual(self.variants("little", [alternative("lickle")]), ([], {"lickle": "no-evidence-of-use"}))

    def test_hyphens_spaces_and_uk_us_spellings_need_no_page(self):
        self.assertEqual(self.variants("heart-warming", [alternative("heartwarming"), alternative("heart warming")])[0], ["heartwarming", "heart warming"])
        self.assertEqual(self.variants("colorful", [alternative("colourful")])[0], ["colourful"])

    def test_but_a_page_that_calls_one_a_misspelling_is_believed(self):
        kept, left = self.variants("all right", [alternative("allright")], points_to("allright", "all right", "Misspelling of all right.", "misspelling"))
        self.assertEqual((kept, left), ([], {"allright": "non-standard-on-its-page"}))

    def test_a_uk_spelling_is_not_lost_to_the_source_s_nonstandard_tag(self):
        # Wiktextract tags "Non-Oxford British English standard spelling of…" as nonstandard.
        page = points_to("idolised", "idolized", "Non-Oxford British English standard spelling of idolized.", "UK", "nonstandard")
        self.assertEqual(self.variants("idolized", [alternative("idolised")], page)[0], ["idolised"])


def corrections(**parts) -> Corrections:
    return Corrections({"translations": [], "senses": [], "variants": [], **parts})


KEY = [
    english("key", "noun", [sense("An object that opens a lock."), sense("A scale of musical notes.")], translations=[pt("chave", "to open a lock"), pt("clave", "scale of musical notes")]),
    portuguese("tonalidade", "noun", [sense("tonality, tone, shade, hue", "feminine")]),
]
TONALIDADE = {"page": "tonalidade", "language": "pt", "partOfSpeech": "noun", "gloss": "tonality, tone, shade, hue"}


def correction(**values) -> dict:
    return {"lemma": "key", "partOfSpeech": "noun", "gloss": "scale of musical notes", "remove": ["clave"], "add": [{"text": "tonalidade", "evidence": TONALIDADE}], "reason": "«clave» is the clef.", "finding": "review-01 #119", **values}


class CorrectionTests(unittest.TestCase):
    def test_reviewed_duplicates_only_drop_empty_repeats(self):
        rule = correction(definition="A scale.", labels=[], copies=2)
        def run(last):
            records = [english("key", "noun", [sense("A scale."), sense("Another meaning."), last], translations=[pt("chave", "a key")])]
            return build(records, corrections=corrections(duplicates=[rule]))

        result = run(sense("A scale."))
        self.assertEqual([s["definition"] for s in entries_by_id(result)["en:key:noun"]["senses"]], ["A scale.", "Another meaning."])
        with self.assertRaisesRegex(CorrectionError, "additional information"):
            run(sense("A scale.", examples=[{"text": "Which key?"}]))
        with self.assertRaisesRegex(CorrectionError, "count"):
            run(sense("A scale.", "informal"))

    def test_a_translation_is_replaced_where_it_was_and_credited_to_the_page_that_shows_it(self):
        result = build(KEY, corrections=corrections(translations=[correction()]))
        self.assertEqual(result.problems, [])
        groups = {group["gloss"]: group["translations"] for group in entries_by_id(result)["en:key:noun"]["unassignedTranslations"]}
        self.assertEqual([item["text"] for item in groups["to open a lock"]], ["chave"])
        self.assertEqual(groups["scale of musical notes"], [{"text": "tonalidade", "variety": "unmarked", "labels": [], "provenance": {"source": "wiktionary-kaikki", "ref": "tonalidade"}}])
        (excluded,) = result.report["exclusions"]["translations"]
        self.assertEqual((excluded["translation"], excluded["reason"]), ("clave", "corrected"))
        self.assertEqual(result.report["corrections"]["applied"][0]["finding"], "review-01 #119")

    def test_a_group_left_empty_disappears(self):
        result = build(KEY, corrections=corrections(translations=[correction(add=[])]))
        self.assertEqual([group["gloss"] for group in entries_by_id(result)["en:key:noun"]["unassignedTranslations"]], ["to open a lock"])

    def test_without_a_gloss_the_translation_goes_wherever_it_is(self):
        entries, _ = extract(KEY, corrections=corrections(translations=[correction(gloss=None, remove=["chave", "clave"], add=[])]))
        self.assertEqual(texts(entries["key", "noun"]), [])

    def test_a_translation_can_be_added_to_a_sense_by_its_definition(self):
        item = correction(gloss="A scale of musical notes.", remove=[])
        entries, _ = extract(KEY, corrections=corrections(translations=[item]))
        self.assertEqual([item.text for item in entries["key", "noun"].senses[1].translations], ["tonalidade"])

    def test_an_english_page_is_evidence_when_it_gives_the_same_translation(self):
        records = [english("input", "verb", [sense("To enter data.")], translations=[pt("entrar")]), english("enter", "verb", [sense("To go in."), sense("To type in.")], translations=[pt("introduzir", "to type into a computer")])]
        evidence = {"page": "enter", "language": "en", "partOfSpeech": "verb", "gloss": "to type into a computer"}
        item = {"lemma": "input", "partOfSpeech": "verb", "gloss": None, "sense": "To enter data.", "remove": ["entrar"], "add": [{"text": "introduzir", "evidence": evidence}], "reason": "r", "finding": "f"}
        entries, _ = extract(records, selection={("input", "verb")}, corrections=corrections(translations=[item]))
        self.assertEqual(texts(entries["input", "verb"]), ["introduzir"])
        item["add"][0]["text"] = "digitar"
        with self.assertRaisesRegex(CorrectionError, "digitar"):
            extract(records, corrections=corrections(translations=[item]))

    def test_nothing_is_added_without_evidence_that_is_really_there(self):
        for evidence in ({**TONALIDADE, "gloss": "key"}, {**TONALIDADE, "partOfSpeech": "verb"}, {**TONALIDADE, "page": "tom"}):
            with self.subTest(evidence), self.assertRaisesRegex(CorrectionError, "evidence"):
                extract(KEY, corrections=corrections(translations=[correction(add=[{"text": evidence["page"], "evidence": evidence}])]))
        with self.assertRaisesRegex(CorrectionError, "evidence"):
            extract(KEY, corrections=corrections(translations=[correction(add=[{"text": "tom", "evidence": TONALIDADE}])]))  # another page's word

    def test_european_portuguese_needs_a_source_that_says_so(self):
        records = [english("van", "noun", [sense("A vehicle.")], translations=[pt("furgão")]), portuguese("carrinha", "noun", [sense("van (small commercial vehicle)", "Portugal", "feminine")])]
        added = {"text": "carrinha", "variety": "pt-PT", "evidence": {"page": "carrinha", "language": "pt", "partOfSpeech": "noun", "gloss": "van (small commercial vehicle)"}}
        item = {"lemma": "van", "partOfSpeech": "noun", "gloss": "A vehicle.", "remove": [], "add": [added], "reason": "r", "finding": "f"}
        entries, _ = extract(records, corrections=corrections(translations=[item]))
        self.assertEqual([(value.text, value.variety) for value in entries["van", "noun"].senses[0].translations], [("furgão", "unmarked"), ("carrinha", "pt-PT")])
        records[1] = portuguese("carrinha", "noun", [sense("van (small commercial vehicle)", "feminine")])
        with self.assertRaisesRegex(CorrectionError, "pt-PT"):
            extract(records, corrections=corrections(translations=[item]))
        records[1] = portuguese("carrinha", "noun", [sense("van (small commercial vehicle)", "Brazil")])
        with self.assertRaisesRegex(CorrectionError, "Brazil"):
            extract(records, corrections=corrections(translations=[{**item, "add": [{**added, "variety": "unmarked"}]}]))

    def test_a_correction_that_no_longer_applies_stops_the_build(self):
        for item in (correction(remove=["tom"]), correction(gloss="another gloss")):
            with self.subTest(item), self.assertRaises(CorrectionError):
                extract(KEY, corrections=corrections(translations=[item]))

    def test_a_correction_of_a_word_outside_the_build_is_left_aside(self):
        _, report = extract(KEY, corrections=corrections(translations=[correction(lemma="clef")]))
        self.assertEqual(report.counts["corrections: entry not in this build"], 1)

    def test_a_sense_kept_by_decision_although_the_source_files_it_as_a_form(self):
        definition = "comparative degree of few; a smaller number."
        records = [english("fewer", "det", [sense(definition, "comparative", "form-of", form_of=[{"word": "few"}]), sense("Less.", "hypercorrect")], translations=[pt("menos", "comparative of few; a smaller number")])]
        entries, _ = extract(records)
        self.assertEqual([item.definition for item in entries["fewer", "determiner"].senses], ["Less."])
        entries, _ = extract(records, corrections=corrections(senses=[{"lemma": "fewer", "partOfSpeech": "determiner", "keep": definition, "reason": "r", "finding": "f"}]))
        self.assertEqual([item.definition for item in entries["fewer", "determiner"].senses], [definition, "Less."])
        self.assertNotIn("form-of", entries["fewer", "determiner"].senses[0].labels)

    def test_a_variant_can_be_removed_one_by_one(self):
        records = [english("color", "noun", [sense("A hue.")], forms=[alternative("colour"), alternative("colo-r")])]
        entries, _ = extract(records, corrections=corrections(variants=[{"lemma": "color", "partOfSpeech": "noun", "remove": ["colo-r"], "reason": "r", "finding": "f"}]))
        self.assertEqual([item[0] for item in entries["color", "noun"].variants], ["colour"])

    def test_a_link_and_a_label_can_be_removed_too(self):
        records = [english("be", "verb", [sense("To exist.", "Canada", "formal")], derived=[{"word": "beer"}, {"word": "maybe"}])]
        base = {"lemma": "be", "partOfSpeech": "verb", "reason": "r", "finding": "f"}
        entries, _ = extract(records, corrections=corrections(links=[{**base, "remove": ["beer"]}], labels=[{**base, "sense": "To exist.", "remove": ["Canada"]}]))
        entry = entries["be", "verb"]
        self.assertEqual((entry.derived, entry.senses[0].labels, entry.senses[0].region), (["maybe"], ["formal"], None))
        for parts in ({"links": [{**base, "remove": ["bear"]}]}, {"labels": [{**base, "sense": "To exist.", "remove": ["US"]}]}, {"labels": [{**base, "sense": "To be.", "remove": ["Canada"]}]}):
            with self.assertRaises(CorrectionError):
                extract(records, corrections=corrections(**parts))

    def test_the_committed_file_gives_a_reason_and_a_finding_for_each(self):
        loaded = load_corrections(TOOL_ROOT / "content" / "dictionary-corrections.json")
        for item in [*loaded.translations, *loaded.senses, *loaded.variants, *loaded.links, *loaded.labels]:
            self.assertTrue(item["reason"] and item["finding"], item)


class SourceNoiseTests(unittest.TestCase):
    """Text of the source that is not about the word: editors' notes, lost superscripts, headword-line remarks."""

    def gloss(self, gloss, *definitions):
        senses = [sense(text) for text in definitions or ("One.", "Two.")]
        entries, _ = extract([english("thing", "num", senses, translations=[pt("coisa", gloss)])])
        entry = entries["thing", "numeral"]
        # "10⁵⁴" is also the text of a definition, so that translation is tied to its sense.
        return [item.gloss for items in [*(one.translations for one in entry.senses), *(items for _, items in entry.unassigned)] for item in items][0]

    def test_a_note_between_editors_is_not_part_of_the_gloss(self):
        self.assertEqual(self.gloss("the people of China (to be merged into the translations table above, or reconstituted as a new translations table) — see also Han"), "the people of China")
        self.assertEqual(self.gloss("of a voice, to alter [existing translations are to be checked, whether they belong here]"), "of a voice, to alter")
        self.assertEqual(self.gloss("dark skin — see also dark\n alt=To be cleaned up\n A user suggests that"), "dark skin")
        self.assertEqual(self.gloss('indication of time (the translations below are of "one o’clock")'), 'indication of time (the translations below are of "one o’clock")')

    def test_wiki_markup_and_the_title_of_the_table_are_not_part_of_the_gloss(self):
        self.assertEqual(self.gloss("(''transitive'') to reduce speed"), "(transitive) to reduce speed")
        self.assertEqual(self.gloss("to give something a [[shape]] or [[form|figure]]"), "to give something a shape or figure")
        self.assertEqual(self.gloss("the speaker's house"), "the speaker's house")
        self.assertIsNone(self.gloss("Translations"))

    def test_a_power_of_ten_gets_its_exponent_back_when_a_definition_shows_it(self):
        self.assertEqual(self.gloss("1054", "10³⁰.", "10⁵⁴."), "10⁵⁴")
        self.assertEqual(self.gloss("a million million, 1012", "A million million: 10¹².", "Many."), "a million million, 10¹²")
        self.assertEqual(self.gloss("in the year 1054", "10³⁰.", "Many."), "in the year 1054")

    def test_a_remark_is_not_a_form(self):
        forms = [{"form": "of who", "tags": ["objective"]}, {"form": "costed (see usage note)", "tags": ["past"]}, {"form": "hice", "tags": ["humorous", "plural"]}, {"form": "houses", "tags": ["plural"]}]
        entries, _ = extract([english("house", "noun", [sense("A home.")], forms=forms)])
        self.assertEqual([item[0] for item in entries["house", "noun"].forms], ["costed", "houses"])
        # "costed" is a regular form of one meaning of "cost"; the remark is about the others.
        entries, _ = extract([
            english("cost", "verb", [sense("To be worth.")], forms=[{"form": "costed (see usage note)", "tags": ["past", "proscribed"]}]),
            english("cost", "verb", [sense("To work out a price.")], forms=[{"form": "costed", "tags": ["past"]}]),
        ])
        self.assertEqual(entries["cost", "verb"].forms, [("costed", ["past"])])


class KindTests(unittest.TestCase):
    def test_one_word_is_a_word_even_when_a_sense_of_it_is_idiomatic(self):
        idiom = {"categories": ["English idioms"]}
        entries, _ = extract([english("sleep", "verb", [sense("To rest.")], **idiom), english("fall asleep", "verb", [sense("To begin to sleep.")], **idiom)])
        self.assertEqual((entries["sleep", "verb"].kind, entries["fall asleep", "verb"].kind), ("word", "idiom"))


class PublicDataTests(unittest.TestCase):
    def test_a_release_holds_no_frequency_rank(self):
        with self.assertRaisesRegex(DictionaryBuildError, "rank"):
            build(WORDS, pinned=True, frequency=(REGISTER.sources[GOOGLE], {"engine": 2000}))
        result = build(WORDS, pinned=True)
        self.assertTrue(result.manifest["release"])
        self.assertEqual({entry["frequency"] for entry in entries_by_id(result).values()}, {None})
        self.assertNotIn(b"google", b"".join(data for path, data in result.files.items() if path.startswith("content/")).lower())

    def test_the_index_says_how_many_languages_translate_each_entry(self):
        records = [
            english("go", "verb", [sense("To move.")], etymology_number=1, translations=[pt("ir"), pt("andar"), {"lang_code": "fr", "word": "aller"}, {"lang_code": "de"}]),
            english("go", "verb", [sense("To leave.")], etymology_number=2, translations=[{"lang_code": "fr", "word": "partir"}, {"lang_code": "es", "word": "irse"}]),
            english("go", "noun", [sense("A turn.")]),
        ]
        result = build(records)
        index = json.loads(result.files["content/dictionary/en-pt/0.2.0/search-en.json"])
        self.assertEqual({item[0]: item[5] for item in index["entries"]}, {"en:go:verb": 3, "en:go:noun": 0})


class PublishedEntriesTests(unittest.TestCase):
    """Entries of the pilot that the rules refuse need a decision of their own (stage 13)."""

    def pick(self, decisions, config=None):
        rows = [row("house"), row("newsy", languages=0, translations=[]), row("lamp")]
        return select_expansion(merge_rows(rows), {"house": 200, "lamp": 1500}, {("house", "noun"), ("lamp", "noun")}, {("house", "noun"), ("newsy", "noun")}, config or configuration(target=2), decisions)

    def test_an_old_entry_the_rules_refuse_needs_a_written_decision(self):
        with self.assertRaisesRegex(SelectionError, "newsy"):
            self.pick({})

    def test_a_retired_one_leaves_and_its_place_is_filled(self):
        document = self.pick({("newsy", "noun"): {"decision": "retire", "reason": "r"}})
        self.assertEqual([item["lemma"] for item in document["entries"]], ["house", "lamp"])
        self.assertEqual(document["retired"], [{"lemma": "newsy", "partOfSpeech": "noun", "reason": "r"}])

    def test_a_kept_one_says_why(self):
        document = self.pick({("newsy", "noun"): {"decision": "keep", "reason": "In WordNet and two other sources."}})
        self.assertEqual([item["lemma"] for item in document["entries"]], ["house", "newsy"])
        self.assertEqual(document["entries"][1]["keptBecause"], "In WordNet and two other sources.")

    def test_a_decision_about_an_entry_that_passes_the_rules_is_also_followed(self):
        decisions = {("newsy", "noun"): {"decision": "retire", "reason": "r"}, ("house", "noun"): {"decision": "retire", "reason": "r2"}}
        self.assertEqual([item["lemma"] for item in self.pick(decisions)["entries"]], ["lamp"])  # and it does not come back through a stratum

    def test_the_configuration_can_leave_a_word_out_with_a_reason(self):
        config = configuration(target=3, leaveOut=[{"lemma": "lamp", "partOfSpeech": "noun", "reason": "r"}])
        self.assertEqual([item["lemma"] for item in self.pick({("newsy", "noun"): {"decision": "retire", "reason": "r"}}, config)["entries"]], ["house"])


class ExplainedChangeTests(unittest.TestCase):
    def explain(self, field, old, new):
        return _explain(field, {"lemma": "sleep", "partOfSpeech": "verb", **old}, {"lemma": "sleep", "partOfSpeech": "verb", **new}, [], [], {"excluded": {}})

    def test_the_source_s_labels_explain_a_change_of_pronunciations(self):
        old = {"pronunciations": [{"ipa": "/dɪv/", "region": None}]}
        new = {"pronunciations": [{"ipa": "/dɪv/", "region": None, "labels": ["before-vowel"]}, {"ipa": "/duː/", "region": None, "labels": ["strong form"]}]}
        explain = lambda field, removed, added: _explain(field, {"lemma": "do", "partOfSpeech": "verb", **old}, {"lemma": "do", "partOfSpeech": "verb", **new}, removed, added, {"excluded": {"pronunciations": {}}})  # noqa: E731
        self.assertIn("strong or weak form", explain("pronunciations", [], ["/duː/ -"]))
        self.assertIsNone(explain("pronunciations", [], ["/dʊ/ -"]))
        self.assertIn("source", explain("pronunciation labels", [], ["/dɪv/ - before-vowel"]))
        self.assertIsNone(explain("pronunciation labels", ["/dɪv/ - rare"], []))

    def test_a_word_that_stops_being_an_idiom_and_a_form_that_loses_its_remark(self):
        self.assertIn("not an idiom", self.explain("kind", {"kind": "idiom"}, {"kind": "word"}))
        self.assertIsNone(self.explain("kind", {"kind": "word"}, {"kind": "idiom"}))
        form = lambda text: {"text": text, "labels": []}  # noqa: E731
        self.assertIn("remark", self.explain("forms", {"forms": [form("slept"), form("slept (see usage note)"), form("of who")]}, {"forms": [form("slept")]}))
        self.assertIsNone(self.explain("forms", {"forms": [form("slept"), form("sleeping")]}, {"forms": [form("slept")]}))


class GateTests(unittest.TestCase):
    OLD = [english("key", "noun", KEY[0]["senses"], translations=KEY[0]["translations"], forms=[alternative("kay")]), english("news", "verb", [sense("To report.")], translations=[pt("noticiar")]), KEY[1]]

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        path = write_jsonl(self.root, self.OLD)
        old = build_dictionary(path, "0.1.0", REGISTER)
        write_build(self.root / "old", old)
        self.selection = {"inputs": [{"source": source} for source in SIGNAL_SOURCES], "entries": [{"lemma": "key", "partOfSpeech": "noun", "stratum": "published"}], "retired": [{"lemma": "news", "partOfSpeech": "verb", "reason": "r"}]}
        for name in ("new", "twin"):
            write_build(self.root / name, build_dictionary(path, "0.2.0", REGISTER, json.loads(old.files["ids.json"]), {("key", "noun")}, corrections=corrections(translations=[correction()])))

    def failures(self):
        return {gate["id"]: gate["failures"] for gate in gate_report(self.root / "new", self.root / "old", self.selection, REGISTER, self.root / "twin")["gates"] if gate["failures"]}

    def test_a_documented_removal_and_a_correction_pass(self):
        self.assertEqual(self.failures(), {})

    def test_an_undocumented_removal_fails(self):
        self.selection["retired"] = []
        self.assertEqual(list(self.failures()), ["ids"])

    def test_a_rank_a_google_source_or_a_level_in_the_public_files_fails(self):
        (path,) = (self.root / "new").glob("content/dictionary/en-pt/*/entries/*.json")
        original = path.read_text(encoding="utf-8")
        for old, new in (('"frequency":null', '"frequency":{"rank":5,"source":"x"}'), ('"labels":[]', '"labels":["CEFR-J B1"]')):
            path.write_text(original.replace(old, new, 1), encoding="utf-8")
            self.assertIn("public-data", self.failures())
        path.write_text(original, encoding="utf-8")
        licence = self.root / "new/content/dictionary/LICENSE.txt"
        licence.write_text(licence.read_text(encoding="utf-8") + "Google Books Ngram\n", encoding="utf-8")
        self.assertIn("public-data", self.failures())


if __name__ == "__main__":
    unittest.main()
