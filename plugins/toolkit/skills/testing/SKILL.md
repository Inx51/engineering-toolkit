---
name: testing
description: "Test-first development: acceptance (BDD) tests, unit tests, fakes, test layout, mutation testing. Use when asked to implement, build or fix anything (load it before exploring the code), writing or naming tests, a test is red, or mutation results come back."
---

# Testing

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `core/testing.md`, `core/general.md`
- `project.md` (this repo's and its system's answers)
- the stack's testing file when there is one, e.g. `dotnet/testing.md`

Each file holds every listed Profile's part, in reading order; on the same topic the later part wins. No cache folder means the Profile loader has not run in this repo: tell the user that starting a new session builds it, and stop.

## Starting a feature or fix

1. List the acceptance scenarios as Given/When/Then lines and wait for the user to edit or accept them. Done when the user has accepted the list.
2. Write the first acceptance test, run it, show it red.
3. Inner loop per behaviour: one failing unit test, run it red, the least code to make it green, run it green.
4. Mutation run on the changed code once green, then refactor, then commit. After a meaningful change (a Feature Slice, a new Module), offer `/toolkit:review` in one line; never run it unasked.

## Working with the gates

The toolkit's hooks enforce the loop; work with them, not around them:

- **TDD gate**: a production file can be written only while the last test run is red, or during a refactor. Run tests with a command listed in `tdd_gate.test_commands` (in `.toolkit/cache/settings.json`) so the gate records the result.
- **Refactor**: after green, run `echo tdd:refactor` as a command of its own (the marker is `tdd_gate.refactor_marker`); end the refactor with a green run.
- **Acceptance lock**: while red, an edit to an acceptance test asks the user. Ask only when the requirement changed, and say which requirement.
- **Mutation gate**: a commit of production code needs a mutation run since the last red, scoring at least `mutation_gate.threshold`. Surviving mutants: add the missing test (red first) rather than raising exclusions.

A denial from a gate names what it needs next; do that step.

## Explaining a choice

Cite the principle ID (e.g. `TST-03`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
