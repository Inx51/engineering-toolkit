# Profile: dotnet

How the `core` principles are carried out in .NET 10 (C#), with EF Core, .NET Aspire for local development, xUnit v3, Testcontainers and the hand-rolled Framework Libraries (`MessageBus`, `Results`, `Guards`, `Specifications`, `Hal`). Each principle cites the `core` ID it implements. Read after `core`; read `PROFILE.md` of `core` for how Profiles, tiers and fields work.

| File | Prefix | Covers |
|---|---|---|
| `solution.md` | `NET` 01–19 | Projects, folders, registration, contracts, endpoints |
| `code.md` | `NET` 20–49 | Types, construction, static, errors, async, logging, build |
| `messaging.md` | `NET` 50–59 | MessageBus API |
| `web.md` | `NET` 60–79 | HTTP, OpenAPI, security, observability, flags |
| `testing.md` | `NET` 80–99 | Test projects, tools, mutation |
