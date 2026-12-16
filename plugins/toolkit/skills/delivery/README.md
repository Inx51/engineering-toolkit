# Knowledge skill `toolkit:delivery`

Delivery and tooling: build pipelines, container images by digest, promotion between environments, rollback by revert, dependency and supply-chain checks, and which tools enforce rules and how they are configured (the Tool Catalogue).

A knowledge skill holds no principles itself: it tells the agent which Profile cache files to read before acting, plus the how-to that is not a principle. Explanations cite principle IDs; when two instructions conflict, the user is asked.

## How it starts

Automatically, by its description (`SKILL.md`), or with `/toolkit:delivery`. The skill-hints hook also names it when a prompt contains one of its keywords (`hooks/hints.json`).

## What it reads

- From the repo's Profile cache (`.toolkit/cache/profile/`): `core/delivery.md`, `core/tools.md`, `core/general.md`
- `project.md`
- the Tool Catalogue (`catalogue/`)

## What it does and writes

- Nothing. It guides the agent's work; the work itself goes through the other skills and the process hooks.
- No Profile cache in the repo: it tells the user that starting a new session builds it, and stops.

## Example

"Add a Dockerfile for the orders API" → reads `core/delivery.md`, builds once and pins the base image by digest (DLV-03, DLV-06).

## See also

- [`SKILL.md`](SKILL.md): the instructions the agent follows
- [Default Profiles](../../profiles/default/README.md): where the principles live
- [toolkit plugin](../../README.md)
