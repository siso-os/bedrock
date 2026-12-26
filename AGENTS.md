# Bedrock — commands, walls, layout

Public MIT code kernel for SISO Labs (`@siso-os/bedrock`). Node >= 22.18 runs `.ts` natively: zero build step, zero runtime npm dependencies.
Companion machine kernel (disk, host pressure, signed release receiver): `siso-os/bedrock-machine`.

## Commands

- `npm run verify`: full gate (`check-repo.py`, `emit-site-facts.py --check`, `typecheck`, `lint`, `test`).
- `TZ=UTC node ship/bin/bedrock-bench.ts . --fast [--json | --agent | --min-score N]`: 7-dimension scorecard CLI.
- `TZ=UTC node ship/bin/bedrock.ts <bench|check|parts|scars|site-facts>`: thin CLI dispatcher.
- `npm run typecheck`: incremental `tsgo` (`@typescript/native`) across `parts/`, `check/`, `ship/`.
- `npm run lint`: `oxlint -c check/lint/oxlint.json --deny-warnings`.
- `npm test`: `TZ=UTC node --test` across all `parts/`, `check/`, `ship/` tests (0 failed, 0 skipped).
- `npm run foundation`: bundle `parts/*/app.ts` into `.out/app/foundation.js` + `.d.ts` + `.sha256`.
- `python3 ship/bin/check-repo.py`: layout (`<=6` folders), layer DAG (`maxLegacyViolations: 0`), sources, privacy, site-facts parity.
- `python3 ship/bin/emit-site-facts.py [--check]`: emit or verify `site-facts.json` (`siso.site-facts/1`).

## Architecture (Exact 6 Top-Level Folders, `layers.json`)

| Folder | Layer | `shipsToClients` | May Import | Purpose |
|---|---|---|---|---|
| `parts/` | 0 | `true` | `parts/` only | `bedrock-parts`: zero-dep runtime primitives (`app`, `approvals`, `contract`, `hear-users`, `llm-fence`, proved Rattle WASM cores in `parts/formal/`). |
| `check/` | 1 | `true` (dev/CI) | `parts/`, `check/` | `bedrock-check`: unified 7-dim `bench`, `code-grader`, `gates`, `teeth`, `vaccines` (incl. `in-one`), `scar-promote`, `boundary-contract`, `scan`, `lint`, `formal`, `dst`, `testloop`, `truth`, `trace-compile`. |
| `ship/` | 2 | `true` (dev/CI) | `parts/`, `check/`, `ship/` | `bedrock-check`: `archive`, `deploy`, `kit`, `shadow`, and executables in `ship/bin/`. |
| `lab/` | 3 | `false` | `parts/`, `check/`, `ship/` | Isolated experimental tier; never imported by shipping code. |
| `docs/` | n/a | `false` | none | `MAP.md`, `adr/ADR-012-bedrock-two-kernels-three-artifacts.md`, measured `receipts/bedrock-bench.json`. |
| `_archive/` | n/a | `false` | none (forbidden) | Quarantined reference manifest; any code import fails CI. |

## Walls

1. **Zero upward imports (`maxLegacyViolations: 0`):** `parts/` imports ONLY `node:*` and `parts/`. Shipping code never imports `lab/` or `_archive/`.
2. **Zero runtime dependencies:** `package.json` `dependencies` stays `{}`.
3. **Strict types & zero skips:** no `any`, no `!`, no `@ts-ignore`, no `.skip` / `.todo` / `.only` in tests.
4. **Honest receipts:** every number in `README.md`, `site-facts.json`, and `docs/receipts/bedrock-bench.json` is measured from this tree.
5. **Public OSS hygiene:** zero secrets, zero home directory paths, zero tailnet hosts or CGNAT IPs, zero private client or person names.
6. **UTC determinism:** run all checks and tests under `TZ=UTC`.
