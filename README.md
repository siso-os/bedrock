<p align="center">
  <a href="https://github.com/siso-os/bedrock">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/siso-os/bedrock/media/hero-dark.webp">
      <source media="(prefers-color-scheme: light)" srcset="https://raw.githubusercontent.com/siso-os/bedrock/media/hero-light.webp">
      <img src="https://raw.githubusercontent.com/siso-os/bedrock/media/hero-dark.webp" width="100%" alt="Bedrock terminal demo: 7-dimension bedrock bench scorecard, 6-folder layer DAG check, and Layer-0 parts listing">
    </picture>
  </a>
</p>

<h1 align="center">Bedrock</h1>

<p align="center"><strong>Turn recurring production bugs into deterministic gates, proved runtime primitives, and a 7-dimension repo scorecard — Node 22.18+ native TypeScript, zero build step, zero runtime dependencies.</strong></p>

<p align="center">
  <a href="#10-second-proof">10-Second Proof</a> ·
  <a href="#measured-proof">Measured Proof</a> ·
  <a href="#inside-the-box-6-folder-architecture">6-Folder DAG</a> ·
  <a href="docs/MAP.md">Repository Map</a> ·
  <a href="docs/adr/ADR-012-bedrock-two-kernels-three-artifacts.md">ADR-012</a> ·
  <a href="https://github.com/siso-os">SISO Labs</a>
</p>

<p align="center">
  <a href="https://github.com/siso-os/bedrock/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/siso-os/bedrock/ci.yml?branch=main&label=CI&style=flat-square" alt="CI status"></a>
  <a href="docs/receipts/bedrock-bench.json"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsiso-os%2Fbedrock%2Fmain%2Fsite-facts.json&query=%24.bench.overall&label=bedrock%20bench&suffix=%2F100&color=ff6a2b&style=flat-square" alt="Live bedrock bench score from site-facts.json"></a>
  <a href="site-facts.json"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fsiso-os%2Fbedrock%2Fmain%2Fsite-facts.json&query=%24.counts.scars_guarded&label=scars%20guarded&suffix=%2F38&color=1f883d&style=flat-square" alt="Verified SCARS.json guards"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111110?style=flat-square" alt="MIT License"></a>
</p>

> **What breaks if you switch this off (ADR-0031):** Switch Bedrock off and production apps lose their zero-dependency runtime guards (`parts/`: money integer math, capability RBAC, `doOnce` idempotency, DB-backed approvals, prompt-injection fencing, secret redaction) while CI loses deterministic verification (`check/` & `ship/`). Agent OS and Great Library are **never** required at client runtime.

---

## 10-Second Proof

Requires **Node >= 22.18** and **Python 3.12+**. Zero runtime npm packages. Run directly from a fresh clone:

```bash
git clone https://github.com/siso-os/bedrock.git && cd bedrock
TZ=UTC node ship/bin/bedrock-bench.ts . --fast        # 7-dimension scorecard (no install needed)
python3 ship/bin/check-repo.py                        # 6-folder DAG, privacy, license & site-facts guard
TZ=UTC node ship/bin/bedrock.ts parts                 # list Layer-0 zero-dep runtime parts
TZ=UTC node ship/bin/bedrock.ts scars                 # verify all 38 SCARS.json guards & planted repros
npm ci && npm run verify                              # full gate: repo check, tsgo, oxlint, all tests
```

---

## Measured Proof

Every figure below is genuinely measured on this committed tree by [`ship/bin/bedrock-bench.ts`](ship/bin/bedrock-bench.ts) and [`ship/bin/emit-site-facts.py`](ship/bin/emit-site-facts.py), and verified in [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

### Unified 7-Dimension Scorecard ([`docs/receipts/bedrock-bench.json`](docs/receipts/bedrock-bench.json))

| Dimension | Status | Measured Score | Grounded Summary |
|---|---:|---:|---|
| **Overall** | `MEASURED` | **87.12 / 100 (`B+`)** | `0` binding hard ceilings · `mode=fast` |
| **Security & OSS** | `MEASURED` | **100.0 / 100** | `0` secrets, `0` injections, `0` denied SPDX, `0` `ee/` dirs, `0` private leaks |
| **Scars & Vaccines** | `MEASURED` | **100.0 / 100** | **38 / 38** `SCARS.json` guards exist · **38 / 38** planted repros · **79** planted test files |
| **Dependency Weight** | `MEASURED` | **100.0 / 100** | **0** runtime deps · `9` devDeps (`tsgo`, `oxlint`, `ast-grep`, `esbuild`, `knip`) |
| **Agent Readiness** | `MEASURED` | **100.0 / 100** | `AGENTS.md` (3,049 B) · exact **6** top-level folders · **3 / 3** valid manifests |
| **Static Hygiene** | `MEASURED` | **76.7 / 100** | `code-grader` `L1=77 L2=75 L3=85 L4=71` (`0` skips, `0` prod stubs) |
| **Build & Test Latency** | `MEASURED` | **46.0 / 100** | `siso-test` sharded runner (`--mode=cold --trace=off`) · `248` discovered test files |
| **Web & UI Hygiene** | `N/A` | — | No HTML/CSS/JSX/TSX assets in kernel — excluded from average |

### Repository Guarantees ([`site-facts.json`](site-facts.json))

- **Test suite:** **246** suite test files (**21** `parts/` · **203** `check/` · **22** `ship/`, plus **2** fixture tests = **248** files run by `npm test`, **1,618** static test cases) — **`0` failed, `0` skipped, `0` todo** under `TZ=UTC`.
- **Static verification:** `tsgo` (`@typescript/native`) strict typecheck = `0` errors · `oxlint --deny-warnings` (214 rules across 722 TS files) = `0` warnings, `0` errors · `gitleaks` = `0` leaks.
- **Layer DAG & privacy:** **0** upward/forbidden import violations (`layers.json` `maxLegacyViolations: 0`) across all **1,352** tracked files.

---

## Inside the Box (6-Folder Architecture)

Enforced on every push by [`layers.json`](layers.json) and [`ship/bin/check-repo.py`](ship/bin/check-repo.py) (`maxTopLevelFolders: 6`, `maxLegacyViolations: 0`):

| Folder | Layer | Artifact | `shipsToClients` | May Import | Contents |
|---|---:|---|---:|---|---|
| [`parts/`](parts) | 0 | `bedrock-parts` | `true` | `parts/` + `node:*` | **6** zero-dep runtime packages: `app`, `approvals`, `contract`, `formal/` (7 proved Rattle WASM cores), `hear-users`, `llm-fence` |
| [`check/`](check) | 1 | `bedrock-check` | `true` (dev/CI) | `parts/`, `check/` | **21** engines: `bench` (7-dim CLI), `code-grader`, `gates`, `teeth`, `vaccines` (incl. `in-one`), `scar-promote`, `boundary-contract`, `scan`, `lint`, `testloop`, `truth`, `dst`, `formal`, `trace-compile` |
| [`ship/`](ship) | 2 | `bedrock-check` | `true` (dev/CI) | `parts/`, `check/`, `ship/` | **5** packages: `bin/` (`bedrock`, `bedrock-bench`, `foundation`, `check-repo.py`, `emit-site-facts.py`), `archive`, `deploy`, `kit`, `shadow` |
| [`lab/`](lab/README.md) | 3 | `none` | `false` | `parts/`, `check/`, `ship/` | Isolated experimental tier — zero shipping code may import `lab/` |
| [`docs/`](docs/MAP.md) | — | `none` | `false` | none | [`MAP.md`](docs/MAP.md), [`ADR-012`](docs/adr/ADR-012-bedrock-two-kernels-three-artifacts.md), measured [`docs/receipts/bedrock-bench.json`](docs/receipts/bedrock-bench.json) |
| [`_archive/`](_archive/README.md) | — | `none` | `false` | forbidden | Quarantined [`MANIFEST.md`](_archive/MANIFEST.md); any code import fails CI |

---

## Companion SISO Labs Pillars (ADR-012)

Bedrock is the **code kernel** (`bedrock-parts` + `bedrock-check`) of the four-pillar SISO Labs architecture — never a vertical runtime stack:

- **[`siso-os/bedrock-machine`](https://github.com/siso-os/bedrock-machine)** — Companion machine kernel (host pressure, disk, memory, backup, and DB-aware Ed25519 release receiver; zero coding-agent code).
- **[`siso-os/agent-os`](https://github.com/siso-os/agent-os)** — Multi-agent factory (leases, canonical hooks, zero-poll lander, unified task queue, token ledger; never on client production).
- **[`siso-os/great-library`](https://github.com/siso-os/great-library)** — Offline engineering reference, curated UI catalog, and public datasets (opt-in at build time; never at runtime).
- **[`github.com/siso-os`](https://github.com/siso-os)** — All public MIT repositories from SISO Labs.

## License & Trademarks

Code is licensed under the [MIT License](LICENSE). Names and logos are governed by [`TRADEMARK.md`](TRADEMARK.md). Provenance is pinned in [`SOURCES.json`](SOURCES.json).
