import { NextRequest, NextResponse } from "next/server";
import { prisma } from "../../../../lib/prisma";
import { syncMassiveTickers } from "../../../../lib/massive/tickers";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function authorized(request: NextRequest) {
  const secret = process.env.MASSIVE_SYNC_SECRET || process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const page = Math.max(1, Number(params.get("page") || 1));
  const pageSize = Math.min(100, Math.max(1, Number(params.get("pageSize") || 50)));
  const q = params.get("q")?.trim();
  const market = params.get("market")?.trim();
  const type = params.get("type")?.trim();
  const exchange = params.get("exchange")?.trim();
  const active = params.get("active");

  const where = {
    ...(market ? { market } : {}),
    ...(type ? { type } : {}),
    ...(exchange ? { primaryExchange: exchange } : {}),
    ...(active === "true" || active === "false" ? { active: active === "true" } : {}),
    ...(q ? { OR: [{ ticker: { contains: q, mode: "insensitive" as const } }, { name: { contains: q, mode: "insensitive" as const } }] } : {}),
  };

  try {
    const [items, total] = await Promise.all([
      prisma.marketTicker.findMany({
        where,
        orderBy: [{ ticker: "asc" }, { market: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          ticker: true, name: true, market: true, locale: true, type: true,
          primaryExchange: true, currencyName: true, currencySymbol: true,
          baseCurrencyName: true, baseCurrencySymbol: true, active: true,
          compositeFigi: true, shareClassFigi: true, lastUpdatedUtc: true,
          delistedUtc: true, syncedAt: true,
        },
      }),
      prisma.marketTicker.count({ where }),
    ]);
    return NextResponse.json({
      status: "ok", data: items, pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    }, { headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=60" } });
  } catch (error) {
    console.error("Ticker catalogue query failed", error);
    return NextResponse.json({ error: "Ticker catalogue is unavailable. Check database configuration and migrations." }, { status: 503 });
  }
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Unauthorized. Configure MASSIVE_SYNC_SECRET or CRON_SECRET." }, { status: 401 });
  }
  try {
    const body = await request.json().catch(() => ({}));
    const result = await syncMassiveTickers({
      market: typeof body.market === "string" ? body.market : undefined,
      active: typeof body.active === "boolean" ? body.active : true,
      cursor: typeof body.cursor === "string" ? body.cursor : undefined,
      maxPages: typeof body.maxPages === "number" ? body.maxPages : 5,
    });
    return NextResponse.json(result);
  } catch (error) {
    console.error("Massive ticker sync failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Ticker sync failed" }, { status: 502 });
  }
}
