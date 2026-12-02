# .NET testing (`NET` 80–99)

### NET-80 Test tools
Tier: Default
xUnit v3, Shouldly, NSubstitute (interactions only, TST-08), Testcontainers, `WebApplicationFactory`, Respawn. Test Data Builders in `Builders/` (Bogus allowed inside a builder); hand-written fakes in `Fakes/`.
Why: implements TST-07, TST-08.
Check: banned packages (EF InMemory, Moq); Reviewer.
Source: 05

### NET-81 Test project layout
Tier: Default
One `{Prefix}.Module.{Module}.Tests` per Module next to it (`src/Modules/{Module}/`), with `Acceptance/`, `Unit/`, `Architecture/` mirroring the code; one per Framework Library (`src/Framework/{Name}/{Name}.Tests`); host test support (`WebApplicationFactory` fixture, Testcontainers, Respawn) in `{Prefix}.{Host}.TestSupport` next to its Host. Test class = file under test + `Tests` (`OrderService.cs` → `OrderServiceTests.cs`). `[Trait("Category", "Acceptance" | "Unit" | "Architecture")]` on every test class.
Why: implements TST-05, TST-06.
Check: Reviewer.
Source: 05 (amended by 11, 24), 30 Q4

### NET-82 Acceptance tests
Tier: Default
Method names `Given_…_When_…_Then_…` with `// Given`, `// When`, `// Then`; through HTTP via `WebApplicationFactory` with a real database in Testcontainers (one container per collection, Respawn between tests); a test authentication handler, Given steps setting caller and permissions; 401 and 403 tests per endpoint.
Why: implements TST-06, TST-07, TST-10, SEC-12.
Check: Reviewer.
Source: 05, 20

### NET-83 Architecture tests
Tier: Rule
Each Module's `Architecture/` tests use **ArchUnitNET** to enforce NET-01, NET-06, NET-20 and MOD-08/MOD-11 (only `.Contracts` referenced across Modules, interfaces only in `.Contracts`, no Framework Library → Module references). The Scaffolder generates them.
Why: boundaries are tested, not hoped for (NetArchTest has had no release since 2021).
Check: the tests themselves.
Source: 04, 26

### NET-84 Mutation testing with Stryker.NET
Tier: Default
Stryker.NET on the unit test project, `--since` / changed files of the cycle, threshold 80; excluded: migrations, `[LoggerMessage]` partials, `Program.cs` and registration extensions.
Why: implements TST-11.
Check: mutation gate hook; CI.
Source: 05 (amended by 24)

### NET-85 Flag states in tests
Tier: Default
The test host replaces the feature source with an in-memory configuration per test (on for new behaviour, off for old).
Why: implements FLG-07.
Check: Reviewer.
Source: 33
