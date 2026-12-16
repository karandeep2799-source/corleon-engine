import { NextRequest, NextResponse } from "next/server";
import { getMassiveMarketData, MassiveMarketError, type MassiveMarketQuery, type MassiveMarketResource } from "@/lib/massive/market";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RESOURCES = new Set<MassiveMarketResource>([
  "tickers", "ticker", "aggregates", "previous", "snapshot", "market-status", "movers",
]);
const TIMESCALES = new Set(["minute", "hour", "day", "week", "month", "quarter", "year"]);

function optionalInteger(value: string | null): number | undefined {
  if (value === null || value === "") return undefined;
  if (!/^\d+$/.test(value)) throw new MassiveMarketError("Expected an integer query parameter.", 400);
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed)) throw new MassiveMarketError("Integer query parameter is out of range.", 400);
  return parsed;
}

export async function GET(request: NextRequest) {
  try {
    if (process.env.MASSIVE_STOCKS_ENABLED !== "true") {
      return NextResponse.json({ error: "Massive Stocks integration is disabled." }, { status: 503 });
    }

    const params = request.nextUrl.searchParams;
    const resourceValue = params.get("resource") ?? "market-status";
    if (!RESOURCES.has(resourceValue as MassiveMarketResource)) {
      throw new MassiveMarketError("Unsupported market data resource.", 400);
    }
    const timespan = params.get("timespan") ?? undefined;
    if (timespan && !TIMESCALES.has(timespan)) throw new MassiveMarketError("Unsupported aggregate timespan.", 400);
    const order = params.get("order") ?? undefined;
    if (order && order !== "asc" && order !== "desc") throw new MassiveMarketError("Order must be asc or desc.", 400);
    const activeParam = params.get("active");
    if (activeParam && activeParam !== "true" && activeParam !== "false") {
      throw new MassiveMarketError("active must be true or false.", 400);
    }

    const query: MassiveMarketQuery = {
      resource: resourceValue as MassiveMarketResource,
      ticker: params.get("ticker") ?? undefined,
      from: params.get("from") ?? undefined,
      to: params.get("to") ?? undefined,
      multiplier: optionalInteger(params.get("multiplier")),
      timespan: timespan as MassiveMarketQuery["timespan"],
      direction: (params.get("direction") ?? undefined) as MassiveMarketQuery["direction"],
      limit: optionalInteger(params.get("limit")),
      order: order as MassiveMarketQuery["order"],
      sort: params.get("sort") ?? undefined,
      search: params.get("search") ?? undefined,
      market: params.get("market") ?? undefined,
      active: activeParam === null ? undefined : activeParam === "true",
    };

    const data = await getMassiveMarketData(query);
    return NextResponse.json({ provider: "massive", resource: query.resource, data }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    const status = error instanceof MassiveMarketError ? error.status : 500;
    const message = error instanceof MassiveMarketError ? error.message : "Unable to retrieve market data.";
    return NextResponse.json({ error: message }, { status });
  }
}
