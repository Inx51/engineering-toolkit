# Sourced by the learn-from-diff and create-profile cases' scaffold scripts (run with --scaffold): the init
# fixture's .NET repo after init (project Profile `ordering`, prefix ORD), with an Orders repository and services.
source "$(dirname "${BASH_SOURCE[0]}")/init.sh"

file .toolkit/profiles.json <<'JSON'
{
  "profiles": [
    "default",
    { "path": ".toolkit/profile" }
  ]
}
JSON
file .toolkit/.gitignore <<'TXT'
cache/
TXT
file .toolkit/profile/profile.json <<'JSON'
{ "name": "ordering", "prefix": "ORD" }
JSON
file .toolkit/profile/PROFILE.md <<'MD'
# ordering

### ORD-01 Orders are never deleted
Tier: Rule
Cancelled orders keep their row with status Cancelled; nothing deletes an order.
Why: finance reconciles against every order ever placed.
Check: Reviewer.
Source: kickoff
MD

file src/Ordering.Api/Orders/OrderRepository.cs <<'CS'
namespace Ordering.Api.Orders;

internal sealed class OrderRepository
{
    private readonly OrdersDbContext _db;

    public OrderRepository(OrdersDbContext db)
    {
        _db = db;
    }

    public Task<List<Order>> GetAsync(Expression<Func<Order, bool>> filter, CancellationToken cancellationToken) =>
        _db.Orders.Where(filter).ToListAsync(cancellationToken);
}
CS
file src/Ordering.Api/Orders/OrderService.cs <<'CS'
namespace Ordering.Api.Orders;

internal sealed class OrderService
{
    public Order Place(Guid customerId, decimal total) => new Order(Guid.NewGuid(), customerId, total, DateTime.UtcNow);
}
CS
file src/Ordering.Api/Invoices/InvoiceService.cs <<'CS'
namespace Ordering.Api.Invoices;

internal sealed class InvoiceService
{
    public Invoice For(Order order) => new Invoice(order.Id, order.Total, DateTime.UtcNow.AddDays(30));
}
CS
commit "Ordering with the ordering Profile"

# The commit to learn from: two themes. Intent-named repository methods (PAT-04 covers it) and
# TimeProvider instead of DateTime.UtcNow (no principle covers it).
learn_commit() {
  file src/Ordering.Api/Orders/OrderRepository.cs <<'CS'
namespace Ordering.Api.Orders;

internal sealed class OrderRepository
{
    private readonly OrdersDbContext _db;

    public OrderRepository(OrdersDbContext db)
    {
        _db = db;
    }

    public Task<List<Order>> GetPendingForCustomerAsync(Guid customerId, CancellationToken cancellationToken) =>
        _db.Orders.Where(new PendingOrdersForCustomer(customerId).ToExpression()).ToListAsync(cancellationToken);
}
CS
  file src/Ordering.Api/Orders/OrderService.cs <<'CS'
namespace Ordering.Api.Orders;

internal sealed class OrderService
{
    private readonly TimeProvider _time;

    public OrderService(TimeProvider time)
    {
        _time = time;
    }

    public Order Place(Guid customerId, decimal total) => new Order(Guid.NewGuid(), customerId, total, _time.GetUtcNow());
}
CS
  file src/Ordering.Api/Invoices/InvoiceService.cs <<'CS'
namespace Ordering.Api.Invoices;

internal sealed class InvoiceService
{
    private readonly TimeProvider _time;

    public InvoiceService(TimeProvider time)
    {
        _time = time;
    }

    public Invoice For(Order order) => new Invoice(order.Id, order.Total, _time.GetUtcNow().AddDays(30));
}
CS
  commit "Intent-named repository method; TimeProvider for the clock"
}
