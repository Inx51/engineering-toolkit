# The Default Profile group

A **Profile** is a set of principles: what to do, why, how strictly, and what checks it. The Default group is the toolkit's own set, read in this order (see [`group.json`](group.json)):

| Profile | Plugin | What it covers |
|---|---|---|
| [`core`](core/README.md) | `toolkit` | The language-neutral principles every stack follows |
| [`dotnet`](dotnet/README.md) | `toolkit-dotnet` | How the core principles are carried out in .NET |
| [`go`](go/README.md) | `toolkit-go` | The same in Go |
| [`frontend`](frontend/README.md) | `toolkit-frontend` | The same for browser frontends |
| [`kubernetes`](kubernetes/README.md) | `toolkit-infra` | Kubernetes manifests with Kustomize |
| [`bicep`](bicep/README.md) | `toolkit-infra` | Azure infrastructure in Bicep |

A stack Profile is read only while its plugin is enabled.

## How Profiles work

- **Order**: a repo lists its Profiles in `.toolkit/profiles.json`, e.g. `default`, then a shared team Profile, then the repo's own **project Profile** (`.toolkit/profile/`). On the same topic, the Profile read last wins.
- **Principles**: each has a heading ID (`{PREFIX}-{nn} Title`, never reused) and the fields **Tier** (*Rule*: always; *Default*: unless a reason is written next to the deviation; *Preference*: taste), **Why**, **Check** (a tool, a hook, or the Reviewer) and **Source**.
- **Changing one**: a later Profile writes `Overrides {ID}: …` or retires it with a `Retires` line and a reason. Nothing is deleted. When the change is a project decision, its reason lives in an ADR the line cites (DEC-04).
- **Files**: `PROFILE.md` (the Profile's intro and stack-wide principles), area files such as `api.md` (principles by area, in Profiles with areas), `settings.json` (settings for the hook scripts, merged per key; never read by the model), `README.md` (this kind of file: for people, never cached).
- **Loading**: at each session start the Profile loader copies every listed Profile into `.toolkit/cache/profile/` (one file per stack and area) and injects an index of every principle ID. The skills read the cache files they need.

## Editing the Default Profiles

Edit them in a local clone of the toolkit repo: `/toolkit:learn-from-diff` with `userConfig.default_profile_clone` set to that clone, or by hand with a commit. Team or customer principles belong in a shared Profile ([`/toolkit:create-profile`](../../skills/create-profile/README.md)), project ones in the project Profile.
