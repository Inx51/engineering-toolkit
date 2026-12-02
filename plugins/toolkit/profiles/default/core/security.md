# Security and identity (`SEC`)

No identity provider or vendor is assumed: the project's IdP, secret mechanism and cloud come from its Profile (asked by `/toolkit:init`).

## Authentication

### SEC-01 Any OIDC provider, validated with built-in middleware
Tier: Default
APIs accept any OpenID Connect / OAuth 2.0 identity provider (e.g. Entra ID, Keycloak, Curity, Auth0, Duende), chosen per project (no default). They validate JWT bearer tokens with the stack's built-in or one vetted library (authority + audience from configuration); no provider-specific SDKs in application code; Hosts never issue tokens.
Why: switching provider is configuration, not code.
Check: banned-dependency config; Reviewer.
Source: 20, 32

### SEC-02 Deny by default
Tier: Rule
A fallback policy requires an authenticated caller on every endpoint and message entry point; anonymous access is explicit, with a reason comment. An unmatched route answers 401 to anonymous callers.
Why: forgetting authorization must fail closed; route existence isn't revealed.
Check: Reviewer (security section); 401 acceptance test per endpoint (SEC-12).
Source: 20 (amended by 11)

### SEC-03 Internal calls need a token too
Tier: Rule
Every internal API call (`/internal/v{n}/`, extracted Modules) requires an access token from the project's IdP (client credentials) plus a permission on the callee. No shared API keys; nothing is trusted for being internal.
Why: zero trust: the network is not a security boundary.
Check: Reviewer (security section).
Source: 20

## Authorization

### SEC-04 Permissions, not roles
Tier: Default
One policy per permission `{module}.{action}`, registered by each Module. One claims transformation per project maps the provider's claims to `permission` claims, so Modules never know the IdP. No role checks in endpoint code.
Why: Modules stay IdP-neutral and permissions stay fine-grained.
Check: Reviewer (security section).
Source: 20

### SEC-05 Per-resource checks in the handler or domain
Tier: Default
Per-resource access is checked in the handler or domain and returns an error value: can't see it → 404, can see but not act → 403.
Why: 404 avoids revealing what exists.
Check: Reviewer (security section).
Source: 20

### SEC-06 The endpoint turns the request into a Caller
Tier: Default
Request context stops at the endpoint: it turns the principal into a `Caller` (id, permissions; tenant when needed) and other request facts into what's needed below (e.g. a link builder), passed on explicitly. Nothing below the endpoint reads the request context.
Why: handlers and domain stay testable and transport-agnostic.
Check: Reviewer (e.g. no `IHttpContextAccessor` in a Module).
Source: 20 (amended by 11)

## Secrets and cloud access

### SEC-07 Zero secrets
Tier: Rule
Zero secrets is the goal: workload/managed identities for cloud resources and databases (no passwords, no keys). Leftover secrets live in the project's secret store, delivered by its mechanism, read through typed configuration; locally user-secrets or orchestrator parameters; never in config files or source.
Why: a secret that doesn't exist can't leak.
Check: secret scan (gitleaks hook + CI); Reviewer never checks secrets (DLV-09).
Source: 20, 21

### SEC-08 Least privilege everywhere
Tier: Default
Grants are least-privilege and scoped to the resource (per Module schema in databases where supported; per pipeline and environment in CI).
Why: a compromised part reaches as little as possible.
Check: Reviewer; PSRule (Azure).
Source: 07, 20, 21

## Hardening

### SEC-09 HTTP hardening
Tier: Default
TLS at the ingress; HTTPS redirection + HSTS outside Development; CORS off by default, an explicit per-environment allow-list when needed (never any-origin with credentials); security headers via middleware. Data-protection keys, when used, persisted to shared protected storage when there is more than one replica.
Why: secure defaults, loosened only on purpose.
Check: Reviewer (security section).
Source: 20

### SEC-10 Rate limiting on public APIs
Tier: Default
One global rate limiter on public APIs, partitioned by caller, limits per environment, 429 as ProblemDetails; internal endpoints opt out. Named per-endpoint policies only when the user asks for different limits.
Why: protects availability without per-endpoint tuning.
Check: Reviewer.
Source: 20 (amended by 11)

### SEC-11 Dependency audit as errors
Tier: Default
Known-vulnerable dependencies fail the build (the stack's audit: e.g. `NuGetAudit` all, `govulncheck`, `npm audit` high/critical); versions are managed centrally per repo.
Why: vulnerabilities are caught at the commit that introduces them.
Check: build config; CI.
Source: 20, 23, 31

## Tests

### SEC-12 401 and 403 tests per endpoint
Tier: Default
The test host uses a test authentication handler; Given steps set the caller and permissions; every endpoint has a 401 and a 403 acceptance test.
Why: authorization is behaviour and is pinned like any other.
Check: Reviewer.
Source: 20

## Reviewer security section

### SEC-13 What the Reviewer's security section checks
Tier: Rule
Per-resource authorization (404/403), anonymous access with a reason, endpoints without a permission policy, internal endpoints without auth, API keys, tokens or personal data in logs and events, tokens in the outbox, any-origin CORS with credentials, role checks in endpoint code, request context read inside a Module, deny by default on new endpoints and messages. It reads findings of the project's opted-in security tools where wired, tagged by tool. Not secrets (DLV-09).
Why: the judgment part of security that no tool covers.
Check: Reviewer.
Source: 20, 22, 25
