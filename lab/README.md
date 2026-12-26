# Lab — Isolated Experimental Tier (Layer 3)

`lab/` is Layer 3 (`shipsToClients: false`) in [`layers.json`](../layers.json).

## Isolation Contract

1. **Zero shipping imports:** Nothing in `parts/`, `check/`, or `ship/` may import from `lab/`. Enforced on every commit by [`ship/bin/check-repo.py`](../ship/bin/check-repo.py) with `maxLegacyViolations: 0`.
2. **Never bundled for clients:** Files in `lab/` are excluded from client bundles (`bedrock-parts`) and developer release packages (`bedrock-check`).
3. **Promotion bar:** An experiment leaves `lab/` only after passing strict `tsgo` typechecking, `oxlint --deny-warnings`, planted-bug tests, and `bedrock bench` verification with zero runtime dependencies (for `parts/`) or clean Layer-1/2 isolation (for `check/` or `ship/`).
4. **Coexistence:** Active research prototypes (`blood-*`, `evolve`, `radar`, `god-questions`, `race`, corpus tools) remain quarantined in `siso-os/siso-ecosystem` until proven or retired (see [ADR-012](../docs/adr/ADR-012-bedrock-two-kernels-three-artifacts.md)).
