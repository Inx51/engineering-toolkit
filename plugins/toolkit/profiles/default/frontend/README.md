# Profile `frontend`

How the `core` principles are carried out in browser frontends, framework-neutral: the framework is a project answer, never assumed. Read after `core`. It is read while the `toolkit-frontend` plugin is enabled.

## Files

| File | Prefix | Covers |
|---|---|---|
| [`PROFILE.md`](PROFILE.md) | `FE` | All frontend principles (no areas; cached whole as `frontend.md`) |

[`PROFILE.md`](PROFILE.md) opens the Profile.

## Settings

[`settings.json`](settings.json): The vitest and Playwright test commands, globs, the StrykerJS mutation command, and the `npm` manifests (`package.json`) for the ADR prompt.

## Used by

[`toolkit-frontend:frontend`](../../../../toolkit-frontend/skills/frontend/README.md) and the [frontend Scaffolder](../../../../toolkit-frontend/skills/scaffold/README.md); the [Reviewer](../../../docs/reviewer-agent.md) checks every principle whose `Check:` names it.

## See also

- [How Profiles work](../README.md)
- Principles change through `/toolkit:learn-from-diff` in a toolkit clone; a project changes one for itself with an `Overrides` or `Retires` line in its project Profile.
