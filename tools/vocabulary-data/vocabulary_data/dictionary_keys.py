"""Dictionary search keys, slugs and gloss comparison: the Python side of
packages/shared/src/domain/dictionary-search.ts.

The app searches the indexes this pipeline writes, so keys must be built with
exactly the same steps as `normalizeSearchText` and `searchKey`
(docs/DICTIONARY.md, "Search keys"). The character classes are spelled out
rather than taken from each language's idea of white space, case or trimming.
The shared vectors in packages/shared/src/domain/dictionary-search-vectors.json
are checked by both test suites.
"""

from __future__ import annotations

import re
import unicodedata

# Apostrophe look-alikes: ’ ‘ ʼ ʻ ` ´ ′
_APOSTROPHES = re.compile("[’‘ʼʻ`´′]")
# U+2010 HYPHEN and U+2011 NON-BREAKING HYPHEN. An en dash is punctuation and stays.
_HYPHENS = re.compile("[‐‑]")
# The Unicode White_Space property, the same list as the TypeScript.
_WHITE_SPACE = re.compile("[\u0009-\u000d \u0085   -     　]+")
# After the step above, JavaScript's trim() can only still find spaces and U+FEFF at the ends.
# Python's str.strip() would also remove U+001C-U+001F, which JavaScript keeps.
_JS_TRIM = " ﻿"


def normalize_search_text(value: str) -> str:
    """Case, apostrophes, hyphen characters and spaces made uniform; accents and hyphens kept."""
    text = unicodedata.normalize("NFC", value)
    text = _APOSTROPHES.sub("'", text)
    text = _HYPHENS.sub("-", text)
    text = _WHITE_SPACE.sub(" ", text)
    return text.strip(_JS_TRIM).lower()


def fold_accents(value: str) -> str:
    """Removes every combining mark (Unicode category M) after NFD; letters without a decomposition stay."""
    decomposed = unicodedata.normalize("NFD", value)
    return unicodedata.normalize("NFC", "".join(char for char in decomposed if not unicodedata.category(char).startswith("M")))


def search_key(value: str) -> str:
    """The key the indexes are sorted by and searched with. Never strips the Portuguese reflexive -se."""
    return fold_accents(normalize_search_text(value))


def code_unit_key(value: str) -> bytes:
    """Sort key matching JavaScript's `<` on strings: UTF-16 code units, compared in order."""
    return value.encode("utf-16-be")


_SLUG_GAPS = re.compile(r"[^a-z0-9]+")


def slug(lemma: str) -> str:
    """The slug of an entry id: accents removed first ("café" -> "cafe", not "caf"), lower case,
    every run of other characters one hyphen. Empty when nothing is left."""
    return _SLUG_GAPS.sub("-", fold_accents(lemma).lower()).strip("-")


_BRACKETS = re.compile(r"[()\[\]]")
_TRAILING = re.compile(r"[\s.;:,]+$")


def gloss_key(gloss: str) -> str:
    """A definition reduced for comparison only: search normalisation, brackets dropped (their
    content kept), trailing punctuation removed. "To obtain information about (something)." and
    "to obtain information about something" compare equal."""
    text = _BRACKETS.sub("", normalize_search_text(gloss))
    return _TRAILING.sub("", _WHITE_SPACE.sub(" ", text)).strip(_JS_TRIM)
