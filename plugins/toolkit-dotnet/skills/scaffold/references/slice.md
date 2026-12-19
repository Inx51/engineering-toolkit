# A Feature Slice

One use case of a Module (or single-project service): `{Slice}` is a verb phrase, e.g. `CancelOrder`. Ask REST-style or RPC-style per feature when the Profile hasn't answered it (API-01), and whether it goes behind a flag (FLG-01).

## Files (NET-03, NET-08)

A slice always lives under `Features/` in the project (Module or single-project service), never at the project root. Namespaces follow the folders: `{Project}.Features.{Slice}.Endpoints`.

```
Features/{Slice}/Endpoints/{Slice}Endpoint.cs          # internal sealed, injected services, HandleAsync(...) → IResult via TypedResults
Features/{Slice}/Extensions/ServiceCollectionExtensions.cs      # internal static Add{Slice}: registers the endpoint scoped
Features/{Slice}/Extensions/EndpointRouteBuilderExtensions.cs   # internal static Use{Slice}: maps the route with [FromServices], .Produces<T>(), authorization policy
Features/{Slice}/Models/Requests/  Features/{Slice}/Models/Responses/   # endpoint-only models stay internal here
Common/Repositories/I{Aggregate}Repository.cs  # add an intent-named method (PAT-04); a new repository only for a new aggregate
Common/Specifications/                          # one Specification per query (NET-09)
```

- Route under `/api/v{n}/…` (PAT-01, API-02); errors as ProblemDetails through the central mapping (NET-36, API-05).
- Authorization: one policy `{module}.{action}` registered in `Add{Module}`, required on the route (NET-65, SEC-04); per-resource checks in the handler or domain (SEC-05); the endpoint maps `ClaimsPrincipal` to the Module's `Caller` (SEC-06).
- A public response is HAL with links reflecting state (API-12, API-13, NET-62).
- Call the slice's `Add{Slice}` / `Use{Slice}` from the Module's pair.

## Tests, in this order

1. `Acceptance/Features/{Slice}/{Slice}EndpointTests.cs`: `Given_…_When_…_Then_…` through HTTP with the Host's `WebApplicationFactory` and a real database (NET-82). Start with the main behaviour; run it red.
2. Write only what makes it pass; then the next behaviour.
3. Per endpoint also: 401 without a caller, 403 without the permission (SEC-12), and 404 for another caller's resource when ownership applies (SEC-05).
4. Unit tests (`Unit/…`) for domain logic with branches, with hand-written fakes for state (TST-08).
5. Behind a flag: tests for both flag states (FLG-07, NET-85).
