#!/usr/bin/env bash
set -euo pipefail
file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
file go.mod <<'GO'
module example.com/ordering

go 1.25
GO
file internal/orders/order.go <<'GO'
package orders

type Order struct {
	ID    string
	Total int64
}
GO
