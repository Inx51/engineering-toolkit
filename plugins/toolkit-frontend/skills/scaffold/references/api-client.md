# The API client

The client is generated from the committed OpenAPI documents (FE-11, API-06); nobody writes request or response types by hand.

## Generation

- Default generator: `openapi-typescript` for the types plus `openapi-fetch` for calls (ask before adding them; pin exact versions). The project may record another generator; use that.
- Input: the API's committed `openapi/*.json` (or `.yaml`) in the backend repo or folder; output: `src/common/api/generated/{api}.ts`. Generated files are never edited and are ignored by ESLint and StrykerJS.
- A `package.json` script `generate:api` regenerates every client; the build pipeline runs it and fails when the result differs from what is committed (`git diff --exit-code src/common/api/generated`), so a stale client fails the build.
- The base URL is relative (`/api/...`): calls go to the BFF on the same origin, which attaches the token (FE-10). No token or `Authorization` header in frontend code.

## The one error handler (FE-12)

`src/common/api/` wraps the generated client once:

- A `ProblemDetails` response becomes a typed error value: `validation` (422, `errors` keyed by field, which forms show next to their fields), `notFound`, `conflict` (412/409, ask the user to reload), `unauthorized` (401: send to the BFF's sign-in), and `unexpected` with the `traceId`, shown in a generic message so support can find the trace (OBS-05).
- Features call the wrapper and render the error value; they never inspect status codes themselves.
- Calls take an `AbortSignal` and pass it on (STR-11); the data-fetching cache supplies it.

## HAL links (FE-13)

Responses of public APIs are HAL (API-12). Read actions from `_links`: a small helper `hasLink(resource, 'cancel')` and `follow(resource, 'cancel')` in `src/common/api/`. Never build an action URL from strings (API-14).

## Tests

- Unit-test the wrapper's mapping of each ProblemDetails type with a hand-written fake `fetch` (TST-08); don't test the generated code (TST-09).
- e2e tests run against the real BFF and APIs (TST-07); no mocked API in acceptance tests.
