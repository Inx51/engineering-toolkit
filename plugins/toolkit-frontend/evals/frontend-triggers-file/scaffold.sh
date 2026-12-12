#!/usr/bin/env bash
set -euo pipefail
file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
file src/Modules/Frontend/package.json <<'JSON'
{ "name": "frontend", "private": true, "type": "module", "dependencies": { "react": "^19.0.0" } }
JSON
file src/Modules/Frontend/src/features/orders/view-order/OrderSummary.tsx <<'TSX'
type Props = { id: string; total: number };

export function OrderSummary({ id }: Props) {
  return <h2>Order {id}</h2>;
}
TSX
