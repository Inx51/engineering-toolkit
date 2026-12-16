# Project Profile: engineering-toolkit

This repo's own project Profile, listed last in [`.toolkit/profiles.json`](../profiles.json) after the Default group. It adapts the toolkit's process hooks to this repo, which is a Node.js codebase the Default stacks don't cover.

| File | Holds |
|---|---|
| [`PROFILE.md`](PROFILE.md) | What this repo is and how its tests run |
| [`settings.json`](settings.json) | Puts `plugins/**/*.mjs` under the TDD gate with `npm test` / `node --test` as test commands (stack key `node`) |
| [`profile.json`](profile.json) | The Profile's name and ID prefix |

No mutation tool is set up for this repo yet, so the mutation gate reports it as skipped on each commit of Node code.

See [the Default Profile group](../../plugins/toolkit/profiles/default/README.md) for how Profiles work.
