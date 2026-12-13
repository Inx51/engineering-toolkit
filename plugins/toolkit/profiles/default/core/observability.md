# Observability (`OBS`)

### OBS-01 OpenTelemetry, wired once, no vendor SDKs
Tier: Rule
Logs, traces and metrics use OpenTelemetry, wired once per Host (the stack Profile names where); no vendor SDKs in application code. Telemetry is always wired; with no exporter configured it is a no-op.
Why: the backend can change per project and environment without code changes.
Check: banned-dependency config; Reviewer.
Source: 19, 32

### OBS-02 Exporters chosen by configuration
Tier: Default
OTLP when `OTEL_EXPORTER_OTLP_ENDPOINT` is set (the local dashboard, or any OTLP backend); Azure Monitor when its connection string is set (via the stack's Azure Monitor distro, or OTLP where there is none); both can be on. The destination per environment is a project or system Profile answer, asked by `/toolkit:init` (default OTLP; Azure Monitor when the scan finds Azure). Environments on Azure Monitor get one workspace-based Application Insights + Log Analytics per system per environment (BCP).
Why: one build runs anywhere; the environment decides where data goes.
Check: Reviewer.
Source: 19 (amended by 34), 32

### OBS-03 Structured logging with clear levels
Tier: Rule
Logs are structured with constant message templates (the stack Profile names the mechanism); no string interpolation in messages. Information = business events, Debug = detail, Warning = handled anomaly, Error = failure needing action. An error is logged once, where it is handled. Never secrets, tokens, personal data or payloads.
Why: structured logs are queryable; personal data in logs is a liability.
Check: stack analyzer/linter (e.g. sloglint); Reviewer (security section).
Source: 19, 32

### OBS-04 Traces cross the MessageBus
Tier: Default
The outbox row stores the W3C `traceparent`; dispatch and consume start spans linked to the publishing trace. One tracing source per Module (named after it) for custom spans.
Why: a request can be followed through every Module it touches, sync or async.
Check: Reviewer.
Source: 19

### OBS-05 traceId in every error response
Tier: Default
ProblemDetails include `traceId`.
Why: a user report leads straight to the trace.
Check: acceptance tests.
Source: 19

### OBS-06 Parent-based sampling
Tier: Default
Sampling is parent-based: 100 % locally and in test; a per-environment ratio in production, set through the environment's config (e.g. the overlay's ConfigMap).
Why: complete traces, with cost controlled per environment.
Check: Reviewer.
Source: 19

### OBS-07 Metrics
Tier: Default
Use the platform's built-in meters (HTTP server/client, database, runtime); one meter per Module for business metrics; the MessageBus reports outbox lag, retries and dead letters. Metric attributes are bounded (no ids or free text).
Why: unbounded attributes explode metric cardinality and cost.
Check: Reviewer.
Source: 19, 32

### OBS-08 Liveness and readiness
Tier: Default
`/alive` checks the process only; `/health` checks readiness, including the database (and broker later). Each Module registers its own checks. Neither is exposed through the public ingress.
Why: orchestrators restart on liveness and route on readiness; outsiders need neither.
Check: Reviewer; kube-linter (`no-liveness-probe`, `no-readiness-probe`).
Source: 19

### OBS-09 Alerts and dashboards are out of scope
Tier: Default
The toolkit doesn't create alerts or dashboards; they vary per customer.
Why: no general answer exists.
Check: —
Source: 19
