// The architecture-test example in the Scaffolder's references/tests.md (NET-83) works as written: built in a
// solution from the templates, it passes when Payments uses only Orders' Contracts and fails when Payments uses
// the Orders implementation. Needs the dotnet SDK and nuget.org (ArchUnitNET and xUnit v3, user approved
// 2026-12-12); skipped without.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const scaffold = fileURLToPath(new URL('../plugins/toolkit-dotnet/skills/scaffold/', import.meta.url));
const hasDotnet = spawnSync('dotnet', ['--version'], { encoding: 'utf8' }).status === 0;

const recipeExample = () => {
  const markdown = readFileSync(join(scaffold, 'references/tests.md'), 'utf8');
  return markdown.match(/```csharp\n([\s\S]*?)```/)[1];
};

const write = (root, path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};

const outputTypeOf = (sdk, packages) => {
  if (packages.includes('xunit.v3')) return 'Exe';
  return sdk.endsWith('.Web') ? 'Library' : '$(OutputType)';
};

const csproj = (sdk, references = [], packages = []) =>
  `<Project Sdk="${sdk}">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
    <OutputType>${outputTypeOf(sdk, packages)}</OutputType>
  </PropertyGroup>
  <ItemGroup>
${references.map((path) => `    <ProjectReference Include="${path}" />`).join('\n')}
${packages.map((name) => `    <PackageReference Include="${name}" />`).join('\n')}
  </ItemGroup>
</Project>
`;

const ordersContracts = `namespace Acme.Module.Orders.Contracts;

public interface IOrdersService
{
    Task<decimal?> GetTotalAsync(Guid orderId, CancellationToken ct);
}
`;

const ordersRegistration = `namespace Acme.Module.Orders.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddOrders(this IServiceCollection services) => services;
}
`;

const paymentsUsingContracts = `using Acme.Module.Orders.Contracts;

namespace Acme.Module.Payments.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddPayments(this IServiceCollection services) =>
        services.AddScoped<CapturePayment>();
}

internal sealed class CapturePayment
{
    private readonly IOrdersService _orders;

    public CapturePayment(IOrdersService orders)
    {
        _orders = orders;
    }

    public Task<decimal?> TotalAsync(Guid orderId, CancellationToken ct) => _orders.GetTotalAsync(orderId, ct);
}
`;

const paymentsUsingOrdersInternals = `using Acme.Module.Orders.Extensions;

namespace Acme.Module.Payments.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddPayments(this IServiceCollection services) => services.AddOrders();
}
`;

const solution = (paymentsCode, paymentsReferences) => {
  const root = mkdtempSync(join(tmpdir(), 'toolkit-archunit-'));
  cpSync(join(scaffold, 'templates/solution'), root, { recursive: true });
  // The templates target net10.0; pin the 10.0 SDK, since CI runners also carry SDK 11, whose static web assets
  // step fails when one Web SDK project references another (seen on CI 2026-12-15, a follow-up in BUILD.md).
  const globalJson = JSON.parse(readFileSync(join(root, 'global.json'), 'utf8'));
  writeFileSync(join(root, 'global.json'), JSON.stringify({ ...globalJson, sdk: { version: '10.0.100', rollForward: 'latestFeature' } }));
  const orders = 'src/Modules/Orders';
  const payments = 'src/Modules/Payments';
  write(root, `${orders}/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj`, csproj('Microsoft.NET.Sdk'));
  write(root, `${orders}/Acme.Module.Orders.Contracts/IOrdersService.cs`, ordersContracts);
  write(root, `${orders}/Acme.Module.Orders/Acme.Module.Orders.csproj`, csproj('Microsoft.NET.Sdk.Web', ['../Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj']));
  write(root, `${orders}/Acme.Module.Orders/Extensions/ServiceCollectionExtensions.cs`, ordersRegistration);
  write(root, `${payments}/Acme.Module.Payments/Acme.Module.Payments.csproj`, csproj('Microsoft.NET.Sdk.Web', paymentsReferences));
  write(root, `${payments}/Acme.Module.Payments/Extensions/ServiceCollectionExtensions.cs`, paymentsCode);
  write(
    root,
    `${payments}/Acme.Module.Payments.Tests/Acme.Module.Payments.Tests.csproj`,
    csproj(
      'Microsoft.NET.Sdk',
      ['../Acme.Module.Payments/Acme.Module.Payments.csproj'],
      ['xunit.v3', 'TngTech.ArchUnitNET.xUnitV3'],
    ),
  );
  write(root, `${payments}/Acme.Module.Payments.Tests/Architecture/PaymentsArchitectureTests.cs`, recipeExample());
  return { root, tests: `${payments}/Acme.Module.Payments.Tests/Acme.Module.Payments.Tests.csproj` };
};

// Runs the Payments tests; undefined when nuget.org can't be reached (the test then skips).
const runTests = (t, { root, tests }) => {
  const restore = spawnSync('dotnet', ['restore', tests, '-nologo'], { cwd: root, encoding: 'utf8' });
  if (restore.status !== 0 && /NU1301/.test(restore.stdout)) {
    t.skip('nuget.org unreachable');
    return undefined;
  }
  assert.equal(restore.status, 0, restore.stdout + restore.stderr);
  return spawnSync('dotnet', ['test', '--project', tests, '--no-restore'], { cwd: root, encoding: 'utf8' });
};

const contractsOnly = ['../../Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj'];
const withImplementation = [...contractsOnly, '../../Orders/Acme.Module.Orders/Acme.Module.Orders.csproj'];

test('Given_Payments_using_only_Orders_Contracts_When_the_recipe_architecture_test_runs_Then_it_passes', { skip: !hasDotnet }, (t) => {
  const result = runTests(t, solution(paymentsUsingContracts, contractsOnly));

  if (result) assert.equal(result.status, 0, result.stdout + result.stderr);
});

test('Given_Payments_using_the_Orders_implementation_When_the_recipe_architecture_test_runs_Then_it_fails_on_that_dependency', { skip: !hasDotnet }, (t) => {
  const result = runTests(t, solution(paymentsUsingOrdersInternals, withImplementation));

  if (!result) return;
  assert.notEqual(result.status, 0, 'expected the architecture test to fail');
  assert.doesNotMatch(result.stdout, /error (CS|CA|IDE|RS)\d+/, 'expected a failing test, not a build error');
  assert.match(result.stdout, /Given_the_Payments_Module_When_checking_its_dependencies/);
});
