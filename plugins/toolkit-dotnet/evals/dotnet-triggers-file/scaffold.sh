#!/usr/bin/env bash
set -euo pipefail
file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
file src/Orders/Order.cs <<'EOF'
namespace Orders;

public class Order
{
    public Guid Id { get; set; }
    public decimal Total { get; set; }
}
EOF
