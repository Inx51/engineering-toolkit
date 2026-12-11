# Test projects and architecture tests

## Test projects (NET-80, NET-81)

- One `{Prefix}.Module.{Module}.Tests` per Module next to it; one `{Name}.Tests` per Framework Library; `{Prefix}.{Host}.TestSupport` next to each Host (the `WebApplicationFactory` fixture, Testcontainers with one container per collection, Respawn between tests, a test authentication handler).
- Folders `Acceptance/`, `Unit/`, `Architecture/` mirroring the code; `Builders/` and `Fakes/` for test data and hand-written fakes.
- Packages (versions in `Directory.Packages.props`): xUnit v3, Shouldly, NSubstitute, Testcontainers for the database in use, Respawn, `Microsoft.AspNetCore.Mvc.Testing`, ArchUnitNET (`TngTech.ArchUnitNET.xUnitV3`). Never Moq or the EF InMemory provider (banned).
- Test class = file under test + `Tests`; `[Trait("Category", "Acceptance" | "Unit" | "Architecture")]` on every class.
- Stryker.NET as a local tool (`dotnet new tool-manifest`, `dotnet tool install dotnet-stryker`) with a `stryker-config.json` on the unit test project, threshold 80, excluding migrations, `[LoggerMessage]` partials, `Program.cs` and registration extensions (NET-84). Ask before installing it (TLS-02).

## Architecture tests (NET-83)

Every new Module gets `Architecture/{Module}ArchitectureTests.cs` covering:

1. The Module references other Modules only through their `.Contracts` (MOD-08, NET-01).
2. `.Contracts` holds interfaces only (NET-06).
3. Types in the implementation are `internal` except the registration extension classes (NET-20, NET-04).
4. No Framework Library references a Module (NET-02).

Shape of one test (check the API against the ArchUnitNET version you install; it changes between majors):

```csharp
using ArchUnitNET.Domain;
using ArchUnitNET.Loader;
using ArchUnitNET.xUnitV3;
using static ArchUnitNET.Fluent.ArchRuleDefinition;

namespace Acme.Module.Payments.Tests.Architecture;

[Trait("Category", "Architecture")]
public sealed class PaymentsArchitectureTests
{
    private static readonly Architecture Architecture = new ArchLoader()
        .LoadAssemblies(typeof(Acme.Module.Payments.Extensions.ServiceCollectionExtensions).Assembly)
        .Build();

    [Fact]
    public void Given_the_Payments_Module_When_checking_its_dependencies_Then_other_Modules_are_reached_only_through_Contracts()
    {
        // Given
        var otherModulesInternals = Types().That().ResideInNamespaceMatching(@"^Acme\.Module\.(?!Payments)\w+(?!\.Contracts)(\..*)?$");

        // When
        var rule = Types().That().ResideInNamespaceMatching(@"^Acme\.Module\.Payments(\..*)?$")
            .Should().NotDependOnAny(otherModulesInternals);

        // Then
        rule.Check(Architecture);
    }
}
```

Load every Module assembly the rule needs (the Host's referenced assemblies give all of them). Write the tests before the Module's code: they fail to compile until the Module exists, which counts as red.
