# Payment methods API integration

The payment-method lookup is implemented as a native Next.js Route Handler in Corleon Engine.

## Endpoint

- `GET /v1/public/payment-methods` — returns all configured fiat payment methods.
- `GET /v1/public/payment-methods?fiatType=1` — returns one fiat type.
- Unknown fiat type — HTTP 404 with `{ "status": 0, "error": "Unknown fiatType" }`.

Responses are cached for five minutes. The mapping is static configuration; it does not initiate or settle payments.

## Local development

From the repository root:

```bash
pnpm install --frozen-lockfile
pnpm --filter @corleon/web dev
```

The endpoint is available from the web app's local origin at `/v1/public/payment-methods`.
