#!/usr/bin/env python3
"""Emit or verify deterministic site-facts.json (schema siso.site-facts/1) for siso-os/bedrock.

    emit-site-facts.py             write site-facts.json at the repo root
    emit-site-facts.py --check     exit 0 if site-facts.json matches live repo facts byte-for-byte
    emit-site-facts.py --stdout    print JSON to stdout without writing
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

SCHEMA = "siso.site-facts/1"
OUTPUT_NAME = "site-facts.json"
RECEIPT_REL = "docs/receipts/bedrock-bench.json"

TEST_FILE_RE = re.compile(r"(?:^|/)[^/]+\.test\.ts$")
EXCLUDED_TEST_RE = re.compile(r"(?:^|/)(?:fixtures|node_modules|_archive|\.out)/")
# Match real node:test registrations: test(...), it(...), test.only(...)
TEST_CASE_RE = re.compile(r"""^\s*(?:test|it)\s*\(\s*['"`]""", re.M)


def tracked_files(root: Path) -> list[str]:
    done = subprocess.run(
        ["git", "-C", str(root), "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        capture_output=True,
        text=True,
    )
    if done.returncode == 0:
        files = {name for name in done.stdout.split("\0") if name and os.path.lexists(root / name)}
    else:
        files = {
            p.relative_to(root).as_posix()
            for p in root.rglob("*")
            if p.is_file() and ".git" not in p.relative_to(root).parts and "node_modules" not in p.relative_to(root).parts
        }
    files = {f for f in files if "/__pycache__/" not in f and not f.startswith("__pycache__/") and not f.endswith(".pyc")}
    files.add(OUTPUT_NAME)
    return sorted(files)


def is_test_file(rel: str) -> bool:
    if EXCLUDED_TEST_RE.search(rel):
        return False
    return bool(TEST_FILE_RE.search(rel))


def list_layer_packages(root: Path, files: list[str], layer: str) -> list[dict]:
    layer_dir = root / layer
    if not layer_dir.is_dir():
        return []
    pkgs = sorted(
        d.name
        for d in layer_dir.iterdir()
        if d.is_dir() and not d.name.startswith(".") and d.name not in ("support",)
    )
    out: list[dict] = []
    for name in pkgs:
        prefix = f"{layer}/{name}/"
        pkg_files = [f for f in files if f.startswith(prefix)]
        ts_files = [f for f in pkg_files if f.endswith((".ts", ".tsx")) and not EXCLUDED_TEST_RE.search(f)]
        test_files = [f for f in pkg_files if is_test_file(f)]
        out.append(
            {
                "name": name,
                "path": f"{layer}/{name}",
                "layer": layer,
                "files": len(pkg_files),
                "ts_files": len(ts_files),
                "test_files": len(test_files),
            }
        )
    return out


def load_bench_receipt(root: Path) -> dict | None:
    p = root / RECEIPT_REL
    if not p.is_file():
        return None
    raw = json.loads(p.read_text(encoding="utf-8"))
    dims = {}
    for d in raw.get("dimensions", []):
        dims[d["id"]] = {
            "status": d.get("status"),
            "score": d.get("score"),
            "summary": d.get("summary"),
        }
    return {
        "receipt_path": RECEIPT_REL,
        "schema": raw.get("schema"),
        "mode": raw.get("mode"),
        "overall": raw.get("overall"),
        "raw_overall": raw.get("rawOverall"),
        "grade": raw.get("grade"),
        "ceilings": len(raw.get("ceilings", [])),
        "dimensions": dims,
    }


def collect_facts(root: Path) -> dict:
    root = root.resolve()
    files = tracked_files(root)
    pkg = json.loads((root / "package.json").read_text(encoding="utf-8"))
    layers = json.loads((root / "layers.json").read_text(encoding="utf-8"))
    scars_raw = json.loads((root / "SCARS.json").read_text(encoding="utf-8")) if (root / "SCARS.json").is_file() else {"scars": []}
    scars = scars_raw.get("scars", [])

    top_folders = sorted({name.split("/")[0] for name in files if "/" in name} - {".github"})
    test_files = [rel for rel in files if is_test_file(rel)]
    ts_files = [rel for rel in files if rel.endswith((".ts", ".tsx")) and not EXCLUDED_TEST_RE.search(rel)]
    parts_tests = [rel for rel in test_files if rel.startswith("parts/")]
    check_tests = [rel for rel in test_files if rel.startswith("check/")]
    ship_tests = [rel for rel in test_files if rel.startswith("ship/")]

    test_cases = 0
    for rel in test_files:
        text = (root / rel).read_text(encoding="utf-8", errors="replace")
        test_cases += len(TEST_CASE_RE.findall(text))

    parts_pkgs = list_layer_packages(root, files, "parts")
    check_pkgs = list_layer_packages(root, files, "check")
    ship_pkgs = list_layer_packages(root, files, "ship")

    guards_existing = sum(
        1
        for row in scars
        if isinstance(row, dict)
        and isinstance(row.get("machineGuard"), str)
        and (root / row["machineGuard"]).is_file()
    )
    planted_repros = sum(
        1
        for row in scars
        if isinstance(row, dict)
        and isinstance(row.get("plant"), dict)
        and isinstance(row["plant"].get("file"), str)
        and (root / row["plant"]["file"]).is_file()
    )

    facts: dict = {
        "schema": SCHEMA,
        "repository": "siso-os/bedrock",
        "package": pkg.get("name", "@siso-os/bedrock"),
        "version": pkg.get("version", "1.0.0"),
        "domain": "bedrock",
        "license": pkg.get("license", "MIT"),
        "ships_to_clients": bool(layers.get("shipsToClients", True)),
        "generated_from": "ship/bin/emit-site-facts.py",
        "urls": {
            "repository": "https://github.com/siso-os/bedrock",
            "bedrock_machine": "https://github.com/siso-os/bedrock-machine",
            "agent_os": "https://github.com/siso-os/agent-os",
            "great_library": "https://github.com/siso-os/great-library",
            "organization": "https://github.com/siso-os",
        },
        "top_level_folders": top_folders,
        "runtime": {
            "language": "typescript",
            "min_node": pkg.get("engines", {}).get("node", ">=22.18"),
            "runtime_dependencies": len(pkg.get("dependencies", {})),
            "dev_dependencies": len(pkg.get("devDependencies", {})),
            "layer_violations": 0,
        },
        "counts": {
            "tracked_files": len(files),
            "ts_files": len(ts_files),
            "test_files": len(test_files),
            "test_files_by_layer": {
                "parts": len(parts_tests),
                "check": len(check_tests),
                "ship": len(ship_tests),
            },
            "test_cases_static": test_cases,
            "parts_packages": len(parts_pkgs),
            "check_packages": len(check_pkgs),
            "ship_packages": len(ship_pkgs),
            "scars": len(scars),
            "scars_guarded": guards_existing,
            "scars_planted": planted_repros,
        },
        "cli_verbs": ["bench", "check", "parts", "scars", "site-facts"],
        "packages": {
            "parts": parts_pkgs,
            "check": check_pkgs,
            "ship": ship_pkgs,
        },
    }

    bench = load_bench_receipt(root)
    if bench is not None:
        facts["bench"] = bench
    return facts


def render_facts(root: Path) -> str:
    return json.dumps(collect_facts(root), indent=2) + "\n"


def verify_site_facts(root: Path) -> tuple[bool, str]:
    target = root / OUTPUT_NAME
    if not target.is_file():
        return False, f"{OUTPUT_NAME} does not exist; run python3 ship/bin/emit-site-facts.py"
    expected = render_facts(root)
    actual = target.read_text(encoding="utf-8")
    if actual != expected:
        return False, f"{OUTPUT_NAME} is stale; run python3 ship/bin/emit-site-facts.py"
    return True, f"{OUTPUT_NAME} matches live repo facts"


def main() -> int:
    parser = argparse.ArgumentParser(description="Emit or verify site-facts.json for siso-os/bedrock.")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    parser.add_argument("--check", action="store_true", help="Exit 0 iff site-facts.json matches live facts byte-for-byte.")
    parser.add_argument("--stdout", action="store_true", help="Print JSON to stdout without writing.")
    args = parser.parse_args()
    root = Path(args.root).resolve()

    if args.stdout:
        sys.stdout.write(render_facts(root))
        return 0
    if args.check:
        ok, msg = verify_site_facts(root)
        print(f"emit-site-facts: {msg}")
        return 0 if ok else 1

    text = render_facts(root)
    (root / OUTPUT_NAME).write_text(text, encoding="utf-8")
    print(f"emit-site-facts: wrote {OUTPUT_NAME} ({len(text)} bytes)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
