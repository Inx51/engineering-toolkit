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
file src/Orders/Orders.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk" />
EOF
file tools/notify/main.go <<'EOF'
package main

func main() {}
EOF
file tools/notify/go.mod <<'EOF'
module example.com/notify

go 1.23
EOF
file web/src/routes/+page.svelte <<'EOF'
<h1>Orders</h1>
EOF
