# Dynatrace Operator deployment templates

These files are templates, not an instruction to apply to an arbitrary cluster.

- dynakube-image-volumes.yaml: Kubernetes 1.35+ and Dynatrace Operator 1.11+.
- dynakube-csi.yaml: CSI driver path for supported clusters and Dynatrace Operator 0.8.0+.

Install the Operator first, create the dynakube secret using a secret manager or secure CLI session, then apply exactly one DynaKube resource matching the installation method.

Do not commit Operator API tokens or data-ingest tokens. Do not enable sensitive-data monitoring by default. Confirm supported Kubernetes distribution, cluster permissions, outbound network policy, Dynatrace DPS licensing and expected host-memory GiB-hour consumption before installation.

The application dashboard is independent of cluster installation and remains in a clear not-configured state until server-side Dynatrace credentials are present.
