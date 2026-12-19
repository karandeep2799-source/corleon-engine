import { NextResponse } from "next/server";
import {
  getCompanyMetrics,
  getCompanyNews,
  getCompanyProfile,
  getQuote,
  MarketDataError,
  searchSecurities,
} from "../../../lib/market-intelligence/finnhub";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const headers = { "Cache-Control": "private, no-store, max-age=0" };

function authorized(request: Request): boolean {
  const expected = process.env.MARKET_INTELLIGENCE_ACCESS_TOKEN;
  if (!expected) return false;
  const supplied = request.headers.get("authorization") ?? "";
  const candidate = supplied.startsWith("Bearer ") ? supplied.slice(7) : "";
  if (candidate.length !== expected.length || candidate.length === 0) return false;
  // Constant-time comparison without introducing a dependency.
  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) {
    mismatch |= expected.charCodeAt(index) ^ candidate.charCodeAt(index);
  }
  return mismatch === 0;
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json(
      { error: process.env.MARKET_INTELLIGENCE_ACCESS_TOKEN ? "Unauthorized." : "Market intelligence access is not configured." },
      { status: process.env.MARKET_INTELLIGENCE_ACCESS_TOKEN ? 401 : 503, headers },
    );
  }

  const url = new URL(request.url);
  const action = url.searchParams.get("action") ?? "quote";
  const symbol = url.searchParams.get("symbol") ?? "AAPL";

  try {
    let data: unknown;
    switch (action) {
      case "quote":
        data = await getQuote(symbol);
        break;
      case "profile":
        data = await getCompanyProfile(symbol);
        break;
      case "metrics":
        data = await getCompanyMetrics(symbol);
        break;
      case "news":
        data = await getCompanyNews(symbol);
        break;
      case "search":
        data = await searchSecurities(url.searchParams.get("q") ?? "");
        break;
      default:
        return NextResponse.json({ error: "Unsupported market intelligence action." }, { status: 400, headers });
    }
    return NextResponse.json({
      ok: true,
      provider: "finnhub",
      action,
      symbol: action === "search" ? null : symbol.toUpperCase(),
      retrievedAt: new Date().toISOString(),
      data,
    }, { headers });
  } catch (error) {
    if (error instanceof MarketDataError) {
      return NextResponse.json({ error: error.message }, { status: error.status, headers });
    }
    return NextResponse.json({ error: "Unable to retrieve market intelligence." }, { status: 500, headers });
  }
}
