namespace Fixtures;

internal sealed class Order
{
    public Order(Guid id)
    {
        Id = id;
    }

    public Guid Id { get; }

    // ruleid: dotnet.no-static-factories
    public static Order Create(Guid id)
    {
        return new Order(id);
    }

    // ruleid: dotnet.no-static-factories
    public static Order FromId(Guid id) => new Order(id);

    // ruleid: dotnet.no-static-factories
    public static Result<Order> TryCreate(Guid id) => new Order(id);

    // ok: dotnet.no-static-factories
    public static async Task<Order> LoadAsync(Guid id)
    {
        await Task.Yield();
        return new Order(id);
    }

    // ok: dotnet.no-static-factories
    public Order Copy() => new Order(Id);
}

internal sealed record Money
{
    public Money(decimal amount)
    {
        Amount = amount;
    }

    public decimal Amount { get; }

    // ruleid: dotnet.no-static-factories
    public static Money Zero() => new Money(0m);
}

internal static class OrderExtensions
{
    // ok: dotnet.no-static-factories
    public static OrderSummary ToSummary(this Order order) => new OrderSummary(order.Id);
}
