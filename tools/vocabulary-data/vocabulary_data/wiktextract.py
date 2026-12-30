"""Reading English Wiktionary records extracted by Wiktextract (Kaikki JSONL).

The English edition has no formal JSON Schema; the record shape is the
TypedDicts in wiktextract's src/wiktextract/extractor/en/type_utils.py
(WordData, SenseData, TranslationData, FormData, SoundData, ExampleData,
LinkageData), read at commit 0be4f728f76d2edec4c9d643092215f487c38298. Only the
fields listed in docs/DICTIONARY.md ("Wiktextract records") are read; unknown
fields are ignored.

What this module decides (and reports, never drops silently):
- which records are English entries we can publish (part of speech, senses);
- which senses have a usable definition;
- the Portuguese variety of each translation: `pt-PT` only when a tag says
  Portugal (or European orthography), `unmarked` when no variety is named;
  Brazilian and other varieties are excluded and listed in the build report, and
  so is an unmarked translation that the dump's own Portuguese entries give as
  used in Brazil alone (PortugueseEvidence);
- which translations can be tied to one sense: only when the record has one
  sense, or when the translation table's gloss is that sense's definition.
  Translation tables carry a free-text gloss, not a sense id, so everything
  else stays on the entry, grouped by that gloss;
- which alternative forms are spellings of the word (variants), and which
  senses only say the word is a spelling of another ("Commonwealth standard
  spelling of color."): those become a variant of that other entry;
- which examples are teaching examples: citations (a date, an author, a work)
  are not published.
"""

from __future__ import annotations

import gzip
import json
import re
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Iterator

from .dictionary_keys import gloss_key

SOURCE_ID = "wiktionary-kaikki"

# Wiktextract part of speech -> dictionary part of speech (docs/DICTIONARY.md §5.1).
PARTS_OF_SPEECH = {
    "noun": "noun", "verb": "verb", "adj": "adjective", "adv": "adverb", "prep": "preposition", "conj": "conjunction",
    "pron": "pronoun", "det": "determiner", "intj": "interjection", "phrase": "phrase", "prep_phrase": "phrase",
    "adv_phrase": "phrase", "proverb": "phrase", "num": "numeral", "article": "article", "particle": "particle",
    "prefix": "prefix", "suffix": "suffix", "abbrev": "abbreviation",
    # "ago", "apart", "aside", "notwithstanding": an adposition after its noun. The senses say "postpositional".
    "postp": "preposition",
}
EXPRESSION_POS = {"phrase", "prep_phrase", "adv_phrase", "proverb"}
PROPER_NOUN_POS = {"name"}

# Records the Dictionary reads only for lemmas the selection gives a category (stage 12). The contract has no "proper
# noun" or "contraction": a name is a `noun` whose senses carry the label "proper noun", and a contraction keeps the part
# of speech of its record, or is an `abbreviation` (the source's own tag) when the record is only "contraction".
Categories = dict[tuple[str, str], str]
NAME_CATEGORIES = frozenset({"month", "country", "language"})
CONTRACTION = "contraction"
PROPER_NOUN_LABEL = "proper noun"
_CATEGORY_POS = {"name": ("noun", NAME_CATEGORIES), "contraction": ("abbreviation", frozenset({CONTRACTION}))}
# A name is published only for what it was selected for: "Georgia" the country, not the American state or the given name.
_COUNTRY_CATEGORIES = ("en:Countries in ", "en:Constituent countries of ")
_CATEGORY_SENSE = {
    "month": re.compile(r"\bmonth\b.*\bGregorian calendars?\b"),
    "language": re.compile(r"\b(?:languages?|variety of)\b", re.IGNORECASE),
}
_NOT_THE_LANGUAGE = re.compile(r"\b(?:script|alphabet|abugida|writing system|written form|surname|given name|branch of|vulgar)\b", re.IGNORECASE)
_CATEGORY_GLOSS = {
    "month": re.compile(r"\bmonth\b"),
    "country": re.compile(r"\b(?:country|countries|state|microstate|republic|commonwealth|kingdom|nation|short form)\b", re.IGNORECASE),
    "language": re.compile(r"\b(?:language|variety|dialect|mandarin)\b", re.IGNORECASE),
}
_OTHER_GLOSS = {
    "month": re.compile(r"\babbreviation\b"),
    "country": re.compile(r"^island$|\b(?:river|lake|capital|province|canton|continent|region|given name|surname|historical|former|ancient|biblical|civilization"
                          r"|abbreviation|official name|state of the United States|U\.?S\.? state)\b", re.IGNORECASE),
    "language": re.compile(r"\b(?:alphabet|script|writing system|people|person)\b", re.IGNORECASE),
}
_OLD_NAME_TAGS = frozenset({"obsolete", "archaic", "historical", "dated", "rare", "nonstandard", "proscribed", "misspelling", "euphemistic", "humorous", "derogatory"})
_OLD_CONTRACTION_TAGS = frozenset({"obsolete", "archaic", "historical", "rare", "proscribed", "misspelling", "pronunciation-spelling"})
PHRASAL_VERB_CATEGORY = "English phrasal verbs"
IDIOM_CATEGORY = "English idioms"

# Portuguese varieties, by Wiktextract tag (its tags.py maps "PT" to Portugal, "BR",
# "Brasil" and "Brazilian Portuguese" to Brazil, "European ortography" to European,
# "Brazilian ortography" to Brazilian).
PORTUGAL_TAGS = {"Portugal", "European"}
PORTUGAL_REGION_TAGS = {"Madeira", "Azores"}
BRAZIL_TAGS = {"Brazil", "Brazilian"}
OTHER_VARIETY_TAGS = {
    "Africa", "African", "Angola", "Mozambique", "Cape-Verde", "Guinea-Bissau", "Sao-Tome-and-Principe",
    "São-Tomé-and-Príncipe", "East-Timor", "Timor-Leste", "Macau", "Macao", "Goa",
}
# Variety tags become the variety; region tags such as Madeira stay as labels.
_VARIETY_ONLY_TAGS = PORTUGAL_TAGS | BRAZIL_TAGS

# --- What the dump's Portuguese entries say about a word (stage 12) ---
# "Brazilian Portuguese standard spelling of académico": the word is the Brazilian counterpart of another.
# "pre-reform spelling (used until 1990) of ideia; may still occur as a sporadic misspelling"
_PRE_REFORM_SPELLING_OF = re.compile(r"^pre-reform spelling \(used until [^)]*\) of ([^;:()]+?)\s*(?:;|$)")
_BRAZILIAN_SPELLING_OF = re.compile(r"^Brazil(?:ian)?(?: Portuguese)? (?:standard )?(?:spelling|form) of \S")
# With one of these next to "Brazil", the label does not say "only in Brazil" (or may not: Wiktextract sorts its tags).
_HEDGES = frozenset({"especially", "chiefly", "mainly", "mostly", "primarily", "usually", "often", "also", "sometimes", "commonly", "originally"})
# Words every Portuguese sense of which the dump labels "Brazil", though they are ordinary words in Portugal too. Checked
# by hand against the list of every translation the rule leaves out; kept, still `unmarked`, and counted.
PORTUGUESE_USED_IN_PORTUGAL: dict[str, str] = {
    "Belize": "the name of the country in Portugal as well",
    "de segunda mão": "the usual expression in Portugal as well",
    "pernoite": "in use in Portugal as well (hotels, transport)",
}

REGIONS = {
    "UK": "UK", "British": "UK", "England": "UK", "US": "US", "American": "US", "Australia": "AU", "Australian": "AU",
    "Canada": "CA", "Canadian": "CA", "Ireland": "IE", "Irish": "IE", "New-Zealand": "NZ", "South-Africa": "ZA",
    "India": "IN", "Indian": "IN",
}
SOUND_REGIONS = {**REGIONS, "Received-Pronunciation": "UK", "General-American": "US", "General-Australian": "AU", "General-South-African": "ZA"}
# A transcription with one of these tags is not how the word is said today; "also" and the like say nothing to a reader.
_DROPPED_SOUND_TAGS = {"obsolete", "archaic", "nonstandard", "proscribed", "Early", "Modern"}
_EMPTY_SOUND_TAGS = {"also", "sometimes", "phoneme"}
_SOUND_FORM = re.compile(r"(?:strong|weak|stressed|unstressed|emphatic|reduced)\b")
REGISTERS = {"formal": "formal", "informal": "informal", "colloquial": "informal", "slang": "informal"}

_META_SENSE_TAGS = {"no-gloss", "form-of", "alt-of"}
# Bookkeeping tags of the source page, never about a meaning: not published as labels, and counted (stage 7).
# "alternative" is read first, on the source tags, to find a spelling scope (spelling_scope).
_BOOKKEEPING_SENSE_TAGS = frozenset({"alternative", "translation-hub", "empty-gloss", "morpheme"})
_META_FORM_TAGS = {"canonical", "table-tags", "inflection-template", "class", "romanization"}
_DROPPED_FORM_TAGS = {"obsolete", "archaic", "misspelling", "nonstandard", "dialectal"}
_USAGE_NOTE = re.compile(r"\s*\(see usage notes?\)$")
# An alternative spelling is published as a variant only when it is a standard one.
_DROPPED_VARIANT_TAGS = _DROPPED_FORM_TAGS | {"dated", "rare", "uncommon", "informal", "colloquial", "slang", "pronunciation-spelling", "eye-dialect"}
# Alternative forms that are other words, not other spellings: abbreviations ("connex."), pet forms ("doggo").
_NOT_A_SPELLING_TAGS = {"abbreviation", "initialism", "acronym", "clipping", "childish", "diminutive", "endearing", "Internet", "poetic", "humorous", "jocular", "euphemistic"}
# Wiktextract sometimes takes a heading or a note for a form ("usage notes", "§ Usage notes").
_EDITORIAL_VARIANT = re.compile(r"§|\busage notes?\b|^see\b|\bsee (?:also|above|below)\b", re.IGNORECASE)
# Characters no spelling of an English word has (a slash or a semicolon joins two forms; brackets add a note).
_VARIANT_FORBIDDEN_CHARS = re.compile(r"[()\[\]{}/;:!?…§0-9\u2026]")
# Place tags that name more than one region code, or none: kept as labels, never turned into one region.
PLACE_LABELS = {
    "Commonwealth", "Hong-Kong", "Philippines", "Malaysia", "Singapore", "South-Asia", "Caribbean", "Scotland", "Wales",
    "Northern-Ireland", "North-America", "Oxford-British", "Non-Oxford-British",
}

# "Commonwealth and Ireland standard spelling of color." The definition is only a pointer to another entry.
_SPELLING_OF = re.compile(
    r"^(?:(?P<where>[^.;:()]*?)\s+)?(?P<kind>standard|alternative|alternate|variant|obsolete|archaic|dated|rare|nonstandard|non-standard|eye[- ]dialect|pronunciation)\s+spelling of\s+(?P<target>[^.;:(),]+?)\s*\.?$|"
    r"^(?P<bare>spelling) of\s+(?P<target2>[^.;:(),]+?)\s*\.?$|"
    # A place alone, with no kind: "Non-Oxford British spelling of digitalize.", "US spelling of practise."
    r"^(?P<where3>(?:(?:Non-)?Oxford\s+)?(?:British|UK|US|American|Canadian|Australian|Commonwealth|Irish|New Zealand)(?:\s+English)?)"
    r"\s+spelling of\s+(?P<target3>[^.;:(),]+?)\s*\.?$",
    re.IGNORECASE,
)
# A spelling pointer qualified like this is not a standard spelling: it is reported, not turned into a variant.
_NON_STANDARD_SPELLING = re.compile(r"\b(?:obsolete|archaic|dated|rare|nonstandard|non-standard|informal|eye[- ]dialect|pronunciation|mis)", re.IGNORECASE)
# Spelling differences between English varieties; two words equal after these rewrites are spelling twins.
_SPELLING_REWRITES = (("our", "or"), ("ise", "ize"), ("isa", "iza"), ("yse", "yze"), ("ysi", "yzi"), ("tre", "ter"), ("ae", "e"), ("oe", "e"),
                      ("ll", "l"), ("ogue", "og"), ("ence", "ense"), ("mme", "m"), ("-", ""), (" ", ""))


def spelling_twins(a: str, b: str) -> bool:
    """Whether two words differ only by the usual UK/US spelling changes (summarise/summarize, colour/color)."""
    def canonical(word: str) -> str:
        word = word.casefold()
        for old, new in _SPELLING_REWRITES:
            word = word.replace(old, new)
        return word

    return a.casefold() != b.casefold() and canonical(a) == canonical(b)


_SPELLING_PLACE_SPLIT = re.compile(r",\s*(?:and\s+)?|\s+and\s+|\s+or\s+")

# Examples that are citations: a date, then an author or a work ("1853, Thomas De Quincey, …").
_MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December"
_CITATION_HEAD = re.compile(
    r"^(?:quoted in\s+)?(?:(?:c\.|ca\.|circa|a\.?)\s?)?"
    r"(?:\d{3,4}(?:\s?[-–]\s?\d{2,4})?s?|\d{1,2}(?:st|nd|rd|th)\s?(?:[cC]\.?|century)|(?:early|mid|late)[- ]\d{1,2}(?:st|nd|rd|th)\s?(?:[cC]\.?|century))"
    rf"(?:\s+(?:rev\.\s*\d{{4}}|\[\d{{4}}\]|(?:{_MONTHS})|\d{{1,2}}))*"
    r"\s*(?:,|\s[-\u2013\u2014])?\s+(?=[A-Z0-9\u201c\"'(\[\u2018])"
)
# A full date (year, month and day in any order) at the start: "February 22, 1685,", "13 March 1962,", "2012 August 2,".
_FULL_DATE_HEAD = re.compile(
    rf"^(?:(?:{_MONTHS})\s+\d{{1,2}},?\s+\d{{3,4}}|\d{{1,2}}\s+(?:{_MONTHS})\s+\d{{3,4}}|\d{{3,4}}\s+(?:{_MONTHS})\s+\d{{1,2}}),\s*"
)
# "Lord Baden-Powell of Gilwell (1920), Aids To Scoutmastership, page 6: …": an author, a year in brackets, a work and a page.
_AUTHOR_YEAR_PAGE = re.compile(r"^[A-Z][^.!?\n]{0,80}\((?:c\.\s*)?\d{4}\),[^\n]{0,160}?\b(?:page|p\.|pp\.|chapter|ch\.)\s*[0-9ivxlc]", re.IGNORECASE)
# A first line that is only a reference, followed by the quoted text on the next line:
# "Judges 5:7, KJV.", "A. Woodley, Trio: 3 short stories", ", Book II, Chapter III".
_REFERENCE_LINE = re.compile(
    r"^(?:(?:[1-3]\s)?[A-Z][a-z]+\s+\d+:\d+(?:[-\u2013]\d+)?,?\s*(?:KJV|NIV|ESV|NRSV|RSV|ASV|NKJV|WEB|Douay-Rheims)\b"
    r"|(?:[A-Z]\.\s?)+[A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s"
    r"|,\s)"
)
_YEAR = re.compile(r"\b(?:1[0-9]{3}|20[0-9]{2})\b")
_WEB_ADDRESS = re.compile(r"\bhttps?://|\bwww\.", re.IGNORECASE)
_META_EXAMPLE = re.compile(r"^(?:near-)?(?:synonyms?|antonyms?|see also|hypernyms?|hyponyms?|coordinate terms?|meronyms?|holonyms?)\s*:", re.IGNORECASE)
_FORBIDDEN_TRANSLATION_CHARS = re.compile(r"[()\[\]/;…]")
# "pescar (com linha)": the text, then one bracketed qualifier the editor added. The qualifier becomes a label.
_TRAILING_QUALIFIER = re.compile(r"^(?P<text>[^()\[\]/;…]+?)\s+\((?P<qualifier>[^()\[\]/;…]+)\)$")
# "péni (P)", "pêni (B)": a variety written into the text. Never read as a variety: excluded and listed for review.
_INLINE_VARIETY = re.compile(r"\s*\((?P<marker>P|B|PT|BR|pt|br|Port\.?|Bras\.?|Portugal|Brasil|Brazil|europeu|brasileiro)\)")
_PORTUGAL_MARKERS = frozenset({"P", "PT", "pt", "Port", "Port.", "Portugal", "europeu"})
# A subject pronoun or a definite article the editor marks optional at the start (stage 8): "(eu) adoro-te", "(o) teu".
# Portuguese omits both there, so the text without it is the editor's own translation. Any other leading bracket may
# be a qualifier ("(macOS) proteção de ecrã", "(de um rio) nascente") and stays `optional-words`.
_OPTIONAL_PRONOUN_OR_ARTICLE = re.compile(r"^\((?:eu|tu|ele|ela|nós|vós|eles|elas|você|vocês|o|a|os|as)\)\s+(?P<rest>\S.*)$")
# An optional ending (stage 8): "saudade(s)" (number), "indignado(a)", "piloto(a)" (gender). The form without it is the
# citation form the editor wrote; nothing is added.
_OPTIONAL_ENDING = re.compile(r"(?<=\w)\((?:s|es|a|as)\)(?=\s|$)")
# AO90, Base IX 3: a stressed e or o before m or n takes an acute in Portugal and a circumflex in Brazil ("académico",
# "acadêmico"). Alone it is only a hint: "estômago", "fêmea" and "cônjuge" have the circumflex in Portugal too.
BRAZILIAN_ACCENT = re.compile(r"[êô](?=[mn][aeiouáéíóúâêô])")
_EUROPEAN_ACCENT = {"ê": "é", "ô": "ó"}
# Wiktextract marks what it failed to parse with tags such as "error-unknown-tag": never a label.
_ERROR_TAG = "error-"
_IPA = re.compile(r"^/.+/$|^\[.+\]$")
_SEE_ALSO = re.compile(r"\s+—\s+see also\b.*$")
# Notes between Wiktionary's editors: "(to be merged into the translations table above…)", "[existing translations are to be checked…]".
_WIKI_MARKUP = re.compile(r"'{2,}|\[\[(?:[^\]|]*\|)?|\]\]")
_EDITORS_NOTE = re.compile(r"\s*(?:\(to be merged[^)]*\)|\[existing translations[^\]]*\])")
_POWER = re.compile(r"10([⁰¹²³⁴⁵⁶⁷⁸⁹]+)")
_PLAIN_DIGITS = str.maketrans("⁰¹²³⁴⁵⁶⁷⁸⁹", "0123456789")

MAX_LABEL_CHARS = 40
MAX_LABELS = 12
MAX_SOUNDS = 24
MAX_TEXT = 120
MAX_DEFINITION = 600
MAX_EXAMPLE = 400
MAX_EXAMPLES = 8
MAX_RELATED_WORDS = 30
MAX_GLOSS = 300
MAX_SPELLING_NOTE = 200


class DictionaryInputError(ValueError):
    """The input file cannot be read as Wiktextract JSONL; the message gives the line."""


@dataclass
class Translation:
    text: str
    variety: str
    labels: list[str]
    gloss: str | None
    tags: list[str]
    ref: str | None = None  # the page that shows it, when it is not the entry's own (dictionary_corrections.py)


@dataclass
class SenseDraft:
    definition: str
    labels: list[str]
    register: str | None
    region: str | None
    examples: list[str]
    synonyms: list[str]
    antonyms: list[str]
    translations: list[Translation] = field(default_factory=list)
    # The sense's Wiktextract tags as read, before labels are made: the record-level spelling scope is found on them.
    source_tags: tuple[str, ...] = ()


Variant = tuple[str, "str | None", list[str]]
"""(spelling, region code or None, place labels such as Commonwealth)."""


@dataclass(frozen=True)
class SpellingOf:
    """A sense that only says the word is a spelling of `target` (same part of speech)."""

    target: str
    region: str | None
    labels: tuple[str, ...]
    standard: bool
    definition: str


@dataclass
class RecordDraft:
    """One Wiktextract record (one etymology of a word in one part of speech)."""

    word: str
    raw_pos: str
    part_of_speech: str
    order: tuple[int, str]
    categories: set[str]
    forms: list[tuple[str, list[str]]]
    variants: list[Variant]
    sounds: list[tuple[str, str | None]]  # every one; merge_records keeps MAX_SOUNDS and lists the rest
    senses: list[SenseDraft]
    unassigned: list[Translation]
    derived: list[str]
    spelling_of: list[SpellingOf] = field(default_factory=list)
    # The Wiktionary page the record was read from: the word, except for titles MediaWiki cannot hold ("CS:GO").
    page: str = ""
    # The spelling scope taken off the senses (stage 8): sorted labels, and the headword line's own note.
    spelling: "Spelling | None" = None
    languages: frozenset[str] = frozenset()  # the languages the record is translated into
    sound_labels: dict[tuple[str, str | None], list[str]] = field(default_factory=dict)  # only for transcriptions that have some


@dataclass(frozen=True)
class Spelling:
    """Where the lemma's spelling is used, as the headword line says it: "center" (US, Canada, alternative)."""

    labels: tuple[str, ...]
    note: str | None


@dataclass
class EntryDraft:
    """Every record of one lemma in one part of speech, merged: what the build turns into an entry."""

    lemma: str
    part_of_speech: str
    kind: str
    forms: list[tuple[str, list[str]]]
    variants: list[Variant]
    pronunciations: list[tuple[str, str | None]]
    senses: list[SenseDraft]
    unassigned: list[tuple[str | None, list[Translation]]]
    derived: list[str]
    spelling: Spelling | None = None
    page: str = ""
    breadth: int = 0  # how many languages translate it: orders search results (docs/DICTIONARY.md §20)
    sound_labels: dict[tuple[str, str | None], list[str]] = field(default_factory=dict)


def dictionary_pos(raw_pos: str) -> str | None:
    """The Dictionary's part of speech for a Wiktextract one; None when the Dictionary has none (names, symbols)."""
    return PARTS_OF_SPEECH.get(raw_pos)


@dataclass
class ExtractionReport:
    """Every exclusion names the term, the Dictionary part of speech (null when the Dictionary has none) and the
    Wiktextract one, so it can be joined to the selection (lemma + part of speech) and to the source record."""

    counts: Counter = field(default_factory=Counter)
    other_languages: Counter = field(default_factory=Counter)
    entries: list[dict[str, Any]] = field(default_factory=list)
    senses: list[dict[str, Any]] = field(default_factory=list)
    translations: list[dict[str, Any]] = field(default_factory=list)
    variants: list[dict[str, Any]] = field(default_factory=list)
    examples: list[dict[str, Any]] = field(default_factory=list)
    pronunciations: list[dict[str, Any]] = field(default_factory=list)
    spellings: list[dict[str, Any]] = field(default_factory=list)
    spelling_scopes: list[dict[str, Any]] = field(default_factory=list)
    corrections: list[dict[str, Any]] = field(default_factory=list)
    _seen_variants: set[tuple[str, str, str, str]] = field(default_factory=set)

    @staticmethod
    def _where(word: str, raw_pos: str) -> dict[str, Any]:
        return {"term": word, "partOfSpeech": dictionary_pos(raw_pos) or (raw_pos if raw_pos in PARTS_OF_SPEECH.values() else None), "sourcePartOfSpeech": raw_pos}

    def exclude_entry(self, word: str, raw_pos: str, reason: str, **details: Any) -> None:
        self.counts[f"entries excluded: {reason}"] += 1
        self.entries.append({**self._where(word, raw_pos), "reason": reason, **details, "source": SOURCE_ID, "ref": word})

    def exclude_sense(self, word: str, raw_pos: str, definition: str | None, reason: str) -> None:
        self.counts[f"senses excluded: {reason}"] += 1
        self.senses.append({**self._where(word, raw_pos), "definition": definition, "reason": reason, "source": SOURCE_ID, "ref": word})

    def exclude_translation(self, word: str, raw_pos: str, text: str | None, reason: str, tags: list[str], gloss: str | None, **details: Any) -> None:
        self.counts[f"translations excluded: {reason}"] += 1
        self.translations.append(
            {**self._where(word, raw_pos), "translation": text, "reason": reason, "tags": tags, "gloss": gloss, **details, "source": SOURCE_ID, "ref": word}
        )

    def exclude_pronunciation(self, word: str, raw_pos: str, ipa: str, region: str | None, reason: str) -> None:
        self.counts[f"pronunciations excluded: {reason}"] += 1
        self.pronunciations.append({**self._where(word, raw_pos), "ipa": ipa, "region": region, "reason": reason, "source": SOURCE_ID, "ref": word})

    def exclude_variant(self, word: str, raw_pos: str, text: str, reason: str, tags: list[str]) -> None:
        """Once per word, part of speech, variant and reason (a word's records repeat their forms)."""
        key = (word, raw_pos, text, reason)
        if key in self._seen_variants:
            return
        self._seen_variants.add(key)
        self.counts[f"variants excluded: {reason}"] += 1
        self.variants.append({**self._where(word, raw_pos), "variant": text, "reason": reason, "tags": tags, "source": SOURCE_ID, "ref": word})

    def exclude_example(self, word: str, raw_pos: str, definition: str, text: str, reason: str, reference: str | None) -> None:
        self.counts[f"examples excluded: {reason}"] += 1
        self.examples.append({
            **self._where(word, raw_pos), "definition": definition[:200], "example": text if len(text) <= 300 else text[:300] + "…",
            "reason": reason, "reference": reference, "source": SOURCE_ID, "ref": word,
        })


# --- Reading -------------------------------------------------------------------------------------------


_WORD_VALUE = re.compile(r'"word": ?"((?:[^"\\]|\\.)*)"')


def _word_values(line: str) -> list[str]:
    """Every `"word": "…"` value on a raw JSON line (the record's own and those of nested items)."""
    return [json.loads(f'"{value}"') if "\\" in value else value for value in _WORD_VALUE.findall(line)]


class PortugueseEvidence:
    """Which Portuguese words the dump's own Portuguese entries give as used in Brazil alone.

    Two kinds of evidence, and every sense must give one of them:
    - the sense is the "Brazilian Portuguese standard spelling of X": the dump names the other spelling. The entries in the
      translation's part of speech decide ("controle" is also a form of a verb), or all of them when there is none;
    - the sense is labelled Brazil, with no other place and no hedge ("chiefly"). Weaker, because a sense the dump does not
      list may be the one meant: every entry of the word, in any part of speech, must say so ("felina" is Brazilian slang
      as a noun, but also an ordinary adjective).
    A word with no entry is never judged: how a word looks is not evidence.
    """

    def __init__(self) -> None:
        self._brazilian: dict[tuple[str, str], tuple[str, str]] = {}  # (word, part of speech) -> (rule, evidence)
        self._other: set[tuple[str, str]] = set()
        self._parts: dict[str, set[str]] = {}
        self._spelled: dict[str, set[str | None]] = {}  # word -> today's spellings, None for a sense of its own

    def add(self, record: dict[str, Any]) -> None:
        word, pos = record["word"].strip(), record["pos"]
        for sense in record.get("senses") or []:
            if not isinstance(sense, dict):
                continue
            self._parts.setdefault(word, set()).add(pos)
            tags = set(_strings(sense.get("tags")))
            gloss = (_strings(sense.get("glosses")) or [""])[-1].strip()
            if not (sense.get("form_of") or "form-of" in tags):
                old = _PRE_REFORM_SPELLING_OF.match(gloss)
                self._spelled.setdefault(word, set()).add(old[1] if old else None)
            if _BRAZILIAN_SPELLING_OF.match(gloss):
                found = ("brazilian-only-spelling", gloss)
            elif (
                tags & BRAZIL_TAGS and "misspelling" not in tags and not sense.get("form_of") and "form-of" not in tags and not tags & (_HEDGES | PORTUGAL_TAGS | PORTUGAL_REGION_TAGS | OTHER_VARIETY_TAGS | {"Europe"})
                and not any("Portugal" in value or "Africa" in value for value in _strings(sense.get("raw_tags")))
            ):
                found = ("brazilian-only-word", f"{', '.join(sorted(tags))}: {gloss}"[:200])
            else:
                self._other.add((word, pos))
                continue
            # The smallest of several, so the evidence shown does not depend on the order of lines. A spelling ("Brazilian
            # Portuguese standard spelling of…") comes first: it is the stronger evidence.
            previous = self._brazilian.get((word, pos))
            self._brazilian[word, pos] = min(found, previous, key=lambda item: (item[0] != "brazilian-only-spelling", item[1])) if previous else found

    def current_spelling(self, text: str) -> str | None:
        """Today's spelling of `text`, when every sense of its pages says it is the pre-reform spelling of that one word."""
        spellings = self._spelled.get(text, {None}) - {text}
        return next(iter(spellings)) if len(spellings) == 1 else None

    def brazilian_only(self, text: str, raw_pos: str) -> tuple[str, str] | None:
        """(rule, evidence) when `text` is used in Brazil alone, or None."""
        parts = self._parts.get(text)
        if not parts:
            return None
        keys = [(text, raw_pos)] if raw_pos in parts else [(text, part) for part in sorted(parts)]
        if any(key in self._other for key in keys):
            return None
        found = self._brazilian.get(keys[0])
        if found and found[0] == "brazilian-only-word" and any((text, part) in self._other for part in parts):
            return None
        return found


# Wiktextract's names for local English: a spelling its page labels only so is how a dialect writes the word.
_DIALECT_TAGS = frozenset({"regional", "dialectal", "Scotland", "Northern-England", "Northern", "Geordie", "Northumbria", "Yorkshire", "Cockney", "West-Country", "Ulster", "Ireland",
                           "Southern-US", "African-American-Vernacular", "Multicultural-London-English", "Jamaica", "Singlish", "Manglish"})
_NOT_CURRENT_TAGS = _DROPPED_VARIANT_TAGS | _NOT_A_SPELLING_TAGS | _DIALECT_TAGS | {"historical", "proscribed", "nonce-word", "deliberate", "leet"}


class SpellingPages:
    """What the dump says about a spelling on the spelling's own page: "opposit", "Archaic form of opposite."

    The page of "opposite" lists "opposit" among its alternative forms with no label at all, so a build that reads only
    that list shows a reader, as a spelling of today, one that is centuries old."""

    def __init__(self) -> None:
        self._current: dict[tuple[str, str], bool] = {}

    def add(self, record: dict[str, Any]) -> None:
        word = record["word"].strip()
        for sense in record.get("senses") or []:
            if not isinstance(sense, dict) or not sense.get("alt_of"):
                continue
            tags = _strings(sense.get("tags"))
            pointer = spelling_of((_strings(sense.get("glosses")) or [""])[-1].strip(), tags, sense["alt_of"], word)
            current = pointer.standard if pointer is not None else not set(tags) & _NOT_CURRENT_TAGS
            for target in sense["alt_of"]:
                if isinstance(target, dict) and isinstance(target.get("word"), str):
                    key = (word, target["word"].strip())
                    self._current[key] = self._current.get(key, False) or current

    def problem(self, spelling: str, lemma: str) -> str | None:
        """Why `spelling` is not shown as a variant of `lemma`, or None. Its own page decides. With no page, only a change
        of hyphen, space or apostrophe ("heart-warming") or a UK or US spelling ("colourful") needs no more evidence."""
        current = self._current.get((spelling, lemma))
        if current is not None:
            return None if current else "non-standard-on-its-page"
        flat = lambda text: re.sub(r"[ '’.-]", "", text).casefold()  # noqa: E731
        return None if flat(spelling) == flat(lemma) or spelling_twins(spelling, lemma) else "no-evidence-of-use"


_PORTUGUESE_RECORD = re.compile(r'"lang_code": ?"pt"')


def read_records(
    path: Path, counts: Counter, words: set[str] | None = None, evidence: PortugueseEvidence | None = None, spellings: SpellingPages | None = None, corrections: Any = None,
) -> Iterator[dict[str, Any]]:
    """English word records, one per line, streamed (plain or .gz). Other lines are only counted.

    A line without the JSON string "en" cannot hold `"lang_code": "en"`, so it is
    counted without being parsed; that keeps a full dump (millions of lines in
    every language) affordable. Every other line is parsed and checked properly.

    With `words` (a selection), a line whose `"word"` values include none of them
    cannot be a selected record (a record's own word is one of its `"word"`
    values), so it is counted as not selected without being parsed. A line with
    no such value at all is parsed as usual.

    With `evidence`, the Portuguese records go to it on the way (they are counted as not English like the rest), and to
    `corrections`, which keeps those it quotes. With `spellings`, so do the English records that point to another word.
    """
    opener = gzip.open if path.suffix == ".gz" else open
    with opener(path, "rt", encoding="utf-8", newline="") as handle:
        for number, line in enumerate(handle, start=1):
            if not line.strip():
                continue
            counts["lines"] += 1
            if evidence is not None and _PORTUGUESE_RECORD.search(line):
                try:
                    record = json.loads(line)
                except json.JSONDecodeError as error:
                    raise DictionaryInputError(f"{path.name} line {number}: not valid JSON ({error.msg}).") from error
                # An English record lists translations with the same lang_code, so the record's own decides.
                if isinstance(record, dict) and record.get("lang_code") == "pt":
                    if isinstance(record.get("word"), str) and isinstance(record.get("pos"), str):
                        evidence.add(record)
                        if corrections is not None:
                            corrections.observe(record)
                    counts["records skipped: not English"] += 1
                    continue
            if '"en"' not in line:
                counts["records skipped: not English" if '"lang_code"' in line else "records skipped: not a word entry"] += 1
                continue
            selected = True
            if words is not None:
                values = _word_values(line)
                selected = not values or any(value.strip() in words for value in values)
                if not selected and (spellings is None or '"alt_of"' not in line):
                    counts["records skipped: not selected (not parsed)"] += 1
                    continue
            try:
                record = json.loads(line)
            except json.JSONDecodeError as error:
                raise DictionaryInputError(f"{path.name} line {number}: not valid JSON ({error.msg}).") from error
            if not isinstance(record, dict):
                raise DictionaryInputError(f"{path.name} line {number}: a record must be a JSON object.")
            if not all(isinstance(record.get(key), str) and record.get(key) for key in ("word", "pos", "lang_code")):
                counts["records skipped: not a word entry"] += 1
                continue
            if record["lang_code"] != "en":
                counts["records skipped: not English"] += 1
                continue
            if spellings is not None:
                spellings.add(record)
            if not selected:
                counts["records skipped: not selected (spelling page)"] += 1
                continue
            counts["English records"] += 1
            yield record


# --- Small helpers -------------------------------------------------------------------------------------


def _strings(value: Any) -> list[str]:
    return [item for item in value if isinstance(item, str)] if isinstance(value, list) else []


def _labels(values: list[str], drop: set[str] = frozenset(), counts: Counter | None = None) -> list[str]:
    """Labels in source order, once each. What is left out is counted in `counts` when given (the build report),
    so no label is dropped silently: Wiktextract error tags, labels over MAX_LABEL_CHARS, and those past MAX_LABELS."""
    labels: list[str] = []
    for value in values:
        value = value.strip()
        if not value or value in drop or value in labels:
            continue
        if value.startswith(_ERROR_TAG):
            if counts is not None:
                counts["labels not used: extraction error tag"] += 1
        elif len(value) > MAX_LABEL_CHARS:
            if counts is not None:
                counts["labels not used: too long"] += 1
        else:
            labels.append(value)
    if counts is not None and len(labels) > MAX_LABELS:
        counts["labels not used: limit"] += len(labels) - MAX_LABELS
    return labels[:MAX_LABELS]


def _sense_labels(values: list[str], report: ExtractionReport) -> list[str]:
    bookkeeping = sum(value.strip() in _BOOKKEEPING_SENSE_TAGS for value in values)
    if bookkeeping:
        report.counts["labels not used: source bookkeeping tag"] += bookkeeping
    return _labels(values, _META_SENSE_TAGS | _BOOKKEEPING_SENSE_TAGS, report.counts)


def _one_region(tags: list[str], table: dict[str, str]) -> str | None:
    regions = {table[tag] for tag in tags if tag in table}
    return regions.pop() if len(regions) == 1 else None


def _register(tags: list[str]) -> str | None:
    registers = {REGISTERS[tag] for tag in tags if tag in REGISTERS}
    return registers.pop() if len(registers) == 1 else None


# Thesaurus pages arrange their lists under headings and notes, and Wiktextract hands those over as words:
# "Sorted by number of Google hits", "Informal and slang terms", "Any of Thesaurus:copulate + \"with\"",
# "NB: All terms are usually pejorative", "See: Thesaurus:remote place", "See burial mound § Synonyms".
_LIST_NOTE = re.compile(
    r"^(?:sorted (?:by|alphabetically)\b|(?:formal|informal|informal and slang|slang) terms$|(?:nb|note)\s*:|see\s*:|see others\b|entries in\b|any (?:of|from)\b)",
    re.IGNORECASE,
)


def list_note(word: str) -> bool:
    """A heading or note of a thesaurus list, not a word: it never names a synonym or a derived term."""
    return "Thesaurus:" in word or "§" in word or word.startswith("See ") or _LIST_NOTE.match(word) is not None


def _words(items: Any, counts: Counter[str] | None = None) -> list[str]:
    words: list[str] = []
    for item in items if isinstance(items, list) else []:
        word = item.get("word") if isinstance(item, dict) else None
        if isinstance(word, str):
            word = word.strip()
            if word and list_note(word):
                if counts is not None:
                    counts["related words not used: list heading or note"] += 1
            elif word and len(word) <= MAX_TEXT and word not in words:
                words.append(word)
    return words[:MAX_RELATED_WORDS]


# A translation's free-text note that names its variety outright (stage 8). Exact wording only, from a scan of every
# Portuguese note in the pinned dump; any other note ("of a person", "obsolete spelling") is kept as a label.
NOTE_VARIETIES = {
    "European Portuguese spelling": "pt-PT",
    "European spelling": "pt-PT",
    "used in pt-pt only": "pt-PT",
    "Brazilian spelling": "brazilian",
    "in Brazilian Portuguese": "brazilian",
}


def translation_variety(tags: list[str], note: str | None = None) -> tuple[str | None, str | None]:
    """classify_variety, then a note that names the variety (NOTE_VARIETIES) when the tags name none. Tags win."""
    variety, reason = classify_variety(tags)
    named = NOTE_VARIETIES.get(note or "")
    if variety != "unmarked" or named is None:
        return variety, reason
    return ("pt-PT", None) if named == "pt-PT" else (None, "brazilian")


def classify_variety(tags: list[str]) -> tuple[str | None, str | None]:
    """(variety, None) for a publishable translation, (None, reason) for an excluded one.

    pt-PT needs an explicit tag; no variety tag at all means `unmarked`. A
    translation used in both Portugal and Brazil is pt-PT.
    """
    present = set(tags)
    if present & PORTUGAL_TAGS or present & PORTUGAL_REGION_TAGS:
        return "pt-PT", None
    if present & BRAZIL_TAGS:
        return None, "brazilian"
    if present & OTHER_VARIETY_TAGS:
        return None, "other-variety"
    return "unmarked", None


def _gloss(value: Any) -> str | None:
    """The translation table's gloss, without a trailing "— see also …" cross-reference, notes between editors or wiki markup."""
    if not isinstance(value, str) or not value.strip():
        return None
    gloss = _EDITORS_NOTE.sub("", _SEE_ALSO.sub("", value.strip().split("\n")[0])).strip()
    gloss = _WIKI_MARKUP.sub("", gloss)
    if gloss in ("", "Translations"):
        return None  # the title of the table, not a meaning
    return gloss if len(gloss) <= MAX_GLOSS else gloss[: MAX_GLOSS - 1].rsplit(" ", 1)[0] + "…"


# --- One record ----------------------------------------------------------------------------------------


def _portuguese_translations(record: dict[str, Any], pos: str, report: ExtractionReport) -> list[Translation]:
    """The record's Portuguese translations that may be published; the rest go to the report."""
    word = record["word"]
    kept: list[Translation] = []
    # The tables lose superscripts ("1054" is 10⁵⁴): they are put back for the powers the record's definitions show.
    powers = {f"10{found[1].translate(_PLAIN_DIGITS)}": found[0] for raw in record.get("senses") or [] if isinstance(raw, dict)
              for text in _strings(raw.get("glosses")) for found in _POWER.finditer(text)}
    # The plain texts each gloss group publishes (pt-PT or unmarked): an unmarked Brazilian spelling whose European
    # twin is in the same group is left out (`brazilian-spelling`, stage 8). The group keeps the word itself.
    published: dict[Any, set[str]] = {}
    for item in record.get("translations") or []:
        if isinstance(item, dict) and (item.get("lang_code") or item.get("code")) == "pt" and isinstance(item.get("word"), str):
            text = item["word"].strip()
            if text and not _FORBIDDEN_TRANSLATION_CHARS.search(text) and translation_variety(_strings(item.get("tags")), _note(item))[1] is None:
                published.setdefault(item.get("sense"), set()).add(text)
    for item in record.get("translations") or []:
        if not isinstance(item, dict):
            continue
        code = item.get("lang_code") or item.get("code")
        if code != "pt":
            report.other_languages[str(code)] += 1
            continue
        tags = _strings(item.get("tags"))
        gloss = _gloss(item.get("sense"))
        if gloss and powers:
            gloss = re.sub(r"\b10\d+\b", lambda found: powers.get(found[0], found[0]), gloss)
        text = item.get("word").strip() if isinstance(item.get("word"), str) else ""
        if not text:
            report.exclude_translation(word, pos, None, "no-text", tags, gloss)
            continue
        note = _note(item)
        variety, reason = translation_variety(tags, note)
        if note in NOTE_VARIETIES and classify_variety(tags)[0] == "unmarked":
            report.counts["translations: variety named by the source's note"] += 1
        if reason:
            report.exclude_translation(word, pos, text, reason, tags, gloss)
            continue
        # The editor's note ("of a person", "for rain") and free-text qualifiers (raw_tags) are context, kept as labels
        # (stage 8); a note that named the variety is not repeated, and a long one is counted.
        context = _strings(item.get("raw_tags"))
        if note and note not in NOTE_VARIETIES:
            if len(note) <= MAX_LABEL_CHARS:
                context.append(note)
            else:
                report.counts["translation notes not used: too long"] += 1
        if variety == "unmarked" and european_twin(text) in published.get(item.get("sense"), ()):
            report.exclude_translation(word, pos, text, "brazilian-spelling", tags, gloss)
            continue
        qualifier: list[str] = []
        if _FORBIDDEN_TRANSLATION_CHARS.search(text):
            original = text
            reason, text, qualifier = translation_format(text, variety)
            if reason:
                report.exclude_translation(word, pos, item["word"].strip(), reason, tags, gloss)
                continue
            report.counts[f"translations: {format_rule(original, qualifier)}"] += 1
        if text.startswith("-") and not word.startswith("-"):
            # "-íssimo" for "most", "-ar" for "to": how Portuguese builds a word, not a word. A suffix keeps its suffixes.
            report.exclude_translation(word, pos, text, "ending", tags, gloss)
            continue
        # Template code, or a gender mark the editor left in the text ("rede fna", "quintilião m nonilhão").
        if len(text) > MAX_TEXT or re.search(r"[{}|=]|\s(?:m|f|fna)(?=\s|$)", text):
            report.exclude_translation(word, pos, text, "format", tags, gloss)
            continue
        kept.append(Translation(text, variety, _labels(tags + context + qualifier, _VARIETY_ONLY_TAGS, report.counts), gloss, tags))
    return kept


def _note(item: dict[str, Any]) -> str | None:
    note = item.get("note")
    return note.strip() or None if isinstance(note, str) else None


def translation_format(text: str, variety: str | None = None) -> tuple[str | None, str, list[str]]:
    """A translation whose text has brackets, slashes or semicolons: (reason it is excluded, text, []) or, when it can be
    published without guessing, (None, text, labels).

    Published:
    - one trailing bracketed qualifier: "pescar (com linha)" is "pescar" labelled "com linha";
    - a variety marker that repeats what the source's tags already say: "lançamento do peso (pt)" tagged Portugal.

    - an optional ending (stage 8): "sentir saudade(s) de" is "sentir saudade de", "indignado(a)" is "indignado";
    - a leading optional subject pronoun or article (stage 8): "(eu) adoro-te" is "adoro-te", "(o) teu" is "teu".

    Excluded, each with its own reason so it can be reviewed, and never expanded or guessed:
    - `inline-variety-marker`: a variety written into the text and not in the tags ("péni (P)", "pêni (B)");
    - `alternatives-with-slash`: "pedir desculpas/perdão" is not split into two translations (the slash's scope is
      the editor's: "chegar em/a", "o/a/os/as mais");
    - `optional-words`: any other bracket of words ("(por exemplo) ex.", "(macOS) proteção de ecrã"): an optional word
      and a qualifier look the same;
    - `optional-letters`: other bracketed letters;
    - `format`: anything else (square brackets, semicolons, a pronunciation in brackets).
    """
    marker = _INLINE_VARIETY.search(text)
    if marker:
        agrees = variety == "pt-PT" and marker["marker"] in _PORTUGAL_MARKERS
        rest = (text[: marker.start()] + text[marker.end() :]).strip()
        if agrees and not _FORBIDDEN_TRANSLATION_CHARS.search(rest):
            return None, rest, []
        return "inline-variety-marker", text, []
    outside = re.sub(r"\([^()]*\)", "", text)
    if "/" in outside:
        return "alternatives-with-slash", text, []
    match = _TRAILING_QUALIFIER.match(text)
    if match:
        # A qualifier too long for a label is a note, not a label.
        qualifier = match["qualifier"].strip()
        return (None, match["text"].strip(), [qualifier]) if len(qualifier) <= MAX_LABEL_CHARS else ("format", text, [])
    if re.search(r"\w\([^()\s]{1,3}\)", text):
        base = _OPTIONAL_ENDING.sub("", text)
        if base != text and not _FORBIDDEN_TRANSLATION_CHARS.search(base):
            return None, re.sub(r"\s+", " ", base).strip(), []
        return "optional-letters", text, []
    optional = _OPTIONAL_PRONOUN_OR_ARTICLE.match(text)
    if optional and not _FORBIDDEN_TRANSLATION_CHARS.search(optional["rest"]):
        return None, optional["rest"].strip(), []
    if re.search(r"(?:^|\s)\([^()/\[\];]+\)(?:\s|$)", text) and not re.search(r"[\[\];/]", outside):
        return "optional-words", text, []
    return "format", text, []


def format_rule(original: str, labels: list[str]) -> str:
    """Which rule of translation_format published `original` (for the build report's counts)."""
    if labels:
        return "bracketed qualifier kept as a label"
    if _INLINE_VARIETY.search(original):
        return "variety marker repeating the tags dropped"
    if _OPTIONAL_ENDING.search(original):
        return "optional ending left out"
    return "optional pronoun or article left out"


def european_twin(text: str) -> str | None:
    """The European spelling of `text` when it differs only by the AO90 accent pair (ê/ô → é/ó before m or n)."""
    twin = BRAZILIAN_ACCENT.sub(lambda match: _EUROPEAN_ACCENT[match.group()], text)
    return twin if twin != text else None


def _place_labels(tags: list[str]) -> list[str]:
    return [tag for tag in tags if tag in REGIONS or tag in PLACE_LABELS]


def _variant_region(labels: list[str]) -> str | None:
    """One region code only when the variant names exactly one place and it has a code ("US");
    "Commonwealth and Ireland" stays as labels."""
    if len(labels) != 1:
        return None
    return REGIONS.get(labels[0].replace(" ", "-"))


def spelling_of(definition: str, tags: list[str], alt_of: Any, word: str | None = None) -> SpellingOf | None:
    """The spelling pointer a sense is, if it is one: a definition of the form "[places] standard/alternative
    spelling of X." (the 2026-10 dump often does not mark it as alt-of). Wiktextract's alt_of names the target
    when present. "Alternative form of X" is not a spelling pointer: such forms are often archaic or another
    word ("pea": "Alternative form of peak"), so they stay plain alt-of exclusions and create no variant, unless
    the two words are spelling twins (`word` given): "summarise": "Alternative form of summarize."."""
    match = _SPELLING_OF.match(definition) if definition else None
    targets = [item.get("word").strip() for item in alt_of or [] if isinstance(item, dict) and isinstance(item.get("word"), str) and item.get("word").strip()]
    if match is None:
        if not (word and targets and "alternative" in tags and spelling_twins(word, targets[0])):
            return None
        labels = _labels(_place_labels(tags))
        return SpellingOf(targets[0], _variant_region(labels), tuple(labels), not set(tags) & _DROPPED_VARIANT_TAGS, definition)
    where = match.group("where") or match.group("where3") or ""
    target = targets[0] if targets else (match.group("target") or match.group("target2") or match.group("target3")).strip()
    kind = (match.group("kind") or "").lower()
    qualifier = " ".join([where, kind])
    # A definition that says "standard spelling" outweighs a "nonstandard" tag: Wiktextract tags "Non-Oxford
    # British English standard spelling of summarize." as nonstandard.
    standard = not _NON_STANDARD_SPELLING.search(qualifier) and (kind == "standard" or not set(tags) & _DROPPED_VARIANT_TAGS)
    places = [part.strip() for part in _SPELLING_PLACE_SPLIT.split(where) if part.strip()] if where else []
    labels = _labels(_place_labels(tags) + [place for place in places if place.lower() not in ("standard", "the")])
    if len(target.split()) > 4:
        return None
    return SpellingOf(target, _variant_region(labels), tuple(labels), standard, definition)


def example_problem(example: dict[str, Any], text: str) -> str | None:
    """Why an example is not a teaching example, or None.

    - `attributed-quotation`: the source attributes it to a work (`ref`).
    - `citation`: it starts with a date and then an author or a work ("1853, Thomas De Quincey, …"), and has
      the shape of a reference (a line break, or two more commas); a sentence that only starts with a year
      ("1990 was a good year.", "1990, the year we met.") is kept. A full date and a comma ("February 22, 1685,")
      start a citation when a line break, a quotation mark or one more comma follows; so does "Author (1920),
      Work, page 6", and so does a reference line followed by the text ("Judges 5:7, KJV.", "A. Woodley, Trio").
    - `not-an-example`: a note such as "Near-synonyms: get, turn".
    """
    if isinstance(example.get("ref"), str) and example["ref"].strip():
        return "attributed-quotation"
    if _META_EXAMPLE.match(text):
        return "not-an-example"
    head = _CITATION_HEAD.match(text)
    first_line = text.split("\n", 1)[0]
    if head and ("\n" in text or first_line.count(",") >= 2):
        return "citation"
    if "\n" in text and _YEAR.search(first_line) and first_line.rstrip().endswith((",", ":")):
        return "citation"
    full_date = _FULL_DATE_HEAD.match(text)
    if full_date:
        rest = first_line[full_date.end():]
        if "\n" in text or rest[:1] in "\"\u201c'\u2018" or rest.count(",") >= 1:
            return "citation"
    if _AUTHOR_YEAR_PAGE.match(text):
        return "citation"
    if "\n" in text and _REFERENCE_LINE.match(first_line):
        return "citation"
    # A first line with a web address, then the text: the address is where the quotation was found
    # ("http://books.google.com/books?id=…\nLater British psychologists…"). One line that mentions an address
    # ("click www.example.com") is an example of its own.
    if "\n" in text and _WEB_ADDRESS.search(first_line):
        return "citation"
    return None


def _sense(raw: dict[str, Any], word: str, pos: str, report: ExtractionReport, spellings: list[SpellingOf], old_contraction: frozenset[str] | None = None, corrections: Any = None) -> SenseDraft | None:
    tags = _strings(raw.get("tags"))
    glosses = _strings(raw.get("glosses"))
    definition = glosses[-1].strip() if glosses else ""
    if corrections is not None and corrections.keeps(word, dictionary_pos(pos), definition):
        # "fewer": the source files its one standard meaning as a form of "few", and a reader looks it up by itself.
        raw = {key: value for key, value in raw.items() if key != "form_of"}
        tags = [tag for tag in tags if tag != "form-of"]
    if old_contraction is not None:
        if set(tags) & old_contraction:
            report.exclude_sense(word, pos, definition or None, "contraction-not-current")
            return None
        # "Contraction of it + is." is marked alt-of, but for a contraction it is the definition: the expanded form.
        if CONTRACTION in tags:
            raw = {key: value for key, value in raw.items() if key != "alt_of"}
            tags = [tag for tag in tags if tag not in ("alt-of", "abbreviation")]
    if raw.get("form_of") or "form-of" in tags:
        report.exclude_sense(word, pos, definition or None, "form-of")
        return None
    pointer = spelling_of(definition, tags, raw.get("alt_of"), word)
    if pointer is not None:
        spellings.append(pointer)
        report.exclude_sense(word, pos, definition or None, "spelling-of" if pointer.standard else "non-standard-spelling-of")
        return None
    if raw.get("alt_of") or "alt-of" in tags:
        report.exclude_sense(word, pos, definition or None, "alt-of")
        return None
    if not definition or "no-gloss" in tags:
        report.exclude_sense(word, pos, definition or None, "no-definition")
        return None
    if len(definition) > MAX_DEFINITION:
        report.exclude_sense(word, pos, definition[:80] + "…", "definition-too-long")
        return None
    examples: list[str] = []
    for example in raw.get("examples") or []:
        if not isinstance(example, dict):
            continue
        if example.get("type") == "quotation":
            report.counts["examples not used: quotation"] += 1
            continue
        text = example.get("text").strip() if isinstance(example.get("text"), str) else ""
        problem = example_problem(example, text) if text else None
        if problem:
            reference = example.get("ref").strip() if isinstance(example.get("ref"), str) else None
            report.exclude_example(word, pos, definition, text, problem, reference)
            continue
        if not text or len(text) > MAX_EXAMPLE or text in examples:
            report.counts["examples not used: empty, long or repeated"] += 1
        elif len(examples) == MAX_EXAMPLES:
            report.counts["examples not used: limit"] += 1
        else:
            examples.append(text)
    return SenseDraft(
        definition=definition,
        labels=_sense_labels(tags + _strings(raw.get("raw_tags")), report),
        register=_register(tags),
        region=_one_region(tags, REGIONS),
        examples=examples,
        synonyms=_words(raw.get("synonyms"), report.counts),
        antonyms=_words(raw.get("antonyms"), report.counts),
        source_tags=tuple(tags),
    )


# A spelling's scope that Wiktextract copies from the headword line onto every sense: "center" is "(US, Canada)
# alternative", "apologize" is "Oxford British English, US". It describes the spelling, not each meaning.
SPELLING_SCOPE_MARKERS = frozenset({"alternative", "Oxford", "Non-Oxford"})
_SPELLING_SCOPE_WORDS = SPELLING_SCOPE_MARKERS | {"English", "British"}


def spelling_scope(senses: list[SenseDraft]) -> set[str]:
    """The labels that describe the record's spelling rather than its senses: the tags every sense shares, when they
    include a spelling marker (alternative, Oxford, Non-Oxford), limited to that marker and places.

    Without a marker nothing is taken: "faucet" is (US) on every sense because the word is American, and "theater"
    cannot be told apart from it by its tags alone.
    """
    if not senses:
        return set()
    common = set(senses[0].source_tags)
    for sense in senses[1:]:
        common &= set(sense.source_tags)
    if not common & SPELLING_SCOPE_MARKERS:
        return set()
    return {tag for tag in common if tag in _SPELLING_SCOPE_WORDS or tag in REGIONS or tag in PLACE_LABELS}


def head_note(record: dict[str, Any]) -> str | None:
    """The headword line's own qualifiers, as written: "American spelling; Canadian spelling, alternative" for "center".
    Wiktextract keeps them as separate head-template expansions in brackets."""
    parts = []
    for head in record.get("head_templates") or []:
        expansion = head.get("expansion") if isinstance(head, dict) else None
        if isinstance(expansion, str) and re.fullmatch(r"\([^()]+\)", expansion.strip()):
            parts.append(expansion.strip()[1:-1].strip())
    note = "; ".join(part for part in parts if part)
    return note if note and len(note) <= MAX_SPELLING_NOTE else None


def _apply_spelling_scope(word: str, raw_pos: str, senses: list[SenseDraft], report: ExtractionReport) -> set[str]:
    """Take the spelling scope off every sense and return it: the entry publishes it (`spelling`, stage 8), and the build
    report lists it (`spellingScopes`)."""
    scope = spelling_scope(senses)
    if not scope:
        return scope
    for sense in senses:
        removed = [label for label in sense.labels if label in scope]
        sense.labels = [label for label in sense.labels if label not in scope]
        sense.region = _one_region([tag for tag in sense.source_tags if tag not in scope], REGIONS)
        if removed:
            report.counts["sense labels moved to the spelling scope"] += len(removed)
    report.spelling_scopes.append({**report._where(word, raw_pos), "labels": sorted(scope), "senses": len(senses), "source": SOURCE_ID, "ref": word})
    return scope


def variant_problem(word: str, text: str, tags: list[str]) -> str | None:
    """Why an alternative form is not published as a spelling variant of `word`, or None.

    Hyphenated and spaced spellings ("toe-nail", "toe nail") and elisions ("for e'er") are spellings and are kept.
    """
    if _EDITORIAL_VARIANT.search(text):
        return "editorial-note"
    if set(tags) & _DROPPED_VARIANT_TAGS:
        return "non-standard"
    if set(tags) & _NOT_A_SPELLING_TAGS:
        return "not-a-spelling"
    if text.casefold() == word.casefold():
        return "case-only"
    if text.endswith(".") and not word.endswith("."):
        return "abbreviation-like"
    if any(char not in word for char in _VARIANT_FORBIDDEN_CHARS.findall(text)):
        return "format"
    return None


def _forms(record: dict[str, Any], report: ExtractionReport) -> tuple[list[tuple[str, list[str]]], list[Variant]]:
    word = record["word"]
    forms: dict[str, list[str]] = {}
    variants: dict[str, Variant] = {}
    for item in record.get("forms") or []:
        if not isinstance(item, dict) or not isinstance(item.get("form"), str):
            continue
        text, tags = _USAGE_NOTE.sub("", item["form"].strip()), _strings(item.get("tags"))
        if text.startswith("of ") and not word.startswith("of "):
            continue  # "whom" (objective case of who): the headword line says what the word is, not how it changes
        if not text or text in ("-", word) or len(text) > MAX_TEXT or set(tags) & _META_FORM_TAGS:
            continue
        if "alternative" in tags:
            problem = variant_problem(word, text, tags)
            if problem:
                report.exclude_variant(word, record["pos"], text, problem, tags)
            elif text not in variants:
                labels = _labels(_place_labels(tags))
                variants[text] = (text, _variant_region(labels), labels)
            continue
        if "reflexive-of" in tags:
            continue  # "herself" is the reflexive of "she": the headword line names another word, not a form of this one
        if set(tags) & (_DROPPED_FORM_TAGS | {"humorous"}):
            report.counts["forms not used: obsolete or non-standard"] += 1
            continue
        if "proscribed" in tags and text != item["form"].strip():
            continue  # "costed (see usage note)": the note says not to use it here; another meaning may list it as regular
        labels = forms.setdefault(text, [])
        labels.extend(tag for tag in tags if tag not in labels)
    return [(text, _labels(labels, counts=report.counts)) for text, labels in forms.items()], list(variants.values())


def _sounds(record: dict[str, Any], report: ExtractionReport) -> tuple[list[tuple[str, str | None]], dict[tuple[str, str | None], list[str]]]:
    """Phonemic /…/ transcriptions, or narrow […] ones only when there is no phonemic one; one item for each region the
    source names. A place without a region code ("Scotland") or a limit on use ("dated") is a label: without it the
    transcription would read as the general one. Of those with a note, only strong and weak forms are kept ("do": /duː/, /də/)."""
    labels: dict[tuple[str, str | None], list[str]] = {}
    plain: set[tuple[str, str | None]] = set()
    phonemic: list[tuple[str, str | None]] = []
    phonetic: list[tuple[str, str | None]] = []
    for sound in record.get("sounds") or []:
        if not isinstance(sound, dict) or not isinstance(sound.get("ipa"), str):
            continue
        note = sound["note"].strip() if isinstance(sound.get("note"), str) else ""
        if note and (not _SOUND_FORM.match(note) or len(note) > MAX_LABEL_CHARS):
            continue
        ipa = sound["ipa"].strip()
        # "/-lɪt/" and the like are fragments (an alternative ending), not a pronunciation of the word.
        if not _IPA.match(ipa) or len(ipa) > MAX_TEXT or ipa[1] == "-" or ipa[-2] == "-":
            continue
        tags = _strings(sound.get("tags"))
        regions = sorted({SOUND_REGIONS[tag] for tag in tags if tag in SOUND_REGIONS}) or [None]
        if set(tags) & _DROPPED_SOUND_TAGS:
            for region in regions:
                report.exclude_pronunciation(record["word"], record["pos"], ipa, region, "not-standard")
            continue
        found = _labels([*(tag for tag in tags if tag not in SOUND_REGIONS and tag not in _EMPTY_SOUND_TAGS), note])
        for region in regions:
            if not found:
                plain.add((ipa, region))
            merged = labels.setdefault((ipa, region), [])
            merged.extend(label for label in found if label not in merged)
        target = phonemic if ipa.startswith("/") else phonetic
        target.extend((ipa, region) for region in regions if (ipa, region) not in target)
    return phonemic or phonetic, {key: values[:MAX_LABELS] for key, values in labels.items() if values and key not in plain}


def _etymology_order(record: dict[str, Any]) -> tuple[int, str]:
    """Records of one word and part of speech are merged in etymology order. The canonical JSON
    breaks ties, so the result does not depend on the order of lines in the input."""
    number = record.get("etymology_number")
    return (number if isinstance(number, int) else 0, json.dumps(record, ensure_ascii=False, sort_keys=True))


def _page_title(record: dict[str, Any], word: str) -> str:
    """The title of the record's page. A word MediaWiki cannot hold as a title is filed under "Unsupported titles/…",
    which Wiktextract keeps in `original_title` (73 English records in the pinned dump)."""
    title = record.get("original_title")
    return title.strip() if isinstance(title, str) and title.strip() else word


def record_pos(word: str, raw_pos: str, categories: Categories) -> str | None:
    """The Dictionary's part of speech for a record: names and contractions only when the selection gives them a category."""
    if raw_pos in _CATEGORY_POS:
        pos, allowed = _CATEGORY_POS[raw_pos]
        return pos if categories.get((word, pos)) in allowed else None
    return PARTS_OF_SPEECH.get(raw_pos)


def _in_category(raw: dict[str, Any], category: str) -> bool:
    definition = (_strings(raw.get("glosses")) or [""])[-1]
    tags = set(_strings(raw.get("tags")))
    if tags & (_OLD_NAME_TAGS | {"alt-of", "form-of"}) or raw.get("alt_of") or raw.get("form_of"):
        return False
    if category == "country":
        if re.search(r"\bfrom \d{4} to \d{4}\b", definition):
            return False
        return any(name.startswith(_COUNTRY_CATEGORIES) for name in _strings(raw.get("categories")))
    return bool(_CATEGORY_SENSE[category].search(definition)) and not (category == "language" and _NOT_THE_LANGUAGE.search(definition))


def _name_translations(record: dict[str, Any], category: str) -> list[dict[str, Any]]:
    """The Portuguese translations of a name that are about its category, told by the translation table's gloss: what the
    gloss names first decides ("country in the Micronesia region"; "state of the United States" is not a country). A gloss
    that names nothing known is accepted when it is the record's only one, or when Portuguese has one word for them all."""
    items = [item for item in record.get("translations") or [] if isinstance(item, dict) and (item.get("lang_code") or item.get("code")) == "pt"]
    glosses = {item: _gloss(item) or "" for item in {value.get("sense") for value in items if isinstance(value.get("sense"), str)}}
    one_word = len({item.get("word") for item in items}) == 1

    def about(item: dict[str, Any]) -> bool:
        gloss = glosses.get(item.get("sense"), "")
        wanted, other = _CATEGORY_GLOSS[category].search(gloss), _OTHER_GLOSS[category].search(gloss)
        if wanted and (not other or wanted.start() < other.start()):
            return True
        if len(glosses) == 1 and other and other.group().lower() == "region":
            return True  # "disputed region in the Balkans": the only table of Kosovo
        return not other and not wanted and (len(glosses) < 2 or one_word)

    return [item for item in items if about(item)]


def _name_record(record: dict[str, Any], category: str, report: ExtractionReport) -> dict[str, Any]:
    """The record with only the senses and translations of its category; everything taken out is reported. Of a common
    noun's record ("Turkey", short for Turkey red) nothing is about the month or country."""
    word, raw_pos = record["word"].strip(), record["pos"]
    senses = []
    for raw in record.get("senses") or []:
        if isinstance(raw, dict) and raw_pos in PROPER_NOUN_POS and _in_category(raw, category):
            senses.append({**raw, "raw_tags": [PROPER_NOUN_LABEL, *_strings(raw.get("raw_tags"))]})
        elif isinstance(raw, dict):
            report.exclude_sense(word, raw_pos, (_strings(raw.get("glosses")) or [None])[-1], "name-outside-category")
    kept = _name_translations(record, category) if senses else []
    for item in record.get("translations") or []:
        if isinstance(item, dict) and (item.get("lang_code") or item.get("code")) == "pt" and not any(item is other for other in kept):
            report.exclude_translation(word, raw_pos, item.get("word"), "name-outside-category", _strings(item.get("tags")), _gloss(item.get("sense")))
    return {**record, "senses": senses, "translations": kept}


def _contraction_translations(translations: list[Translation], word: str, raw_pos: str, report: ExtractionReport) -> list[Translation]:
    """What "it's" means in Portuguese depends on the sentence ("é", "está", "há"…). A gloss with one translation would
    present it as the equivalent, so it is left out; alternatives listed together ("sou", "estou") are kept."""
    texts: dict[str | None, set[str]] = {}
    for translation in translations:
        texts.setdefault(translation.gloss, set()).add(translation.text)
    kept = []
    for translation in translations:
        if len(texts[translation.gloss]) < 2:
            report.exclude_translation(word, raw_pos, translation.text, "contraction-one-translation", translation.tags, translation.gloss)
        else:
            kept.append(translation)
    return kept


def translation_languages(record: dict[str, Any]) -> frozenset[str]:
    codes = {item.get("lang_code") or item.get("code") for item in record.get("translations") or [] if isinstance(item, dict) and item.get("word")}
    return frozenset(code for code in codes if isinstance(code, str))


def extract_record(record: dict[str, Any], report: ExtractionReport, categories: Categories | None = None, corrections: Any = None) -> RecordDraft | None:
    word, raw_pos = record["word"].strip(), record["pos"]
    languages = translation_languages(record)
    pos = record_pos(word, raw_pos, categories or {})
    category = (categories or {}).get((word, pos or ""))
    if pos is None:
        reason = "proper-noun" if raw_pos in PROPER_NOUN_POS else f"part-of-speech-{raw_pos}"
        for translation in _portuguese_translations(record, raw_pos, report):
            report.exclude_translation(word, raw_pos, translation.text, "entry-not-published", translation.tags, translation.gloss)
        report.exclude_entry(word, raw_pos, reason)
        return None
    if len(word) > MAX_TEXT:
        report.exclude_entry(word[:80] + "…", raw_pos, "lemma-too-long")
        return None
    narrowed = False
    if raw_pos in PROPER_NOUN_POS or category in ("month", "country"):
        every = len(record.get("senses") or [])
        record = _name_record(record, category or "", report)
        narrowed = len(record["senses"]) < every
    spellings: list[SpellingOf] = []
    contraction = category if category == CONTRACTION else None
    old_contraction = None
    if contraction:
        # A dialectal sense is left out next to a standard one ("don't" for "does not"); "ain't" has no other.
        standard = any("dialectal" not in _strings(raw.get("tags")) for raw in record.get("senses") or [] if isinstance(raw, dict))
        old_contraction = _OLD_CONTRACTION_TAGS | ({"dialectal"} if standard else set())
    senses = [sense for raw in record.get("senses") or [] if isinstance(raw, dict) for sense in [_sense(raw, word, raw_pos, report, spellings, old_contraction, corrections)] if sense]
    extra_label = "postpositional" if raw_pos == "postp" else contraction
    for sense in senses if extra_label else []:
        sense.labels = [extra_label, *(label for label in sense.labels if label != extra_label)][:MAX_LABELS]
    scope = _apply_spelling_scope(word, raw_pos, senses, report)
    spelling = Spelling(tuple(sorted(scope)), head_note(record)) if scope else None
    if spelling:
        report.spelling_scopes[-1]["note"] = spelling.note
    translations = _portuguese_translations(record, raw_pos, report)
    if contraction:
        translations = _contraction_translations(translations, word, raw_pos, report)
    unassigned: list[Translation] = []
    keys = [gloss_key(sense.definition) for sense in senses]
    for translation in translations:
        # A name left with one sense by the category filter had others: its translations are not all about this one.
        if len(senses) == 1 and not narrowed:
            senses[0].translations.append(translation)
            continue
        matches = [index for index, key in enumerate(keys) if translation.gloss is not None and key == gloss_key(translation.gloss)]
        if len(matches) == 1:
            senses[matches[0]].translations.append(translation)
        else:
            unassigned.append(translation)
    forms, variants = _forms(record, report)
    categories = set(_strings(record.get("categories")))
    for raw in record.get("senses") or []:
        if isinstance(raw, dict):
            categories.update(_strings(raw.get("categories")))
    sounds, sound_labels = _sounds(record, report)
    return RecordDraft(
        word=word,
        raw_pos=raw_pos,
        part_of_speech=pos,
        order=_etymology_order(record),
        categories=categories,
        forms=forms,
        variants=variants,
        sounds=sounds,
        sound_labels=sound_labels,
        senses=senses,
        unassigned=unassigned,
        derived=_words(record.get("derived")),
        spelling_of=spellings,
        spelling=spelling,
        page=_page_title(record, word),
        languages=languages,
    )


# --- Merging records into entries ----------------------------------------------------------------------


def _kind(records: list[RecordDraft]) -> str:
    categories = set().union(*(record.categories for record in records))
    pos = records[0].part_of_speech
    if pos == "verb" and PHRASAL_VERB_CATEGORY in categories:
        return "phrasal_verb"
    if IDIOM_CATEGORY in categories and re.search(r"[\s-]", records[0].word):
        return "idiom"  # one word ("sleep") has an idiomatic sense; it is not an idiom
    if any(record.raw_pos in EXPRESSION_POS for record in records):
        return "expression"
    return "word"


def merge_records(records: list[RecordDraft], report: ExtractionReport) -> EntryDraft | None:
    """One entry per lemma and part of speech; None (reported) when no sense is left."""
    records = sorted(records, key=lambda record: record.order)
    first = records[0]
    senses = [sense for record in records for sense in record.senses]
    if not senses:
        for record in records:
            for translation in record.unassigned:
                report.exclude_translation(first.word, first.raw_pos, translation.text, "entry-not-published", translation.tags, translation.gloss)
        pointers = [pointer for record in records for pointer in record.spelling_of if pointer.standard]
        if pointers:
            # A spelling with no sense of its own: its entry is the one it points to (extract_entries links them).
            report.exclude_entry(first.word, first.raw_pos, "spelling-of", target=pointers[0].target)
        else:
            report.exclude_entry(first.word, first.raw_pos, "no-usable-sense")
        return None
    forms: dict[str, list[str]] = {}
    for record in records:
        for text, labels in record.forms:
            merged = forms.setdefault(text, [])
            merged.extend(label for label in labels if label not in merged)
    variants: dict[str, Variant] = {}
    for record in records:
        for variant in record.variants:
            if variant[0] not in forms:
                variants.setdefault(variant[0], variant)
    # A record with no published sense ("bear": only "Alternative spelling of bere") is another word: its sounds are not
    # this entry's. A transcription without a region repeats the same one with a region. What passes MAX_SOUNDS does not fit
    # the contract. All of them are listed, never dropped unseen.
    sounds = list(dict.fromkeys(item for record in records if record.senses for item in record.sounds))
    sound_labels: dict[tuple[str, str | None], list[str]] = {}
    for item in sounds:
        found = [record.sound_labels.get(item, []) for record in records if record.senses and item in record.sounds]
        if all(found):
            sound_labels[item] = list(dict.fromkeys(label for labels in found for label in labels))[:MAX_LABELS]
    placed = {ipa for ipa, region in sounds if region}
    repeated = [item for item in sounds if item[1] is None and item[0] in placed and item not in sound_labels]
    sounds = [item for item in sounds if item not in repeated]
    pronunciations, cut = sounds[:MAX_SOUNDS], sounds[MAX_SOUNDS:]
    other = [item for record in records if not record.senses for item in record.sounds]
    for reason, items in (("duplicate", repeated), ("limit", cut), ("another-word", other)):
        for ipa, region in dict.fromkeys(items):
            if any(record.senses for record in records) and (ipa, region) not in pronunciations:
                report.exclude_pronunciation(first.word, first.raw_pos, ipa, region, reason)
    groups: dict[str | None, list[Translation]] = {}
    for record in records:
        for translation in record.unassigned:
            groups.setdefault(translation.gloss, []).append(translation)
    derived: list[str] = []
    for record in records:
        derived.extend(word for word in record.derived if word not in derived)
    # The entry says where its spelling is used only when every record with senses says the same: otherwise the scope
    # of one etymology would be shown for the senses of another. The build report keeps every record's scope.
    scopes = {record.spelling for record in records if record.senses}
    spelling = next(iter(scopes)) if len(scopes) == 1 else None
    if len(scopes) > 1 and any(scopes):
        report.counts["spelling scope not published: records differ"] += 1
    return EntryDraft(
        lemma=first.word,
        part_of_speech=first.part_of_speech,
        kind=_kind(records),
        forms=[(text, labels[:MAX_LABELS]) for text, labels in forms.items()],
        variants=list(variants.values()),
        pronunciations=pronunciations,
        senses=senses,
        unassigned=list(groups.items()),
        derived=derived,
        spelling=spelling,
        page=first.page,
        breadth=len(frozenset().union(*(record.languages for record in records if record.senses))),
        sound_labels={item: sound_labels[item] for item in pronunciations if item in sound_labels},
    )


def load_selection(path: Path) -> set[tuple[str, str | None]]:
    """A selection: a JSON selection file (content/dictionary-selection.json: `entries` of lemma
    and partOfSpeech), or a text list with one lemma per line, optionally followed by a tab and a
    dictionary part of speech (blank lines and lines starting with # are ignored)."""
    if path.suffix == ".json":
        data = json.loads(path.read_text(encoding="utf-8"))
        if data.get("format") != "linguas-de-gato-dictionary-selection":
            raise DictionaryInputError(f"{path.name} is not a dictionary selection file.")
        return {(item["lemma"], item["partOfSpeech"]) for item in data["entries"]}
    selection: set[tuple[str, str | None]] = set()
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        lemma, _, pos = line.partition("\t")
        selection.add((lemma.strip(), pos.strip() or None))
    return selection


def load_categories(path: Path) -> Categories:
    """The category of each selected name or contraction (a JSON selection file only)."""
    if path.suffix != ".json":
        return {}
    entries = json.loads(path.read_text(encoding="utf-8"))["entries"]
    return {(item["lemma"], item["partOfSpeech"]): item["category"] for item in entries if item.get("category")}


def _drop_brazilian_only(records: list[RecordDraft], evidence: PortugueseEvidence, report: ExtractionReport) -> None:
    def keep(record: RecordDraft, translation: Translation) -> bool:
        found = evidence.brazilian_only(translation.text, record.raw_pos) if translation.variety == "unmarked" else None
        if found is None:
            return True
        if translation.text in PORTUGUESE_USED_IN_PORTUGAL:
            report.counts["translations: labelled Brazil in the dump, kept as used in Portugal"] += 1
            return True
        report.exclude_translation(record.word, record.raw_pos, translation.text, found[0], translation.tags, translation.gloss, evidence=found[1])
        return False

    for record in records:
        for sense in record.senses:
            sense.translations = [item for item in sense.translations if keep(record, item)]
        record.unassigned = [item for item in record.unassigned if keep(record, item)]


def _use_current_spelling(records: list[RecordDraft], evidence: PortugueseEvidence, report: ExtractionReport) -> None:
    """A pre-reform spelling ("actividade") gives way to today's, which its page names: both varieties write it so, and the
    translation credits that page. When today's spelling is already there, or is Brazilian alone, the old one just goes."""
    def current(record: RecordDraft, items: list[Translation]) -> list[Translation]:
        kept: list[Translation] = []
        for item in items:
            spelling = evidence.current_spelling(item.text)
            if spelling is None:
                kept.append(item)
                continue
            known = any(other.gloss == item.gloss and other.text == spelling for other in [*items, *kept])
            use = not known and evidence.brazilian_only(spelling, record.raw_pos) is None
            report.exclude_translation(record.word, record.raw_pos, item.text, "pre-reform-spelling", item.tags, item.gloss, replacedBy=spelling if use else None)
            if use:
                kept.append(Translation(spelling, "unmarked", item.labels, item.gloss, item.tags, item.text))
        return kept

    for record in records:
        for sense in record.senses:
            sense.translations = current(record, sense.translations)
        record.unassigned = current(record, record.unassigned)


def extract_entries(
    path: Path, selection: set[tuple[str, str | None]] | None = None, categories: Categories | None = None, corrections: Any = None,
) -> tuple[list[EntryDraft], ExtractionReport]:
    """Reads the whole input and returns one draft per lemma and part of speech, in a stable order.
    `corrections`: a dictionary_corrections.Corrections, applied last."""
    report = ExtractionReport()
    categories = categories or {}
    evidence, spellings = PortugueseEvidence(), SpellingPages()
    groups: dict[tuple[str, str], list[RecordDraft]] = {}
    words = {lemma for lemma, _ in selection} | (corrections.english_pages if corrections is not None else set()) if selection is not None else None
    for record in read_records(path, report.counts, words, evidence, spellings, corrections):
        word = record["word"].strip()
        if corrections is not None:
            corrections.observe(record)
        pos = record_pos(word, record["pos"], categories) or record["pos"]
        if selection is not None and (word, None) not in selection and (word, pos) not in selection:
            report.counts["records skipped: not selected"] += 1
            continue
        draft = extract_record(record, report, categories, corrections)
        if draft:
            groups.setdefault((draft.word, draft.part_of_speech), []).append(draft)
    for key in sorted(groups):
        _drop_brazilian_only(groups[key], evidence, report)
        _use_current_spelling(groups[key], evidence, report)
    entries = [entry for key in sorted(groups) for entry in [merge_records(groups[key], report)] if entry]
    declared = link_spellings(entries, groups, report)
    _drop_variants_that_are_other_words(entries, declared, report)
    _drop_variants_not_in_use(entries, declared, spellings, report)
    if corrections is not None:
        corrections.apply(entries, evidence, report)
    return entries, report


def _drop_variants_not_in_use(entries: list[EntryDraft], declared: set[tuple[str, str, str]], spellings: SpellingPages, report: ExtractionReport) -> None:
    for entry in entries:
        kept = []
        for variant in entry.variants:
            problem = None if (variant[0], entry.lemma, entry.part_of_speech) in declared else spellings.problem(variant[0], entry.lemma)
            if problem:
                report.exclude_variant(entry.lemma, entry.part_of_speech, variant[0], problem, variant[2])
            else:
                kept.append(variant)
        entry.variants = kept


def _drop_variants_that_are_other_words(entries: list[EntryDraft], declared: set[tuple[str, str, str]], report: ExtractionReport) -> None:
    """An alternative form that is itself a published entry, in any part of speech, is another word ("read": "reed"; "my":
    "me"; "it's": "its"), unless the two are UK and US
    spellings of one word ("color": "colour") or the source says so in a definition (`declared`: "grey" of "gray")."""
    lemmas = {entry.lemma for entry in entries}
    for entry in entries:
        kept = []
        for variant in entry.variants:
            if variant[0] in lemmas and not spelling_twins(variant[0], entry.lemma) and (variant[0], entry.lemma, entry.part_of_speech) not in declared:
                report.exclude_variant(entry.lemma, entry.part_of_speech, variant[0], "another-entry", variant[2])
            else:
                kept.append(variant)
        entry.variants = kept


def link_spellings(entries: list[EntryDraft], groups: dict[tuple[str, str], list[RecordDraft]], report: ExtractionReport) -> set[tuple[str, str, str]]:
    """Each standard "spelling of X" sense makes the word a variant of entry X (same part of speech), so
    "colour" finds "color" and only "color" holds the definitions. Every relation is reported with its outcome:
    - `variant-of-target`: the word is now a variant of X (or already was one);
    - `target-not-selected`: X is not in this build; the word is still excluded, and the selection should add X;
    - `also-has-senses`: the word keeps its own entry for its other senses and is also a variant of X (ambiguous).
    Non-standard pointers ("Obsolete spelling of …") are reported and not linked.
    Returns the standard relations as (spelling, target, part of speech).
    """
    declared: set[tuple[str, str, str]] = set()
    by_key = {(entry.lemma, entry.part_of_speech): entry for entry in entries}
    for (word, pos) in sorted(groups):
        records = groups[(word, pos)]
        own = by_key.get((word, pos))
        seen: set[str] = set()
        for record in sorted(records, key=lambda record: record.order):
            for pointer in record.spelling_of:
                if pointer.target in seen:
                    continue
                seen.add(pointer.target)
                target = by_key.get((pointer.target, pos))
                item = {"spelling": word, "partOfSpeech": pos, "target": pointer.target, "region": pointer.region, "labels": list(pointer.labels), "definition": pointer.definition}
                if pointer.standard:
                    declared.add((word, pointer.target, pos))
                if not pointer.standard:
                    outcome = "not-standard"
                elif target is None:
                    outcome = "target-not-selected"
                else:
                    outcome = "also-has-senses" if own is not None else "variant-of-target"
                    known = {variant[0] for variant in target.variants} | {form for form, _ in target.forms}
                    if word not in known:
                        target.variants.append((word, pointer.region, list(pointer.labels)))
                        report.counts["variants added from spelling-of senses"] += 1
                report.counts[f"spelling relations: {outcome}"] += 1
                report.spellings.append({**item, "outcome": outcome})
    return declared
