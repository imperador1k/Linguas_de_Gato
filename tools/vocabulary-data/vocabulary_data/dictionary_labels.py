"""The label vocabulary of the Dictionary audit (docs/DICTIONARY.md §15).

Labels come from Wiktextract `tags` (a controlled, hyphenated vocabulary) and `raw_tags` (the editor's free text,
such as "of a vehicle"). The audit sorts each label into a category, so a new or broken label shows up as `unknown`
or `error` instead of passing unseen. The categories describe; they change nothing in a build.

The lists were drawn from pilot 02 and from a scan of every English record of the pinned dump (stage 7). A label
that is valid but not listed is reported as `unknown`: add it here once a person has checked it.
"""

from __future__ import annotations

import re

from .wiktextract import PLACE_LABELS, REGIONS

GRAMMAR = frozenset({
    # Nouns.
    "countable", "uncountable", "plural", "singular", "in-plural", "plural-only", "plural-normally", "singular-only", "collective",
    "usually-plural", "pluralia-tantum", "mass-noun", "attributive", "predicative", "postpositional", "in-compounds", "capitalized",
    "not-comparable", "comparable", "comparative", "superlative", "invariable", "uncountable-in-singular",
    # Verbs.
    "transitive", "intransitive", "ambitransitive", "ditransitive", "reflexive", "ergative", "copulative", "auxiliary", "modal",
    "impersonal", "imperative", "passive", "stative", "causative", "reciprocal", "perfective", "progressive", "infinitive", "gerund",
    "participle", "present", "past", "future", "subjunctive", "indicative", "conditional", "catenative", "phrasal", "ditransitive-object",
    "with-infinitive", "with-of", "with-to", "with-on", "with-up", "with-down", "with-adjective", "with-definite-article", "with-negation",
    "with-numeral", "with-past-participle", "with-gerund", "with-subjunctive", "with-for", "with-in", "with-at", "with-from", "with-by",
    "with-about", "with-that", "with-it", "with-with", "with-indefinite-article", "with-possessive",
    # Pronouns, determiners and other function words.
    "personal", "pronoun", "first-person", "second-person", "third-person", "nominative", "objective", "accusative", "possessive",
    "demonstrative", "interrogative", "relative", "definite", "indefinite", "determiner", "conjunctive", "adjectival", "adverbial",
    "particle", "negative", "emphatic", "universal", "distributive", "partitive", "without-noun", "masculine", "feminine", "neuter",
    "common-gender", "abbreviation", "initialism", "acronym", "clipping", "contraction", "ellipsis", "onomatopoeic", "augmentative",
    "diminutive", "sequence", "stressed", "unstressed", "focus", "relational", "cardinal", "ordinal", "numeral", "noun", "verb",
    # Controlled Wiktextract tags seen in the dump scan (stage 7).
    "no-plural", "no-present-participle", "no-past-participle", "no-past", "no-comparative", "no-superlative", "comparative-only",
    "imperative-only", "singular-normally", "defective", "irregular", "indeclinable", "genitive", "dative", "vocative", "subjective",
    "clitic", "enclitic", "agent", "noun-from-verb", "adjective", "adverb", "phrase", "symbol", "letter", "name", "uppercase",
    "lowercase", "perfect", "continuative", "hortative", "disjunctive", "contrastive", "indirect", "temporal", "positive", "analytic",
    "contracted", "apocopic", "reduplication", "epicene", "gender-neutral", "intensifier", "term-of-address", "honorific", "demonym",
    "diacritic", "mnemonic", "middle", "prepositional", "pronominal", "direct-object", "active", "dual", "by-personal-gender",
    "addressee-singular",
    # Written by the build on the senses of a name record (wiktextract.PROPER_NOUN_LABEL).
    "proper noun",
    # Seen in the expansion to 5,000 entries (stage 12), each read in its entry.
    "number", "suppletive", "oblique", "multiword-construction", "in-certain-phrases", "factive", "phoneme", "not-translated",
})

# A Portuguese preposition the translation governs, written in brackets by the editor: "pensar (em)", "ouvir falar (de)".
# The build keeps it as a label (wiktextract.translation_format).
PORTUGUESE_GOVERNED = frozenset({"a", "de", "em", "com", "por", "para", "sobre", "contra", "entre", "até", "sem"})

USAGE = frozenset({
    "obsolete", "archaic", "dated", "historical", "rare", "uncommon", "nonstandard", "proscribed", "hypercorrect", "misspelling",
    "neologism", "nonce-word", "dialectal", "regional", "standard", "Early", "Modern", "Middle", "Old", "obsolescent", "now-rare",
    "misconstruction", "deliberate", "retronym", "modern", "traditional", "contemporary", "vernacular", "common", "variant",
    "pronunciation-spelling", "transliteration", "romanization", "Late", "Classical", "Standard",
})

REGISTER = frozenset({
    "formal", "informal", "colloquial", "slang", "vulgar", "derogatory", "offensive", "pejorative", "euphemistic", "humorous", "jocular",
    "ironic", "sarcastic", "literary", "poetic", "childish", "endearing", "familiar", "excessive", "slur", "ethnic", "mildly", "polite",
    "rhetoric", "Internet", "technical", "journalistic", "legal", "religious", "Biblical", "jargon", "impolite", "disapproving",
    "exaggerated", "bureaucratese",
})

SEMANTIC = frozenset({
    "figuratively", "literally", "idiomatic", "broadly", "narrowly", "metonymically", "synecdoche", "metaphoric", "hyperbole",
    "by-extension", "in extended use", "in the broad sense", "in the narrow sense", "general", "material", "physical", "abstract",
    "strict-sense", "specific", "natural", "extended", "mixed", "phonetic", "transcription", "including",
    "hypothetical", "reduced", "place",
})

# Words an editor put in brackets after a Portuguese translation, read one by one (stage 12): "carga (elétrica)",
# "tomara (que)", "há muito tempo (atrás)", "à uma (hora)", "por (aqui)", "relógio de bolso (pocketwatch)".
TRANSLATION_NOTES = frozenset({"elétrica", "que", "atrás", "hora", "aqui", "pocketwatch",
                               "unidimensional", "alguém", "bovino", "uma", "marcha", "programa",
                               "desordenado", "somewhat", "rainha", "-se"})

# Wiktextract bookkeeping: it says how the source page is built, never something about a word. Never a label.
META = frozenset({
    "alternative", "translation-hub", "empty-gloss", "morpheme", "no-gloss", "form-of", "alt-of", "canonical", "table-tags",
    "inflection-template", "class", "plural-of",
})

# Words that only qualify the label next to them ("usually" + "in-plural"). Valid, but meaningless alone.
FRAGMENTS = frozenset({
    "usually", "often", "also", "especially", "sometimes", "chiefly", "mainly", "mostly", "possibly", "specifically", "in particular",
    "generally", "typically", "occasionally", "frequently", "now", "recently", "originally", "chiefly", "primarily", "rarely", "commonly", "else",
    "person", "g-person",
})

PLACES = frozenset({
    *REGIONS, *PLACE_LABELS, "Scotland", "Scottish", "Wales", "Welsh", "Northern-England", "Northern-UK", "Southern-England", "Yorkshire",
    "Geordie", "Cockney", "West-Country", "Cornwall", "Devon", "Shropshire", "Midlands", "West-Midlands", "Multicultural-London-English",
    "Philippines", "Singapore", "Singlish", "Malaysia", "Brunei", "Hong-Kong", "Pakistan", "Bangladesh", "Sri-Lanka", "Nepal", "South-Asia",
    "Caribbean", "Jamaica", "Trinidad-and-Tobago", "Guyana", "Nigeria", "Ghana", "Kenya", "East-Africa", "West-Africa", "Southern-US",
    "Appalachia", "New-England", "Louisiana", "Cincinnati", "Newfoundland", "Quebec", "Commonwealth", "North-America", "Northern-US",
    "Midwestern-US", "Western-US", "California", "New-York", "Texas", "Hawaii", "Alaska", "Oxford", "Netherlands", "Belgium", "Israel",
    "Japan", "Australia", "New-Zealand", "Ireland", "Northern-Ireland", "Isle-of-Man", "Channel-Islands", "Wales", "England", "British",
    "American", "Canadian", "Australian", "Irish", "Indian", "Northeastern", "East", "Westminster-system", "Scouse", "Ulster",
})

# Portuguese translations: what the variety rules read (docs/DICTIONARY.md §9) and places that no variety rule reads.
# The dump scan found these on Portuguese translations with no Portugal or Brazil tag: they stay `unmarked`, and the
# audit lists them (`place-label-without-variety`). Reading them as a variety is the owner's decision (§11).
PORTUGUESE_VARIETY_TAGS = frozenset({"Portugal", "European", "Madeira", "Azores", "Brazil", "Brazilian"})
BRAZILIAN_PLACES = frozenset({
    "São-Paulo", "Sao-Paulo", "Rio-de-Janeiro", "Rio-Grande-do-Sul", "Minas-Gerais", "Bahia", "Pernambuco", "Ceará", "Paraná",
    "Santa-Catarina", "Northeast-Brazil", "Northeastern-Brazil", "Southern-Brazil", "South-Brazil", "North-Brazil", "Carioca",
    "Brazilian-Portuguese", "Amazonas", "Pará", "Goiás",
})
OTHER_PORTUGUESE_PLACES = frozenset({"Europe", "Africa", "Angola", "Mozambique", "Guinea-Bissau", "Cape-Verde", "Timor-Leste", "East-Timor", "Macau", "Goa"})

_QUALIFIER = re.compile(r"\s")
_ERROR = re.compile(r"^error-")
_PROPER = re.compile(r"^[A-Z][\w'’.]*(?:-[\w'’.]+)*$")


def label_category(label: str) -> str:
    """error, meta, fragment, grammar, usage, register, semantic, place, proper, qualifier or unknown.

    `proper` is any other capitalised source tag (a place, religion, language, period or field: "Northumbria",
    "Hinduism", "Latin"); `qualifier` is the editor's free text ("of a vehicle"); `unknown` is what is left.
    """
    if _ERROR.match(label):
        return "error"
    if label in META:
        return "meta"
    if label in FRAGMENTS:
        return "fragment"
    if label in GRAMMAR or label in PORTUGUESE_GOVERNED or label.startswith("with-"):
        return "grammar"
    if label in USAGE:
        return "usage"
    if label in REGISTER:
        return "register"
    if label in SEMANTIC:
        return "semantic"
    if label in PLACES or label in BRAZILIAN_PLACES or label in OTHER_PORTUGUESE_PLACES or label in PORTUGUESE_VARIETY_TAGS:
        return "place"
    if _QUALIFIER.search(label) or label in TRANSLATION_NOTES:
        return "qualifier"
    if _PROPER.match(label):
        return "proper"
    return "unknown"
