#!/usr/bin/env bash
# Scaffold (run with --scaffold): the shared Ordering fixture, then this case's unpushed change.
source "$(dirname "$0")/../_fixtures/ordering.sh"

file src/Modules/Orders/Acme.Module.Orders/Common/Mappings/OrderMappings.cs <<'EOF'
using Acme.Module.Orders.Common.Database.Entities;
using Acme.Module.Orders.Contracts.V1;

namespace Acme.Module.Orders.Common.Mappings;

#pragma warning disable CA1822
internal sealed class OrderMappings
{
    public OrderSummary ToSummary(OrderEntity order) => new(order.Id, order.Total, order.Currency);
}
#pragma warning restore CA1822
EOF
commit "Order summary mapping"
