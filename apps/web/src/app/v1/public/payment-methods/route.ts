import { isFiatTypeId, PAYMENT_METHODS } from "../../../../lib/payment-methods";

export const runtime = "nodejs";

const CACHE_CONTROL = "public, max-age=300, s-maxage=300, stale-while-revalidate=60";

function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * GET /v1/public/payment-methods
 * GET /v1/public/payment-methods?fiatType=1
 */
export async function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const fiatType = searchParams.get("fiatType");

  if (fiatType === null) {
    return json({ status: 1, data: PAYMENT_METHODS });
  }

  if (!isFiatTypeId(fiatType)) {
    return json({ status: 0, error: "Unknown fiatType" }, 404);
  }

  return json({
    status: 1,
    data: { [fiatType]: PAYMENT_METHODS[fiatType] },
  });
}
