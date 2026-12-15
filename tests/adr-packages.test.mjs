import { test } from 'node:test';
import assert from 'node:assert/strict';
import { familyOf, installedBy, packagesIn } from '../plugins/toolkit/hooks/lib/adr-packages.mjs';

test('Given_a_csproj_and_central_versions_When_reading_packages_Then_PackageReference_and_PackageVersion_ids_are_found', () => {
  const csproj = `<Project>
  <ItemGroup>
    <PackageReference Include="Npgsql.EntityFrameworkCore.PostgreSQL" Version="10.0.0" />
    <PackageReference Include="Polly"/>
    <ProjectReference Include="../Contracts/Contracts.csproj" />
  </ItemGroup>
</Project>`;
  const props = '<Project><ItemGroup><PackageVersion Include="xunit.v3" Version="3.0.0" /></ItemGroup></Project>';

  assert.deepEqual(packagesIn('nuget', csproj), ['Npgsql.EntityFrameworkCore.PostgreSQL', 'Polly']);
  assert.deepEqual(packagesIn('nuget', props), ['xunit.v3']);
});

test('Given_a_package_json_When_reading_packages_Then_every_dependency_kind_is_found', () => {
  const json = JSON.stringify({
    name: 'web',
    dependencies: { react: '^19.0.0' },
    devDependencies: { '@types/react': '^19.0.0', vitest: '^3.0.0' },
    peerDependencies: { svelte: '^5.0.0' },
    optionalDependencies: { fsevents: '*' },
  });

  assert.deepEqual(packagesIn('npm', json), ['react', '@types/react', 'vitest', 'svelte', 'fsevents']);
  assert.deepEqual(packagesIn('npm', '{ not json'), []);
});

test('Given_a_go_mod_When_reading_packages_Then_single_and_block_requires_are_found', () => {
  const mod = `module example.com/shop

go 1.25

require github.com/jackc/pgx/v5 v5.7.0

require (
\tgithub.com/stretchr/testify v1.10.0 // indirect
\tgolang.org/x/sync v0.10.0
)
`;

  assert.deepEqual(packagesIn('go', mod), ['github.com/jackc/pgx/v5', 'github.com/stretchr/testify', 'golang.org/x/sync']);
});

test('Given_a_Dockerfile_When_reading_images_Then_FROM_repositories_are_found_without_tags_stages_or_scratch', () => {
  const dockerfile = `ARG BASE=mcr.microsoft.com/dotnet/aspnet:10.0
FROM mcr.microsoft.com/dotnet/sdk:10.0@sha256:abc AS build
FROM build AS publish
FROM --platform=linux/amd64 mcr.microsoft.com/dotnet/aspnet:10.0-noble
FROM \${BASE}
FROM scratch
from localhost:5000/tools/helper
`;

  assert.deepEqual(packagesIn('image', dockerfile), [
    'mcr.microsoft.com/dotnet/sdk',
    'mcr.microsoft.com/dotnet/aspnet',
    'localhost:5000/tools/helper',
  ]);
});

test('Given_package_ids_When_asking_their_family_Then_each_ecosystems_rule_applies', () => {
  assert.equal(familyOf('nuget', 'Npgsql.EntityFrameworkCore.PostgreSQL'), 'Npgsql');
  assert.equal(familyOf('nuget', 'Microsoft.EntityFrameworkCore.Design'), 'Microsoft.EntityFrameworkCore');
  assert.equal(familyOf('nuget', 'Azure.Messaging.ServiceBus'), 'Azure.Messaging');
  assert.equal(familyOf('nuget', 'Polly'), 'Polly');
  assert.equal(familyOf('npm', '@tanstack/react-query'), '@tanstack');
  assert.equal(familyOf('npm', '@types/react'), 'react');
  assert.equal(familyOf('npm', 'left-pad'), 'left-pad');
  assert.equal(familyOf('go', 'github.com/jackc/pgx/v5/pgxpool'), 'github.com/jackc/pgx');
  assert.equal(familyOf('go', 'golang.org/x/sync'), 'golang.org/x/sync');
  assert.equal(familyOf('image', 'mcr.microsoft.com/dotnet/aspnet'), 'mcr.microsoft.com/dotnet/aspnet');
});

const all = ['nuget', 'npm', 'go'];

test('Given_install_commands_When_reading_what_they_add_Then_packages_are_named_without_versions_or_flags', () => {
  assert.deepEqual(installedBy('dotnet add package Polly --version 8.5.0', all), [{ ecosystem: 'nuget', id: 'Polly' }]);
  assert.deepEqual(installedBy('dotnet add src/Api/Api.csproj package Refit -v 8.0.0', all), [{ ecosystem: 'nuget', id: 'Refit' }]);
  assert.deepEqual(installedBy('dotnet package add Serilog --project src/Api', all), [{ ecosystem: 'nuget', id: 'Serilog' }]);
  assert.deepEqual(installedBy('npm install --save-dev vitest @tanstack/react-query@5.1.0', all), [
    { ecosystem: 'npm', id: 'vitest' },
    { ecosystem: 'npm', id: '@tanstack/react-query' },
  ]);
  assert.deepEqual(installedBy('cd web && pnpm add -D left-pad', all), [{ ecosystem: 'npm', id: 'left-pad' }]);
  assert.deepEqual(installedBy('go get github.com/jackc/pgx/v5@v5.7.0', all), [{ ecosystem: 'go', id: 'github.com/jackc/pgx/v5' }]);
});

test('Given_commands_that_add_nothing_new_When_reading_them_Then_nothing_is_named', () => {
  assert.deepEqual(installedBy('npm install', all), []);
  assert.deepEqual(installedBy('npm ci', all), []);
  assert.deepEqual(installedBy('go get -u ./...', all), []);
  assert.deepEqual(installedBy('dotnet restore', all), []);
  assert.deepEqual(installedBy('echo "npm install left-pad"', all), []);
});

test('Given_an_ecosystem_not_enabled_When_reading_its_install_command_Then_nothing_is_named', () => {
  assert.deepEqual(installedBy('npm install left-pad', ['nuget']), []);
});
