using System.Diagnostics.CodeAnalysis;

// ruleid: dotnet.suppression-needs-reason
[assembly: SuppressMessage("Design", "CA1031")]

namespace Fixtures;

internal sealed class Suppressions
{
    // ruleid: dotnet.suppression-needs-reason
#pragma warning disable CA1822
    public int One() => 1;
    // ok: dotnet.suppression-needs-reason
#pragma warning restore CA1822

    // ok: dotnet.suppression-needs-reason
#pragma warning disable CA1822 // generated callers need an instance method
    public int Two() => 2;
#pragma warning restore CA1822

    // ruleid: dotnet.suppression-needs-reason
    [SuppressMessage("Performance", "CA1822")]
    public int Three() => 3;

    // ok: dotnet.suppression-needs-reason
    [SuppressMessage("Performance", "CA1822", Justification = "Bound by the serializer.")]
    public int Four() => 4;
}
