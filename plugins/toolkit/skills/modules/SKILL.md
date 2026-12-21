---
name: modules
description: "Module boundaries and system shape: Modules, Contracts, public APIs, events and commands between Modules, extraction. Use when adding or splitting a Module, deciding where a feature lives, wiring communication between Modules, or asked whether something should be a microservice."
---

# Modules

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `core/modules.md`, `core/messaging.md`, `core/general.md`
- `project.md` (this repo's and its system's answers)

Each file holds every listed Profile's part, in reading order; on the same topic the later part wins. No cache folder means the Profile loader has not run in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **System shape first.** Before adding a Module to a repo whose shape you have not confirmed this session, state the shape you see and wait for the user (MOD-03).
- **Where a feature lives**: name the business capability it serves; an existing Module owning that capability's data gets it. A new capability with its own data is a new Module.
- **Between Modules**: a read goes through the other Module's public API, a reaction through an event, an instruction through a command. Name which of the three and why before writing it.
- **Extraction** is never proposed as the next step of a design: answer "should this be a service?" with the principles that decide it and leave the decision to the user (MOD-05).

## Explaining a choice

Cite the principle ID (e.g. `MOD-08`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
