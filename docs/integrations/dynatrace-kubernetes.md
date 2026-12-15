# Dynatrace Kubernetes observability

## Current implementation

The Corleon Engine integration adds a read-only Dynatrace status and telemetry surface at `/observability/dynatrace`, backed by `GET /api/observability/dynatrace`.

The route reads the following server-only environment variables:

- `DYNATRACE_ENVIRONMENT_URL`: HTTPS URL for the Dynatrace environment.
- `DYNATRACE_API_TOKEN`: dedicated read-only Dynatrace API token.

The token requires `entities.read` and `metrics.read`. It is sent only from the server to Dynatrace using the `Api-Token` authorization scheme. The route does not persist credentials or telemetry and does not return the token.

The first version requests host entity inventory and the built-in host CPU and memory usage metrics over a 15-minute window. Missing credentials produce a clear `not_configured` state; provider and authorization failures are returned without exposing upstream response bodies.

## Kubernetes setup

1. Follow the [Dynatrace Kubernetes setup guide](https://docs.dynatrace.com/latest/ingest/setup-on-k8s) and install the Dynatrace Operator using the supported deployment method for the target cluster.
2. Configure Kubernetes monitoring and the required data sources in Dynatrace.
3. Create a dedicated API token with only the read scopes required by the integration.
4. Add the environment URL and token to the Vercel Preview environment first.
5. Validate `/api/observability/dynatrace` and `/observability/dynatrace` on a preview deployment before considering production configuration.

Do not put the token in a `NEXT_PUBLIC_*` variable, source code, screenshots, logs, or committed environment files.

## Planned expansion

- Kubernetes cluster, node, namespace, pod and workload inventory.
- Deployment health, restart counts and resource pressure.
- Logs and distributed traces through OpenTelemetry.
- Correlated alert and incident timelines.
- Durable incident history and AI-assisted diagnosis with human approval for remediation.

The initial integration intentionally makes no Kubernetes API changes, performs no automated remediation, and introduces no database migration. Production environment changes and deployment promotion require explicit approval.
