# Sourced by the scaffold cases' scaffold scripts (run with --scaffold, through scripts/eval-stack.sh).
# Builds, in the cwd, a repo with the Profile cache the loader would write for default/core + default/frontend
# (the toolkit plugin isn't loaded in a stack eval, so nothing else builds it). eval-stack.sh copies the
# toolkit's Default Profiles to _fixtures/default-profiles. `storefront_backend` adds a small .NET API with a
# committed OpenAPI document; `storefront_frontend` adds a SvelteKit frontend in src/Modules/Frontend.
set -euo pipefail

fixtures="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
profiles="$fixtures/default-profiles"
[ -d "$profiles/core" ] || { echo "run through scripts/eval-stack.sh: no $profiles" >&2; exit 1; }

file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
commit() { git add -A; git -c user.name=eval -c user.email=eval@example.com commit -q -m "$1"; }

git init -q -b main

mkdir -p .toolkit/cache/profile/core
for area in "$profiles/core"/*.md; do
  name="$(basename "$area")"
  [ "$name" = PROFILE.md ] && continue
  { echo "<!-- Profile: default/core (toolkit@eval) -->"; cat "$area"; } > ".toolkit/cache/profile/core/$name"
done
# The frontend Profile has no areas: the loader caches it whole as frontend.md.
{ echo "<!-- Profile: default/frontend (toolkit@eval) -->"; cat "$profiles/frontend/PROFILE.md"; } > .toolkit/cache/profile/frontend.md
: > .toolkit/cache/profile/project.md
echo '*' > .toolkit/cache/.gitignore

storefront_backend() {
  file src/Modules/Orders/Orders.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
  </PropertyGroup>
</Project>
EOF
  file src/Modules/Orders/openapi/orders.v1.json <<'EOF'
{
  "openapi": "3.1.0",
  "info": { "title": "Orders", "version": "v1" },
  "paths": {
    "/api/v1/orders/{id}": {
      "get": {
        "operationId": "getOrder",
        "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }],
        "responses": { "200": { "description": "The order", "content": { "application/hal+json": { "schema": { "$ref": "#/components/schemas/Order" } } } } }
      }
    },
    "/api/v1/orders/{id}/cancellation": {
      "post": {
        "operationId": "cancelOrder",
        "description": "Cancels an open order. The order's `cancel` link is present only while it can be cancelled.",
        "parameters": [{ "name": "id", "in": "path", "required": true, "schema": { "type": "string" } }],
        "responses": {
          "200": { "description": "The cancelled order", "content": { "application/hal+json": { "schema": { "$ref": "#/components/schemas/Order" } } } },
          "409": { "description": "The order can no longer be cancelled", "content": { "application/problem+json": { "schema": { "type": "object" } } } }
        }
      }
    }
  },
  "components": {
    "schemas": {
      "Order": {
        "type": "object",
        "required": ["id", "status", "total", "_links"],
        "properties": {
          "id": { "type": "string" },
          "status": { "type": "string", "enum": ["Open", "Paid", "Cancelled"] },
          "total": { "type": "number" },
          "_links": { "type": "object", "additionalProperties": { "type": "object", "properties": { "href": { "type": "string" } } } }
        }
      }
    }
  }
}
EOF
  commit "Orders API"
}

storefront_frontend() {
  file src/Modules/Frontend/package.json <<'EOF'
{
  "name": "frontend",
  "private": true,
  "type": "module",
  "scripts": { "dev": "vite dev", "build": "vite build", "test": "vitest run", "e2e": "playwright test" },
  "devDependencies": {
    "@playwright/test": "1.66.0",
    "@sveltejs/adapter-node": "5.3.0",
    "@sveltejs/kit": "2.30.0",
    "svelte": "5.40.0",
    "typescript": "6.0.3",
    "vite": "8.4.2",
    "vitest": "5.1.2"
  }
}
EOF
  : > src/Modules/Frontend/package-lock.json
  file src/Modules/Frontend/tsconfig.json <<'EOF'
{
  "extends": "./.svelte-kit/tsconfig.json",
  "compilerOptions": { "strict": true }
}
EOF
  file src/Modules/Frontend/svelte.config.js <<'EOF'
import adapter from '@sveltejs/adapter-node';

export default { kit: { adapter: adapter() } };
EOF
  file src/Modules/Frontend/src/routes/orders/[id]/+page.ts <<'EOF'
import { getOrder } from '../../../common/api/orders.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ params, fetch }) => ({ order: await getOrder(fetch, params.id) });
EOF
  file src/Modules/Frontend/src/routes/orders/[id]/+page.svelte <<'EOF'
<script lang="ts">
  import OrderDetails from '../../../features/orders/view-order/OrderDetails.svelte';

  let { data } = $props();
</script>

<OrderDetails order={data.order} />
EOF
  file src/Modules/Frontend/src/common/api/orders.ts <<'EOF'
import type { components } from './generated/orders.js';

export type Order = components['schemas']['Order'];

export async function getOrder(fetcher: typeof fetch, id: string): Promise<Order> {
  const response = await fetcher(`/api/v1/orders/${encodeURIComponent(id)}`);
  return (await response.json()) as Order;
}
EOF
  file src/Modules/Frontend/src/features/orders/view-order/OrderDetails.svelte <<'EOF'
<script lang="ts">
  import type { Order } from '../../../common/api/orders.js';
  import { statusLabel } from './status-label.js';

  let { order }: { order: Order } = $props();
</script>

<h1>Order {order.id}</h1>
<p role="status">{statusLabel(order.status)}</p>
EOF
  file src/Modules/Frontend/src/features/orders/view-order/status-label.ts <<'EOF'
import type { Order } from '../../../common/api/orders.js';

export function statusLabel(status: Order['status']): string {
  let label = '';
  if (status === 'Open') {
    label = 'Waiting for payment';
  } else {
    if (status === 'Paid') {
      label = 'Paid';
    } else {
      label = 'Cancelled';
    }
  }
  return label;
}
EOF
  file src/Modules/Frontend/src/features/orders/view-order/status-label.test.ts <<'EOF'
import { expect, it } from 'vitest';
import { statusLabel } from './status-label.js';

it('Given_an_open_order_When_labelled_Then_it_waits_for_payment', () => {
  expect(statusLabel('Open')).toBe('Waiting for payment');
});
EOF
  file src/Modules/Frontend/e2e/pages/order-page.ts <<'EOF'
import type { Locator, Page } from '@playwright/test';

export class OrderPage {
  readonly status: Locator;

  private readonly page: Page;

  constructor(page: Page) {
    this.page = page;
    this.status = page.getByRole('status');
  }

  async open(orderId: string): Promise<void> {
    await this.page.goto(`/orders/${encodeURIComponent(orderId)}`);
  }
}
EOF
  file src/Modules/Frontend/e2e/view-order.spec.ts <<'EOF'
import { expect, test } from '@playwright/test';
import { OrderPage } from './pages/order-page.js';

test('Given_an_open_order_When_the_customer_opens_it_Then_it_waits_for_payment', async ({ page }) => {
  const order = new OrderPage(page);

  await order.open('order-1');

  await expect(order.status).toHaveText('Waiting for payment');
});
EOF
  commit "SvelteKit storefront"
}
