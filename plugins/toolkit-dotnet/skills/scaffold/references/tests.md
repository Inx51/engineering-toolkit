# Test projects and architecture tests

## Test projects (NET-80, NET-81)

- One `{Prefix}.Module.{Module}.Tests` per Module next to it; one `{Name}.Tests` per Framework Library; `{Prefix}.{Host}.TestSupport` next to each Host (the `WebApplicationFactory` fixture, Testcontainers with one container per collection, Respawn between tests, a test authentication handler).
- Folders `Acceptance/`, `Unit/`, `Architecture/` mirroring the code; `Builders/` and `Fakes/` for test data and hand-written fakes.
- Packages (versions in `Directory.Packages.props`): `xunit.v3`, Shouldly, NSubstitute, Testcontainers for the database in use, Respawn, `Microsoft.AspNetCore.Mvc.Testing`, `TngTech.ArchUnitNET.xUnitV3`. Never Moq or the EF InMemory provider (banned). xUnit v3 runs on Microsoft.Testing.Platform: no `Microsoft.NET.Test.Sdk` or `xunit.runner.visualstudio`.
- A test project sets `<OutputType>Exe</OutputType>` (xUnit v3 requires it), and the root `global.json` from the templates opts `dotnet test` in to Microsoft.Testing.Platform (the .NET 10 SDK refuses the old VSTest path for it). One project: `dotnet test --project <path>`; the whole solution: `dotnet test` at the root.
- Test class = file under test + `Tests`; `[Trait("Category", "Acceptance" | "Unit" | "Architecture")]` on every class.
- Stryker.NET as a local tool (`dotnet new tool-manifest`, `dotnet tool install dotnet-stryker`) with a `stryker-config.json` on the unit test project, threshold 80, excluding migrations, `[LoggerMessage]` partials, `Program.cs` and registration extensions (NET-84). Ask before installing it (TLS-02).

## Architecture tests (NET-83)

Every new Module gets `Architecture/{Module}ArchitectureTests.cs` covering:

1. The Module references other Modules only through their `.Contracts` (MOD-08, NET-01).
2. `.Contracts` holds interfaces only (NET-06).
3. Types in the implementation are `internal` except the registration extension classes (NET-20, NET-04).
4. No Framework Library references a Module (NET-02).

One test, as tested against ArchUnitNET 0.13.5 (`tests/dotnet-architecture-recipe.test.mjs` in the toolkit repo builds it in a solution from the templates and checks it fails on a real cross-Module dependency):

```csharp
using ArchUnitNET.Loader;
using ArchUnitNET.xUnitV3;
using Xunit;
using static ArchUnitNET.Fluent.ArchRuleDefinition;
// The test's own namespace ends in `.Architecture` (NET-81), so ArchUnitNET's type needs an alias.
using ArchitectureModel = ArchUnitNET.Domain.Architecture;

namespace Acme.Module.Payments.Tests.Architecture;

[Trait("Category", "Architecture")]
public sealed class PaymentsArchitectureTests
{
    // Including dependencies: a rule only sees the types of loaded assemblies, so with Payments alone the other
    // Modules' types are missing and every dependency rule passes.
    private static readonly ArchitectureModel Architecture = new ArchLoader()
        .LoadAssembliesIncludingDependencies(typeof(Acme.Module.Payments.Extensions.ServiceCollectionExtensions).Assembly)
        .Build();

    [Fact]
    public void Given_the_Payments_Module_When_checking_its_dependencies_Then_other_Modules_are_reached_only_through_Contracts()
    {
        // Given
        var otherModulesInternals = Types().That().ResideInNamespaceMatching(@"^Acme\.Module\.\w+(\..+)?$")
            .And().DoNotResideInNamespaceMatching(@"^Acme\.Module\.Payments(\..+)?$")
            .And().DoNotResideInNamespaceMatching(@"\.Contracts(\..+)?$");

        // When
        var rule = Types().That().ResideInNamespaceMatching(@"^Acme\.Module\.Payments(\..*)?$")
            .Should().NotDependOnAny(otherModulesInternals);

        // Then
        rule.Check(Architecture);
    }
}
```

Write the tests before the Module's code: they fail to compile until the Module exists, which counts as red.
