#!/usr/bin/env bash
# Scaffold (run with --scaffold): the shared Ordering fixture, then this case's unpushed change.
source "$(dirname "$0")/../_fixtures/ordering.sh"

file src/Modules/Orders/Acme.Module.Orders/PlaceOrder/Services/ShippingFeeCalculator.cs <<'EOF'
namespace Acme.Module.Orders.PlaceOrder.Services;

internal sealed class ShippingFeeCalculator
{
    public decimal FeeFor(decimal total, string country, bool isExpress)
    {
        if (total >= 100m)
        {
            return isExpress ? 5m : 0m;
        }

        if (country == "SE" || country == "NO")
        {
            return isExpress ? 9m : 4m;
        }

        return isExpress ? 15m : 8m;
    }
}
EOF
commit "Shipping fee"
