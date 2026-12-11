// The .NET solution templates (NET-45) build a real solution: clean code passes, each enforced rule fails it.
// Needs the dotnet SDK and nuget.org for the two analyzer packages (user approved 2026-12-11); skipped without.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const templates = fileURLToPath(
  new URL('../plugins/toolkit-dotnet/skills/scaffold/templates/solution/', import.meta.url),
);

const hasDotnet = spawnSync('dotnet', ['--version'], { encoding: 'utf8' }).status === 0;

const write = (root, path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};

const project = '<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net10.0</TargetFramework></PropertyGroup></Project>';

// A Module and a Host project from the templates, plus the given C# files.
const solutionWith = (files) => {
  const root = mkdtempSync(join(tmpdir(), 'toolkit-dotnet-'));
  cpSync(templates, root, { recursive: true });
  write(root, 'src/Modules/Orders/Orders.csproj', project);
  write(root, 'src/Hosts/Api/Api.csproj', project);
  for (const [path, content] of Object.entries(files)) write(root, path, content);
  return root;
};

const dotnet = (root, ...args) => spawnSync('dotnet', [...args, '-nologo'], { cwd: root, encoding: 'utf8' });

// Builds both projects; undefined when nuget.org can't be reached (the test then skips).
const build = (t, root) => {
  for (const csproj of ['src/Modules/Orders/Orders.csproj', 'src/Hosts/Api/Api.csproj']) {
    const restore = dotnet(root, 'restore', csproj);
    if (restore.status !== 0 && /NU1301/.test(restore.stdout)) {
      t.skip('nuget.org unreachable');
      return undefined;
    }
    assert.equal(restore.status, 0, restore.stdout);
  }
  const results = ['src/Modules/Orders/Orders.csproj', 'src/Hosts/Api/Api.csproj'].map((csproj) =>
    dotnet(root, 'build', csproj, '--no-restore'),
  );
  return { ok: results.every((r) => r.status === 0), output: results.map((r) => r.stdout).join('\n') };
};

const cleanOrders = `namespace Orders;

internal sealed class FeeCalculator
{
    private readonly decimal _base;

    public FeeCalculator(decimal baseFee)
    {
        _base = baseFee;
    }

    public decimal FeeFor(decimal total, bool express)
    {
        if (total > 500m)
        {
            return 0m;
        }

        if (express)
        {
            return _base * 2;
        }

        return _base;
    }
}
`;

const hostUsingRoles = `using System.Security.Claims;

namespace Api;

internal static class Roles
{
    public static bool IsAdmin(ClaimsPrincipal user) => user.IsInRole("admin");
}
`;

test('Given_the_templates_When_clean_code_builds_Then_it_passes', { skip: !hasDotnet }, (t) => {
  const root = solutionWith({
    'src/Modules/Orders/FeeCalculator.cs': cleanOrders,
    'src/Hosts/Api/Roles.cs': hostUsingRoles,
  });

  const result = build(t, root);

  if (result) assert.ok(result.ok, result.output);
});

const violations = {
  'complexity above 3 (CA1502, STR-01)': [
    'CA1502',
    `namespace Orders;

internal static class Branches
{
    public static int Pick(int a, bool b, bool c)
    {
        if (a > 1) { return 1; }
        if (b) { return 2; }
        if (c) { return 3; }
        return 4;
    }
}
`,
  ],
  'an internal class not sealed (CA1852, NET-20)': [
    'CA1852',
    `namespace Orders;

internal class Unsealed
{
    public int Value { get; } = 1;
}
`,
  ],
  'IsInRole in a Module (RS0030, NET-65)': [
    'RS0030',
    `using System.Security.Claims;

namespace Orders;

internal static class Access
{
    public static bool Can(ClaimsPrincipal user) => user.IsInRole("admin");
}
`,
  ],
  // BannedApiAnalyzers flags only uses (a call, not a bare parameter type) of symbols from referenced assemblies,
  // so the stand-in MediatR is its own project and the code calls it.
  'a banned mediator namespace (RS0030, PAT-12)': [
    'RS0030',
    `namespace Orders;

internal sealed class UsesMediator
{
    public UsesMediator(MediatR.IMediator mediator)
    {
        Mediator = mediator;
    }

    public MediatR.IMediator Mediator { get; }

    public void Place() => Mediator.Send();
}
`,
    {
      'src/Fakes/MediatR/MediatR.csproj': project,
      'src/Fakes/MediatR/IMediator.cs': 'namespace MediatR;\n\npublic interface IMediator\n{\n    void Send();\n}\n',
      'src/Modules/Orders/Orders.csproj': project.replace(
        '</Project>',
        '<ItemGroup><ProjectReference Include="../../Fakes/MediatR/MediatR.csproj" /></ItemGroup></Project>',
      ),
    },
  ],
  'a synchronous wait on a task (VSTHRD002, STR-11)': [
    'VSTHRD002',
    `namespace Orders;

internal static class Blocking
{
    public static void Wait(Task work) => work.Wait();
}
`,
  ],
  'a compiler warning (warnings are errors, STR-16)': [
    'CS0219',
    `namespace Orders;

internal static class Unused
{
    public static int One()
    {
        var unused = 2;
        return 1;
    }
}
`,
  ],
};

for (const [situation, [rule, code, extraFiles = {}]] of Object.entries(violations)) {
  test(`Given_the_templates_When_code_has_${situation}_Then_the_build_fails_on_it`, { skip: !hasDotnet }, (t) => {
    const root = solutionWith({ 'src/Modules/Orders/Violation.cs': code, ...extraFiles });

    const result = build(t, root);

    if (!result) return;
    assert.equal(result.ok, false, `expected ${rule} to fail the build`);
    assert.match(result.output, new RegExp(`error ${rule}`));
  });
}
