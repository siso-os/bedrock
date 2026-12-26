# Archive — Quarantined Reference Tier (Import-Forbidden)

`_archive/` is marked `"importForbidden": true` and `"shipsToClients": false` in [`layers.json`](../layers.json).

- **Zero code imports:** Any import, require, source, or symlink referencing `_archive/` fails [`ship/bin/check-repo.py`](../ship/bin/check-repo.py).
- **Zero shipping footprint:** Excluded from `tsconfig.json`, `npm test`, and client artifacts.
- See [`MANIFEST.md`](MANIFEST.md) for retired packages that were intentionally excluded from `siso-os/bedrock`.
