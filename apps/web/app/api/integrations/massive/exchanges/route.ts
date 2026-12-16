import { NextResponse } from "next/server";
import {
  getMassiveExchanges,
  MassiveExchangesError,
  validateMassiveExchangesQuery,
} from "../../../../../lib/massive/exchanges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const responseHeaders = {
  "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=300",
};

export async function GET(request: Request) {
  if (process.env.MASSIVE_STOCKS_ENABLED !== "true") {
    return NextResponse.json(
      { error: "Massive stock market-data integration is disabled." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const url = new URL(request.url);
  try {
    const query = validateMassiveExchangesQuery({
      assetClass: url.searchParams.get("asset_class"),
      locale: url.searchParams.get("locale"),
    });
    const data = await getMassiveExchanges(query);
    return NextResponse.json(
      {
        provider: "massive",
        dataType: "exchange-reference",
        retrievedAt: new Date().toISOString(),
        data,
      },
      { headers: responseHeaders },
    );
  } catch (error) {
    if (error instanceof MassiveExchangesError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    return NextResponse.json(
      { error: "Unable to retrieve Massive exchange reference data." },
      { status: 500, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
