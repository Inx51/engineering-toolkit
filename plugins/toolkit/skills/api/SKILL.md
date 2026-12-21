---
name: api
description: "HTTP API design: endpoints, routes, status codes and problem details, versioning, OpenAPI, HAL links, pagination; feature flags. Use when adding or changing an endpoint or request/response model, returning an error from an API, or putting a change behind a flag."
---

# API

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `core/api.md`, `core/flags.md`, `core/general.md`
- `project.md` (this repo's and its system's answers)
- the stack's web file when there is one, e.g. `dotnet/web.md`

Each file holds every listed Profile's part, in reading order; on the same topic the later part wins. No cache folder means the Profile loader has not run in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **New endpoint**: settle the style with the user when the feature has not (API-01), then the route, the status codes for every outcome, and whether it is public (HAL) or internal (`/internal/v{n}/`), before writing the acceptance test.
- **An error response**: map the expected failure to a status code and a problem type from the one error vocabulary; reuse an existing type before adding one.
- **Breaking change**: a new version first, then a flag over its exposure (FLG-02).
- **A flag**: off by default, named and placed per FLG-05, with its removal note and a test per state written together with it.
- After a change to the API surface, regenerate the committed OpenAPI document in the same change.

## Explaining a choice

Cite the principle ID (e.g. `API-05`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
