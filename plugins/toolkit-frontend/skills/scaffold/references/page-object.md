# A page object and its e2e test

Playwright e2e tests are the acceptance layer (FE-40, TST-01): they start every piece of frontend work, run against the whole system started the same way locally and in CI, and use the Page Object Model (FE-41).

## Page object: `e2e/pages/{page}-page.ts`

```ts
import type { Locator, Page } from '@playwright/test';

export class OrderPage {
  readonly status: Locator;
  readonly cancelButton: Locator;

  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.status = page.getByRole('status');
    this.cancelButton = page.getByRole('button', { name: 'Cancel order' });
  }

  async open(orderId: string): Promise<void> {
    await this.page.goto(`/orders/${encodeURIComponent(orderId)}`);
  }

  async cancel(): Promise<void> {
    await this.cancelButton.click();
  }
}
```

- One page object per page or screen; it exposes locators and user actions, never assertions (those live in tests).
- Locators by role, label or text (`getByRole`, `getByLabel`); `getByTestId` only when nothing else fits; no CSS or XPath (ESLint `playwright/no-raw-locators`).
- No state shared between tests or page objects; each test builds its own data through the API or the UI.

## Test: `e2e/{feature}.spec.ts`

```ts
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { OrderPage } from './pages/order-page.js';

test('Given_an_open_order_When_the_customer_cancels_it_Then_it_shows_as_cancelled', async ({ page, request }) => {
  // Given
  const placed = await request.post('/api/v1/orders', { data: { items: [{ sku: 'BOOK-1', quantity: 1 }] } });
  const { id: orderId } = (await placed.json()) as { id: string };
  const order = new OrderPage(page);
  await order.open(orderId);

  // When
  await order.cancel();

  // Then
  await expect(order.status).toHaveText('Cancelled');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter((violation) => ['serious', 'critical'].includes(violation.impact ?? ''))).toEqual([]);
});
```

- Names read Given/When/Then (TST-06); the three comments mark the parts.
- Test data goes in through the API, via the BFF with the signed-in `request` fixture, not through unrelated screens.
- Every page an e2e test visits gets the axe check, failing on serious/critical (FE-22): put it in a shared fixture once the second test needs it.
- Sign-in goes through the BFF against the dev IdP with a test user, stored once with Playwright's `storageState` setup project; never fake auth (FE-30).
- Feature flags: one test per flag state (FLG-07), with the state set through the BFF's configuration for the run.
- `@axe-core/playwright` comes with the template's devDependencies ([config.md](config.md)).

## Once red

The acceptance lock guards `e2e/**` while red: the test is not changed to make code pass (TST-02). If the test itself is wrong, say so and ask.
