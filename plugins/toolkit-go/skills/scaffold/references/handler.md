# A handler

HTTP is spec-first in Go (GO-40): `openapi.yaml` is changed first, then the server code is generated, then the handler is written.

## Steps

1. Add the operation to `openapi.yaml`: path under its version (API-02), request and response schemas with `additionalProperties: false` (API-04), ProblemDetails responses for 400/401/403/404 (API-05), and pagination for a list (API-07). Run the API skill's checks for naming and status codes.
2. Regenerate with oapi-codegen (strict server) into `*.gen.go`; never edit generated files. A drift check in CI regenerates and diffs; oasdiff reports breaking changes.
3. The acceptance test `internal/{module}/features/{slice}/acceptance_test.go` (`//go:build acceptance`): Given/When/Then through `httptest` against the real router, auth middleware and a Testcontainers database (TST-07). Cases: the success path, 401 without a token, 403 without the permission (SEC-12), and the expected failures as ProblemDetails.
4. Red, then `internal/{module}/features/{slice}/handler.go`: a type implementing the generated strict-server interface method.

## In the handler

- Turn the request into a Caller first (SEC-06); check the permission, and any per-resource rule, in the handler or the domain (SEC-04, SEC-05).
- Expected failures are typed `apperr` Kinds returned as errors; the one `writeError` maps them to ProblemDetails with the `traceId` (GO-10, OBS-05). No `panic` for expected failures.
- HAL links from the contracts' route consts with `hal.Link`, only for the actions the resource's state allows (API-12, API-13, API-14).
- Pass `ctx` on to every call (GO-17); log with the injected logger, key-value pairs, static messages (GO-42).
- A new feature or breaking change goes behind a flag, off by default, through the OpenFeature provider (FLG-01, FLG-03, GO-45).
