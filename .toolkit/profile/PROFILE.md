# Project Profile: engineering-toolkit

This repo builds the toolkit plugins themselves. Build progress and decisions live in `BUILD.md`; capabilities in `docs/SPEC.md`.

- Hook scripts and the Profile loader are Node.js ES modules (`*.mjs`) under `plugins/`, with no dependencies: an installed plugin gets no `npm install`.
- Tests use the built-in runner: `npm test` (`node --test` over `tests/**/*.test.mjs`). Hook behaviour is tested by piping events into the real scripts; git and gitleaks are used for real, against temporary repos.
- TST-03 applies to `plugins/**/*.mjs` (see `settings.json`, stack key `node`).
- TST-11: no mutation tool is set up for this repo yet, so the mutation gate reports it as skipped on each commit of Node code.
