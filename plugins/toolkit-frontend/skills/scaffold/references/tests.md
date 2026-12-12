# Tests

Double loop (FE-40): Playwright e2e tests outside ([page-object.md](page-object.md)), unit and component tests with the framework's standard runner inside (Vitest by default, from the template's `vitest.config.ts`).

## Kinds

| Kind | File | Runs with |
|---|---|---|
| Acceptance (e2e) | `e2e/{feature}.spec.ts` + `e2e/pages/` | `npx playwright test` |
| Unit | `{name}.test.ts` next to the code (TST-05) | `npx vitest run` |
| Component | `{Component}.test.ts` with the framework's testing library (e.g. `@testing-library/svelte`, `@testing-library/react`) and `jsdom` | `npx vitest run` |

- Unit and component names: `Given_…_When_…_Then_…` or a `describe` per unit with behaviour-named `it`s, Arrange/Act/Assert inside.
- Component tests query by role and label too, like page objects.
- Test logic, not markup: a component test checks what the user sees and can do, not the DOM structure. Don't test the framework or generated code (TST-09).
- Vitest restores mocks, stubbed globals and env after each test (template config), so nothing leaks (TST-10).

## Fakes

Hand-written fakes for state (TST-08): a fake `fetch` returning canned `Response`s, or a fake client object implementing the wrapper's functions. `vi.fn()` only where the interaction itself is the behaviour (e.g. "the form calls `onSubmit` once").

## Mutation testing (TST-11)

StrykerJS (template `stryker.config.json`: vitest runner, TypeScript checker, break at 80) runs inside every cycle, scoped to the files the cycle changed:

```
npx stryker run --incremental --mutate src/features/orders/view-order/status-badge.ts
```

Without `--mutate`, a first incremental run mutates every file in `src` and the score covers untested code too. The TDD gate reads the final score (`Final mutation score of …` / `All files | …`); the commit gate needs the threshold. A surviving mutant gets a test, not a lower threshold. e2e tests are never mutation-tested.
