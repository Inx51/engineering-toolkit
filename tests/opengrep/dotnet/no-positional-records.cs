namespace Fixtures;

// ruleid: dotnet.no-positional-records
public sealed record Money(decimal Amount, string Currency);

// ruleid: dotnet.no-positional-records
public readonly record struct OrderId(Guid Value);

// ruleid: dotnet.no-positional-records
internal sealed record class Page<T>(IReadOnlyList<T> Items, int Total);

// ok: dotnet.no-positional-records
public sealed record OrderSummary
{
    public OrderSummary(Guid orderId, decimal total)
    {
        OrderId = orderId;
        Total = total;
    }

    public Guid OrderId { get; }

    public decimal Total { get; }
}

// ok: dotnet.no-positional-records
internal sealed class Plain(int value);
