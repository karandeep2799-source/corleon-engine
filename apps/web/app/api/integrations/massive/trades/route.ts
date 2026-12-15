import { NextResponse } from "next/server";
import {
  getMassiveTrades,
  MassiveApiError,
  validateMassiveTradesQuery,
} from "../../../../../lib/massive/trades";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "private, no-store",
};

export async function GET(request: Request) {
  if (process.env.MASSIVE_STOCKS_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Massive stock market-data integration is disabled." },
      { status: 503, headers: responseHeaders },
    );
  }

  const url = new URL(request.url);
  try {
    const query = validateMassiveTradesQuery({
      ticker: url.searchParams.get("ticker") ?? "",
      timestamp: url.searchParams.get("timestamp"),
      order: url.searchParams.get("order"),
      limit: url.searchParams.get("limit"),
      cursor: url.searchParams.get("cursor"),
    });
    const data = await getMassiveTrades(query);
    return NextResponse.json(
      { provider: "massive", assetClass: "us-equities", dataType: "trades", retrievedAt: new Date().toISOString(), data },
      { headers: responseHeaders },
    );
  } catch (error) {
    if (error instanceof MassiveApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers: responseHeaders });
    }
    return NextResponse.json(
      { error: "Unable to retrieve Massive stock trades." },
      { status: 500, headers: responseHeaders },
    );
  }
}
