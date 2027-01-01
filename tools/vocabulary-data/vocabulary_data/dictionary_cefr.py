"""The Dictionary's CEFR layer: CEFR-J 1.6 (A1–B2) and Octanove C1/C2 1.0 (C1–C2).

Levels are assessments of a lemma in a part of speech, never of a sense. Every
assessment a source gives is kept: when CEFR-J and Octanove disagree, or one
source lists a lemma twice (one row per meaning), the entry carries all of
them and the build report lists the conflict. Nothing chooses between them.

The layer is a separate file because its sources have their own terms:
CEFR-J is free for research, education and commercial use with a citation,
and does not address redistribution; it is not CC BY-SA.

Files are read as published, checked against the sha256 pinned in the
register. The CEFR-J xlsx is read with the standard library (an xlsx is XML
in a zip), from its "ALL_sep" sheet, where the authors split slash headwords
("a.m./A.M./am/AM") into rows. The xlsx is only read after its sha256 matches the
pinned one; ElementTree never fetches external entities, and the bundled
expat (2.4 or later) limits entity expansion, so no XML dependency is added.
"""

from __future__ import annotations

import csv
import io
import re
import zipfile
import xml.etree.ElementTree as ET
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from .dictionary_keys import code_unit_key
from .manifest import SourceRegister, sha256_file

LEVELS = ("A1", "A2", "B1", "B2", "C1", "C2")

# CEFR-J part of speech -> dictionary part of speech. Auxiliaries and modals are verbs in Wiktionary.
CEFR_J_POS = {
    "noun": "noun", "verb": "verb", "adjective": "adjective", "adverb": "adverb", "pronoun": "pronoun",
    "preposition": "preposition", "determiner": "determiner", "conjunction": "conjunction", "interjection": "interjection",
    "number": "numeral", "modal auxiliary": "verb", "be-verb": "verb", "do-verb": "verb", "have-verb": "verb",
    "infinitive-to": "particle",
}
OCTANOVE_POS = {"noun": "noun", "verb": "verb", "adjective": "adjective", "adverb": "adverb", "preposition": "preposition", "conjunction": "conjunction"}
# Octanove 1.0 defects, corrected and listed in the source's `changes`.
OCTANOVE_CORRECTIONS = {("batter", ""): "noun"}  # empty part of speech; the note says "one who bats"
OCTANOVE_POS_TYPOS = {"vern": "verb"}


@dataclass(frozen=True)
class CefrSourceSpec:
    """What the Dictionary manifest says about a CEFR source (the register holds the evidence and the pinned file)."""

    id: str
    file: str
    version: str
    levels: tuple[str, ...]
    licence: dict[str, Any]
    terms: str | None
    changes: str


CEFR_J = CefrSourceSpec(
    id="cefr-j-1.6",
    file="CEFRJ_wordlist_ver1.6.zip",
    version="1.6",
    levels=("A1", "A2", "B1", "B2"),
    licence={"id": "CEFR-J-terms", "name": "CEFR-J Wordlist terms of use (not a Creative Commons licence)", "url": "https://www.cefr-j.org/download.html"},
    terms=(
        "Copyright Tono Laboratory, Tokyo University of Foreign Studies. Free for research, education and commercial use with a proper "
        "citation; a modified list may be made if this one is cited; supervision of commercial work is charged separately. "
        "Redistribution inside other datasets is not addressed. Not CC BY-SA."
    ),
    changes="Levels read from the ALL_sep sheet and matched to entries by headword and part of speech (number as numeral; modal, be-, do- and have-verbs as verb; infinitive to as particle).",
)
OCTANOVE = CefrSourceSpec(
    id="octanove-c1c2-1.0",
    file="octanove-vocabulary-profile-c1c2-1.0.csv",
    version="1.0",
    levels=("C1", "C2"),
    licence={"id": "CC-BY-SA-4.0", "name": "Creative Commons Attribution-ShareAlike 4.0 International", "url": "https://creativecommons.org/licenses/by-sa/4.0/"},
    terms=None,
    changes=(
        "Levels matched to entries by headword and part of speech; slash headwords split into one row per spelling; "
        "trailing spaces removed; part of speech 'vern' read as verb and the empty part of speech of 'batter' as noun."
    ),
)
SPECS = (CEFR_J, OCTANOVE)


class CefrInputError(ValueError):
    pass


@dataclass(frozen=True)
class CefrRow:
    headword: str
    pos: str
    level: str
    source: str
    ref: str


@dataclass
class CefrRead:
    rows: list[CefrRow] = field(default_factory=list)
    counts: Counter = field(default_factory=Counter)


_MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_RELS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"
_PACKAGE_RELS = "{http://schemas.openxmlformats.org/package/2006/relationships}"


def _xlsx_sheet(data: bytes, name: str) -> list[dict[str, str | None]]:
    """The rows of one sheet as {column letter: text}; shared strings resolved."""
    book = zipfile.ZipFile(io.BytesIO(data))
    strings = [
        "".join(node.text or "" for node in item.iter(f"{_MAIN}t"))
        for item in ET.fromstring(book.read("xl/sharedStrings.xml"))
    ] if "xl/sharedStrings.xml" in book.namelist() else []
    workbook = ET.fromstring(book.read("xl/workbook.xml"))
    targets = {rel.get("Id"): rel.get("Target") for rel in ET.fromstring(book.read("xl/_rels/workbook.xml.rels")).iter(f"{_PACKAGE_RELS}Relationship")}
    sheet = next((item for item in workbook.iter(f"{_MAIN}sheet") if item.get("name") == name), None)
    if sheet is None:
        raise CefrInputError(f'The workbook has no sheet "{name}".')
    target = targets[sheet.get(f"{_RELS}id")].lstrip("/")
    path = target if target.startswith("xl/") else f"xl/{target}"
    rows = []
    for row in ET.fromstring(book.read(path)).iter(f"{_MAIN}row"):
        values: dict[str, str | None] = {}
        for cell in row:
            column = re.match(r"[A-Z]+", cell.get("r", "")).group(0)
            value = cell.find(f"{_MAIN}v")
            if value is None:
                inline = cell.find(f"{_MAIN}is")
                values[column] = "".join(node.text or "" for node in inline.iter(f"{_MAIN}t")) if inline is not None else None
            else:
                values[column] = strings[int(value.text)] if cell.get("t") == "s" else value.text
        rows.append(values)
    return rows


def read_cefr_j(path: Path) -> CefrRead:
    with zipfile.ZipFile(path) as archive:
        workbooks = [name for name in archive.namelist() if name.endswith(".xlsx")]
        if len(workbooks) != 1:
            raise CefrInputError(f"{path.name} should hold one .xlsx file, found {workbooks}.")
        sheet = _xlsx_sheet(archive.read(workbooks[0]), "ALL_sep")
    header = sheet[0] if sheet else {}
    if (header.get("A"), header.get("B"), header.get("C")) != ("headword", "pos", "CEFR"):
        raise CefrInputError(f"Unexpected CEFR-J columns: {header}.")
    read = CefrRead()
    for row in sheet[1:]:
        headword, pos, level = (row.get("A") or "").strip(), (row.get("B") or "").strip(), (row.get("C") or "").strip()
        read.counts["rows"] += 1
        mapped = CEFR_J_POS.get(pos)
        if not headword or level not in CEFR_J.levels or mapped is None:
            read.counts["rows not used"] += 1
            continue
        read.rows.append(CefrRow(headword, mapped, level, CEFR_J.id, f"{headword} ({pos})"))
    return read


def cefr_j_spelling_sets(path: Path) -> list[tuple[tuple[str, ...], str]]:
    """Slash headwords of the CEFR-J ALL sheet ("colour/color", noun): spellings the authors list as one item.
    Used to choose spelling-variant pairs for a pilot, not for levels."""
    with zipfile.ZipFile(path) as archive:
        workbook = next(name for name in archive.namelist() if name.endswith(".xlsx"))
        sheet = _xlsx_sheet(archive.read(workbook), "ALL")
    sets = []
    for row in sheet[1:]:
        headword, pos = (row.get("A") or "").strip(), CEFR_J_POS.get((row.get("B") or "").strip())
        if "/" in headword and pos:
            sets.append((tuple(part.strip() for part in headword.split("/") if part.strip()), pos))
    return sets


def read_octanove(path: Path) -> CefrRead:
    read = CefrRead()
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        if reader.fieldnames != ["headword", "pos", "CEFR", "notes"]:
            raise CefrInputError(f"Unexpected Octanove columns: {reader.fieldnames}.")
        for row in reader:
            read.counts["rows"] += 1
            raw_headword, raw_pos, level = row["headword"], row["pos"].strip(), row["CEFR"].strip()
            headword = raw_headword.strip()
            if headword != raw_headword:
                read.counts["corrected: trailing spaces"] += 1
            pos = OCTANOVE_CORRECTIONS.get((headword, raw_pos)) or OCTANOVE_POS_TYPOS.get(raw_pos) or raw_pos
            if pos != raw_pos:
                read.counts["corrected: part of speech"] += 1
            mapped = OCTANOVE_POS.get(pos)
            if not headword or level not in OCTANOVE.levels or mapped is None:
                read.counts["rows not used"] += 1
                continue
            note = f"; {row['notes'].strip()}" if row["notes"].strip() else ""
            spellings = [part.strip() for part in headword.split("/") if part.strip()]
            if len(spellings) > 1:
                read.counts["split: slash headwords"] += 1
            for spelling in spellings:
                read.rows.append(CefrRow(spelling, mapped, level, OCTANOVE.id, f"{headword} ({raw_pos or 'no part of speech'}){note}"[:200]))
    return read


def load_cefr_sources(register: SourceRegister, raw_dir: Path, *, octanove_only: bool = False) -> tuple[list[tuple[CefrSourceSpec, dict[str, Any]]], list[CefrRow], Counter]:
    """The CEFR sources, checked against the register, and their rows. A file whose sha256 is
    not the pinned one stops the build: a silently different version would mislabel levels."""
    sources, rows, counts = [], [], Counter()
    for spec, reader in ((CEFR_J, read_cefr_j), (OCTANOVE, read_octanove)):
        if octanove_only and spec != OCTANOVE:
            continue
        source = register.sources.get(spec.id)
        if source is None or source["status"] not in ("approved", "approved_internal"):
            raise CefrInputError(f"Source '{spec.id}' is not usable in the register ({source['status'] if source else 'missing'}).")
        pinned = {item["name"]: item["sha256"] for item in source.get("files", [])}
        path = raw_dir / spec.id / spec.file
        if spec.file not in pinned:
            raise CefrInputError(f"The register pins no file {spec.file} for '{spec.id}'.")
        if not path.is_file():
            raise CefrInputError(f"{spec.id}: {path.name} is missing from raw/{spec.id}/.")
        actual = sha256_file(path)
        if actual != pinned[spec.file]:
            raise CefrInputError(f"{spec.id}: {spec.file} has sha256 {actual}, not the pinned {pinned[spec.file]}.")
        read = reader(path)
        counts.update({f"{spec.id}: {name}": value for name, value in read.counts.items()})
        sources.append((spec, source))
        rows.extend(read.rows)
    return sources, rows, counts


@dataclass
class CefrLayer:
    entries: list[dict[str, Any]]
    counts: Counter
    conflicts: list[dict[str, Any]]


def build_layer(entries: list[dict[str, Any]], rows: list[CefrRow]) -> CefrLayer:
    """Assessments for the entries of a build, by exact headword and part of speech."""
    by_key: dict[tuple[str, str], list[CefrRow]] = {}
    for row in rows:
        by_key.setdefault((row.headword, row.pos), []).append(row)
    versions = {spec.id: spec.version for spec in SPECS}
    order = {spec.id: position for position, spec in enumerate(SPECS)}
    layer, counts, conflicts = [], Counter(), []
    for entry in sorted(entries, key=lambda item: code_unit_key(item["id"])):
        matched = by_key.get((entry["lemma"], entry["partOfSpeech"]), [])
        assessments: dict[tuple[str, str], dict[str, Any]] = {}
        for row in matched:
            key = (row.source, row.level)
            if key not in assessments:
                assessments[key] = {"level": row.level, "source": row.source, "sourceVersion": versions[row.source], "certainty": "listed", "ref": row.ref}
        if not assessments:
            continue
        items = sorted(assessments.values(), key=lambda item: (order[item["source"]], LEVELS.index(item["level"])))
        layer.append({"entryId": entry["id"], "assessments": items})
        levels = sorted({item["level"] for item in items}, key=LEVELS.index)
        sources = sorted({item["source"] for item in items}, key=order.__getitem__)
        if len(levels) > 1:
            conflicts.append({"entryId": entry["id"], "levels": levels, "sources": sources, "assessments": [f"{item['source']} {item['level']}" for item in items]})
            counts["entries with more than one level"] += 1
            counts["of which between sources" if len(sources) > 1 else "of which within one source"] += 1
    return CefrLayer(layer, counts, conflicts)
