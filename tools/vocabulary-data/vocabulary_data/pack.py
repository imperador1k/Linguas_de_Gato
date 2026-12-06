"""From reviewed content to an app pack, and the screening of pilot candidates.

Two steps of the content workflow live here (the earlier ones, collecting,
normalising, deduplicating and ranking candidates, are the run/pilot/review
commands):

screen-pilot
    Gives every candidate of a pilot review package one decision with a reason:
    selected (its lemma is an entry of the pack source), in another shipped pack,
    or one of the reason codes in a tracked screening file. A candidate with no
    decision, or a decision for a lemma the package does not contain, is an
    error, so the screening always accounts for the whole package.

build-pack
    Expands a reviewed pack source (content/*.json: compact, hand-written,
    original content) into the app's pack format, attaches frequency ranks from
    a redistributable run, checks content rules the app schema cannot express
    (answers, definitions that give the answer away, translations that cannot be
    typed, Brazilian Portuguese spellings, ids that a previous version shipped),
    and writes the pack and its catalogue entry.

Nothing here invents content: translations, definitions, examples, levels and
topics come only from the reviewed source. CEFR levels are recorded as the
author's estimates.
"""

from __future__ import annotations

import csv
import io
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

from .manifest import GOOGLE
from .outputs import RESTRICTED_MARKERS, OutputError, portable_path

SOURCE_FORMAT = "linguas-de-gato-pack-source"
SCREENING_FORMAT = "linguas-de-gato-pilot-screening"
PACK_FORMAT = "linguas-de-gato-vocabulary-pack"
INDEX_FORMAT = "linguas-de-gato-vocabulary-index"

# Mirrors packages/shared/src/contracts/vocabulary-pack.ts (the app re-validates every pack).
PARTS_OF_SPEECH = ("noun", "verb", "adjective", "adverb", "preposition", "conjunction", "pronoun", "determiner", "interjection", "phrase")
KINDS = ("word", "phrasal_verb", "idiom", "collocation", "expression")
TOPICS = ("everyday", "food", "technology", "travel", "work", "health", "education", "nature", "home", "emotions", "money")
REGISTERS = ("formal", "neutral", "informal")
CEFR = ("A1", "A2", "B1", "B2", "C1", "C2")
POS_ABBREVIATIONS = {
    "noun": "n", "verb": "v", "adjective": "adj", "adverb": "adv", "preposition": "prep", "conjunction": "conj",
    "pronoun": "pron", "determiner": "det", "interjection": "int", "phrase": "ph",
}
VERB_FORM_LABELS = ("third person", "past", "-ing", "past participle")
LIMITS = {"word": 60, "definition": 300, "sentence": 300, "translation": 80, "translations": 6, "accepted": 6, "contexts": 6, "senses": 8, "entry_id": 48, "sense_id": 16, "context_id": 24}
GAP = "___"
_ID = re.compile(r"^[a-z0-9][a-z0-9:._-]*$")
# Spellings and words that are Brazilian rather than European Portuguese. A guard against slips, not a proof of pt-PT.
BRAZILIAN_FORMS = (
    "ônibus", "trem", "celular", "contato", "registro", "banheiro", "geladeira", "xícara", "sorvete", "usuário",
    "tela", "arquivo", "brigar", "econômico", "acadêmico", "gerência", "fato", "time", "garoto", "moça",
)

SCREENING_COLUMNS = ["pilot_index", "candidate_id", "lemma", "part_of_speech", "inclusion_group", "google_books_rank", "decision", "decided_by", "reason"]


# --------------------------------------------------------------------------- helpers


def _read_json(path: Path) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError as error:
        raise OutputError(f"Missing file: {portable_path(path)}") from error
    except json.JSONDecodeError as error:
        raise OutputError(f"{portable_path(path)} is not valid JSON: {error}") from error


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", text.replace("’", "'").strip().lower())


def _mentions(text: str, phrase: str) -> bool:
    """Whole-word (or whole-phrase) match, case-insensitive."""
    return re.search(rf"(?<![\w'-]){re.escape(_norm(phrase))}(?![\w'-])", _norm(text)) is not None


def pack_json(document: Any) -> str:
    """Same layout as JSON.stringify(document, null, 2) plus a final newline, so diffs stay small."""
    return json.dumps(document, ensure_ascii=False, indent=2) + "\n"


# --------------------------------------------------------------------------- frequency


def load_ranks(run_dir: Path) -> dict[str, int]:
    """Google Books ranks by normalised form, from a redistributable run only (restricted ranks must never ship)."""
    document = _read_json(run_dir / "candidates.json")
    if document.get("profile") != "redistributable":
        raise OutputError(f"{portable_path(run_dir)} is not a redistributable run; only redistributable ranks may go into a pack.")
    ranks: dict[str, int] = {}
    for candidate in document.get("candidates", []):
        rank = ((candidate.get("frequency") or {}).get(GOOGLE) or {}).get("rank")
        form = candidate.get("normalized_form")
        if isinstance(rank, int) and isinstance(form, str):
            ranks[form] = min(rank, ranks.get(form, rank))
    return ranks


# --------------------------------------------------------------------------- expansion


def _forms(raw: dict[str, Any]) -> dict[str, str]:
    lemma = raw["lemma"]
    forms: dict[str, str] = {}
    if "verb" in raw:
        values = raw["verb"]
        if not isinstance(values, list) or not 3 <= len(values) <= 4:
            raise OutputError(f"{lemma}: 'verb' must list third person, past, -ing and optionally past participle.")
        labelled = dict(zip(VERB_FORM_LABELS, values))
        # Same key order as the packs built before this tool.
        for label in ("third person", "past", "past participle", "-ing"):
            value = labelled.get(label)
            if value and value != lemma:
                forms[label] = value
    for label, value in (raw.get("forms") or {}).items():
        if value != lemma:
            forms[label] = value
    return forms


def expand_entry(raw: dict[str, Any], author_source: str, ranks: dict[str, int] | None) -> dict[str, Any]:
    lemma, pos = raw["lemma"], raw["pos"]
    if pos not in POS_ABBREVIATIONS:
        raise OutputError(f"{lemma}: unknown part of speech {pos!r}.")
    slug = _slug(lemma)
    context_base = f"{slug}-{POS_ABBREVIATIONS[pos]}"
    counter = 0
    senses = []
    for index, sense in enumerate(raw["senses"], start=1):
        contexts = []
        for item in sense.get("ctx", []):
            sentence, answer, *rest = item
            counter += 1
            context = {"id": f"{context_base}-{counter}", "sentence": sentence, "answer": answer}
            if rest and rest[0]:
                context["accepted"] = list(rest[0])
            contexts.append(context)
        expanded = {"id": f"s{index}", "translations": {"pt-PT": list(sense["pt"])}, "definition": sense["def"]}
        if sense.get("accepted"):
            expanded["accepted"] = list(sense["accepted"])
        expanded["register"] = sense.get("register", "neutral")
        expanded["contexts"] = contexts
        senses.append(expanded)
    entry: dict[str, Any] = {"id": f"en:{slug}:{pos}", "lemma": lemma, "partOfSpeech": pos, "kind": raw.get("kind", "word"), "forms": _forms(raw)}
    if raw.get("variants"):
        entry["variants"] = list(raw["variants"])
    entry["topics"] = list(raw["topics"])
    entry["cefr"] = {"level": raw["level"], "source": author_source, "certainty": "estimated"}
    rank = ranks.get(_norm(lemma)) if ranks is not None and " " not in lemma else None
    if rank is not None:
        entry["frequency"] = {"rank": rank, "source": GOOGLE}
    entry["difficulty"] = raw["difficulty"]
    entry["senses"] = senses
    return entry


def build_pack(source: dict[str, Any], ranks: dict[str, int] | None) -> dict[str, Any]:
    if source.get("format") != SOURCE_FORMAT or source.get("formatVersion") != 1:
        raise OutputError(f"Not a pack source (expected format {SOURCE_FORMAT!r}, version 1).")
    meta = source["pack"]
    author = meta["authorSource"]
    entries = [expand_entry(raw, author["id"], ranks) for raw in source["entries"]]
    sources = [author]
    if any("frequency" in entry for entry in entries):
        sources.append(meta["frequencySource"])
    return {
        "format": PACK_FORMAT,
        "schemaVersion": 1,
        "id": meta["id"],
        "version": meta["version"],
        "language": meta["language"],
        "title": meta["title"],
        "description": meta["description"],
        "demo": meta["demo"],
        "licence": meta["licence"],
        "sources": sources,
        "entries": entries,
    }


# --------------------------------------------------------------------------- validation


def _check_text(problems: list[str], where: str, value: Any, limit: int) -> None:
    if not isinstance(value, str) or not value.strip():
        problems.append(f"{where}: missing text.")
    elif len(value) > limit:
        problems.append(f"{where}: {len(value)} characters (limit {limit}).")


def validate_source(source: dict[str, Any]) -> list[str]:
    """Rules on the hand-written source that the expanded pack no longer shows (groups, origins, allowed levels)."""
    problems: list[str] = []
    groups = set(source.get("groups", []))
    origins = set(source.get("origins", []))
    levels = set(source.get("levels", CEFR))
    for index, raw in enumerate(source.get("entries", [])):
        where = f"entry {index + 1} ({raw.get('lemma', '?')})"
        if groups and raw.get("group") not in groups:
            problems.append(f"{where}: group {raw.get('group')!r} is not one of {sorted(groups)}.")
        if origins and raw.get("origin") not in origins:
            problems.append(f"{where}: origin {raw.get('origin')!r} is not one of {sorted(origins)}.")
        if raw.get("level") not in levels:
            problems.append(f"{where}: level {raw.get('level')!r} is outside {sorted(levels)}.")
    return problems


def validate_pack(pack: dict[str, Any], previous: dict[str, Any] | None = None) -> list[str]:
    problems: list[str] = []
    _check_text(problems, "title", pack.get("title"), 80)
    _check_text(problems, "description", pack.get("description"), 300)
    _check_text(problems, "licence attribution", (pack.get("licence") or {}).get("attribution"), 300)
    source_ids = {source["id"] for source in pack.get("sources", [])}
    seen_entries: set[str] = set()
    seen_lemmas: set[tuple[str, str]] = set()
    seen_contexts: set[str] = set()
    first_translations: dict[str, str] = {}
    for entry in pack.get("entries", []):
        entry_id = entry["id"]
        where = entry_id
        if entry_id in seen_entries:
            problems.append(f"{where}: duplicate entry id.")
        seen_entries.add(entry_id)
        if len(entry_id) > LIMITS["entry_id"] or not _ID.match(entry_id):
            problems.append(f"{where}: invalid entry id.")
        key = (_norm(entry["lemma"]), entry["partOfSpeech"])
        if key in seen_lemmas:
            problems.append(f"{where}: the same lemma and part of speech appear twice.")
        seen_lemmas.add(key)
        _check_text(problems, f"{where} lemma", entry["lemma"], LIMITS["word"])
        if entry["partOfSpeech"] not in PARTS_OF_SPEECH:
            problems.append(f"{where}: unknown part of speech.")
        if entry["kind"] not in KINDS:
            problems.append(f"{where}: unknown kind {entry['kind']!r}.")
        if not 1 <= len(entry["topics"]) <= 4 or any(topic not in TOPICS for topic in entry["topics"]):
            problems.append(f"{where}: topics must be 1–4 of {TOPICS}.")
        if len(set(entry["topics"])) != len(entry["topics"]):
            problems.append(f"{where}: repeated topic.")
        cefr = entry.get("cefr") or {}
        if cefr.get("level") not in CEFR or cefr.get("source") not in source_ids:
            problems.append(f"{where}: CEFR needs a valid level and a listed source.")
        frequency = entry.get("frequency")
        if frequency and frequency.get("source") not in source_ids:
            problems.append(f"{where}: frequency source is not listed in the pack sources.")
        if not isinstance(entry.get("difficulty"), int) or not 1 <= entry["difficulty"] <= 5:
            problems.append(f"{where}: difficulty must be 1–5.")
        written = {_norm(entry["lemma"]), *(_norm(form) for form in entry["forms"].values()), *(_norm(variant) for variant in entry.get("variants", []))}
        for label, form in entry["forms"].items():
            _check_text(problems, f"{where} form {label}", form, LIMITS["word"])
        if not 1 <= len(entry["senses"]) <= LIMITS["senses"]:
            problems.append(f"{where}: needs 1–{LIMITS['senses']} senses.")
        for sense in entry["senses"]:
            sense_where = f"{where}/{sense['id']}"
            if len(sense["id"]) > LIMITS["sense_id"]:
                problems.append(f"{sense_where}: sense id too long.")
            translations = sense["translations"].get("pt-PT") or []
            if not 1 <= len(translations) <= LIMITS["translations"]:
                problems.append(f"{sense_where}: needs 1–{LIMITS['translations']} pt-PT translations.")
            if len({_norm(text) for text in translations}) != len(translations):
                problems.append(f"{sense_where}: repeated translation.")
            for text in translations:
                _check_text(problems, f"{sense_where} translation", text, LIMITS["translation"])
                # Recognition mode compares typed answers with these strings, so each must be typeable as written.
                if re.search(r"[()\[\]/;…]|\.\.\.", text):
                    problems.append(f"{sense_where}: translation {text!r} has brackets, slashes or ellipses; write each alternative separately.")
                for form in BRAZILIAN_FORMS:
                    if _mentions(text, form):
                        problems.append(f"{sense_where}: translation {text!r} uses {form!r}, a Brazilian Portuguese form.")
            if translations:
                first = _norm(translations[0])
                if first in first_translations:
                    problems.append(f"{sense_where}: first translation {translations[0]!r} is also the first translation of {first_translations[first]}.")
                first_translations[first] = sense_where
            definition = sense.get("definition")
            _check_text(problems, f"{sense_where} definition", definition, LIMITS["definition"])
            accepted = sense.get("accepted", [])
            if len(accepted) > LIMITS["accepted"]:
                problems.append(f"{sense_where}: more than {LIMITS['accepted']} accepted answers.")
            for alternative in accepted:
                if _norm(alternative) in written:
                    problems.append(f"{sense_where}: accepted answer {alternative!r} is the lemma, a form or a variant.")
            if isinstance(definition, str):
                # In Definition mode the definition is the prompt: it must not contain an answer that would be marked correct.
                for answer in sorted(written | {_norm(text) for text in accepted}):
                    if _mentions(definition, answer):
                        problems.append(f"{sense_where}: definition gives away {answer!r}.")
            if sense.get("register") not in REGISTERS:
                problems.append(f"{sense_where}: unknown register.")
            contexts = sense.get("contexts", [])
            if not 1 <= len(contexts) <= LIMITS["contexts"]:
                problems.append(f"{sense_where}: needs 1–{LIMITS['contexts']} context sentences.")
            for context in contexts:
                context_where = f"{sense_where}/{context['id']}"
                if context["id"] in seen_contexts:
                    problems.append(f"{context_where}: duplicate context id.")
                seen_contexts.add(context["id"])
                if len(context["id"]) > LIMITS["context_id"] or not _ID.match(context["id"]):
                    problems.append(f"{context_where}: invalid context id.")
                _check_text(problems, f"{context_where} sentence", context["sentence"], LIMITS["sentence"])
                if context["sentence"].count(GAP) != 1:
                    problems.append(f"{context_where}: needs exactly one {GAP}.")
                if _norm(context["answer"]) not in written:
                    problems.append(f"{context_where}: answer {context['answer']!r} is not the lemma, a listed form or a variant.")
                options = context.get("accepted", [])
                if len(options) > LIMITS["accepted"]:
                    problems.append(f"{context_where}: more than {LIMITS['accepted']} accepted answers.")
                if _norm(context["answer"]) in {_norm(option) for option in options}:
                    problems.append(f"{context_where}: the answer is repeated in its accepted list.")
    if previous is not None:
        problems.extend(compatibility_problems(previous, pack))
    blob = pack_json(pack).lower()
    for marker in RESTRICTED_MARKERS:
        if marker in blob:
            problems.append(f"Pack mentions {marker!r}: restricted data must never reach an app pack.")
    return problems


def compatibility_problems(previous: dict[str, Any], current: dict[str, Any]) -> list[str]:
    """Learners' progress points at entry and sense ids: a new version must keep every one it shipped before."""
    problems: list[str] = []
    if previous.get("id") != current.get("id"):
        return [f"Pack id changed from {previous.get('id')!r} to {current.get('id')!r}."]
    if _version(current.get("version", "0.0.0")) <= _version(previous.get("version", "0.0.0")):
        problems.append(f"Version {current.get('version')} must be higher than the previous {previous.get('version')}.")
    senses = {entry["id"]: {sense["id"] for sense in entry["senses"]} for entry in current["entries"]}
    for entry in previous.get("entries", []):
        if entry["id"] not in senses:
            problems.append(f"{entry['id']}: shipped in {previous.get('version')} but missing now.")
            continue
        for sense in entry["senses"]:
            if sense["id"] not in senses[entry["id"]]:
                problems.append(f"{entry['id']}/{sense['id']}: shipped in {previous.get('version')} but missing now.")
    return problems


def _version(text: str) -> tuple[int, ...]:
    return tuple(int(part) for part in text.split("."))


def pack_summary(pack: dict[str, Any], source: dict[str, Any]) -> str:
    entries = pack["entries"]
    raw = source["entries"]
    lines = [f"{pack['title']} {pack['version']}: {len(entries)} entries, {sum(len(entry['senses']) for entry in entries)} senses, "
             f"{sum(len(sense['contexts']) for entry in entries for sense in entry['senses'])} context sentences."]
    for label, counter in (
        ("group", Counter(item.get("group") for item in raw)),
        ("origin", Counter(item.get("origin") for item in raw)),
        ("level", Counter(entry["cefr"]["level"] for entry in entries)),
        ("part of speech", Counter(entry["partOfSpeech"] for entry in entries)),
        ("kind", Counter(entry["kind"] for entry in entries)),
    ):
        lines.append(f"  by {label}: " + ", ".join(f"{key} {count}" for key, count in sorted(counter.items(), key=lambda item: (-item[1], str(item[0])))))
    ranked = sum(1 for entry in entries if "frequency" in entry)
    lines.append(f"  with a Google Books rank: {ranked} (single words only)")
    return "\n".join(lines)


def write_pack(source_path: Path, out_path: Path, index_path: Path | None, run_dir: Path | None, allow_removals: bool = False) -> tuple[dict[str, Any], list[str]]:
    source = _read_json(source_path)
    ranks = load_ranks(run_dir) if run_dir is not None else None
    pack = build_pack(source, ranks)
    previous = _read_json(out_path) if out_path.exists() else None
    if previous is not None and previous.get("version") == pack["version"]:
        # Rebuilding the same version: compare with itself only for removals, not for the version bump.
        problems = validate_pack(pack) + [p for p in compatibility_problems(previous, pack) if "must be higher" not in p]
    else:
        problems = validate_pack(pack, previous)
    problems = validate_source(source) + problems
    if allow_removals:
        problems = [problem for problem in problems if "missing now" not in problem]
    if problems:
        return pack, problems
    out_path.write_text(pack_json(pack), encoding="utf-8", newline="\n")
    if index_path is not None:
        update_index(index_path, pack, out_path)
    return pack, []


def update_index(index_path: Path, pack: dict[str, Any], pack_path: Path) -> None:
    index = _read_json(index_path)
    if index.get("format") != INDEX_FORMAT:
        raise OutputError(f"{portable_path(index_path)} is not a vocabulary index.")
    relative = pack_path.resolve().relative_to(index_path.resolve().parent).as_posix()
    record = {
        "id": pack["id"], "version": pack["version"], "language": pack["language"], "title": pack["title"],
        "description": pack["description"], "demo": pack["demo"], "entryCount": len(pack["entries"]), "path": relative,
    }
    packs = index["packs"]
    for position, existing in enumerate(packs):
        if existing["id"] == pack["id"]:
            packs[position] = record
            break
    else:
        packs.insert(0, record)
    index_path.write_text(pack_json(index), encoding="utf-8", newline="\n")


# --------------------------------------------------------------------------- pilot screening


def _rank_from(rankings: str) -> int | None:
    match = re.search(rf"{re.escape(GOOGLE)}:rank=(\d+)", rankings or "")
    return int(match.group(1)) if match else None


def screen_pilot(review_rows: list[dict[str, str]], screening: dict[str, Any], pack_lemmas: set[str], other_lemmas: set[str]) -> tuple[list[dict[str, Any]], list[str]]:
    if screening.get("format") != SCREENING_FORMAT:
        raise OutputError(f"Not a screening file (expected format {SCREENING_FORMAT!r}).")
    reasons: dict[str, str] = screening["reasons"]
    problems: list[str] = []
    manual: dict[str, str] = {}
    for code, lemmas in screening.get("decisions", {}).items():
        if code not in reasons or code in {"selected", "in_other_pack"}:
            problems.append(f"Decision list {code!r} is not a manual reason code.")
            continue
        for lemma in lemmas:
            key = _norm(lemma)
            if key in manual:
                problems.append(f"{lemma!r} has two decisions ({manual[key]}, {code}).")
            manual[key] = code
    for group, code in screening.get("groupDefaults", {}).items():
        if code not in reasons:
            problems.append(f"Group default for {group!r} uses unknown reason {code!r}.")
    rows: list[dict[str, Any]] = []
    seen: set[str] = set()
    for row in review_rows:
        lemma = _norm(row.get("proposed_lemma") or row.get("normalized_form") or "")
        seen.add(lemma)
        group = row.get("inclusion_group", "")
        if lemma in pack_lemmas:
            code, by = "selected", "pack source"
            if lemma in manual:
                problems.append(f"{lemma!r} is in the pack but also has the manual decision {manual[lemma]!r}.")
        elif lemma in other_lemmas:
            code, by = "in_other_pack", "other shipped pack"
        elif lemma in manual:
            code, by = manual[lemma], "screening file"
        elif group in screening.get("groupDefaults", {}):
            code, by = screening["groupDefaults"][group], f"group default ({group})"
        else:
            problems.append(f"{lemma!r} ({group}) has no decision.")
            code, by = "", ""
        rows.append({
            "pilot_index": row.get("pilot_index", ""), "candidate_id": row.get("candidate_id", ""), "lemma": lemma,
            "part_of_speech": row.get("part_of_speech", ""), "inclusion_group": group,
            "google_books_rank": _rank_from(row.get("source_rankings", "")), "decision": code, "decided_by": by,
            "reason": reasons.get(code, ""),
        })
    for lemma in sorted(set(manual) - seen):
        problems.append(f"Screening decides {lemma!r}, which is not in the review package (typo?).")
    return rows, problems


def screening_report(rows: list[dict[str, Any]], reasons: dict[str, str]) -> str:
    counts = Counter(row["decision"] for row in rows)
    lines = ["# Pilot screening for the pack", "", f"{len(rows)} candidates, each with one decision.", "", "| Decision | Count | Meaning |", "| --- | ---: | --- |"]
    for code in reasons:
        lines.append(f"| `{code}` | {counts.get(code, 0)} | {reasons[code]} |")
    lines += ["", "## Selected", ""]
    selected = sorted((row for row in rows if row["decision"] == "selected"), key=lambda row: row["google_books_rank"] or 0)
    lines.append(", ".join(f"{row['lemma']} ({row['google_books_rank']})" for row in selected) or "None.")
    lines += ["", "## By inclusion group", "", "| Group | " + " | ".join(reasons) + " |", "| --- |" + " ---: |" * len(reasons)]
    by_group: dict[str, Counter] = {}
    for row in rows:
        by_group.setdefault(row["inclusion_group"], Counter())[row["decision"]] += 1
    for group in sorted(by_group):
        lines.append(f"| {group} | " + " | ".join(str(by_group[group].get(code, 0)) for code in reasons) + " |")
    lines += ["", "Ranks are Google Books Ngram ranks (English 20120701, 1950–2008) via top-english-wordlists, CC BY 3.0.", ""]
    return "\n".join(lines)


def screening_csv(rows: list[dict[str, Any]]) -> str:
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=SCREENING_COLUMNS, lineterminator="\n")
    writer.writeheader()
    for row in rows:
        writer.writerow({key: "" if row[key] is None else row[key] for key in SCREENING_COLUMNS})
    return buffer.getvalue()


def pack_lemmas(path: Path) -> set[str]:
    document = _read_json(path)
    entries = document.get("entries", [])
    lemmas = {_norm(entry["lemma"]) for entry in entries}
    for entry in entries:
        lemmas.update(_norm(variant) for variant in entry.get("variants", []))
    return lemmas


def write_screening(review_csv: Path, screening_path: Path, source_path: Path, other_packs: list[Path], out_dir: Path) -> tuple[list[dict[str, Any]], list[str]]:
    with review_csv.open(encoding="utf-8", newline="") as handle:
        review_rows = list(csv.DictReader(handle))
    screening = _read_json(screening_path)
    source = _read_json(source_path)
    in_pack = {_norm(raw["lemma"]) for raw in source["entries"]} | {_norm(v) for raw in source["entries"] for v in raw.get("variants", [])}
    others: set[str] = set()
    for path in other_packs:
        others |= pack_lemmas(path)
    rows, problems = screen_pilot(review_rows, screening, in_pack, others)
    # Entries said to come from the pilot must really be selected from it.
    selected = {row["lemma"] for row in rows if row["decision"] == "selected"}
    for raw in source["entries"]:
        if raw.get("origin") == "pilot" and _norm(raw["lemma"]) not in selected:
            problems.append(f"{raw['lemma']!r} has origin 'pilot' but is not a candidate of this review package.")
    if problems:
        return rows, problems
    if out_dir.exists() and any(out_dir.iterdir()):
        raise OutputError(f"{portable_path(out_dir)} already contains files; choose a new folder.")
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "screening.csv").write_text(screening_csv(rows), encoding="utf-8", newline="\n")
    (out_dir / "screening.md").write_text(screening_report(rows, screening["reasons"]), encoding="utf-8", newline="\n")
    return rows, []
