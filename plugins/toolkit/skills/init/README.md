# Init `/toolkit:init`

Sets a repo up for the toolkit: the project Profile with its answers, each stack's config, the build pipeline, the tools this machine lacks, and for existing code an enforce-or-defer choice per rule. Run it again whenever stacks or answers change.

## How it starts

Slash only: `/toolkit:init` in the repo.

## What it reads

- on an existing project, the result of `toolkit:scan-workspace`, which init calls first (shape, Hosts, Modules, conventions)
- the repo's files (stacks, frontend framework, CI platform from the remote or pipeline files, whether Azure is in use)
- answers already recorded (the settings cache, then `.toolkit/profile/settings.json`)
- the Tool Catalogue (`catalogue/`)

## What it does and writes

- Shows **one list**: *Found*, *Already answered*, *To answer* (stacks, tools per stack, CI platform, environments, identity provider, broker, flags …); "decide later" is allowed for any line.
- Writes `.toolkit/profiles.json`, `.toolkit/.gitignore` and `.toolkit/profile/` (`profile.json`, `settings.json` answers, the answers as prose in `PROFILE.md`).
- Asks once whether to write ADRs for the non-default tools chosen (`toolkit:adr`).
- Copies each stack's config through its Scaffolder, writes the build pipeline (`.github/workflows/build.yml` or `azure-pipelines.yml`), names missing tools with their pinned versions. **Installs nothing** (TLS-02).
- Every write is shown first (`--dry-run`) and applied after a yes.

## Example

An empty .NET repo → one list (no vendor defaults) → project Profile, `Directory.Build.props` and friends, the pipeline, and the missing tools named.

## See also

- [`SKILL.md`](SKILL.md) and the script [`init.mjs`](init.mjs)
- [Tool Catalogue](../../catalogue/README.md)
- [Delivery skill](../delivery/README.md)
