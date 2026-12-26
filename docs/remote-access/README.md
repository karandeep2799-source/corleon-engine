# Corleon Remote Command Center

## Delivery boundary

This feature is introduced behind an explicit server-side feature flag. The first slice establishes secure device enrollment and audit persistence; it does not expose a shell, filesystem, browser stream, or port-forwarding endpoint. Those capabilities require a separately reviewed host-agent protocol and per-action authorization layer.

## Security model

- Pairing codes are random, one-time, short-lived values. Only a SHA-256 digest is persisted.
- Device credentials are random bearer tokens. Only their SHA-256 digests are persisted; the raw credential is returned once at enrollment.
- The administrative pairing endpoint requires `CORLEON_REMOTE_ADMIN_TOKEN` and uses constant-time comparison.
- Device credentials must never be placed in URLs, browser local storage, logs, or analytics.
- Revocation is server-side and must be checked on every device request.
- Pairing and device lifecycle actions are persisted to `RemoteAuditEvent`.
- All remote access is disabled unless `CORLEON_REMOTE_ACCESS_ENABLED=true` and the required secrets are configured.

## Initial API contract

- `POST /api/remote/pairings`: authenticated owner creates a pairing code; expiry is five minutes.
- `POST /api/remote/pairings/claim`: a host claims a pairing code and receives its device token exactly once.
- `POST /api/remote/devices/heartbeat`: an enrolled host proves possession of its token and updates last-seen state.
- `GET /api/remote/devices`: authenticated owner lists device metadata without credential material.
- `DELETE /api/remote/devices/:id`: authenticated owner revokes a device.

The API routes are deliberately not enabled until the runtime dependencies and deployment environment are configured. Database migrations are supplied separately and must be applied manually after review; deployments must not run migrations automatically.

## Required environment

- `CORLEON_REMOTE_ACCESS_ENABLED`: set to `true` only after migration and security review.
- `CORLEON_REMOTE_ADMIN_TOKEN`: high-entropy secret used by the trusted owner control plane.

## Not in this initial slice

Remote terminal execution, filesystem access, browser streaming, arbitrary port forwarding, agent delegation, and cross-machine session migration are intentionally excluded. They need a signed command envelope, explicit capability grants, per-command approvals, replay protection, output redaction, resource limits, and a host-side policy engine. No inbound firewall ports should be opened; a future host agent should establish outbound TLS connections only.
