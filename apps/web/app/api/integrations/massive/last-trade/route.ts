import { NextResponse } from "next/server";
import {
  getMassiveLastTrade,
  MassiveLastTradeError,
} from "../../../../../lib/massive/last-trade";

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

  const ticker = new URL(request.url).searchParams.get("ticker") ?? "";
  try {
    const data = await getMassiveLastTrade(ticker);
    return NextResponse.json(
      {
        provider: "massive",
        assetClass: "us-equities",
        dataType: "last-trade",
        retrievedAt: new Date().toISOString(),
        data,
      },
      { headers: responseHeaders },
    );
  } catch (error) {
    if (error instanceof MassiveLastTradeError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: responseHeaders },
      );
    }
    return NextResponse.json(
      { error: "Unable to retrieve the latest Massive stock trade." },
      { status: 500, headers: responseHeaders },
    );
  }
}
