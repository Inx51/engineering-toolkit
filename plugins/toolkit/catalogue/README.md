# Tool Catalogue

Reference data, no code: the vetted tools that may enforce rules, per concern and stack. Read through [`hooks/lib/catalogue.mjs`](../hooks/lib/catalogue.mjs) by `init`, the `delivery` skill, the Scaffolders, the ADR prompt (catalogue defaults need no ADR) and the hooks' install hints.

| File | Holds |
|---|---|
| `tools/{id}.json` | One tool: status (`default`, `alternative`, `optional`, opt-in), licence, why, official link, pinned version and release date, how to install it (release binary with a sha256 per platform, npm `integrity`, NuGet/PSGallery `sha512`, Go module, PyPI wheel, bundled), run modes, hook and CI commands, config template paths, the principle IDs it enforces |
| `cells.json` | The options per `concern/stack` cell (e.g. `code-rules/dotnet`), in order; the first option is recommended |
| `rejected.json` | Tools considered and rejected, with the reason, so init and the ADR skill can answer "why not X" |
| `ci-actions.json` | The pinned CI actions the pipeline templates use |

Rules for the catalogue (TLS-01, TLS-02): the plugins never ship binaries; nothing is downloaded without the user's consent; every pinned download is checked against its hash. Choosing a non-default tool is ADR-worthy (DEC-01): `init` offers the ADRs.

## Example

`vulnerabilities/cross-stack` → Grype + Syft. gitleaks missing at commit → the secret scan's hint: `gitleaks 8.30.1: download it from …/releases/tag/v8.30.1, check the asset's sha256 …`.

## See also

- [Init](../skills/init/README.md), [Delivery skill](../skills/delivery/README.md)
- `docs/SPEC.md` section 7 (the catalogue's shape) and section 8 (which tool enforces which principle)
