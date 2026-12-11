namespace Fixtures;

internal interface ICache
{
    // ruleid: dotnet.no-try-out
    bool TryGet(string key, out Order order);
}

internal sealed class Cache
{
    // ruleid: dotnet.no-try-out
    public bool TryFind<T>(Guid id, out T value)
    {
        value = default!;
        return false;
    }

    // ok: dotnet.no-try-out
    public Order? FindOrDefault(Guid id) => null;

    public int Parse(string text)
    {
        // ok: dotnet.no-try-out
        bool parsed = int.TryParse(text, out var number);
        return parsed ? number : 0;
    }
}
