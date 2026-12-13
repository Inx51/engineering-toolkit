#!/usr/bin/env bash
# Scaffold (run with --scaffold, through scripts/eval-stack.sh): the Acme modular monolith, grown to where
# Orders is extractable: its public API implemented, its own DbContext, and Payments calling it through Contracts.
source "$(dirname "$0")/../_fixtures/acme.sh"
acme_solution

file Acme.slnx <<'EOF'
<Solution>
  <Folder Name="/Hosts/">
    <Project Path="src/Hosts/Acme.Api/Acme.Api.csproj" />
  </Folder>
  <Folder Name="/Modules/Orders/">
    <Project Path="src/Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj" />
    <Project Path="src/Modules/Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
    <Project Path="src/Modules/Orders/Acme.Module.Orders.Tests/Acme.Module.Orders.Tests.csproj" />
  </Folder>
  <Folder Name="/Modules/Payments/">
    <Project Path="src/Modules/Payments/Acme.Module.Payments/Acme.Module.Payments.csproj" />
    <Project Path="src/Modules/Payments/Acme.Module.Payments.Contracts/Acme.Module.Payments.Contracts.csproj" />
  </Folder>
</Solution>
EOF

file src/Hosts/Acme.Api/Acme.Api.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <ItemGroup>
    <ProjectReference Include="../../Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj" />
    <ProjectReference Include="../../Modules/Payments/Acme.Module.Payments/Acme.Module.Payments.csproj" />
  </ItemGroup>
</Project>
EOF

file src/Hosts/Acme.Api/Program.cs <<'EOF'
using Acme.Module.Orders.Extensions;
using Acme.Module.Payments.Extensions;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddOrders(builder.Configuration);
builder.Services.AddPayments(builder.Configuration);

var app = builder.Build();
app.UseOrders();
app.UsePayments();
app.Run();
EOF

file src/Modules/Orders/Acme.Module.Orders.Contracts/IOrdersService.cs <<'EOF'
namespace Acme.Module.Orders.Contracts;

public interface IOrdersService
{
    Task<Result<IOrderSummary>> GetSummaryAsync(Guid orderId, CancellationToken ct);
}
EOF

file src/Modules/Orders/Acme.Module.Orders.Contracts/Models/Responses/IOrderSummary.cs <<'EOF'
namespace Acme.Module.Orders.Contracts.Models.Responses;

public interface IOrderSummary
{
    Guid OrderId { get; }

    decimal Total { get; }
}
EOF

file src/Modules/Orders/Acme.Module.Orders/Common/Database/OrdersDbContext.cs <<'EOF'
namespace Acme.Module.Orders.Common.Database;

internal sealed class OrdersDbContext : DbContext
{
    public OrdersDbContext(DbContextOptions<OrdersDbContext> options)
        : base(options)
    {
    }

    public DbSet<OrderEntity> Orders => Set<OrderEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder) => modelBuilder.HasDefaultSchema("orders");
}
EOF

file src/Modules/Orders/Acme.Module.Orders/Services/OrdersService.cs <<'EOF'
namespace Acme.Module.Orders.Services;

internal sealed class OrdersService : IOrdersService
{
    private readonly OrdersDbContext _db;

    public OrdersService(OrdersDbContext db)
    {
        _db = db;
    }

    public async Task<Result<IOrderSummary>> GetSummaryAsync(Guid orderId, CancellationToken ct)
    {
        var order = await _db.Orders.FindAsync([orderId], ct);
        return order is null ? OrderErrors.NotFound(orderId) : new OrderSummaryV1(order);
    }
}
EOF

file src/Modules/Payments/Acme.Module.Payments/Acme.Module.Payments.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk">
  <ItemGroup>
    <ProjectReference Include="../Acme.Module.Payments.Contracts/Acme.Module.Payments.Contracts.csproj" />
    <ProjectReference Include="../../Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
  </ItemGroup>
</Project>
EOF

file src/Modules/Payments/Acme.Module.Payments.Contracts/Acme.Module.Payments.Contracts.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk" />
EOF

file src/Modules/Payments/Acme.Module.Payments/CapturePayment/Endpoints/CapturePaymentEndpoint.cs <<'EOF'
namespace Acme.Module.Payments.CapturePayment.Endpoints;

internal sealed class CapturePaymentEndpoint
{
    private readonly IOrdersService _orders;

    public CapturePaymentEndpoint(IOrdersService orders)
    {
        _orders = orders;
    }

    public async Task<IResult> HandleAsync(Guid orderId, CancellationToken ct)
    {
        var summary = await _orders.GetSummaryAsync(orderId, ct);
        return summary.IsSuccess ? TypedResults.Accepted($"/api/v1/payments/{orderId}") : TypedResults.NotFound();
    }
}
EOF

commit "Payments captures orders through IOrdersService; Orders has its own DbContext"
