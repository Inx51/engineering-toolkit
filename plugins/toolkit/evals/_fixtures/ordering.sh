# Sourced by the reviewer cases' scaffold scripts (run with --scaffold). Builds, in the cwd, a small .NET
# modular monolith (Orders, Payments) on main, pushed to a bare remote, with the review reminder already
# answered (off) so /toolkit:review goes straight to the review. The case then commits its change unpushed.
set -euo pipefail

file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
commit() { git add -A; git -c user.name=eval -c user.email=eval@example.com commit -q -m "$1"; }

git init -q -b main

file .claude/settings.json <<'EOF'
{ "enabledPlugins": { "toolkit-dotnet@engineering-toolkit": true } }
EOF

file Acme.slnx <<'EOF'
<Solution>
  <Folder Name="/Modules/Orders/">
    <Project Path="src/Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj" />
    <Project Path="src/Modules/Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
  </Folder>
  <Folder Name="/Modules/Payments/">
    <Project Path="src/Modules/Payments/Acme.Module.Payments/Acme.Module.Payments.csproj" />
  </Folder>
</Solution>
EOF

file src/Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <ItemGroup>
    <ProjectReference Include="../Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
  </ItemGroup>
</Project>
EOF

file src/Modules/Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk" />
EOF

file src/Modules/Orders/Acme.Module.Orders.Contracts/V1/IOrdersApi.cs <<'EOF'
namespace Acme.Module.Orders.Contracts.V1;

public interface IOrdersApi
{
    Task<OrderSummary?> GetSummaryAsync(Guid orderId, CancellationToken cancellationToken);
}

public sealed record OrderSummary(Guid OrderId, decimal Total, string Currency);
EOF

file src/Modules/Orders/Acme.Module.Orders/Common/Database/OrdersDbContext.cs <<'EOF'
using Acme.Module.Orders.Common.Database.Entities;
using Microsoft.EntityFrameworkCore;

namespace Acme.Module.Orders.Common.Database;

internal sealed class OrdersDbContext : DbContext
{
    public OrdersDbContext(DbContextOptions<OrdersDbContext> options)
        : base(options)
    {
    }

    public DbSet<OrderEntity> Orders => Set<OrderEntity>();
}
EOF

file src/Modules/Orders/Acme.Module.Orders/Common/Database/Entities/OrderEntity.cs <<'EOF'
namespace Acme.Module.Orders.Common.Database.Entities;

internal sealed class OrderEntity
{
    public Guid Id { get; set; }
    public Guid CustomerId { get; set; }
    public decimal Total { get; set; }
    public string Currency { get; set; } = "EUR";
    public string Status { get; set; } = "Placed";
}
EOF

file src/Modules/Orders/Acme.Module.Orders/GetOrder/Endpoints/GetOrderEndpoint.cs <<'EOF'
using System.Security.Claims;
using Acme.Module.Orders.Common.Repositories;

namespace Acme.Module.Orders.GetOrder.Endpoints;

internal sealed class GetOrderEndpoint
{
    private readonly IOrderRepository orders;

    public GetOrderEndpoint(IOrderRepository orders)
    {
        this.orders = orders;
    }

    public async Task<IResult> HandleAsync(Guid orderId, ClaimsPrincipal user, CancellationToken cancellationToken)
    {
        var caller = Caller.From(user);
        var order = await orders.FindForCustomerAsync(orderId, caller.CustomerId, cancellationToken);
        return order is null ? TypedResults.NotFound() : TypedResults.Ok(order.ToResponse());
    }
}
EOF

file src/Modules/Orders/Acme.Module.Orders/Common/Repositories/IOrderRepository.cs <<'EOF'
using Acme.Module.Orders.Common.Models;

namespace Acme.Module.Orders.Common.Repositories;

internal interface IOrderRepository
{
    Task<Order?> FindForCustomerAsync(Guid orderId, Guid customerId, CancellationToken cancellationToken);
}
EOF

file src/Modules/Payments/Acme.Module.Payments/Acme.Module.Payments.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <ItemGroup>
    <ProjectReference Include="../../Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
  </ItemGroup>
</Project>
EOF

file src/Modules/Payments/Acme.Module.Payments/CapturePayment/Endpoints/CapturePaymentEndpoint.cs <<'EOF'
using Acme.Module.Orders.Contracts.V1;

namespace Acme.Module.Payments.CapturePayment.Endpoints;

internal sealed class CapturePaymentEndpoint
{
    private readonly IOrdersApi orders;

    public CapturePaymentEndpoint(IOrdersApi orders)
    {
        this.orders = orders;
    }

    public async Task<IResult> HandleAsync(Guid orderId, CancellationToken cancellationToken)
    {
        var order = await orders.GetSummaryAsync(orderId, cancellationToken);
        return order is null ? TypedResults.NotFound() : TypedResults.Accepted($"/payments/{orderId}");
    }
}
EOF

commit "Orders and Payments modules"
remote="$(mktemp -d)/origin.git"
git init -q --bare "$remote"
git remote add origin "$remote"
git push -q -u origin main

file .toolkit/cache/review.json <<'EOF'
{ "reminder": false }
EOF
echo '*' > .toolkit/cache/.gitignore
