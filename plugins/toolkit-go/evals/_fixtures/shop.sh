# Sourced by the scaffold cases' scaffold scripts (run with --scaffold, through scripts/eval-stack.sh).
# Builds, in the cwd, a repo with the Profile cache the loader would write for default/core + default/go
# (the toolkit plugin isn't loaded in a stack eval, so nothing else builds it). eval-stack.sh copies the
# toolkit's Default Profiles to _fixtures/default-profiles. `shop_module` adds a small Go service.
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
# The Go Profile has no areas: the loader caches it whole as go.md.
{ echo "<!-- Profile: default/go (toolkit@eval) -->"; cat "$profiles/go/PROFILE.md" "$profiles/go/principles.md"; } > .toolkit/cache/profile/go.md
: > .toolkit/cache/profile/project.md
echo '*' > .toolkit/cache/.gitignore

shop_module() {
  file go.mod <<'EOF'
module github.com/acme/shop

go 1.25

require go.uber.org/fx v1.24.0
EOF
  file cmd/api/main.go <<'EOF'
package main

import (
	"log/slog"
	"os"
	"time"

	"go.uber.org/fx"

	"github.com/acme/shop/internal/order"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	fx.New(
		fx.Supply(logger),
		fx.Supply(time.Now),
		order.Module(),
	).Run()
}
EOF
  file internal/order/module.go <<'EOF'
package order

import "go.uber.org/fx"

// Module wires the order Module.
func Module() fx.Option {
	return fx.Module("order", fx.Provide(NewRepository, NewHandler))
}
EOF
  file internal/order/handler.go <<'EOF'
package order

import (
	"context"
	"log/slog"
)

type Handler struct {
	orders *Repository
	logger *slog.Logger
}

func NewHandler(orders *Repository, logger *slog.Logger) *Handler {
	return &Handler{orders: orders, logger: logger}
}

func (h *Handler) PlaceOrder(ctx context.Context, request PlaceOrderRequest) (PlaceOrderResponse, error) {
	if request.Total <= 0 {
		return PlaceOrderResponse{}, errInvalidTotal
	}
	id, err := h.orders.Add(ctx, request.Total)
	if err != nil {
		return PlaceOrderResponse{}, err
	}
	h.logger.InfoContext(ctx, "order placed", "orderId", id)
	return PlaceOrderResponse{ID: id}, nil
}
EOF
  file internal/order/contracts/contracts.go <<'EOF'
// Package contracts is what other Modules may use of the order Module.
package contracts

// OrderPlacedV1 is the wire name of the OrderPlaced event, version 1.
const OrderPlacedV1 = "OrderPlacedV1"
EOF
  commit "Shop with the order Module"
}
