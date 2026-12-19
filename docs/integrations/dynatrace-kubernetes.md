# Dynatrace Kubernetes observability

## Corleon integration

Corleon provides a read-only dashboard at /observability/dynatrace, backed by GET /api/observability/dynatrace.

Server-only environment variables:
- DYNATRACE_ENVIRONMENT_URL: HTTPS base URL for Dynatrace SaaS or Managed. A trailing /api is accepted and normalized.
- DYNATRACE_API_TOKEN: dedicated Dynatrace API token.
- CORLEON_AI_ACCESS_TOKEN: existing Corleon workspace token used to authorize the dashboard request.

The dashboard holds the workspace token in page memory only and sends it to Corleon's server through the x-corleon-access-token header. The Dynatrace token is never sent to the browser.

Required Dynatrace scopes:
- entities.read
- metrics.read

The API reads host inventory, host CPU and memory metrics, plus Kubernetes cluster, node, namespace, service and cloud-application entities over a 15-minute window. Inventory failures are represented as partial or unavailable data, not fabricated zero values. Responses are private and non-cacheable; redirects are rejected to avoid forwarding credentials to another host.

## Vercel configuration

Add the following encrypted variables to Preview first:
- DYNATRACE_ENVIRONMENT_URL
- DYNATRACE_API_TOKEN
- CORLEON_AI_ACCESS_TOKEN (existing variable)

Never use NEXT_PUBLIC_ variables for credentials. Never commit populated environment files or expose upstream response bodies in logs.

## Kubernetes installation runbook

The Corleon application integration does not install or mutate a Kubernetes cluster. A cluster administrator must perform installation separately after checking supported Kubernetes distributions, permissions and licensing.

For Kubernetes 1.35+ with Dynatrace Operator 1.11+, prefer image volumes:
~~~bash
helm install dynatrace-operator oci://public.ecr.aws/dynatrace/dynatrace-operator \
  --set "csidriver.enabled=false" \
  --create-namespace \
  --namespace dynatrace \
  --atomic
~~~

For a compatible cluster using the CSI driver:
~~~bash
helm install dynatrace-operator oci://public.ecr.aws/dynatrace/dynatrace-operator \
  --create-namespace \
  --namespace dynatrace \
  --atomic
~~~

Create the dynakube secret using a secret manager or secure operator workflow. Do not put token values in a committed manifest:
~~~bash
kubectl -n dynatrace create secret generic dynakube \
  --from-literal="apiToken=<OPERATOR_TOKEN>" \
  --from-literal="dataIngestToken=<DATA_INGEST_TOKEN>"
~~~

Choose the committed template under infra/kubernetes/dynatrace: dynakube-image-volumes.yaml for Kubernetes 1.35+ with Operator 1.11+, or dynakube-csi.yaml for a supported CSI installation. Use a DynaKube custom resource that matches the installation method and supported API version. The image-volume example uses dynatrace.com/v1beta6 and the feature.dynatrace.com/mount-code-modules-via-image-volume annotation. Set spec.apiUrl to the Dynatrace environment URL including /api, and configure oneAgent.cloudNativeFullStack plus ActiveGate capabilities routing and kubernetes-monitoring.

Before applying:
1. Confirm cluster version, distribution, operator compatibility and RBAC.
2. Confirm egress from the Dynatrace namespace to the Dynatrace environment.
3. Confirm Dynatrace DPS entitlement and expected host-memory GiB-hour consumption.
4. Use image volumes only with Kubernetes 1.35+ and Operator 1.11+; otherwise select a compatible CSI path.
5. Keep sensitive-data monitoring disabled unless explicitly required. If enabled, use least-privilege RBAC.

Verify rollout:
~~~bash
kubectl -n dynatrace wait pod --for=condition=ready --selector=app.kubernetes.io/name=dynatrace-operator,app.kubernetes.io/component=webhook --timeout=300s
kubectl get dynakube -n dynatrace
kubectl get pods -n dynatrace
~~~

Do not run these commands until the target cluster and operator credentials are configured.

## Operational boundaries and next phases

- Phase 1: read-only host and Kubernetes inventory/metrics.
- Phase 2: OpenTelemetry traces, application metrics, log correlation and SLOs.
- Phase 3: durable incident history, alert routing and AI-assisted root-cause analysis.
- Phase 4: remediation proposals with explicit human approval and post-change verification.

No automated remediation, database migration, payment execution, cluster mutation or production secret changes are part of this integration. Production enablement requires verified Preview behavior, valid Dynatrace credentials, a monitored cluster and an explicit release decision.

## Validation

Run pnpm lint, pnpm typecheck, pnpm test and pnpm build from the repository root. Verify unauthorized requests return HTTP 401 and missing provider credentials return a clear not_configured response.
