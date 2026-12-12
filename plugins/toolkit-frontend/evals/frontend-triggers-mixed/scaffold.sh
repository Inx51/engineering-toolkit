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
file web/package.json <<'JSON'
{ "name": "web", "private": true, "type": "module", "devDependencies": { "svelte": "^5.0.0", "@sveltejs/kit": "^2.0.0" } }
JSON
file web/src/routes/orders/+page.svelte <<'SV'
<script lang="ts">
  let { data } = $props();
</script>

<h1>Orders</h1>
<ul>
  {#each data.orders as order}
    <li>{order.id}</li>
  {/each}
</ul>
SV
