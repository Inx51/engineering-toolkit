# Workspace scan `toolkit:scan-workspace`

Records facts about a folder holding several repos: which systems there are, each repo's role (app, frontend, Kubernetes, Bicep, CI), shapes, Hosts and Modules. Other skills read these facts instead of exploring every repo each time.

## How it starts

Automatically, by its description, when a question needs workspace facts or they are stale (other work offers it; it never scans silently), or `/toolkit:scan-workspace` for a full rescan.

## What it reads

- the repos under the workspace root (the nearest folder with `.toolkit/cache/workspace.md`, else the cwd when it holds two or more repos)
- marker files per repo (`*.sln(x)`, `*.csproj`, `go.mod`, a frontend `package.json`, `kustomization.yaml`, `*.bicep`, pipeline YAML), each repo's `CLAUDE.md`, README and layout

## What it does and writes

- `{root}/.toolkit/cache/scan.json` (roles, HEAD and date per repo, by the script), `workspace.md` (`## Systems`, `## Repos`) and `systems/{system}.md` (shape, Hosts, Modules, environments).
- Scan facts only, never secrets; never a committed file, `CLAUDE.md` or auto memory.
- The Profile loader then injects the workspace part at each session start and names repos changed since the scan.

## Example

"I just cloned the billing repo, what is it?" → rescans, records `billing` (app, ci) in its system and answers from that.

## See also

- [`SKILL.md`](SKILL.md) and the script [`scan.mjs`](scan.mjs)
- [Profile loader hook](../../hooks/README.md#profile-loader)
- [Advisor](../advisor/README.md)
