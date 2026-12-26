# ADR-012 · Bedrock Two Kernels, Three Artifacts, and Token-to-Code Ratchet

Adopted 2026-12-26. Establishes one non-stack taxonomy, three release artifacts, strict folder layers, and a deterministic Token-to-Code Ratchet.

## 1. Four-Part Non-Stack Architecture

The four SISO Labs pillars are **not** a vertical runtime stack. A client deployment must keep operating cleanly with both Agent OS and Great Library switched off, so neither may sit as a runtime dependency underneath Agency OS.

| Pillar | Role | Runtime Requirement on Client Production |
|---|---|---|
| **Bedrock** | **The floor** — code verification, zero-dep runtime parts, machine safety, and shared trust contract (keys, signatures, receipts, rollback rules) | Only `bedrock-parts` (hash-locked in app) and `bedrock-machine` (host/release receiver) |
| **Agency OS** | **The standalone product** — business workspaces, domain packs, comms, private data storage, shipped UI components | Runs standalone with Agent OS and Great Library switched off |
| **Agent OS** | **The factory** — agent cockpit, admission/fleet control, agent kit, task orchestration, token meter, evals | **Never** installed on client production boxes |
| **Great Library** | **The shelf** — UI catalogue, software/model indices, public datasets, ideas | Read while building; **never** required at runtime |

**One-question switch-off placement test:** Switch the component off.
1. If a client business stops operating, it belongs in **Agency OS** or **Bedrock**.
2. If only our build/coding agents slow down, it belongs in **Agent OS**.
3. If only discovery or reference lookup degrades, it belongs in **Great Library**.

## 2. One Bedrock, Two Kernels, Three Artifacts

Bedrock splits into two kernels across public MIT repositories and three explicit release artifacts:

| Artifact | Flagship Repo | Coexisting Legacy Repo | Scope & Consumer |
|---|---|---|---|
| `bedrock-parts` | `siso-os/bedrock` (`parts/`) | `siso-os/siso-ecosystem` | Zero-dependency runtime primitives copied and hash-locked (`kit.lock`) into apps |
| `bedrock-check` | `siso-os/bedrock` (`check/`, `ship/`) | `siso-os/siso-ecosystem` | Developer and CI checks, gates, scanners, proof engines, 7-dim `bedrock bench`, and kit tooling |
| `bedrock-machine` | `siso-os/bedrock-machine` | `siso-os/siso-disk-os` | Host, disk, memory, backup, and DB-aware release receiver — strictly **zero coding-agent code** |

- **Why two kernels:** Keep the TypeScript code kernel in one repo (`siso-os/bedrock`) to avoid cross-repo version-bump churn, while isolating the machine kernel (`siso-os/bedrock-machine`) so host, disk, and release-receiver fixes ship independently of lint/gate churn with their own release cadence and safety gate.
- **Coexistence without breaking Actions callers:** GitHub redirects git clones on rename but does **not** redirect GitHub Actions `uses:` workflow calls. `siso-os/bedrock` coexists cleanly alongside `siso-os/siso-ecosystem` until every caller migrates.

## 3. Six Top-Level Folders & Zero-Violation DAG

Inside `siso-os/bedrock`, [`layers.json`](../../layers.json) and [`ship/bin/check-repo.py`](../../ship/bin/check-repo.py) enforce `maxTopLevelFolders: 6` and `maxLegacyViolations: 0`:

| Folder | Layer | Artifact | `shipsToClients` | Import Rule |
|---|---|---|---|---|
| `parts/` | 0 | `bedrock-parts` | `true` | Imports Node stdlib and `parts/` only — zero upward imports, zero runtime npm deps |
| `check/` | 1 | `bedrock-check` | `true` | May import `parts/` and `check/` only |
| `ship/` | 2 | `bedrock-check` | `true` | May import `parts/`, `check/`, and `ship/` |
| `lab/` | 3 | `none` | `false` | Isolated experiments — never imported by shipping code |
| `docs/` | n/a | `none` | `false` | Architecture docs, ADRs, and measured receipts |
| `_archive/` | n/a | `none` | `false` | Import-forbidden quarantine manifest |

## 4. Token-to-Code Ratchet

Verification and repeatable engineering steps must ratchet downward from LLM tokens into deterministic code:

1. **Defect ratchet (`SCARS.json`):** Every recurring defect becomes a deterministic guard row in `SCARS.json` paired with a planted-bug fixture verified by `check/vaccines/` (`replantScars` and single-thread `askInOne` preview), never prose alone.
2. **Workflow ratchet (`check/trace-compile/`):** Repeated green multi-step tool-call traces compile into zero-LLM-token sealed Spell manifests (`siso.trace-lock/1`) with fail-closed secret scanning, path-glob containment, and SHA-256 digests.
3. **Unified proof cache (`check/testloop/`):** Converge overlapping verification caches onto one content-addressed key (command, input digests, tool versions) and one Ed25519-signed receipt (`siso.ci-proof/1`).
