# Bedrock Repository Map

`siso-os/bedrock` is organized into **6 strict top-level folders** enforced by [`layers.json`](../layers.json) and [`ship/bin/check-repo.py`](../ship/bin/check-repo.py) (`maxTopLevelFolders: 6`, `maxLegacyViolations: 0`).

```
parts/    (Layer 0 · bedrock-parts · shipsToClients: true · imports parts/ + node:* only)
check/    (Layer 1 · bedrock-check · shipsToClients: true · imports parts/ + check/)
ship/     (Layer 2 · bedrock-check · shipsToClients: true · imports parts/ + check/ + ship/)
lab/      (Layer 3 · isolated      · shipsToClients: false · never imported by shipping code)
docs/     (ADRs, architecture map, and machine-measured receipts)
_archive/ (Import-forbidden quarantine manifest)
```

## Layer 0 — `parts/` (`bedrock-parts`, Zero Runtime Dependencies)

- [`parts/app/`](../parts/app/index.ts): Six-socket foundation plug runtime (`connect`, `ordered`, `counts`) that composes app guards and observers.
- [`parts/approvals/`](../parts/approvals/index.ts): DB-enforced approval state machine (SQLite + Postgres DDL + cryptographic proposal digests).
- [`parts/contract/`](../parts/contract/index.ts): Branded types, strict `parseJson`, integer minor-unit money, RBAC capabilities, `doOnce` idempotency, bounded resilience & retry budgets, horizontal physics, secret pattern detector, atomic `writeFileWhole`, and lockfile helpers.
- [`parts/formal/`](../parts/formal/): Proved Rattle WASM cores and lookup tables directly loaded by `parts/contract/` (`agent-lease-core`, `backoff-core`, `egress-relay-core`, `external-write-core`, `money-core`, `policy-rls-core`, `shard-core`).
- [`parts/hear-users/`](../parts/hear-users/index.ts): Zero-dep runtime user-feedback and client-fault intake primitive with secret redaction.
- [`parts/llm-fence/`](../parts/llm-fence/index.ts): Prompt-injection delimiter fence and output-leakage gate (`siso-fence` CLI + library).

## Layer 1 — `check/` (`bedrock-check`, Developer & CI Verification Engines)

- [`check/bench/`](../check/bench/index.ts): Unified 7-dimension `bedrock bench` scorecard (`latency`, `hygiene`, `security`, `scars`, `weight`, `web`, `agentReadiness`), `speed-audit`, `scan-suite`, and budget ratchets.
- [`check/code-grader/`](../check/code-grader/index.ts): Zero-AI deterministic static repository grader (Layers 1–4 signals, caps, and prioritized fix groups).
- [`check/gates/`](../check/gates/index.ts): T3 static gate engine, v2 CI physics gates, strictness ratchet, migration lint, anchor lock, and rule hygiene.
- [`check/teeth/`](../check/teeth/index.ts): Enforcement plane locks, Ed25519 anti-forge proofs, strict test assertions, diff-mutants, and supply locks.
- [`check/vaccines/`](../check/vaccines/index.ts): `SCARS.json` planted-bug vaccine runners (`replantScars` isolated verifier + single-thread `askInOne` local preview).
- [`check/scar-promote/`](../check/scar-promote/index.ts): Universal scar class classifier, OSS leak fence, and ast-grep rule scaffolder.
- [`check/boundary-contract/`](../check/boundary-contract/index.ts): Server alert-kind to UI remedy contract verifier and shadow error parser detector.
- [`check/scan/`](../check/scan/index.ts): Single-pass repo walker, JS/SQL lexers, and unsourced-number linter.
- [`check/lint/`](../check/lint/oxlint.json): Oxlint configuration (`214` active rules), ast-grep scar rules (`SCAR-038..042`), mock ratchet, and deadcode checks.
- Supporting check slices: `compound/`, `docgc/`, `dst/`, `engine/`, `equiv/`, `formal/`, `host/` (read-only probes), `proved-skip/`, `rewrite-gates/`, `support/` (test helpers), `testloop/`, `trace-compile/`, `truth/`.

## Layer 2 — `ship/` (`bedrock-check`, Release, Archive, Kit & CLIs)

- [`ship/bin/bedrock-bench.ts`](../ship/bin/bedrock-bench.ts): Executable symlink-safe CLI for the unified 7-dimension `bedrock bench` scorecard.
- [`ship/bin/bedrock.ts`](../ship/bin/bedrock.ts): Thin dispatcher CLI (`bench`, `check`, `parts`, `scars`, `site-facts`, `--help`, `--json`).
- [`ship/bin/foundation.ts`](../ship/bin/foundation.ts): Bundles all `parts/*/app.ts` plugs into `.out/app/foundation.js`, `.d.ts`, and `.sha256`.
- [`ship/bin/check-repo.py`](../ship/bin/check-repo.py): Python 3.12+ stdlib repo guard enforcing layout, layer DAG (`maxLegacyViolations: 0`), `SOURCES.json`, licenses, privacy, and `site-facts.json` parity.
- [`ship/bin/emit-site-facts.py`](../ship/bin/emit-site-facts.py): Emits or checks canonical `siso.site-facts/1` `site-facts.json`.
- [`ship/archive/`](../ship/archive/index.ts): Deterministic `.tar.gz` archive writer and fail-closed extractor.
- [`ship/deploy/`](../ship/deploy/index.ts): Release gate state machine (3-level kill switch), crash-recovery WASM core wrapper, pull-deploy helpers, and signed release receipts.
- [`ship/kit/`](../ship/kit/index.ts): Federated repo laws, shrink-only ratchet codemods, toolchain probes, patch rails, provenance gates, and extension slots.
- [`ship/shadow/`](../ship/shadow/index.ts): Three-way wire diff and trace normalizer for shadow cutovers.

## Companion Repositories (ADR-012)

- [`siso-os/bedrock-machine`](https://github.com/siso-os/bedrock-machine): Host pressure, disk, memory, backup, and DB-aware Ed25519 release receiver.
- [`siso-os/agent-os`](https://github.com/siso-os/agent-os): Multi-agent factory (leases, hooks, zero-poll lander, tasks, token meter).
- [`siso-os/great-library`](https://github.com/siso-os/great-library): Offline engineering knowledge, UI catalog, and public datasets.
