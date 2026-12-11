namespace Fixtures;

// ruleid: dotnet.no-primary-constructors
public sealed class OrderService(IOrderRepository orders)
{
}

// ruleid: dotnet.no-primary-constructors
internal readonly struct Point(int x, int y);

// ruleid: dotnet.no-primary-constructors
internal sealed class Repository<T>(DbContext database) where T : class
{
}

// ok: dotnet.no-primary-constructors
internal sealed class Classic
{
    private readonly IOrderRepository _orders;

    // ok: dotnet.no-primary-constructors
    public Classic(IOrderRepository orders)
    {
        _orders = orders;
    }

    public Order Build(Guid id)
    {
        // ok: dotnet.no-primary-constructors
        return new Order(id);
    }
}

// ok: dotnet.no-primary-constructors
public sealed record Money(decimal Amount);
