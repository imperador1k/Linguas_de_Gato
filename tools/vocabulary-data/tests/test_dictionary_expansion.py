"""The expansion to 5,000 entries (docs/DICTIONARY.md §19): extraction rules, selection, frequency, gates.

Every record here is SYNTHETIC, written in the Wiktextract shape after real records of the pinned dump.
"""

from __future__ import annotations

import copy
import json
import tempfile
import unittest
from pathlib import Path

from tests.test_dictionary import REGISTER, english, entries_by_id, pt, write_jsonl
from vocabulary_data.cli import main
from vocabulary_data.dictionary import build_dictionary, write_build
from vocabulary_data.dictionary_expansion import SIGNAL_SOURCES, Row, SelectionError, evidence_factor, merge_rows, not_eligible, read_inventory, select_expansion
from vocabulary_data.dictionary_gates import gate_report, gates_markdown
from vocabulary_data.dictionary_review import REMAINDER_GROUPS, REVIEW_GROUPS, freeze_pair, freeze_review, review_sample
from vocabulary_data.manifest import TOOL_ROOT, SourceRegister, sha256_file
from vocabulary_data.wiktextract import PARTS_OF_SPEECH, PORTUGUESE_USED_IN_PORTUGAL, extract_entries

SOURCE = "wiktionary-kaikki"
GOOGLE = "google-books-top-wordlists"


def portuguese(word: str, pos: str, senses: list[dict]) -> dict:
    return {"word": word, "pos": pos, "lang": "Portuguese", "lang_code": "pt", "senses": senses}


def sense(gloss: str, *tags: str, **extra) -> dict:
    return {"glosses": [gloss], **({"tags": list(tags)} if tags else {}), **extra}


def extract(records: list[dict], **options):
    with tempfile.TemporaryDirectory() as folder:
        entries, report = extract_entries(write_jsonl(Path(folder), records), **options)
    return {(entry.lemma, entry.part_of_speech): entry for entry in entries}, report


def texts(entry) -> list[str]:
    return [item.text for part in entry.senses for item in part.translations] + [item.text for _, group in entry.unassigned for item in group]


class PronunciationTests(unittest.TestCase):
    def test_a_record_with_no_published_sense_gives_no_pronunciation(self):
        # "bear" (noun), etymology 3, is only "Alternative spelling of bere": its /bɪə/ is not how the animal is said.
        entries, report = extract([
            english("bear", "noun", [sense("A large mammal.")], etymology_number=1, sounds=[{"ipa": "/bɛə/", "tags": ["UK"]}]),
            english("bear", "noun", [sense("Alternative spelling of bere (“barley”).", "alt-of", "alternative", alt_of=[{"word": "bere"}])],
                    etymology_number=3, sounds=[{"ipa": "/bɪə/", "tags": ["UK"]}]),
        ])
        self.assertEqual(entries["bear", "noun"].pronunciations, [("/bɛə/", "UK")])
        self.assertEqual([(item["ipa"], item["reason"]) for item in report.pronunciations], [("/bɪə/", "another-word")])

    def test_the_only_pronunciation_is_also_reported_when_it_is_another_word_s(self):
        records = [english("more", "noun", [sense("An extra amount.")], etymology_number=1),
                   english("more", "noun", [sense("plural of mos", "form-of", form_of=[{"word": "mos"}])], etymology_number=2, sounds=[{"ipa": "/ˈmɔːɹeɪ/"}])]
        entries, report = extract(records)
        self.assertEqual((entries["more", "noun"].pronunciations, len(report.pronunciations)), ([], 1))

    def test_pronunciations_past_the_limit_are_listed_one_by_one(self):
        sounds = [{"ipa": f"/wɔ{'ː' * n}tə/"} for n in range(26)]
        entries, report = extract([english("water", "noun", [sense("A liquid.")], sounds=sounds)])
        self.assertEqual(len(entries["water", "noun"].pronunciations), 24)
        self.assertEqual([item["ipa"] for item in report.pronunciations], [sounds[24]["ipa"], sounds[25]["ipa"]])
        self.assertEqual({item["reason"] for item in report.pronunciations}, {"limit"})


class PartOfSpeechTests(unittest.TestCase):
    def test_a_postposition_is_published_as_a_preposition_and_says_so(self):
        entries, _ = extract([english("ago", "postp", [sense("Before now.")])])
        self.assertEqual(entries["ago", "preposition"].senses[0].labels, ["postpositional"])


class BrazilianOnlyTests(unittest.TestCase):
    """An unmarked translation is left out only when the dump's own Portuguese entries say it is used in Brazil alone."""

    def check(self, word: str, portuguese_records: list[dict], pos: str = "noun", tags: list[str] | None = None):
        records = [english("thing", pos, [sense("A thing.")], translations=[pt("coisa"), pt(word, tags=tags)]), *portuguese_records]
        first = extract(records)
        second = extract(list(reversed(records)))
        key = ("thing", PARTS_OF_SPEECH[pos])
        self.assertEqual(texts(first[0][key]), texts(second[0][key]))  # whatever the order of lines
        kept = word in texts(first[0][key])
        return kept, [item for item in first[1].translations if item["translation"] == word]

    def test_a_brazilian_spelling_of_another_word_is_left_out_with_its_evidence(self):
        kept, excluded = self.check("acadêmico", [portuguese("acadêmico", "noun", [sense("Brazilian Portuguese standard spelling of académico")])])
        self.assertFalse(kept)
        self.assertEqual(excluded[0]["reason"], "brazilian-only-spelling")
        self.assertIn("académico", excluded[0]["evidence"])

    def test_a_word_whose_every_sense_is_brazilian_is_left_out(self):
        kept, excluded = self.check("aeromoça", [portuguese("aeromoça", "noun", [sense("air hostess", "Brazil", "feminine")])])
        self.assertFalse(kept)
        self.assertEqual(excluded[0]["reason"], "brazilian-only-word")
        self.assertIn("Brazil", excluded[0]["evidence"])

    def test_anything_less_than_exclusive_keeps_the_translation(self):
        cases = {
            "no Portuguese entry": [],
            "another sense has no place": [portuguese("banheiro", "noun", [sense("bathroom", "Brazil"), sense("lifeguard")])],
            "also used in Portugal": [portuguese("banheiro", "noun", [sense("bathroom", "Brazil", "Portugal")])],
            "chiefly Brazilian": [portuguese("banheiro", "noun", [sense("bathroom", "Brazil", "chiefly")])],
            "a second etymology has no place": [portuguese("banheiro", "noun", [sense("bathroom", "Brazil")]), portuguese("banheiro", "noun", [sense("lifeguard")])],
            # "felina" (noun) is Brazilian slang, but the adjective is everyone's: a translation may mean either.
            "another part of speech has no place": [portuguese("banheiro", "noun", [sense("bathroom", "Brazil")]), portuguese("banheiro", "adj", [sense("of a bath")])],
            "a Brazilian misspelling of another word": [portuguese("banheiro", "noun", [sense("misspelling of banhero", "Brazil", "alt-of", "misspelling")])],
            "a pre-reform spelling": [portuguese("banheiro", "noun", [sense("pre-reform spelling (used until 1943 in Brazil and 1990 in Portugal) of banheiro")])],
        }
        for name, records in cases.items():
            with self.subTest(name):
                self.assertTrue(self.check("banheiro", records)[0])

    def test_the_part_of_speech_of_the_translation_decides(self):
        # "controle" is the Brazilian form of the noun "controlo", and also a form of the verb "controlar" everywhere.
        records = [portuguese("controle", "noun", [sense("Brazilian Portuguese standard form of controlo", "Brazil", "alt-of")]),
                   portuguese("controle", "verb", [sense("first-person singular present subjunctive of controlar", "form-of", form_of=[{"word": "controlar"}])])]
        self.assertFalse(self.check("controle", records)[0])
        self.assertTrue(self.check("controle", records, pos="verb")[0])
        # With no Portuguese entry in that part of speech, every entry of the word has to be Brazilian.
        self.assertTrue(self.check("controle", records, pos="adv")[0])

    def test_an_explicit_european_tag_wins_and_a_checked_exception_is_kept(self):
        records = [portuguese("ecrã", "noun", [sense("screen", "Brazil")])]
        self.assertTrue(self.check("ecrã", records, tags=["Portugal"])[0])
        word = next(iter(PORTUGUESE_USED_IN_PORTUGAL))
        self.assertTrue(self.check(word, [portuguese(word, "noun", [sense("used", "Brazil")])])[0])

    def test_portuguese_records_are_never_entries(self):
        entries, report = extract([english("thing", "noun", [sense("A thing.")]), portuguese("coisa", "noun", [sense("thing")])])
        self.assertEqual(list(entries), [("thing", "noun")])
        self.assertEqual(report.counts["records skipped: not English"], 1)


class OldSpellingTests(unittest.TestCase):
    """A word the dump's own Portuguese entry gives only as a pre-reform spelling is published in today's spelling."""

    OLD = "pre-reform spelling (used until 1943 in Brazil and 1990 in Portugal) of atividade; still used where the agreement hasn’t come into effect"

    def run_with(self, translations: list[dict], portuguese_records: list[dict]):
        entries, report = extract([english("activity", "noun", [sense("Something done."), sense("Being active.")], translations=translations), *portuguese_records])
        return [item for _, items in entries["activity", "noun"].unassigned for item in items], report

    def test_the_spelling_the_page_names_takes_its_place_and_credits_the_page(self):
        items, report = self.run_with([pt("actividade", tags=["European", "feminine"])], [portuguese("actividade", "noun", [sense(self.OLD, "alt-of")])])
        self.assertEqual([(item.text, item.variety, item.ref) for item in items], [("atividade", "unmarked", "actividade")])
        self.assertEqual([(item["translation"], item["reason"], item["replacedBy"]) for item in report.translations], [("actividade", "pre-reform-spelling", "atividade")])

    def test_it_is_dropped_next_to_the_current_spelling_or_when_that_one_is_brazilian(self):
        page = portuguese("actividade", "noun", [sense(self.OLD)])
        items, report = self.run_with([pt("actividade"), pt("atividade")], [page])
        self.assertEqual([item.text for item in items], ["atividade"])
        self.assertIsNone(report.translations[0]["replacedBy"])
        items, _ = self.run_with([pt("actividade"), pt("coisa")], [page, portuguese("atividade", "noun", [sense("Brazilian Portuguese standard spelling of atividáde")])])
        self.assertEqual([item.text for item in items], ["coisa"])

    def test_a_word_with_another_sense_stays(self):
        for records in ([portuguese("actividade", "noun", [sense(self.OLD), sense("liveliness")])],
                        [portuguese("actividade", "noun", [sense(self.OLD)]), portuguese("actividade", "noun", [sense("liveliness")])],
                        [portuguese("actividade", "noun", [sense("obsolete spelling of atividade")])]):
            self.assertEqual([item.text for item in self.run_with([pt("actividade")], records)[0]], ["actividade"])


def months():
    return english("May", "name", [sense("The fifth month of the Gregorian calendar."), sense("A female given name."), sense("A surname.")],
                   translations=[pt("maio", "fifth month of the Gregorian calendar"), pt("mai.", "abbreviation of the month above")])


class TranslationTextTests(unittest.TestCase):
    def test_a_gender_mark_left_in_the_text_is_not_published(self):
        entries, report = extract([english("web", "noun", [sense("A net.")], translations=[pt("teia"), pt("rede fna"), pt("quintilião m nonilhão"), pt("sentimentos m pl por..."), pt("a fim de")])])
        self.assertEqual(texts(entries["web", "noun"]), ["teia", "a fim de"])
        self.assertEqual({item["reason"] for item in report.translations}, {"format"})

    def test_endings_and_template_code_are_not_translations(self):
        records = [english("most", "adv", [sense("Superlative.")], translations=[pt("mais"), pt("-íssimo"), pt("{{t+|1=pt|2=mais}}")]), english("-ness", "suffix", [sense("State.")], translations=[pt("-dade")])]
        entries, report = extract(records)
        self.assertEqual(texts(entries["most", "adverb"]), ["mais"])
        self.assertEqual(texts(entries["-ness", "suffix"]), ["-dade"])
        self.assertEqual({item["translation"]: item["reason"] for item in report.translations}, {"-íssimo": "ending", "{{t+|1=pt|2=mais}}": "format"})


class ProperNounTests(unittest.TestCase):
    def test_names_stay_out_unless_the_selection_gives_them_a_category(self):
        entries, report = extract([months(), english("may", "verb", [sense("To be allowed to.")])])
        self.assertEqual(list(entries), [("may", "verb")])
        self.assertEqual(report.entries[0]["reason"], "proper-noun")

    def test_a_month_keeps_only_its_month(self):
        entries, report = extract([months()], categories={("May", "noun"): "month"})
        entry = entries["May", "noun"]
        self.assertEqual([item.definition for item in entry.senses], ["The fifth month of the Gregorian calendar."])
        self.assertEqual(entry.senses[0].labels, ["proper noun"])
        self.assertEqual(texts(entry), ["maio"])
        self.assertEqual({item["definition"] for item in report.senses if item["reason"] == "name-outside-category"}, {"A female given name.", "A surname."})
        self.assertIn("mai.", {item["translation"] for item in report.translations if item["reason"] == "name-outside-category"})

    def test_a_former_state_is_not_the_country(self):
        categories = {"categories": ["en:Countries in Africa"]}
        record = english("Benin", "name", [sense("People's Republic of Benin, from 1975 to 1990", **categories), sense("Republic of Benin, since 1990", **categories)])
        entries, _ = extract([record], categories={("Benin", "noun"): "country"})
        self.assertEqual([item.definition for item in entries["Benin", "noun"].senses], ["Republic of Benin, since 1990"])

    def test_a_month_of_several_calendars_is_still_the_month(self):
        record = english("August", "name", [sense("The eighth month of the Roman, Julian, and Gregorian calendars, following July and preceding September.")], translations=[pt("agosto")])
        self.assertEqual(texts(extract([record], categories={("August", "noun"): "month"})[0]["August", "noun"]), ["agosto"])

    def test_a_country_keeps_its_country_and_is_not_given_the_river(self):
        country = sense("A country in West Asia.", categories=["en:Countries in Asia"])
        record = english("Jordan", "name", [sense("A river in West Asia."), country], translations=[pt("Jordânia", "country"), pt("Jordão", "river"), pt("Jordana", "female given name")])
        state = english("Jordan", "name", [sense("A city in Minnesota.")], etymology_number=2, translations=[pt("Jordan", "city")])
        entries, _ = extract([record, state], categories={("Jordan", "noun"): "country"})
        entry = entries["Jordan", "noun"]
        self.assertEqual([item.definition for item in entry.senses], ["A country in West Asia."])
        self.assertEqual(texts(entry), ["Jordânia"])
        # One sense is left only because the others were taken out: the translation stays under the source's gloss.
        self.assertEqual(entry.senses[0].translations, [])

    def test_a_common_noun_record_does_not_join_a_month_or_a_country(self):
        records = [english("Turkey", "name", [sense("A country.", categories=["en:Countries in Asia"])], translations=[pt("Turquia")]), english("Turkey", "noun", [sense("Synonym of Turkey red.")])]
        entries, report = extract(records, categories={("Turkey", "noun"): "country"})
        self.assertEqual([item.definition for item in entries["Turkey", "noun"].senses], ["A country."])
        self.assertIn(("Synonym of Turkey red.", "name-outside-category"), [(item["definition"], item["reason"]) for item in report.senses])

    def test_the_first_thing_a_gloss_names_decides(self):
        def published(word, category, definition, glosses):
            extra = {"categories": ["en:Countries in Europe"]} if category == "country" else {}
            record = english(word, "name", [sense(definition, **extra)], translations=[pt(f"t{number}", gloss) for number, gloss in enumerate(glosses)])
            entries, _ = extract([record], categories={(word, "noun"): category})
            return texts(entries[word, "noun"])

        self.assertEqual(published("Micronesia", "country", "A country.", ["country in the Micronesia region"]), ["t0"])
        self.assertEqual(published("San Marino", "country", "A country.", ["landlocked microstate", "capital city"]), ["t0"])
        self.assertEqual(published("Greek", "language", "A language.", ["language of the Greek people", "alphabet"]), ["t0"])
        self.assertEqual(published("Georgia", "country", "A country.", ["country", "state of the United States of America"]), ["t0"])
        # The only table of the record, with another word for the place.
        self.assertEqual(published("Kosovo", "country", "A country.", ["disputed region in the Balkans"]), ["t0"])
        self.assertEqual(published("Niger", "country", "A country.", ["river"]), [])

    def test_a_name_with_one_sense_ties_its_translation_as_any_entry(self):
        record = english("Portugal", "name", [sense("A country in Southern Europe.", categories=["en:Countries in Europe"])], translations=[pt("Portugal", "country")])
        entries, _ = extract([record], categories={("Portugal", "noun"): "country"})
        self.assertEqual([item.text for item in entries["Portugal", "noun"].senses[0].translations], ["Portugal"])

    def test_language_nationality_and_adjective_are_told_apart(self):
        records = [
            english("Portuguese", "name", [sense("A Romance language originating in Portugal.")], translations=[pt("português", "the language")]),
            english("Portuguese", "noun", [sense("A person native to Portugal.")], translations=[pt("portuguesa", "person")]),
            english("Portuguese", "adj", [sense("Of or pertaining to Portugal.")], translations=[pt("português")]),
        ]
        entries, _ = extract(records, categories={("Portuguese", "noun"): "language"})
        self.assertEqual(sorted(entries), [("Portuguese", "adjective"), ("Portuguese", "noun")])
        labels = {item.definition: item.labels for item in entries["Portuguese", "noun"].senses}
        self.assertEqual(labels, {"A Romance language originating in Portugal.": ["proper noun"], "A person native to Portugal.": []})

    def test_a_script_or_a_surname_is_not_the_language(self):
        record = english("Greek", "name", [sense("The language spoken by people of Greece."), sense("The written form of these languages.", "archaic"), sense("A surname.")],
                         translations=[pt("grego", "language"), pt("alfabeto", "alphabet")])
        entries, _ = extract([record], categories={("Greek", "noun"): "language"})
        self.assertEqual(len(entries["Greek", "noun"].senses), 1)
        self.assertEqual(texts(entries["Greek", "noun"]), ["grego"])


class ContractionTests(unittest.TestCase):
    def test_the_expanded_form_is_the_definition_and_the_spelling_is_kept(self):
        record = english("it's", "contraction", [
            sense("Contraction of it + is.", "abbreviation", "alt-of", "contraction", alt_of=[{"word": "it", "extra": "+ is"}]),
            sense("Contraction of it + has.", "abbreviation", "alt-of", "contraction", alt_of=[{"word": "it", "extra": "+ has"}]),
            sense("Contraction of it + was.", "abbreviation", "alt-of", "contraction", "proscribed", alt_of=[{"word": "it", "extra": "+ was"}]),
        ], translations=[pt("é", "it is"), pt("tem", "it has")])
        entries, report = extract([record], categories={("it's", "abbreviation"): "contraction"})
        entry = entries["it's", "abbreviation"]
        self.assertEqual([item.definition for item in entry.senses], ["Contraction of it + is.", "Contraction of it + has."])
        self.assertEqual(entry.senses[0].labels, ["contraction"])
        # One Portuguese form for a meaning that depends on the context would mislead: both are left out and listed.
        self.assertEqual(texts(entry), [])
        self.assertEqual({item["translation"] for item in report.translations if item["reason"] == "contraction-one-translation"}, {"é", "tem"})

    def test_alternatives_for_one_expansion_are_kept(self):
        record = english("I'm", "contraction", [sense("Contraction of I + am.", "abbreviation", "alt-of", "contraction", alt_of=[{"word": "I"}])],
                         translations=[pt("(eu) sou", "Contraction"), pt("(eu) estou", "Contraction")])
        entries, _ = extract([record], categories={("I'm", "abbreviation"): "contraction"})
        self.assertEqual(texts(entries["I'm", "abbreviation"]), ["sou", "estou"])

    def test_dialectal_senses_are_dropped_only_next_to_standard_ones(self):
        aint = english("ain't", "verb", [sense("Am not.", "dialectal", "informal", "nonstandard")])
        dont = english("don't", "verb", [sense("Contraction of do + not.", "contraction"), sense("Contraction of does + not.", "contraction", "dialectal")])
        entries, _ = extract([aint, dont], categories={("ain't", "verb"): "contraction", ("don't", "verb"): "contraction"})
        self.assertEqual(entries["ain't", "verb"].senses[0].labels, ["contraction", "dialectal", "informal", "nonstandard"])
        self.assertEqual(len(entries["don't", "verb"].senses), 1)

    def test_a_contraction_the_source_calls_a_verb_stays_a_verb(self):
        record = english("isn't", "verb", [sense("Contraction of is + not (negative auxiliary).", "abbreviation", "alt-of", "contraction", alt_of=[{"word": "is"}])])
        entries, _ = extract([record], categories={("isn't", "verb"): "contraction"})
        self.assertEqual(entries["isn't", "verb"].senses[0].labels, ["contraction"])
        self.assertEqual(extract([record])[0], {})


class VariantTests(unittest.TestCase):
    def test_the_pronoun_a_reflexive_comes_from_is_not_its_form(self):
        entries, _ = extract([english("herself", "pron", [sense("Her.")], forms=[{"form": "she", "tags": ["reflexive-of"]}])])
        self.assertEqual(entries["herself", "pronoun"].forms, [])

    def test_a_variant_that_is_another_published_word_is_dropped_and_a_spelling_twin_is_kept(self):
        def alternative(word):
            return {"form": word, "tags": ["alternative"]}

        entries, report = extract([
            english("read", "noun", [sense("An instance of reading.")], forms=[alternative("reed")]), english("reed", "noun", [sense("A tall grass.")]),
            english("my", "det", [sense("Belonging to me.")], forms=[alternative("me"), alternative("mi")]), english("me", "pron", [sense("The speaker.")]),
            english("color", "noun", [sense("A hue.")], forms=[alternative("colour")]), english("colour", "noun", [sense("A hue, in British use.")]),
        ])
        self.assertEqual(entries["read", "noun"].variants, [])
        self.assertEqual([item[0] for item in entries["color", "noun"].variants], ["colour"])
        self.assertEqual([(item["variant"], item["reason"]) for item in report.variants], [("me", "another-entry"), ("reed", "another-entry"), ("mi", "no-evidence-of-use")])
        self.assertEqual([item[0] for item in entries["my", "determiner"].variants], [])  # stage 13: nothing shows "mi" in use


def build(records: list[dict], register: SourceRegister = REGISTER, **options):
    with tempfile.TemporaryDirectory() as folder:
        path = write_jsonl(Path(folder), records)
        if options.pop("pinned", False):
            register = copy.deepcopy(register)
            register.sources[SOURCE]["files"] = [{"name": path.name, "sha256": sha256_file(path), "bytes": path.stat().st_size, "url": "https://example.org/"}]
        return build_dictionary(path, "0.2.0", register, **options)


WORDS = [
    english("may", "verb", [sense("To be allowed to.")], translations=[pt("poder")]),
    months(),
    english("engine", "noun", [sense("A machine.")], translations=[pt("motor")]),
    english("English", "adj", [sense("Of England.")], translations=[pt("inglês")]),
    english("give up", "verb", [sense("To stop.")], translations=[pt("desistir")]),
]


class FrequencyAndReleaseTests(unittest.TestCase):
    def options(self):
        return {"frequency": (REGISTER.sources[GOOGLE], {"may": 90, "engine": 2000, "english": 500, "give": 100}), "categories": {("May", "noun"): "month"}}

    def test_ranks_join_by_word_and_not_by_a_lower_case_homograph(self):
        result = build(WORDS, **self.options())
        self.assertEqual(result.problems, [])
        entries = entries_by_id(result)
        ranks = {key: entry["frequency"] and entry["frequency"]["rank"] for key, entry in entries.items()}
        # The list is lower case, so "may" counts the verb: May the month gets no rank, English (no "english" here) does.
        self.assertEqual(ranks, {"en:may:verb": 90, "en:may:noun": None, "en:engine:noun": 2000, "en:english:adjective": 500, "en:give-up:verb": None})
        self.assertEqual(entries["en:engine:noun"]["frequency"]["source"], GOOGLE)
        index = json.loads(result.files["content/dictionary/en-pt/0.2.0/search-en.json"])
        self.assertEqual({row[5] for row in index["entries"]}, {1})  # the index counts languages (stage 13), never ranks

    def test_the_frequency_source_is_credited_under_its_own_licence(self):
        result = build(WORDS, **self.options())
        source = next(item for item in result.manifest["sources"] if item["id"] == GOOGLE)
        self.assertEqual((source["layer"], source["distribution"], source["licence"]["id"]), ("lexicon", "public", "CC-BY-3.0"))
        self.assertIn("printed books", source["changes"])
        licence = result.files["content/dictionary/LICENSE.txt"].decode("utf-8")
        self.assertIn("CC-BY-3.0", licence)
        self.assertIn("Google", licence)
        self.assertNotIn(GOOGLE, [item["id"] for item in build(WORDS).manifest["sources"]])

    def test_a_build_is_a_release_only_with_approved_sources_and_unless_asked_otherwise(self):
        self.assertTrue(build(WORDS, pinned=True, categories=self.options()["categories"]).manifest["release"])
        development = build(WORDS, pinned=True, development=True)
        self.assertFalse(development.manifest["release"])
        self.assertEqual(development.manifest["sources"][0]["version"], REGISTER.sources[SOURCE]["version"])
        # A selection made with CEFR-J (approved for internal use only) cannot give a release, levels or no levels.
        internal = build(WORDS, pinned=True, selection_sources=["wiktionary-kaikki", "cefr-j-1.6"])
        self.assertFalse(internal.manifest["release"])
        self.assertIn("cefr-j-1.6", internal.report["releaseNote"])
        self.assertTrue(build(WORDS, pinned=True, selection_sources=["wiktionary-kaikki", GOOGLE, "oewn-2025"]).manifest["release"])

    def test_contractions_link_to_the_words_they_join(self):
        records = [
            english("I'm", "contraction", [sense("Contraction of I + am.", "alt-of", "contraction", alt_of=[{"word": "I"}])], translations=[pt("sou", "x"), pt("estou", "x")]),
            english("I", "pron", [sense("The speaker.")], translations=[pt("eu")]), english("be", "verb", [sense("To exist.")], translations=[pt("ser")]),
        ]
        result = build(records, categories={("I'm", "abbreviation"): "contraction"}, links={("I'm", "abbreviation"): [("I", "pronoun"), ("be", "verb"), ("missing", "verb")]})
        self.assertEqual(entries_by_id(result)["en:i-m:abbreviation"]["related"], [{"entryId": "en:be:verb", "relation": "see_also"}, {"entryId": "en:i:pronoun", "relation": "see_also"}])
        self.assertEqual(result.problems, [])


def row(lemma: str, pos: str = "noun", **values) -> Row:
    defaults = dict(senses=2, old=0, weak=0, empty=0, synonym=0, offensive=False, form_of=False, languages=30, examples=1, translations=[["x", "unmarked"]],
                    variants=[], spelling_of=[], phrasal=False, idiom=False, expression=False, phrasebook=False, sounds=["/x/"])
    return Row(lemma, pos, pos, **{**defaults, **values})


def configuration(**values) -> dict:
    return {"id": "test", "target": 8, "quotas": {"function-words": None, "phrasal-verbs": 1, "expressions": 1, "general": "fill"}, "closedLists": {}, "contractions": {"criterion": "", "items": {}}, **values}


KEPT = {("old", "noun"): {"decision": "keep", "reason": "Kept by a written decision."}}


class SelectionTests(unittest.TestCase):
    ranks = {"house": 200, "of": 2, "walk": 900, "lamp": 1500, "odd": 1400, "give": 100, "up": 50, "in": 5, "fact": 150, "real": 300, "gray": 2500, "grey": 2400}
    wordnet = {("house", "noun"), ("walk", "verb"), ("lamp", "noun"), ("odd", "adjective"), ("real", "noun"), ("gray", "adjective")}

    def rows(self):
        return [
            row("old", languages=0, translations=[]), row("house"), row("of", "preposition"), row("walk", "verb"), row("lamp"), row("odd", "adjective", languages=4),
            row("give up", "verb", phrasal=True), row("in fact", "phrase", expression=True),
        ]

    def pick(self, rows, config=None, published=(("old", "noun"),)):
        return select_expansion(merge_rows(rows), self.ranks, self.wordnet, set(published), config or configuration(), KEPT)

    def strata(self, document):
        return {(item["lemma"], item["partOfSpeech"]): item["stratum"] for item in document["entries"]}

    def test_published_entries_come_first_then_strata_fill_the_target(self):
        chosen = self.strata(self.pick(self.rows()))
        self.assertEqual(chosen["old", "noun"], "published")  # the rules refuse it; a written decision keeps it (stage 13)
        self.assertEqual((chosen["of", "preposition"], chosen["give up", "verb"], chosen["in fact", "phrase"], chosen["house", "noun"]), ("function-words", "phrasal-verbs", "expressions", "general"))
        self.assertEqual(len(chosen), 8)

    def test_the_same_inputs_in_any_order_give_the_same_document(self):
        self.assertEqual(self.pick(self.rows()), self.pick(list(reversed(self.rows()))))

    def test_evidence_moves_a_word_past_a_more_frequent_one(self):
        # "odd" (rank 1,400, 4 languages) is more frequent than "lamp" (rank 1,500, 30 languages), but less attested.
        config = configuration(target=6)
        chosen = self.strata(self.pick(self.rows(), config))
        self.assertIn(("walk", "verb"), chosen)
        self.assertNotIn(("odd", "adjective"), chosen)
        self.assertIn(("lamp", "noun"), self.strata(self.pick(self.rows(), configuration(target=7))))
        self.assertNotIn(("odd", "adjective"), self.strata(self.pick(self.rows(), configuration(target=7))))

    def test_quality_rules_come_before_frequency(self):
        cases = {
            "every sense obsolete or archaic": row("x", old=2),
            "every sense rare, dated, dialectal or historical": row("x", weak=2, languages=3),
            "only literal or pointer senses": row("x", empty=2),
            "only 'Synonym of X' senses": row("x", synonym=2, translations=[]),
            "only offensive senses, not common": row("x", offensive=True, languages=3),
            "inflected form without its own translation": row("x", form_of=True, translations=[]),
            "no evidence for this part of speech": row("x", languages=2),
            "affix with little evidence": row("x", "prefix", languages=3),
            "phrasebook": row("x y", "phrase", phrasebook=True, languages=72),
            "symbol or letter": row("&", "conjunction"),
            "capitalised, little evidence": row("Xx", languages=3),
            "too many pronunciations for the contract": row("real", sounds=[f"/{n}/" for n in range(26)]),
        }
        for reason, item in cases.items():
            with self.subTest(reason):
                (candidate,) = merge_rows([item]).values()
                if reason not in ("symbol or letter", "capitalised, little evidence", "too many pronunciations for the contract"):
                    candidate.lemma = "xylo phone" if " " in candidate.lemma else "xylophone"
                self.assertEqual(not_eligible(candidate, None, False), reason)
        self.assertIsNone(not_eligible(next(iter(merge_rows([row("house")]).values())), 200, True))

    def test_a_word_is_not_published_twice_under_two_spellings(self):
        rows = self.rows() + [row("gray", "adjective", variants=["grey"]), row("grey", "adjective", spelling_of=["gray"])]
        document = self.pick(rows, configuration(target=20))
        chosen = self.strata(document)
        self.assertIn(("gray", "adjective"), chosen)
        self.assertNotIn(("grey", "adjective"), chosen)
        self.assertEqual(document["skipped"], [{"lemma": "grey", "partOfSpeech": "adjective", "reason": "spelling of gray"}])

    def test_a_homonym_that_is_also_a_spelling_does_not_lose_its_word(self):
        # One etymology of "story" is a spelling of "storey"; the word itself is far better attested than "storey".
        rows = self.rows() + [row("story", languages=90, variants=["storey"], spelling_of=["storey"]), row("storey", languages=40, variants=["story"])]
        document = select_expansion(merge_rows(rows), {**self.ranks, "story": 450}, self.wordnet | {("story", "noun")}, {("old", "noun")}, configuration(target=20), KEPT)
        self.assertEqual(self.strata(document)["story", "noun"], "general")
        self.assertEqual(document["skipped"], [])

    def test_a_secondary_part_of_speech_does_not_ride_on_the_rank_of_the_main_one(self):
        self.assertEqual(evidence_factor(90, 90), 1)
        self.assertEqual(evidence_factor(22, 450), 8)  # "blood" (verb) against the noun
        self.assertEqual(evidence_factor(69, 450), 1)  # "iron" (verb): well attested by itself
        self.assertEqual((evidence_factor(12, 12), evidence_factor(5, 5)), (1.5, 2.5))

    def test_function_words_need_some_evidence_and_compound_numerals_are_left_out(self):
        rows = self.rows() + [
            row("belong", "verb", languages=60), row("belong", "preposition", languages=0, translations=[], examples=0),
            row("as", "adverb", languages=40), row("as", "conjunction", languages=0, translations=[], examples=23),
            row("upon", "preposition", languages=0, translations=[], examples=0),
            row("forty", "numeral"), row("forty-three", "numeral"), row("two hundred", "numeral"), row("steady", "particle", languages=0, translations=[], examples=9),
        ]
        ranks = {**self.ranks, "belong": 3292, "as": 10, "upon": 178, "forty": 2000, "steady": 3000}
        config = configuration(target=60)
        config["quotas"]["expressions"] = 5
        strata = self.strata(select_expansion(merge_rows(rows), {**ranks, "two": 60, "hundred": 500}, self.wordnet, {("old", "noun")}, config, KEPT))
        self.assertNotIn(("two hundred", "numeral"), strata)
        chosen = {key for key, stratum in strata.items() if stratum == "function-words"}
        self.assertEqual(chosen, {("of", "preposition"), ("as", "conjunction"), ("upon", "preposition"), ("forty", "numeral")})

    def test_only_spellings_in_use_follow_their_entry(self):
        pointers = [row(word, senses=0, spelling_of=["health care"]) for word in ("health-care", "healthcare", "healthkare")]
        pointers += [row("paralyzingly"), row("paralysingly", senses=0, spelling_of=["paralyzingly"])]  # UK and US spellings, however rare
        document = select_expansion(merge_rows([*self.rows(), row("health care"), *pointers]), {**self.ranks, "healthcare": 9000}, self.wordnet, {("old", "noun"), ("health care", "noun"), ("paralyzingly", "noun")}, configuration(target=20), KEPT)
        self.assertEqual({key[0] for key, stratum in self.strata(document).items() if stratum == "spelling"}, {"health-care", "healthcare", "paralysingly"})

    def test_a_spelling_with_no_sense_of_its_own_follows_its_entry(self):
        # "colour" holds no definition: it is listed so that the build makes it a variant of "color".
        ranks = {**self.ranks, "color": 400, "colour": 900, "harbour": 4000}
        rows = self.rows() + [row("color", languages=90), row("colour", senses=0, spelling_of=["color"]), row("harbour", senses=0, spelling_of=["harbor"])]
        document = select_expansion(merge_rows(rows), ranks, self.wordnet | {("color", "noun")}, {("old", "noun")}, configuration(target=20), KEPT)
        self.assertEqual(self.strata(document)["colour", "noun"], "spelling")
        self.assertNotIn(("harbour", "noun"), self.strata(document))
        self.assertEqual(document["counts"]["entries"], 9)  # a spelling is not an entry

    def test_closed_lists_give_a_category_and_every_item_must_exist(self):
        config = configuration(closedLists={"countries": {"category": "country", "partsOfSpeech": ["noun"], "criterion": "c", "items": ["Portugal"]},
                                           "languages": {"category": "language", "partsOfSpeech": ["noun", "adjective"], "onlyNoun": ["Swahili"], "criterion": "c", "items": ["Swahili"]}},
                               contractions={"criterion": "c", "items": {"I'm": {"expansions": ["I am"], "links": [["I", "pronoun"]]}, "don't": {"expansions": ["do not"], "links": []}}})
        rows = self.rows() + [row("Portugal"), row("Swahili"), row("I'm", "abbreviation"), row("don't", "verb")]
        items = {item["lemma"]: item for item in self.pick(rows, config)["entries"]}
        self.assertEqual((items["Portugal"]["stratum"], items["Portugal"]["category"]), ("countries", "country"))
        self.assertEqual((items["I'm"]["partOfSpeech"], items["I'm"]["links"], items["I'm"]["expansions"]), ("abbreviation", [["I", "pronoun"]], ["I am"]))
        self.assertEqual((items["don't"]["partOfSpeech"], items["don't"]["category"]), ("verb", "contraction"))
        with self.assertRaisesRegex(SelectionError, "Portugal"):
            self.pick(self.rows(), config)

    def test_priority_targets_are_unique_and_must_qualify(self):
        config = configuration(target=1)
        config["priority"] = [["nuance", "noun"]] * 2
        rows = [row("nuance"), row("retired", old=2)]
        chosen = select_expansion(merge_rows(rows), {}, set(), set(), config)
        self.assertEqual(self.strata(chosen), {("nuance", "noun"): "priority"})
        for lemma in ("retired", "absent"):
            config["priority"] = [[lemma, "noun"]]
            with self.assertRaisesRegex(SelectionError, "does not qualify"):
                select_expansion(merge_rows(rows), {}, set(), set(), config)

    def test_advanced_is_optional_exact_and_subject_to_quality_rules(self):
        rows = [row("nuance"), row("idiom"), row("retired", old=2), row("absent", translations=[])]
        config = configuration(target=1)
        config["quotas"]["advanced"] = 1
        config["generalMaxRank"] = 10000
        advanced = {("nuance", "noun"), ("idiom", "verb"), ("retired", "noun"), ("absent", "noun")}
        with self.assertRaises(SelectionError):
            select_expansion(merge_rows(rows), {}, set(), set(), config)
        chosen = select_expansion(merge_rows(rows), {}, set(), set(), config, advanced=advanced)
        self.assertEqual(self.strata(chosen), {("nuance", "noun"): "advanced"})

    def test_phase_two_retains_published_nationality_adjectives(self):
        from unittest.mock import patch
        from vocabulary_data import dictionary_expansion as expansion

        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            closed = {"nationalities": {"criterion": "closed", "category": None, "items": ["Argentinian"], "partsOfSpeech": ["adjective"]}}
            (root / "dictionary-phase-1.json").write_text(json.dumps(configuration(closedLists=closed)), encoding="utf-8")
            (root / "next.json").write_text(json.dumps({"base": "dictionary-phase-1.json", "target": 1}), encoding="utf-8")
            active = {"lemma": "Argentinian", "partOfSpeech": "adjective", "status": "active"}
            (root / "registry.json").write_text(json.dumps({"lastVersion": "0.2.3", "entries": [active]}), encoding="utf-8")
            rows = [row("Argentinian", "adjective", languages=2)]
            with (patch.object(expansion, "load_ranks", return_value=({}, {})),
                  patch.object(expansion, "load_wordnet", return_value=(set(), {})),
                  patch.object(expansion, "read_inventory", return_value=rows)):
                result = expansion.run_expansion(root / "next.json", root / "registry.json", root / "next.json", root / "cache", REGISTER, root)
            self.assertEqual(result["entries"][0]["keptBecause"], "Published closed list: nationalities")

    def test_phase_two_compounds_capitals_and_extended_rank(self):
        config = configuration(target=4, generalMaxRank=10000)
        config["quotas"].update({"compounds": 1, "capitalised": 1, "without-portuguese": 1})
        rows = [row("real house"), row("Paris"), row("market"), row("walk", "verb", translations=[])]
        chosen = select_expansion(merge_rows(rows), {**self.ranks, "market": 8000}, self.wordnet, set(), config)
        self.assertEqual(set(self.strata(chosen).values()), {"compounds", "capitalised", "general", "without-portuguese"})

    def test_phase_one_uses_only_approved_signals(self):
        self.assertNotIn("octanove", json.dumps(self.pick(self.rows())).lower())
        self.assertEqual(set(SIGNAL_SOURCES), {"wiktionary-kaikki", "google-books-top-wordlists", "oewn-2025"})
        for source in SIGNAL_SOURCES:
            self.assertEqual(REGISTER.sources[source]["status"], "approved")

    def test_the_inventory_reads_a_dump_once_and_round_trips(self):
        with tempfile.TemporaryDirectory() as folder:
            records = [
                english("hostess", "noun", [sense("A woman who serves on a plane.")], translations=[pt("aeromoça"), {"lang_code": "fr", "word": "hôtesse"}]),
                portuguese("aeromoça", "noun", [sense("air hostess", "Brazil")]), months(),
            ]
            path = write_jsonl(Path(folder), records)
            rows = read_inventory(path, {("May", "noun"): "month"}, Path(folder) / "inventory.jsonl.gz")
            by_word = {item.lemma: item for item in rows}
            # What the Brazilian rule leaves out of a build does not count as a translation here.
            self.assertEqual((by_word["hostess"].translations, by_word["hostess"].languages), ([], 2))
            self.assertEqual(by_word["May"].senses, 1)
            path.unlink()
            path.write_text("not read again", encoding="utf-8")
            self.assertEqual(read_inventory(path, {("May", "noun"): "month"}, Path(folder) / "inventory.jsonl.gz", input_sha256=rows_key(records)), rows)


def rows_key(records: list[dict]) -> str:
    with tempfile.TemporaryDirectory() as folder:
        return sha256_file(write_jsonl(Path(folder), records))


class GateTests(unittest.TestCase):
    """check-dictionary on a small 0.1.0 -> 0.2.0 expansion, then with one defect at a time."""

    OLD = [
        english("give", "verb", [sense("To hand over.")], translations=[pt("dar")], sounds=[{"ipa": "/ɡɪv/"}], derived=[{"word": "give up"}]),
        english("hostess", "noun", [sense("A woman who serves on a plane.")], translations=[pt("hospedeira"), pt("aeromoça")]),
    ]
    NEW = [
        english("give up", "verb", [sense("To stop trying.")], translations=[pt("desistir")], categories=["English phrasal verbs"]),
        english("isn't", "verb", [sense("Contraction of is + not (negative auxiliary).", "abbreviation", "alt-of", "contraction", alt_of=[{"word": "is"}])]),
        english("be", "verb", [sense("To exist.")], translations=[pt("ser")]), months(),
        portuguese("aeromoça", "noun", [sense("air hostess", "Brazil")]),
    ]

    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        # 0.1.0 was built before the Brazilian rule existed: without the Portuguese record the translation is published.
        old = build_dictionary(write_jsonl(self.root, self.OLD), "0.1.0", REGISTER)
        write_build(self.root / "old", old)
        self.selection = {"inputs": [{"source": source} for source in SIGNAL_SOURCES], "entries": [
            {"lemma": "give", "partOfSpeech": "verb", "stratum": "published"}, {"lemma": "hostess", "partOfSpeech": "noun", "stratum": "published"},
            {"lemma": "give up", "partOfSpeech": "verb", "stratum": "phrasal-verbs"}, {"lemma": "be", "partOfSpeech": "verb", "stratum": "general"},
            {"lemma": "May", "partOfSpeech": "noun", "stratum": "months", "category": "month"},
            {"lemma": "isn't", "partOfSpeech": "verb", "stratum": "contractions", "category": "contraction", "expansions": ["is not"], "links": [["be", "verb"]]},
        ]}
        path = write_jsonl(self.root, self.OLD + self.NEW)
        for name in ("new", "twin"):
            result = build_dictionary(path, "0.2.0", REGISTER, json.loads(old.files["ids.json"]), {(item["lemma"], item["partOfSpeech"]) for item in self.selection["entries"]},
                                      categories={("May", "noun"): "month", ("isn't", "verb"): "contraction"},
                                      links={("isn't", "verb"): [("be", "verb")]}, selection_sources=list(SIGNAL_SOURCES))
            self.assertEqual(result.problems, [])
            write_build(self.root / name, result)

    def gates(self):
        report = gate_report(self.root / "new", self.root / "old", self.selection, REGISTER, self.root / "twin")
        return {gate["id"]: gate for gate in report["gates"]}, report

    def edit(self, change, entry_id):
        (path,) = (self.root / "new").glob("content/dictionary/en-pt/*/entries/*.json")
        data = json.loads(path.read_text(encoding="utf-8"))
        change(next(entry for entry in data["entries"] if entry["id"] == entry_id))
        path.write_text(json.dumps(data, ensure_ascii=False), encoding="utf-8")

    def failing(self):
        # An edited file also fails its checksum and the comparison with the twin; the defect's own gate is what counts.
        return {key for key, gate in self.gates()[0].items() if gate["failures"]} - {"contracts", "determinism"}

    def test_a_sound_expansion_passes_and_every_change_to_an_old_entry_is_justified(self):
        gates, report = self.gates()
        self.assertEqual({key: gate["failures"] for key, gate in gates.items() if gate["failures"]}, {})
        self.assertTrue(report["passed"])
        changes = {(item["entry"], item["field"]): item for item in report["changes"]}
        removed = changes["en:hostess:noun", "translations"]
        self.assertEqual((removed["removed"], removed["added"]), (["aeromoça [unmarked]"], []))
        self.assertIn("brazilian-only-word", removed["reason"])
        self.assertIn("phrasal_verb", changes["en:give:verb", "related"]["added"][0])
        self.assertNotIn("en:give:verb", {entry for entry, field in changes if field != "related"})

    def test_each_defect_is_caught_by_its_gate(self):
        def definition(text):
            return lambda entry: entry["senses"][0].update(definition=text)

        def translation(text):
            return lambda entry: entry["senses"][0]["translations"].append({**entry["senses"][0]["translations"][0], "text": text})

        cases = [
            ("usable-senses", "en:be:verb", definition("See exist.")),
            ("inflected-forms", "en:be:verb", definition("plural of bee")),
            ("translations", "en:be:verb", translation("Ser")),
            ("translations", "en:be:verb", translation("ser/estar")),
            ("labels", "en:be:verb", lambda entry: entry["senses"][0].update(labels=["zzz"])),
            ("provenance", "en:be:verb", lambda entry: entry.update(provenance=[])),
            ("ids", "en:give:verb", lambda entry: entry["senses"][0].update(id="s9")),
            ("changes", "en:give:verb", lambda entry: entry["senses"][0].update(translations=[])),
            ("changes", "en:give:verb", lambda entry: entry.update(pronunciations=[])),
            ("closed-lists", "en:may:noun", lambda entry: entry["senses"][0].update(labels=[])),
            ("closed-lists", "en:isn-t:verb", definition("A contraction.")),
            ("selection", "en:be:verb", lambda entry: entry.update(lemma="bee")),
        ]
        (path,) = (self.root / "new").glob("content/dictionary/en-pt/*/entries/*.json")
        original = path.read_bytes()
        for gate, entry_id, change in cases:
            with self.subTest(gate=gate, entry=entry_id):
                self.edit(change, entry_id)
                self.assertIn(gate, self.failing())
                path.write_bytes(original)

    def test_public_octanove_layer_passes_and_internal_sources_stay_blocked(self):
        from vocabulary_data.dictionary_cefr import OCTANOVE, CefrRow
        cefr = ([(OCTANOVE, REGISTER.sources[OCTANOVE.id])], [CefrRow("give up", "verb", "C2", OCTANOVE.id, "fixture")])
        self.selection["inputs"].append({"source": OCTANOVE.id})
        self.selection["entries"][2]["stratum"] = "advanced"
        path = write_jsonl(self.root, self.OLD + self.NEW)
        for name in ("public", "repeat"):
            result = build_dictionary(path, "0.2.0", REGISTER, json.loads((self.root / "old/ids.json").read_bytes()),
                                      {(item["lemma"], item["partOfSpeech"]) for item in self.selection["entries"]},
                                      categories={("May", "noun"): "month", ("isn't", "verb"): "contraction"},
                                      links={("isn't", "verb"): [("be", "verb")]}, cefr=cefr)
            write_build(self.root / name, result)
        def report():
            return gate_report(self.root / "public", self.root / "old", self.selection, REGISTER, self.root / "repeat")
        check = report()
        self.assertTrue(check["passed"], [gate for gate in check["gates"] if gate["failures"]])
        self.selection["inputs"].append({"source": "cefr-j-1.6"})
        self.assertFalse(report()["passed"])

    def test_checks_a_published_baseline_without_a_private_report(self):
        (self.root / "old" / "build-report.json").unlink()
        self.assertFalse(self.failing())

    def test_advanced_selection_requires_levels_and_the_target_size(self):
        self.selection["entries"][2]["stratum"] = "advanced"
        self.selection["inputs"].append({"source": "octanove-c1c2-1.0"})
        self.assertTrue({"sources", "selection"} <= self.failing())
        self.selection["entries"][2]["stratum"] = "general"
        self.selection["target"] = 10000
        self.assertIn("selection", self.failing())

    def test_a_selection_made_with_an_internal_source_fails(self):
        self.selection["inputs"].append({"source": "cefr-j-1.6"})
        self.assertIn("sources", self.failing())

    def test_a_build_that_differs_from_its_twin_fails(self):
        self.edit(lambda entry: entry["senses"][0].update(definition="To be."), "en:be:verb")
        gates, report = self.gates()
        self.assertTrue(gates["determinism"]["failures"])
        self.assertFalse(report["passed"])
        self.assertIn("FAIL", gates_markdown(report))


class ReviewSampleTests(unittest.TestCase):
    def entry(self, number, **values):
        sample = {"id": f"en:w{number}:noun", "lemma": f"w{number}", "partOfSpeech": "noun", "kind": "word", "variants": [], "pronunciations": [], "unassignedTranslations": [],
                  "senses": [{"id": "s1", "definition": "x", "labels": [], "region": None, "translations": []}]}
        return {**sample, **values}

    def test_phase_two_reviews_new_selection_strata(self):
        from vocabulary_data.dictionary_review import PHASE_TWO_GROUPS
        self.assertEqual(sum(PHASE_TWO_GROUPS.values()), 150)
        groups = {"advanced": 1, "compounds": 1, "capitalised": 1}
        entries = [self.entry(i) for i in range(4)]
        strata = {(f"w{i}", "noun"): name for i, name in enumerate(groups)}
        sample = review_sample(entries, set(), strata, groups)
        self.assertEqual([rows[0]["lemma"] for rows in sample.values()], ["w0", "w1", "w2"])

    def test_paired_review_reserves_both_samples_or_neither(self):
        self.assertEqual(sum(REMAINDER_GROUPS.values()), 150)
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            entries = [self.entry(i) for i in range(13)]
            def draw(salt, n):
                return freeze_pair(root, "1.0.0", salt, entries, {"en:w0:noun"}, {}, {"general": n})
            with self.assertRaises(ValueError):
                draw("short", 7)
            self.assertFalse(list(root.iterdir()))
            a, b = draw("pair", 6)
            self.assertEqual([len(s["general"]) for s in (a, b)], [6, 6])
            self.assertEqual({e["id"] for s in (a, b) for e in s["general"]}, {e["id"] for e in entries[1:]})
            with self.assertRaises(ValueError):
                draw("next", 1)

    def test_freeze_prevents_resampling_and_overwriting(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            entries = [self.entry(i) for i in range(10)]
            def draw(salt):
                return {e["id"] for e in freeze_review(root, "1.0.0", salt, entries, set(), {}, {"general": 5})["general"]}
            first = draw("first")
            with self.assertRaisesRegex(ValueError, "already frozen"):
                draw("first")
            self.assertFalse(first & draw("second"))
            with self.assertRaises(ValueError):
                draw("third")
            self.assertFalse((root / "third.json").exists())

    def test_only_new_entries_once_each_by_risk_and_whatever_the_order(self):
        entries = [self.entry(number) for number in range(40)] + [self.entry(number, kind="phrasal_verb") for number in range(40, 80)]
        old = {"en:w0:noun", "en:w50:noun"}
        sample = review_sample(entries, old, {}, {"phrasal-verbs": 10, "general": 12})
        self.assertEqual([(group, len(items)) for group, items in sample.items()], [("phrasal-verbs", 10), ("general", 12)])
        chosen = [item["id"] for items in sample.values() for item in items]
        self.assertEqual(len(chosen), len(set(chosen)))
        self.assertFalse(old & set(chosen))
        self.assertTrue(all(item["kind"] == "phrasal_verb" for item in sample["phrasal-verbs"]))
        self.assertEqual(sample, review_sample(list(reversed(entries)), old, {}, {"phrasal-verbs": 10, "general": 12}))

    def test_each_review_draws_its_own_sample_and_can_leave_out_an_earlier_one(self):
        entries = [self.entry(number) for number in range(200)]
        first = {item["id"] for item in review_sample(entries, set(), {}, {"general": 20})["general"]}
        other = {item["id"] for item in review_sample(entries, set(), {}, {"general": 20}, "another-review")["general"]}
        self.assertNotEqual(first, other)
        self.assertFalse(first & {item["id"] for item in review_sample(entries, first, {}, {"general": 20}, "another-review")["general"]})

    def test_the_default_sample_is_150_and_a_short_group_is_an_error(self):
        self.assertEqual(sum(REVIEW_GROUPS.values()), 150)
        with self.assertRaisesRegex(ValueError, "contractions"):
            review_sample([self.entry(1)], set(), {}, {"contractions": 1})


class CommandTests(unittest.TestCase):
    def test_build_reads_categories_links_and_sources_from_the_selection_file(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            data = write_jsonl(root, WORDS)
            selection = root / "selection.json"
            selection.write_text(json.dumps({"format": "linguas-de-gato-dictionary-selection", "inputs": [{"source": SOURCE}], "entries": [{"lemma": "May", "partOfSpeech": "noun", "category": "month"}]}), encoding="utf-8")
            out = root / "out"
            self.assertEqual(main(["build-dictionary", "--input", str(data), "--version", "0.2.0", "--out", str(out), "--select", str(selection), "--development"]), 0)
            manifest = json.loads((out / "content/dictionary/manifest.json").read_text(encoding="utf-8"))
            self.assertEqual((manifest["release"], manifest["counts"]["entries"]), (False, 1))


class CommittedSelectionTests(unittest.TestCase):
    def test_the_published_selection_holds_no_cefr_and_names_only_approved_sources(self):
        path = TOOL_ROOT / "content" / "dictionary-selection.json"
        text = path.read_text(encoding="utf-8")
        self.assertNotRegex(text.lower(), r"cefr|octanove")
        document = json.loads(text)
        self.assertEqual({item["source"] for item in document["inputs"]}, set(SIGNAL_SOURCES))
        for item in document["entries"]:
            self.assertFalse({"strata", "level"} & set(item))


if __name__ == "__main__":
    unittest.main()
