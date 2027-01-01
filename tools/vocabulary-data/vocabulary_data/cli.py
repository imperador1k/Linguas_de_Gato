"""Command line.

Run from tools/vocabulary-data with the pipeline's Python environment. The
configuration decides the profile; outputs always land under output/<profile>/.

    python -m vocabulary_data check-sources                       # Profile A (config/pipeline.json)
    python -m vocabulary_data run --out run-1                     # -> output/restricted/run-1
    python -m vocabulary_data --config config/redistributable.json run --out run-1
                                                                  # -> output/redistributable/run-1
    python -m vocabulary_data --config config/redistributable.json propose-pilot --run run-1 --out pilot-1
    python -m vocabulary_data crosscheck-pilot --pilot pilot-1 --run run-1 --out crosscheck-1
    python -m vocabulary_data validate output/restricted/run-1
    python -m vocabulary_data compare output/restricted/run-1 output/restricted/run-2
    python -m vocabulary_data screen-pilot --out screening-1             # -> output/redistributable/screening-1
    python -m vocabulary_data build-pack --run final-c                   # content/core-b1-b2.json -> app pack
    python -m vocabulary_data build-dictionary --input tests/fixtures/dictionary/wiktextract-sample.jsonl --version 0.1.0 --out sample-1
                                                                  # -> output/dictionary/sample-1 (docs/DICTIONARY.md)
    python -m vocabulary_data validate-dictionary output/dictionary/sample-1
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

from . import PIPELINE_VERSION
from .crosscheck import write_crosscheck
from .dictionary import DEFAULT_SHARD_SIZE, DictionaryBuildError, build_dictionary, refuse_public_development_build, validate_dictionary, write_build
from .dictionary_cefr import CefrInputError, load_cefr_sources
from .dictionary_corrections import CorrectionError, load_corrections
from .dictionary_expansion import FREQUENCY_SOURCE, SelectionError, load_ranks, run_expansion, selection_links, selection_sources
from .dictionary_ids import RegistryError, load_registry
from .wiktextract import DictionaryInputError, load_categories, load_selection
from .fetch import SourceError, fetch_source, verify_source
from .manifest import TOOL_ROOT, ManifestError, enabled_sources, load_config, load_register
from .outputs import OutputError, compare_runs, portable_path, profile_root, validate_run, write_run
from .pack import pack_summary, write_pack, write_screening
from .pilot import write_pilot
from .review import validate_review, write_review
from .pipeline import run_pipeline

DEFAULT_REGISTER = TOOL_ROOT / "sources" / "manifest.json"
DEFAULT_CONFIG = TOOL_ROOT / "config" / "pipeline.json"


def _setup(args: argparse.Namespace):
    register = load_register(Path(args.sources))
    config, config_sha = load_config(Path(args.config), register)
    raw_dir = (TOOL_ROOT / config["raw_dir"]).resolve()
    return register, config, config_sha, raw_dir


def _folder(name: str, profile: str) -> Path:
    """A bare name is a folder under output/<profile>/; a path is taken as given (and must still be inside it)."""
    path = Path(name)
    if len(path.parts) == 1 and not path.is_absolute():
        return profile_root(profile) / name
    return path if path.is_absolute() else (Path.cwd() / path).resolve()


def cmd_check_sources(args: argparse.Namespace) -> int:
    register, config, config_sha, raw_dir = _setup(args)
    print(f"Source register OK ({len(register.sources)} sources). Configuration OK: profile {config['profile']} (sha256 {config_sha[:12]}…).")
    for source_id, source in sorted(register.sources.items()):
        print(f"- {source_id}: {source['status']}, distribution {source['distribution']}, profiles {', '.join(source.get('profiles', [])) or 'none'}, licence {source['licence']['id']}")
    failures = 0
    for source_id in enabled_sources(config):
        try:
            for item in verify_source(register, source_id, raw_dir):
                checksum = item.get("sha256") or item.get("content_sha256")
                print(f"  verified {item['file']} sha256 {checksum[:12]}…")
        except SourceError as error:
            failures += 1
            print(f"  NOT READY: {error}")
    return 1 if failures else 0


def cmd_fetch(args: argparse.Namespace) -> int:
    register, config, _, raw_dir = _setup(args)
    targets = enabled_sources(config) if args.all else [args.source]
    for source_id in targets:
        for line in fetch_source(register, source_id, raw_dir):
            print(line)
    return 0


def cmd_run(args: argparse.Namespace) -> int:
    register, config, config_sha, raw_dir = _setup(args)
    out_dir = _folder(args.out, config["profile"])
    result = run_pipeline(config, register, raw_dir)
    manifest = write_run(out_dir, result, config, Path(args.config), config_sha, Path(args.sources), PIPELINE_VERSION)
    retained = sum(1 for candidate in result.candidates if candidate.status == "retained")
    print(f"Wrote {portable_path(out_dir)}: profile {result.profile}, {len(result.candidates)} candidates, {retained} retained. Distribution: {manifest['distribution']}.")
    problems = validate_run(out_dir)
    for problem in problems:
        print(f"  VALIDATION: {problem}")
    return 1 if problems else 0


def cmd_propose_pilot(args: argparse.Namespace) -> int:
    _register, config, _sha, _raw = _setup(args)
    if config["profile"] != "redistributable" or "pilot" not in config:
        raise ManifestError("propose-pilot needs the redistributable configuration (--config config/redistributable.json) with a 'pilot' section.")
    run_dir = _folder(args.run, "redistributable")
    out_dir = _folder(args.out, "redistributable")
    write_pilot(run_dir, out_dir, config["pilot"])
    report = (out_dir / "pilot-report.md").read_text(encoding="utf-8").splitlines()[2]
    print(f"Wrote {portable_path(out_dir)}. {report}")
    return 0


def cmd_crosscheck_pilot(args: argparse.Namespace) -> int:
    pilot_dir = _folder(args.pilot, "redistributable")
    run_dir = _folder(args.run, "restricted")
    out_dir = _folder(args.out, "restricted")
    write_crosscheck(pilot_dir, run_dir, out_dir)
    print(f"Wrote {portable_path(out_dir)} (restricted, local only).")
    return 0


def cmd_review_package(args: argparse.Namespace) -> int:
    pilot_dir = _folder(args.pilot, "redistributable")
    run_dir = _folder(args.run, "redistributable")
    out_dir = _folder(args.out, "redistributable")
    write_review(pilot_dir, run_dir, out_dir, Path(args.checklist), args.batches, replace=args.replace)
    problems = validate_review(out_dir, pilot_dir)
    print(f"Wrote {portable_path(out_dir)} (redistributable review package).")
    for problem in problems:
        print(f"  VALIDATION: {problem}")
    return 1 if problems else 0


def cmd_validate_review(args: argparse.Namespace) -> int:
    problems = validate_review(_folder(args.package, "redistributable"), _folder(args.pilot, "redistributable"))
    for problem in problems:
        print(f"- {problem}")
    if not problems:
        print("Review package is complete: every pilot candidate exactly once (all and batches), traceable, review columns empty, no restricted traces.")
    return 1 if problems else 0


def cmd_validate(args: argparse.Namespace) -> int:
    problems = validate_run(Path(args.run))
    if problems:
        for problem in problems:
            print(f"- {problem}")
        return 1
    print("Run outputs are consistent: checksums, JSON/CSV agreement, statuses, ranks, evidence levels, attribution, profile isolation, no machine paths, no invented enrichment.")
    return 0


def cmd_compare(args: argparse.Namespace) -> int:
    differences = compare_runs(Path(args.first), Path(args.second))
    if differences:
        for difference in differences:
            print(f"- {difference}")
        return 1
    print("Identical deterministic outputs.")
    return 0


APP_VOCABULARY = TOOL_ROOT.parent.parent / "apps" / "client" / "public" / "content" / "vocabulary"
DEFAULT_PACK_SOURCE = TOOL_ROOT / "content" / "core-b1-b2.json"


def cmd_screen_pilot(args: argparse.Namespace) -> int:
    out_dir = _folder(args.out, "redistributable")
    rows, problems = write_screening(Path(args.review), Path(args.screening), Path(args.source), [Path(p) for p in args.other_pack], out_dir)
    for problem in problems:
        print(f"- {problem}")
    if problems:
        return 1
    counts: dict[str, int] = {}
    for row in rows:
        counts[row["decision"]] = counts.get(row["decision"], 0) + 1
    print(f"Screened {len(rows)} candidates: " + ", ".join(f"{code} {count}" for code, count in sorted(counts.items(), key=lambda item: -item[1])))
    print(f"Wrote {portable_path(out_dir)}/screening.csv and screening.md.")
    return 0


def cmd_build_pack(args: argparse.Namespace) -> int:
    run_dir = _folder(args.run, "redistributable") if args.run else None
    index = None if args.no_index else Path(args.index)
    pack, problems = write_pack(Path(args.source), Path(args.out), index, run_dir, allow_removals=args.allow_removals)
    for problem in problems:
        print(f"- {problem}")
    if problems:
        print(f"{len(problems)} problem(s); nothing written.")
        return 1
    from .pack import _read_json  # the summary needs the source's groups and origins
    print(pack_summary(pack, _read_json(Path(args.source))))
    print(f"Wrote {portable_path(Path(args.out))}" + ("" if index is None else " and updated the index") + ".")
    return 0


DICTIONARY_OUTPUT = TOOL_ROOT / "output" / "dictionary"


def _dictionary_folder(name: str) -> Path:
    """A bare name is a folder under output/dictionary/; a path is taken as given."""
    path = Path(name)
    if len(path.parts) == 1 and not path.is_absolute():
        return DICTIONARY_OUTPUT / name
    return path if path.is_absolute() else (Path.cwd() / path).resolve()


def cmd_build_dictionary(args: argparse.Namespace) -> int:
    register = load_register(Path(args.sources))
    registry = load_registry(Path(args.registry)) if args.registry else None
    selection = load_selection(Path(args.select)) if args.select else None
    out_dir = _dictionary_folder(args.out)
    cefr = None
    if args.cefr or args.cefr_source:
        sources, rows, _ = load_cefr_sources(register, Path(args.raw_dir) if args.raw_dir else TOOL_ROOT / "raw", octanove_only=args.cefr_source == "octanove")
        cefr = (sources, rows)
    categories, links, sources_used = None, None, None
    if args.select:
        categories, links, sources_used = load_categories(Path(args.select)), selection_links(Path(args.select)), selection_sources(Path(args.select))
    frequency = None
    if args.frequency:
        ranks, _ = load_ranks(register, Path(args.raw_dir) if args.raw_dir else TOOL_ROOT / "raw")
        frequency = (register.sources[FREQUENCY_SOURCE], ranks)
    build = build_dictionary(
        Path(args.input), args.version, register, registry, selection, args.shard_size, cefr,
        frequency=frequency, categories=categories, links=links, selection_sources=sources_used, development=args.development,
        corrections=load_corrections(Path(args.corrections)) if args.corrections else None,
    )
    refuse_public_development_build(out_dir, build.report["release"])
    for problem in build.problems:
        print(f"- {problem}")
    if build.problems:
        print(f"{len(build.problems)} problem(s); nothing written.")
        return 1
    write_build(out_dir, build)
    counts = build.report["counts"]
    excluded = build.report["exclusionCounts"]["translations"]
    print(
        f"Wrote {portable_path(out_dir)}: {counts['published: entries']} entries, {counts['published: senses']} senses, "
        f"{len(build.manifest['files']['entries'])} shard(s); Portuguese translations excluded: "
        + (", ".join(f"{reason} {count}" for reason, count in excluded.items()) or "none")
        + "."
    )
    print(build.report["releaseNote"])
    for warning in build.report["ids"]["warnings"]:
        print(f"  id warning: {warning}")
    return 0


def cmd_select_dictionary(args: argparse.Namespace) -> int:
    from .dictionary_selection import run_selection

    register = load_register(Path(args.sources))
    raw_dir = Path(args.raw_dir) if args.raw_dir else TOOL_ROOT / "raw"
    inventory = Path(args.inventory) if args.inventory else DICTIONARY_OUTPUT / "inventory.tsv"
    out = Path(args.out)
    if out.exists() and not args.replace:
        raise DictionaryBuildError(f"{out.name} exists; pass --replace to write it again.")
    document, counts = run_selection(Path(args.input), inventory, register, raw_dir, Path(args.core))
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(document, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    for stratum in document["strata"]:
        print(f"- {stratum['id']}: {stratum['newlyChosen']} chosen ({stratum['alreadyChosen']} already chosen), {stratum['candidates']} candidates")
    print(f"Wrote {portable_path(out)}: {document['counts']['entries']} entries. {dict(counts)}")
    return 0


def cmd_select_expansion(args: argparse.Namespace) -> int:
    register = load_register(Path(args.sources))
    out = Path(args.out)
    if out.exists() and not args.replace:
        raise DictionaryBuildError(f"{out.name} exists; pass --replace to write it again.")
    document = run_expansion(Path(args.input), Path(args.registry), Path(args.lists), Path(args.inventory), register, Path(args.raw_dir) if args.raw_dir else TOOL_ROOT / "raw",
                             Path(args.decisions) if args.decisions else None)
    # One entry per line: the file is read in diffs.
    entries = document.pop("entries")
    head = json.dumps(document, ensure_ascii=False, indent=1)
    body = ",\n".join("  " + json.dumps(item, ensure_ascii=False) for item in entries)
    out.write_text(f'{head[:-2]},\n "entries": [\n{body}\n ]\n}}\n', encoding="utf-8", newline="\n")
    for stratum in document["strata"]:
        print(f"- {stratum['id']}: {stratum['chosen']} chosen of {stratum['candidates']} candidates")
    print(f"Wrote {portable_path(out)}: {document['counts']['entries']} entries and {document['counts']['spellings']} spellings.")
    return 0


def cmd_check_dictionary(args: argparse.Namespace) -> int:
    from .dictionary_gates import gate_report, gates_markdown

    folder = _dictionary_folder(args.build)
    selection = json.loads(Path(args.selection).read_text(encoding="utf-8"))
    report = gate_report(folder, _dictionary_folder(args.previous), selection, load_register(Path(args.sources)), _dictionary_folder(args.twin) if args.twin else None)
    (folder / "gate-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    (folder / "gate-report.md").write_text(gates_markdown(report), encoding="utf-8", newline="\n")
    for gate in report["gates"]:
        print(f"{'FAIL' if gate['failures'] else 'pass'}  {gate['id']}: {len(gate['failures'])} failures, {len(gate['notes'])} notes")
    print(f"Wrote {portable_path(folder / 'gate-report.md')} and gate-report.json; {len(report['changes'])} changes to published entries.")
    return 0 if report["passed"] else 1


def cmd_report_dictionary(args: argparse.Namespace) -> int:
    from .dictionary_quality import quality_markdown, quality_report, review_markdown

    folder = _dictionary_folder(args.build)
    selection = json.loads(Path(args.selection).read_text(encoding="utf-8")) if args.selection else None
    report = quality_report(folder, selection, args.seconds, args.peak_mb)
    (folder / "quality-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    (folder / "quality-report.md").write_text(quality_markdown(report), encoding="utf-8", newline="\n")
    print(f"Wrote {portable_path(folder / 'quality-report.md')} and quality-report.json.")
    if args.review:
        review = Path(args.review)
        review.parent.mkdir(parents=True, exist_ok=True)
        review.write_text(review_markdown(folder, selection, args.review_title), encoding="utf-8", newline="")
        print(f"Wrote {portable_path(review)}.")
    return 0


def cmd_audit_dictionary(args: argparse.Namespace) -> int:
    from .dictionary_audit import audit_markdown, audit_report, compare_audits, review_markdown

    folder = _dictionary_folder(args.build)
    report = audit_report(folder)
    comparison = against = None
    if args.compare:
        other = _dictionary_folder(args.compare)
        comparison, against = compare_audits(audit_report(other), report), other.name
        report["comparedWith"] = {"build": against, "changes": [{"metric": key, "before": before, "after": after} for key, before, after in comparison]}
    (folder / "audit-report.json").write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    (folder / "audit-report.md").write_text(audit_markdown(report, comparison, against), encoding="utf-8", newline="\n")
    summary = report["summary"]
    print(f"Wrote {portable_path(folder / 'audit-report.md')} and audit-report.json: {summary['entriesWithAProblem']} entries with a problem "
          f"({summary['shareWithAProblem']}), {summary['entriesWithAVarietyFinding']} with a variety finding.")
    if args.review:
        review = Path(args.review)
        review.parent.mkdir(parents=True, exist_ok=True)
        review.write_text(review_markdown(report, args.per_check, args.review_title), encoding="utf-8", newline="\n")
        print(f"Wrote {portable_path(review)}.")
    return 0


def cmd_validate_dictionary(args: argparse.Namespace) -> int:
    folder = _dictionary_folder(args.build)
    content = folder / "content" / "dictionary" if (folder / "content" / "dictionary").is_dir() else folder
    problems = validate_dictionary(content)
    for problem in problems:
        print(f"- {problem}")
    if not problems:
        print("Dictionary files are consistent with the contracts: manifest, checksums, entries, sense ids, varieties, provenance, sorted normalised keys.")
    return 1 if problems else 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="vocabulary_data", description="Vocabulary candidate pipeline (offline tooling).")
    parser.add_argument("--sources", default=str(DEFAULT_REGISTER), help="Source register (default: sources/manifest.json).")
    parser.add_argument("--config", default=str(DEFAULT_CONFIG), help="Configuration; its 'profile' decides restricted or redistributable (default: config/pipeline.json, restricted).")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("check-sources", help="Validate the register and configuration, and verify local inputs.").set_defaults(handler=cmd_check_sources)
    fetch = commands.add_parser("fetch", help="Download pinned source files into raw/ (explicit network step).")
    group = fetch.add_mutually_exclusive_group(required=True)
    group.add_argument("--source", help="One source id.")
    group.add_argument("--all", action="store_true", help="Every source enabled in the configuration.")
    fetch.set_defaults(handler=cmd_fetch)
    run = commands.add_parser("run", help="Generate candidates into a new folder under output/<profile>/.")
    run.add_argument("--out", required=True, help="Run name (or a path inside output/<profile>/); must not already contain files.")
    run.set_defaults(handler=cmd_run)
    pilot = commands.add_parser("propose-pilot", help="Build the enrichment-pilot proposal from a redistributable run.")
    pilot.add_argument("--run", required=True, help="Redistributable run name or path.")
    pilot.add_argument("--out", required=True, help="New folder name under output/redistributable/.")
    pilot.set_defaults(handler=cmd_propose_pilot)
    cross = commands.add_parser("crosscheck-pilot", help="Restricted local cross-check of a pilot proposal.")
    cross.add_argument("--pilot", required=True, help="Pilot folder name or path (redistributable).")
    cross.add_argument("--run", required=True, help="Restricted run name or path.")
    cross.add_argument("--out", required=True, help="New folder name under output/restricted/.")
    cross.set_defaults(handler=cmd_crosscheck_pilot)
    review = commands.add_parser("review-package", help="Build the human-review package for a redistributable pilot.")
    review.add_argument("--pilot", required=True, help="Redistributable pilot folder name or path.")
    review.add_argument("--run", required=True, help="The redistributable run the pilot was built from.")
    review.add_argument("--out", required=True, help="New folder name under output/redistributable/.")
    review.add_argument("--batches", type=int, default=8, help="Number of review batches (default 8).")
    review.add_argument("--replace", action="store_true", help="Regenerate in place, only if the folder holds a review package of the same pilot and run.")
    review.add_argument("--checklist", default=str(TOOL_ROOT / "config" / "function-word-checklist.json"), help="Function-word checklist for the coverage report.")
    review.set_defaults(handler=cmd_review_package)
    check_review = commands.add_parser("validate-review", help="Check a review package against its pilot.")
    check_review.add_argument("package")
    check_review.add_argument("--pilot", required=True)
    check_review.set_defaults(handler=cmd_validate_review)
    validate = commands.add_parser("validate", help="Check a run folder for consistency and profile isolation.")
    validate.add_argument("run")
    validate.set_defaults(handler=cmd_validate)
    compare = commands.add_parser("compare", help="Compare the deterministic outputs of two runs.")
    compare.add_argument("first")
    compare.add_argument("second")
    compare.set_defaults(handler=cmd_compare)
    screen = commands.add_parser("screen-pilot", help="Give every pilot review candidate a decision and reason for the pack.")
    screen.add_argument("--review", default=str(TOOL_ROOT / "output" / "redistributable" / "pilot-v3-review" / "review-all.csv"), help="review-all.csv of a review package.")
    screen.add_argument("--screening", default=str(TOOL_ROOT / "content" / "pilot-v3-screening.json"), help="Tracked screening decisions.")
    screen.add_argument("--source", default=str(DEFAULT_PACK_SOURCE), help="Pack source; its lemmas are the selected candidates.")
    screen.add_argument("--other-pack", action="append", default=[str(APP_VOCABULARY / "en" / "demo-everyday.json")], help="Shipped pack whose lemmas count as already taught (repeatable).")
    screen.add_argument("--out", required=True, help="New folder name under output/redistributable/.")
    screen.set_defaults(handler=cmd_screen_pilot)
    build = commands.add_parser("build-pack", help="Expand a reviewed pack source into the app pack format, validate it and write it.")
    build.add_argument("--source", default=str(DEFAULT_PACK_SOURCE), help="Pack source (default: content/core-b1-b2.json).")
    build.add_argument("--run", help="Redistributable run for Google Books ranks (e.g. final-c). Without it entries get no frequency rank.")
    build.add_argument("--out", default=str(APP_VOCABULARY / "en" / "core-b1-b2.json"), help="Pack file to write; an existing one is the previous version for compatibility checks.")
    build.add_argument("--index", default=str(APP_VOCABULARY / "index.json"), help="Catalogue to update.")
    build.add_argument("--no-index", action="store_true", help="Do not touch the catalogue.")
    build.add_argument("--allow-removals", action="store_true", help="Allow dropping entries or senses that a previous version shipped (breaks learners' progress links).")
    build.set_defaults(handler=cmd_build_pack)
    dictionary = commands.add_parser("build-dictionary", help="Build the Dictionary files from Wiktextract JSONL (docs/DICTIONARY.md).")
    dictionary.add_argument("--input", required=True, help="Wiktextract JSONL, plain or .gz (English edition records).")
    dictionary.add_argument("--version", required=True, help="Dictionary version, newer than the registry's last one (e.g. 0.1.0).")
    dictionary.add_argument("--out", required=True, help="New folder name under output/dictionary/, or a path.")
    dictionary.add_argument("--registry", help="Id registry of the previous version (ids.json). Without it every id is new.")
    dictionary.add_argument("--select", help="Selection list: one lemma per line, optionally a tab and a part of speech.")
    dictionary.add_argument("--shard-size", type=int, default=DEFAULT_SHARD_SIZE, help=f"Entries per file (default {DEFAULT_SHARD_SIZE}).")
    levels = dictionary.add_mutually_exclusive_group()
    levels.add_argument("--cefr-source", choices=["octanove"], help="Include only the public Octanove C1/C2 layer.")
    levels.add_argument("--cefr", action="store_true", help="Add the CEFR layer from the pinned CEFR-J 1.6 and Octanove C1/C2 1.0 files.")
    dictionary.add_argument("--raw-dir", help="Folder holding raw/<source-id>/ files (default: raw/).")
    dictionary.add_argument("--frequency", action="store_true", help="Development builds only: each word's position in the pinned Google Books list.")
    dictionary.add_argument("--corrections", help="Corrections to the source (content/dictionary-corrections.json).")
    dictionary.add_argument("--development", action="store_true", help="Never a release build, even when every source is approved.")
    expansion = commands.add_parser("select-expansion", help="Write the Dictionary's selection from approved sources only (content/dictionary-selection.json).")
    expansion.add_argument("--input", required=True, help="The pinned Wiktextract file.")
    expansion.add_argument("--registry", required=True, help="Id registry (ids.json) of the last version: its entries are kept.")
    expansion.add_argument("--lists", default=str(TOOL_ROOT / "config" / "dictionary-phase-1.json"), help="Target, quotas and closed lists.")
    expansion.add_argument("--decisions", help="Decisions about published entries, one by one (content/dictionary-published-review.json).")
    expansion.add_argument("--inventory", default=str(DICTIONARY_OUTPUT / "inventory-expansion.jsonl.gz"), help="Inventory cache.")
    expansion.add_argument("--out", default=str(TOOL_ROOT / "content" / "dictionary-selection.json"), help="Selection file to write.")
    expansion.add_argument("--raw-dir", help="Folder holding raw/<source-id>/ files (default: raw/).")
    expansion.add_argument("--replace", action="store_true", help="Overwrite an existing selection file.")
    expansion.set_defaults(handler=cmd_select_expansion)
    gates = commands.add_parser("check-dictionary", help="Run the quality gates of an expansion (gate-report.json and .md); exit 1 when one fails.")
    gates.add_argument("build", help="Build folder (a name under output/dictionary/ or a path).")
    gates.add_argument("--previous", required=True, help="The build of the last version, to check ids and every change.")
    gates.add_argument("--selection", default=str(TOOL_ROOT / "content" / "dictionary-selection.json"), help="The selection the build used.")
    gates.add_argument("--twin", help="A second build from the same inputs, to check determinism.")
    gates.set_defaults(handler=cmd_check_dictionary)
    selecting = commands.add_parser("select-dictionary", help="INTERNAL: the pilot's selection. It reads CEFR-J, so a build made with it is never a release.")
    selecting.add_argument("--input", required=True, help="The pinned Wiktextract file.")
    selecting.add_argument("--out", default=str(DICTIONARY_OUTPUT / "internal" / "selection-pilot-02-cefr.json"), help="Selection file to write.")
    selecting.add_argument("--inventory", help="Inventory cache (default: output/dictionary/inventory.tsv).")
    selecting.add_argument("--core", default=str(TOOL_ROOT / "content" / "core-b1-b2.json"), help="The Core English B1-B2 pack.")
    selecting.add_argument("--raw-dir", help="Folder holding raw/<source-id>/ files (default: raw/).")
    selecting.add_argument("--replace", action="store_true", help="Overwrite an existing selection file.")
    selecting.set_defaults(handler=cmd_select_dictionary)
    quality = commands.add_parser("report-dictionary", help="Write the quality report of a Dictionary build (quality-report.json and .md).")
    quality.add_argument("build", help="Build folder (a name under output/dictionary/ or a path).")
    quality.add_argument("--selection", help="The selection the build used, to compare and to analyse spelling variants.")
    quality.add_argument("--seconds", type=float, help="Measured build time, recorded as given.")
    quality.add_argument("--peak-mb", type=float, help="Measured peak memory (MB), recorded as given.")
    quality.add_argument("--review", help="Also write the 50-entry review document (Markdown) to this path.")
    quality.add_argument("--review-title", default="Dictionary pilot 01: review sample", help="Title of the review document.")
    quality.set_defaults(handler=cmd_report_dictionary)
    audit = commands.add_parser("audit-dictionary", help="Audit a Dictionary build for problems (audit-report.json and .md); changes nothing.")
    audit.add_argument("build", help="Build folder (a name under output/dictionary/ or a path).")
    audit.add_argument("--compare", help="Another build (name or path): list the metrics that changed, before and after.")
    audit.add_argument("--review", help="Also write a review sample of the findings (Markdown) to this path.")
    audit.add_argument("--per-check", type=int, default=6, help="Findings per check in the review sample (default 6).")
    audit.add_argument("--review-title", default="Dictionary audit: review sample", help="Title of the review sample.")
    audit.set_defaults(handler=cmd_audit_dictionary)
    dictionary.set_defaults(handler=cmd_build_dictionary)
    check_dictionary = commands.add_parser("validate-dictionary", help="Check a Dictionary build against the contracts.")
    check_dictionary.add_argument("build", help="Build folder (name under output/dictionary/ or path), or its content/dictionary folder.")
    check_dictionary.set_defaults(handler=cmd_validate_dictionary)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return args.handler(args)
    except (ManifestError, SourceError, OutputError, DictionaryBuildError, DictionaryInputError, RegistryError, CefrInputError, SelectionError, CorrectionError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 2
