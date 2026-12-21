# Workspace scan `toolkit:scan-workspace`

Records facts about a folder holding several repos: which systems there are, each repo's role (app, frontend, Kubernetes, Bicep, CI), shapes, Hosts, Modules and the conventions each repo's code shows (layout, how endpoints, errors, data access and tests are done). Other skills read these facts instead of exploring every repo each time.

## How it starts

Automatically, by its description, when a question needs workspace facts or they are stale (other work offers it; it never scans silently), or `/toolkit:scan-workspace` for a full rescan.

## What it reads

- the repos under the workspace root (the nearest folder with `.toolkit/cache/workspace.md`, else the cwd when it holds two or more repos)
- marker files per repo (`*.sln(x)`, `*.csproj`, `go.mod`, a frontend `package.json`, `kustomization.yaml`, `*.bicep`, pipeline YAML), each repo's `CLAUDE.md`, README and layout

## What it does and writes

- `{root}/.toolkit/cache/scan.json` (roles, HEAD and date per repo, by the script), `workspace.md` (`## Systems`, `## Repos`) and `systems/{system}.md` (shape, Hosts, Modules, environments) and `conventions/{repo}.md` per app or frontend repo (layout, how things are done, where the code differs from the Profile, with file paths as evidence; about 80 lines). A rescan rewrites a repo's conventions only when its HEAD moved.
- Scan facts only, never secrets; never a committed file, `CLAUDE.md` or auto memory.
- The Profile loader then injects the workspace part at each session start and names repos changed since the scan. Conventions are not injected: a skill about to write code in a repo reads its `conventions/{repo}.md` on demand. Departures from the Profile are reported, never fixed by the scan; for new code the Profile and ADRs win.

## Example

"I just cloned the billing repo, what is it?" → rescans, records `billing` (app, ci) in its system and answers from that.

## See also

- [`SKILL.md`](SKILL.md) and the script [`scan.mjs`](scan.mjs)
- [Profile loader hook](../../hooks/README.md#profile-loader)
- [Advisor](../advisor/README.md)
