# Testing (`TST`)

## The double loop

### TST-01 An acceptance test starts every piece of work
Tier: Rule
Work starts with a failing BDD-style acceptance test written from the user's or system's requirement (outer loop); unit tests then drive the implementation through red-green-refactor (inner loop). Acceptance and BDD tests are the same thing (*Default*).
Why: the requirement is pinned before the code exists, so "done" is observable.
Check: TDD gate hook; Reviewer.
Source: 05

### TST-02 The acceptance test is never rewritten to make code pass
Tier: Rule
An acceptance test changes only when the requirement changes. While the gate is red, edits to acceptance tests need the user's approval.
Why: bending the test to the code makes the outer loop worthless.
Check: acceptance-test lock hook (`ask`); Reviewer.
Source: 05, 25

### TST-03 Red before green, one behaviour at a time
Tier: Rule
The agent: (1) lists the scenarios and lets the user edit them; (2) runs each new test and shows it **red** before making it green; (3) writes no production code without a failing test. A red acceptance test never licenses writing all the code behind it: every inner behaviour gets its own failing unit test first. Each red and green is shown (or committed). Generated code follows the same rule.
Why: the agent broke the loop when it was only instructed; the gate makes it mechanical.
Check: TDD gate hook (`settings.json` `tdd_gate`).
Source: 05 (amended by 24), 11

### TST-04 Refactor freely under green
Tier: Default
The refactor step may reshape production code and unit tests for any quality improvement (security, performance, maintainability, ease of use, …) while the acceptance test stays green and untouched.
Why: refactoring is where design happens; the outer loop keeps it safe.
Check: TDD gate (refactor opened after green).
Source: 05

## Layout and naming

### TST-05 Tests live next to the code they test
Tier: Default
A test project or package is grouped with its implementation, on disk and in the solution, never under a separate `tests/` root. Per Module: one test project with top-level `Acceptance/`, `Unit/`, `Architecture/` folders, mirroring the code's structure below them. Shared Host test support (host fixture, containers, database reset) lives in one test support project **next to its Host**; seeds and builders for one Module stay in that Module's tests.
Why: tests travel with the code, which keeps Modules extractable.
Check: Reviewer.
Source: 05 (amended by 11, 24), 30 Q4

### TST-06 Acceptance tests read Given/When/Then
Tier: Default
Acceptance test names follow `Given_…_When_…_Then_…` (stack form), with `Given`, `When`, `Then` sections; each test spells out its full setup: clear intent over reuse. Unit tests use plain Arrange/Act/Assert. Test classes or files are named after the file under test, or the business area when no single file matches. Every test is tagged as Acceptance, Unit or Architecture.
Why: the test reads as the requirement it pins.
Check: Reviewer.
Source: 05, 32

## Real vs fake

### TST-07 Acceptance tests run through the real edges
Tier: Rule
Acceptance tests go through HTTP (or the message entry point) into the real Host with a real database in a container; only external ports (the Module's `Abstractions`) are replaced.
Why: they prove the system works, wiring included.
Check: Reviewer.
Source: 05

### TST-08 Hand-written fakes for state, substitutes for interactions
Tier: Default
Unit tests use hand-written fakes for state (e.g. a fake repository over a list) and a substitution library only to verify interactions; never an in-memory database provider.
Why: fakes behave like the real thing; in-memory providers behave like neither.
Check: banned-dependency config; Reviewer.
Source: 05

### TST-09 Only our code is tested
Tier: Default
Third-party libraries and frameworks are assumed tested by their authors. Our thin adapters and wiring around them (an SMTP sender, a repository, registration, a startup migrator) get no unit tests of their own; acceptance tests cover them.
Why: tests of someone else's code cost upkeep and prove nothing new.
Check: Reviewer.
Source: 05 (amended by 24)

### TST-10 No state leaks between tests
Tier: Rule
One container per test collection or package, reset between tests; tests run in any order with the same result.
Why: leaking state makes failures depend on order and impossible to trust.
Check: Reviewer.
Source: 05

## Mutation testing

### TST-11 Mutation testing inside every cycle
Tier: Default
Each red-green-refactor cycle runs mutation testing (red → green → mutate → refactor → commit) on the production files the cycle changed, with **unit tests only**. Below an 80 % mutation score on changed code, the run fails. Each surviving mutant is killed with a new test (test-first; its red is the killed mutant, named in the commit) or listed with a reason (equivalent mutant, log text). Excluded: code only acceptance tests reach (adapters, wiring), generated code, generated logging, program/registration code. Where the stack has no mutation tool, it is skipped and the agent **tells the user**. CI runs it on every push build for the production files changed since the last green build.
Why: coverage says a line ran; mutation says a test would notice it breaking.
Check: mutation gate hook (`settings.json` `mutation_gate`); CI step.
Source: 05 (amended by 24), 25, 30 Q5
