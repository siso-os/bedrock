# Archive Manifest

Retired or relocated packages excluded when splitting `siso-os/bedrock` from `siso-os/siso-ecosystem@3ff19e27c1ff093628f9293f611765af145173c6` under [ADR-012](../docs/adr/ADR-012-bedrock-two-kernels-three-artifacts.md):

| Former Bucket | Former Packages / Trees | Canonical Home |
|---|---|---|
| `extract-agent-os` | `agent-kit`, `cockpit`, `fleet`, `flywheel`, `spells`, `think`, `packs/agent-stack`, `skills/` | [`siso-os/agent-os`](https://github.com/siso-os/agent-os) |
| `extract-ui` | `ui-recipes`, `packs/ui-bank` | [`siso-os/great-library`](https://github.com/siso-os/great-library) / Agency OS UI layer |
| `lab` | `blood-next`, `blood-tools`, `evolve`, `god-questions`, `kb`, `knowledge`, `labs-gen`, `race`, `radar`, `vault`, `corpus/`, `GOD-QUESTIONS/`, `GOALS/`, `twins/` | Quarantined in `siso-os/siso-ecosystem` |
| `archive` | `packs/business-starter` | Superseded by standalone Agency OS |
| Machine kernel ops | `packages/host/disk-*`, `bin/siso-disk.ts` | [`siso-os/bedrock-machine`](https://github.com/siso-os/bedrock-machine) |
