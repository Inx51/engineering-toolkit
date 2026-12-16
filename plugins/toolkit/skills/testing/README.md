# Knowledge skill `toolkit:testing`

Test-first development: an acceptance (BDD) test starts every piece of work, then red-green-refactor one behaviour at a time, hand-written fakes, tests next to the code, and mutation testing inside every cycle. It works hand in hand with the TDD gate and the mutation gate hooks.

A knowledge skill holds no principles itself: it tells the agent which Profile cache files to read before acting, plus the how-to that is not a principle. Explanations cite principle IDs; when two instructions conflict, the user is asked.

## How it starts

Automatically, by its description (`SKILL.md`), or with `/toolkit:testing`. The skill-hints hook also names it when a prompt contains one of its keywords (`hooks/hints.json`).

## What it reads

- From the repo's Profile cache (`.toolkit/cache/profile/`): `core/testing.md`, `core/general.md`
- `project.md`
- the stack's testing file, e.g. `dotnet/testing.md`

## What it does and writes

- Nothing. It guides the agent's work; the work itself goes through the other skills and the process hooks.
- No Profile cache in the repo: it tells the user that starting a new session builds it, and stops.

## Example

"Implement cancel order" → loads before exploring the code, writes the Given/When/Then acceptance test first and runs it red (TST-01, TST-03).

## See also

- [`SKILL.md`](SKILL.md): the instructions the agent follows
- [Default Profiles](../../profiles/default/README.md): where the principles live
- [toolkit plugin](../../README.md)
