#!/usr/bin/env python3
"""Repo integrity guard for siso-os/bedrock. Python 3.12+ stdlib only, offline, zero deps.

Checks:
  1. Layout: <=6 top-level folders matching layers.json + clean minimal root files.
  2. Layer DAG: zero upward imports, zero lab/ imports from shipping code, zero _archive/ refs (maxLegacyViolations: 0).
  3. Sources & Licensing: SOURCES.json schema/commits/licenses, MIT LICENSE, TRADEMARK.md, zero runtime npm deps.
  4. Privacy & Secrets: zero home paths, tailnet hosts/IPs, secrets, or private client/person names.
  5. Site Facts parity: site-facts.json matches live repo facts byte-for-byte.
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import subprocess
import sys
from pathlib import Path

REQUIRED_ROOT_FILES = {
    "README.md",
    "LICENSE",
    "TRADEMARK.md",
    "AGENTS.md",
    "layers.json",
    "SOURCES.json",
    "SCARS.json",
    "package.json",
    "package-lock.json",
    "tsconfig.json",
    "site-facts.json",
    ".gitignore",
    ".gitleaks.toml",
}
ALLOWED_LICENSES = {"MIT", "Apache-2.0", "BSD-2-Clause", "BSD-3-Clause", "ISC", "0BSD"}
CODE_EXTS = {".ts", ".tsx", ".mts", ".js", ".mjs", ".cjs", ".py", ".sh"}

IMPORT_RE = re.compile(
    r"""(?:^|\n)[ \t]*(?:import|export)[ \t]+(?:type[ \t]+)?(?:[^;'"]{0,500}?\bfrom[ \t]+)?['"](\.[^'"]+)['"]"""
    r"""|import\(\s*['"](\.[^'"]+)['"]\s*\)"""
)
ARCHIVE_REF_RE = re.compile(
    r"""^.*\b(?:import|from|require|source|exec|sys\.path|open|spawn)\b.*(?<!\w)_archive/.*$""",
    re.M,
)
JOINED_RE = re.compile(r"""['"`]\s*\+\s*['"`]|['"],\s*['"]""")

# Scanner/test files that intentionally construct synthetic redaction fixtures (still checked for real names!).
SYNTHETIC_SCANNER_FILES = {
    "ship/bin/check-repo.py",
    ".gitleaks.toml",
    "check/engine/gitleaks.toml",
    "parts/contract/secret-patterns.test.ts",
    "check/bench/unified.test.ts",
    "check/bench/unified.dimensions.test.ts",
    "check/bench/unified/security-scanners.ts",
    "check/scar-promote/scar-promote.test.ts",
    "check/rewrite-gates/oss-leak.test.ts",
    "check/rewrite-gates/oss-leak.ts",
    "check/teeth/prove-anti-forge.test.ts",
}
FIXTURE_SEG_RE = re.compile(r"(?:^|/)(?:fixtures|rule-tests|__fixtures__)/")

MADE_UP_USERS = "user|username|you|yourname|your-name|your_name|me|x|a|u|someone|runner|agent|alice|bob|dev|app|node|nobody|example|fixture-person|linuxbrew"
PRIVATE_RULES = {
    "home path": re.compile(
        rf"""/Users/(?!(?:{MADE_UP_USERS})\b)[a-z][\w.-]*/|/home/(?!(?:{MADE_UP_USERS})\b)[a-z][\w.-]*/|[A-Za-z]:\\+Users\\+(?!(?:{MADE_UP_USERS})\b)\w+"""
    ),
    "private tailnet host": re.compile(
        r"""\btail[0-9a-f]{6}\b|\b(?!(?:example|sample|placeholder|fake|dummy|test|host|tail1234|tail5678)\.)[\w-]+\.(?:tail[0-9a-f]{4,}\.)?ts\.net\b""",
        re.I,
    ),
    "tailscale cgnat ip": re.compile(
        r"""\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b(?<!100\.64\.0\.0)(?<!100\.64\.0\.42)"""
    ),
    "private key block": re.compile(r"""-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----\s*[A-Za-z0-9+/=]{20}"""),
    "credential token": re.compile(
        r"""\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_\w{40}|sk-(?:ant-|proj-|live-)[\w-]{24}|AKIA(?!IOSFODNN7EXAMPLE)[0-9A-Z]{16}|xox[baprs]-[\w-]{16}|AIza[\w-]{35})"""
    ),
}


def load_external_deny_regex() -> re.Pattern[str] | None:
    deny_file = os.environ.get("SISO_OSS_DENY_FILE") or os.environ.get("BEDROCK_OSS_DENY_FILE")
    if not deny_file:
        return None
    p = Path(deny_file)
    if not p.is_file():
        return None
    terms = [
        line.strip()
        for line in p.read_text(encoding="utf-8").splitlines()
        if line.strip() and not line.strip().startswith("#")
    ]
    if not terms:
        return None
    return re.compile(r"\b(?:" + "|".join(re.escape(t) for t in terms) + r")\b", re.I)


SECRET_FILE_RE = re.compile(
    r"""(?:^|/)(?:\.env(?!.*(?:example|sample|template)$)[^/]*|[^/]+\.(?:pem|p12|pfx|key|keystore)|id_(?:rsa|ed25519))$"""
)


def tracked_files(root: Path) -> list[str]:
    done = subprocess.run(
        ["git", "-C", str(root), "ls-files", "-z", "--cached", "--others", "--exclude-standard"],
        capture_output=True,
        text=True,
    )
    if done.returncode != 0:
        raise SystemExit(f"check-repo: {root} is not a git checkout: {done.stderr.strip()}")
    files = {
        name
        for name in done.stdout.split("\0")
        if name and os.path.lexists(root / name) and "/__pycache__/" not in name and not name.endswith(".pyc")
    }
    return sorted(files)


def check_layout(root: Path, files: list[str], layers: dict) -> list[str]:
    issues: list[str] = []
    allowed_folders = {row["folder"] for row in layers["layers"]}
    max_folders = min(int(layers.get("maxTopLevelFolders", 6)), 6)
    folders = {name.split("/")[0] for name in files if "/" in name} - {".github"}
    root_files = {name for name in files if "/" not in name}

    if len(folders) > max_folders:
        issues.append(f"layout: {len(folders)} top-level folders exceeds limit of {max_folders}")
    for name in sorted(folders - allowed_folders):
        issues.append(f"layout: top-level folder {name}/ is not declared in layers.json")
    for name in sorted(allowed_folders - folders):
        issues.append(f"layout: declared folder {name}/ is missing")
    for name in sorted(REQUIRED_ROOT_FILES - root_files):
        issues.append(f"layout: required root file {name} is missing")
    for name in sorted(root_files - REQUIRED_ROOT_FILES):
        issues.append(f"layout: unexpected root file {name}")
    if layers.get("maxLegacyViolations") != 0:
        issues.append("layout: layers.json must enforce maxLegacyViolations: 0")
    if layers.get("shipsToClients") is not True:
        issues.append("layout: layers.json must declare shipsToClients: true")
    return issues


def check_sources_and_license(root: Path, _files: list[str], _layers: dict) -> list[str]:
    issues: list[str] = []
    lic_text = (root / "LICENSE").read_text(encoding="utf-8", errors="replace") if (root / "LICENSE").is_file() else ""
    if not lic_text.startswith("MIT License"):
        issues.append("license: root LICENSE must be MIT License")
    tm = root / "TRADEMARK.md"
    if not tm.is_file() or len(tm.read_text(encoding="utf-8", errors="replace").strip()) < 40:
        issues.append("license: TRADEMARK.md missing or empty")

    pkg_path = root / "package.json"
    if pkg_path.is_file():
        pkg = json.loads(pkg_path.read_text(encoding="utf-8"))
        if pkg.get("license") != "MIT":
            issues.append(f"license: package.json license must be MIT (got {pkg.get('license')!r})")
        deps = pkg.get("dependencies", {})
        if isinstance(deps, dict) and len(deps) > 0:
            issues.append(f"deps: package.json must have 0 runtime dependencies (found {sorted(deps.keys())})")

    src_path = root / "SOURCES.json"
    if not src_path.is_file():
        return issues + ["sources: SOURCES.json is missing"]
    src = json.loads(src_path.read_text(encoding="utf-8"))
    for bucket in ("sources", "external"):
        rows = src.get(bucket, [])
        if not isinstance(rows, list) or len(rows) == 0:
            issues.append(f"sources: {bucket} must be a non-empty array")
            continue
        for row in rows:
            name = row.get("name", "<unnamed>")
            if not re.fullmatch(r"[0-9a-f]{40}", str(row.get("commit", ""))):
                issues.append(f"sources: {name} must pin a full 40-char commit SHA")
            if not re.fullmatch(r"\d{4}-\d\d-\d\d", str(row.get("date", ""))):
                issues.append(f"sources: {name} needs an ISO YYYY-MM-DD date")
            if row.get("license") not in ALLOWED_LICENSES:
                issues.append(f"sources: {name} license {row.get('license')!r} is not allowed")
            if bucket == "external" and row.get("vendored") is not False:
                issues.append(f"sources: external pointer {name} must declare vendored: false")
    return issues


def check_layer_edges(root: Path, files: list[str], layers: dict) -> list[str]:
    issues: list[str] = []
    may = {row["folder"]: {row["folder"], *row.get("mayImport", [])} for row in layers["layers"]}
    forbidden = {row["folder"] for row in layers["layers"] if row.get("importForbidden")}

    for rel in files:
        if "/" not in rel:
            continue
        home = rel.split("/")[0]
        path = root / rel
        if path.is_symlink():
            target_top = os.path.relpath(path.resolve(), root.resolve()).split("/")[0]
            if target_top in forbidden or (home in may and target_top in may and target_top not in may[home]):
                issues.append(f"edges: symlink {rel} targets disallowed folder {target_top}/")
            continue
        if rel == "ship/bin/check-repo.py":
            continue
        if home not in may or home in ("docs", "_archive") or FIXTURE_SEG_RE.search(rel):
            continue
        if path.suffix not in CODE_EXTS:
            continue
        text = path.read_bytes().decode("utf-8", errors="replace")
        seen_targets: dict[str, int] = {}
        for m in IMPORT_RE.finditer(text):
            spec = m.group(1) or m.group(2)
            if not spec:
                continue
            target = os.path.normpath(os.path.join(os.path.dirname(rel), spec)).replace(os.sep, "/")
            top = target.split("/")[0]
            if top in may and top != home:
                seen_targets.setdefault(top, text.count("\n", 0, m.start()) + 1)
        arch = ARCHIVE_REF_RE.search(text)
        if arch:
            seen_targets.setdefault("_archive", text.count("\n", 0, arch.start()) + 1)
        for top, line in sorted(seen_targets.items()):
            if top in forbidden or top not in may[home]:
                issues.append(f"edges: {rel}:{line} imports {top}/, which {home}/ may not import")
    return issues


def check_privacy(root: Path, files: list[str], _layers: dict) -> list[str]:
    issues: list[str] = []
    deny_re = load_external_deny_regex()
    for rel in files:
        if SECRET_FILE_RE.search(rel):
            issues.append(f"privacy: {rel} looks like a secret file")
        path = root / rel
        if path.is_symlink():
            text = os.readlink(path)
        else:
            raw = path.read_bytes()
            if b"\x00" in raw[:4096]:
                continue  # binary (e.g. .wasm, .bin)
            text = raw.decode("utf-8", errors="replace")

        if deny_re is not None and rel != "ship/bin/check-repo.py":
            m_name = deny_re.search(text)
            if m_name:
                line = text.count("\n", 0, m_name.start()) + 1
                issues.append(f"privacy: {rel}:{line} matches external deny list")

        if rel in SYNTHETIC_SCANNER_FILES or FIXTURE_SEG_RE.search(rel):
            continue
        joined = JOINED_RE.sub("", text)
        for kind, rule in PRIVATE_RULES.items():
            m = rule.search(text)
            if m:
                line = text.count("\n", 0, m.start()) + 1
                issues.append(f"privacy: {rel}:{line} contains a {kind}")
            elif kind in ("home path", "private tailnet host", "tailscale cgnat ip") and rule.search(joined):
                issues.append(f"privacy: {rel} contains a split {kind}")
    return issues


def check_site_facts(root: Path, _files: list[str], _layers: dict) -> list[str]:
    emitter = root / "ship" / "bin" / "emit-site-facts.py"
    if not emitter.is_file():
        return ["site-facts: ship/bin/emit-site-facts.py is missing"]
    spec = importlib.util.spec_from_file_location("bedrock_emit_site_facts", emitter)
    if spec is None or spec.loader is None:
        return ["site-facts: unable to load ship/bin/emit-site-facts.py"]
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    ok, msg = mod.verify_site_facts(root)
    return [] if ok else [f"site-facts: {msg}"]


CHECKS = (
    check_layout,
    check_sources_and_license,
    check_layer_edges,
    check_privacy,
    check_site_facts,
)


def run_checks(root: Path) -> tuple[int, list[str]]:
    files = tracked_files(root)
    layers = json.loads((root / "layers.json").read_text(encoding="utf-8"))
    found: list[str] = []
    for fn in CHECKS:
        found.extend(fn(root, files, layers))
    return len(files), found


def main() -> int:
    parser = argparse.ArgumentParser(description="Check siso-os/bedrock layout, layer DAG, sources, privacy, and site-facts parity.")
    parser.add_argument("--root", default=str(Path(__file__).resolve().parents[2]))
    args = parser.parse_args()
    count, found = run_checks(Path(args.root).resolve())
    if found:
        print("\n".join(found))
        return 1
    print(f"check-repo: {count} files, {len(CHECKS)} checks, 0 violations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
