# HTTP APIs (`API`)

## Style

### API-01 REST-style or RPC-style, asked per feature
Tier: Default
HTTP/JSON is the norm. The Advisor asks once per feature which style fits, with a recommendation: CRUD-shaped → REST-style; process- or command-shaped → RPC-style (`POST /api/v{n}/{resource}/{verb}`, same errors, versioning, OpenAPI and naming); streaming or high-throughput service-to-service → gRPC (proto-first, `.proto` files in the service's Contracts, the one exception to interface-only Contracts). Consistent within a feature. GraphQL only when the user explicitly asks.
Why: the shape of the work, not habit, picks the style.
Check: Reviewer.
Source: 18

### API-02 Versioned per resource
Tier: Default
Routes are `/api/v{n}/…`. A breaking contract change adds `/api/v2/{resource}` for that resource only; `v1` stays until unused.
Why: clients upgrade one resource at a time.
Check: OpenAPI breaking-change check in CI (DLV-05).
Source: 09, 18

### API-03 Naming
Tier: Default
Plural kebab-case nouns; nesting at most one level; verbs as sub-resources only for non-CRUD commands; JSON camelCase; dates ISO 8601 in UTC.
Why: predictable URLs and payloads.
Check: Reviewer.
Source: 18

### API-04 Strict input
Tier: Default
A request missing a required field is rejected as 400 `Malformed`, never defaulted.
Why: silent defaults hide client bugs.
Check: acceptance tests; Reviewer.
Source: 18 (amended by 11)

## Errors

### API-05 ProblemDetails with one error vocabulary
Tier: Default
Errors are RFC 9457 ProblemDetails, mapped centrally (one `ToProblem()`/`writeError`) from the error kind:

| Kind | HTTP | gRPC | Meaning |
|---|---|---|---|
| `Malformed` | 400 | InvalidArgument | Request doesn't match its schema (unreadable JSON, missing required field, wrong type, unparsable id/date/enum) |
| `Invalid` | 422 | FailedPrecondition | Schema fine, data wrong (Guard value checks, business rules) |
| `NotFound` | 404 | NotFound | |
| `Conflict` | 409 | Aborted / AlreadyExists | Current state forbids it |
| `Unauthorized` | 401 | Unauthenticated | |
| `Forbidden` | 403 | PermissionDenied | |

412 = `If-Match` version mismatch. Unhandled exceptions → 500 from a global handler, stack traces only in Development. ProblemDetails include `traceId` (OBS-05).
Why: one mapping, so every endpoint answers failures the same way.
Check: Reviewer; acceptance tests.
Source: 18

## OpenAPI

### API-06 OpenAPI committed and checked
Tier: Default
One OpenAPI document per version, committed with the code. The stack Profile says whether it is generated from code (.NET) or written first (Go). An interactive UI (e.g. Scalar) in Development only.
Why: the committed document is the contract clients and the frontend generate from (FE API client).
Check: CI drift + breaking-change check (DLV-05).
Source: 18, 32

## Behaviour

### API-07 Paginated lists
Tier: Default
Every list endpoint is paginated: `?page=&pageSize=` (default 20, max 100) in the HAL shape (API-12); cursor-based only for very large or endless lists.
Why: unbounded lists fail at scale.
Check: Reviewer.
Source: 18

### API-08 Long-running work answers 202
Tier: Default
Work that continues on the Bus answers 202 Accepted with `Location` and `_links.status` pointing at a status resource.
Why: the client learns the outcome without holding a request open.
Check: Reviewer.
Source: 18

### API-09 Optimistic concurrency for multi-writer resources
Tier: Default
Multi-writer resources expose their row version as `ETag`; updates require `If-Match` → 412 on mismatch.
Why: lost updates are silent otherwise.
Check: Reviewer.
Source: 18

### API-10 Idempotent by design
Tier: Default
PUT and DELETE are idempotent by design; POST takes an `Idempotency-Key` only where a retry must not repeat the effect.
Why: retries are normal on networks.
Check: Reviewer.
Source: 18

### API-11 Internal APIs under `/internal/v{n}/`
Tier: Default
Endpoints serving an extracted Module's public API live under `/internal/v{n}/`, outside the public OpenAPI document and the public ingress, as plain JSON (no HAL). They require authentication (SEC-03).
Why: internal contracts must not become public promises.
Check: Reviewer.
Source: 18, 20

## HAL

### API-12 Public responses are HAL
Tier: Default
Successful public `/api/v{n}/` responses (REST- and RPC-style) are `application/hal+json`: `_links` (always `self`; RPC → the affected resource) and `_embedded` for nested and collection items. Lists: `_embedded.{resource}` + `page`, `pageSize`, `totalCount` + `self`, `first`, `prev`, `next`, `last` (omitted when not applicable). Relation names: IANA where they exist, otherwise camelCase; no CURIEs; templated links only for collection search/filter. Contracts' response types stay link-free; a hand-rolled `Hal` Framework Library builds the links; the OpenAPI document describes the envelope. Errors stay ProblemDetails.
Why: clients discover what they may do instead of re-implementing the rules.
Check: Reviewer; acceptance tests.
Source: 18

### API-13 Links reflect state
Tier: Default
An action's link is present only when the action is allowed right now (e.g. `cancel`); clients check for the link.
Why: the server stays the single source of business rules.
Check: acceptance tests.
Source: 18, 23

### API-14 Links are never hard-coded
Tier: Rule
Links are built from named endpoints or route constants, never from hard-coded paths, also across Modules: the owning Module's Contracts expose constants for its endpoint names or routes.
Why: hard-coded paths break silently when routes change.
Check: Reviewer.
Source: 18 (amended by 11), 32
