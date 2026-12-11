namespace Fixtures;

internal sealed class Counters
{
    // ruleid: dotnet.no-mutable-static-fields
    private static int _count;

    // ruleid: dotnet.no-mutable-static-fields
    public static List<string> Names = new();

    // ruleid: dotnet.no-mutable-static-fields
    public static int Total { get; set; }

    // ok: dotnet.no-mutable-static-fields
    private static readonly TimeSpan Timeout = TimeSpan.FromSeconds(5);

    // ok: dotnet.no-mutable-static-fields
    public const int Max = 3;

    // ok: dotnet.no-mutable-static-fields
    private int _instance;

    // ok: dotnet.no-mutable-static-fields
    public static int Limit { get; } = 10;
}
