#!/usr/bin/env bash
set -euo pipefail
file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
file src/Orders/Order.cs <<'CS'
namespace Orders;

public class Order
{
    public Guid Id { get; set; }
}
CS
file src/Orders/Orders.csproj <<'CS'
<Project Sdk="Microsoft.NET.Sdk" />
CS
file tools/notify/go.mod <<'GO'
module example.com/notify

go 1.25
GO
file tools/notify/internal/notify/order.go <<'GO'
package notify

type Order struct {
	ID string
}
GO
file web/src/routes/+page.svelte <<'SV'
<h1>Orders</h1>
SV
