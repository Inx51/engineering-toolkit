# .NET web, security, observability, flags (`NET` 60–79)

## HTTP and OpenAPI

### NET-60 Built-in OpenAPI, committed
Tier: Default
`Microsoft.AspNetCore.OpenApi`, one document per version, generated at build and committed; Scalar UI in Development only; no Swashbuckle.
Why: implements API-06.
Check: CI drift + oasdiff (DLV-05).
Source: 18

### NET-61 Strict JSON
Tier: Default
System.Text.Json with `RespectRequiredConstructorParameters` (and nullable annotations respected), so a missing required field is 400 `Malformed`.
Why: implements API-04.
Check: acceptance tests.
Source: 18 (amended by 11)

### NET-62 HAL links via LinkGenerator
Tier: Default
The `Hal` Framework Library builds links from named endpoints through `LinkGenerator`; endpoint names are constants in the owning Module's `.Contracts`. The endpoint turns `HttpContext` into a link builder passed below it.
Why: implements API-12, API-14, SEC-06.
Check: Reviewer.
Source: 18 (amended by 11)

### NET-63 gRPC
Tier: Default
gRPC with `Grpc.AspNetCore`, proto-first, `.proto` files in `.Contracts`.
Why: implements API-01.
Check: Reviewer.
Source: 18

## Security

### NET-65 Authentication and authorization wiring
Tier: Default
`AddJwtBearer` with authority and audience from Options; a fallback policy requiring an authenticated user; `[AllowAnonymous]`/`AllowAnonymous()` only with a reason comment; one authorization policy per `{module}.{action}`, registered in `Add{Module}()`; one `IClaimsTransformation` per project in `ServiceDefaults` mapping provider claims to `permission` claims; no `IsInRole` in endpoint code; endpoints map `ClaimsPrincipal` to the Module's own `Caller` record.
Why: implements SEC-01 … SEC-06.
Check: Reviewer (security section); BannedApiAnalyzers (`IsInRole` in endpoints).
Source: 20

### NET-66 Azure access
Tier: Default
When the project runs on Azure: `DefaultAzureCredential` registered once in `ServiceDefaults`; Azure SDK clients via `Microsoft.Extensions.Azure`; managed identities in Azure (workload identity in AKS), developer credentials locally; leftover secrets from Key Vault through Options; locally user-secrets or Aspire parameters.
Why: implements SEC-07.
Check: Reviewer; secret scan.
Source: 20

### NET-67 Hardening middleware
Tier: Default
`UseHttpsRedirection` + `UseHsts` outside Development; CORS off unless configured per environment; security headers middleware; the built-in rate limiter as one global limiter partitioned by caller (internal endpoints opt out, 429 as ProblemDetails); Data Protection keys persisted to shared protected storage with more than one replica.
Why: implements SEC-09, SEC-10.
Check: Reviewer.
Source: 20 (amended by 11)

## Observability

### NET-70 ServiceDefaults wires telemetry
Tier: Rule
OpenTelemetry is wired once in Aspire `ServiceDefaults`: OTLP exporter when `OTEL_EXPORTER_OTLP_ENDPOINT` is set, the Azure Monitor OpenTelemetry Distro when `APPLICATIONINSIGHTS_CONNECTION_STRING` is set; built-in ASP.NET Core, HttpClient, EF Core and runtime meters; `/alive` and `/health` mapped there. Each Module has an `ActivitySource` and a `Meter` named `{Prefix}.Module.{Name}`; the MessageBus uses `ActivitySource` "MessageBus".
Why: implements OBS-01, OBS-02, OBS-04, OBS-07, OBS-08.
Check: Reviewer; banned vendor SDKs.
Source: 19

## Feature flags

### NET-75 Microsoft.FeatureManagement
Tier: Default
`Microsoft.FeatureManagement(.AspNetCore)` directly: a new endpoint gated with the endpoint filter (off → 404), changed behaviour via `IFeatureManager` in the handler; flag names as `const` in the Module's `Common/Constants/`. No OpenFeature, unless the project picks an OpenFeature-native flag service. Azure App Configuration flags (when chosen) arrive through `IConfiguration` (`AddAzureAppConfiguration(o => o.UseFeatureFlags())`).
Why: implements FLG-04, FLG-05 without a preview-only OpenFeature provider.
Check: Reviewer.
Source: 33

## Images

### NET-78 .NET images
Tier: Default
Multi-stage Dockerfile per Host: .NET SDK build stage, chiseled ASP.NET runtime, non-root, base pinned by digest.
Why: implements DLV-06.
Check: Reviewer; image scan.
Source: 21
