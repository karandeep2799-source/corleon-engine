import { afterEach, describe, expect, it, vi } from "vitest";
import { getMassiveMarketData, MassiveMarketError } from "./market";

const originalApiKey = process.env.MASSIVE_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalApiKey === undefined) delete process.env.MASSIVE_API_KEY;
  else process.env.MASSIVE_API_KEY = originalApiKey;
});

describe("getMassiveMarketData", () => {
  it("fails closed when no API key is configured", async () => {
    delete process.env.MASSIVE_API_KEY;
    await expect(getMassiveMarketData({ resource: "market-status" }))
      .rejects.toMatchObject({ status: 503 });
  });

  it("uses bearer authentication and returns a market status payload", async () => {
    process.env.MASSIVE_API_KEY = "server-only-secret";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      market: "stocks", serverTime: "2026-12-16T01:00:00Z", exchanges: {},
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getMassiveMarketData({ resource: "market-status" });
    expect(result).toMatchObject({ market: "stocks" });
    const [, options] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(new URL(fetchMock.mock.calls[0][0] as URL).pathname).toBe("/v1/marketstatus/now");
    expect(new Headers(options.headers).get("Authorization")).toBe("Bearer server-only-secret");
    expect(JSON.stringify(result)).not.toContain("server-only-secret");
  });

  it("constructs an encoded aggregate request and rejects invalid ranges", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ results: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await getMassiveMarketData({
      resource: "aggregates", ticker: "AAPL", from: "2026-12-01", to: "2026-12-15",
      multiplier: 5, timespan: "minute",
    });
    expect(new URL(fetchMock.mock.calls[0][0] as URL).pathname)
      .toBe("/v2/aggs/ticker/AAPL/range/5/minute/2026-12-01/2026-12-15");
    await expect(getMassiveMarketData({
      resource: "aggregates", ticker: "AAPL", from: "2026-13-01", to: "2026-12-15",
      multiplier: 5, timespan: "minute",
    })).rejects.toMatchObject({ status: 400 });
  });

  it("rejects unsupported mover direction and sort fields", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    await expect(getMassiveMarketData({ resource: "movers", direction: "random" as "gainers" }))
      .rejects.toThrow(MassiveMarketError);
    await expect(getMassiveMarketData({ resource: "tickers", sort: "apiKey" }))
      .rejects.toThrow(MassiveMarketError);
  });

  it("retries rate limits and maps exhausted retries to 503", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })));
    await expect(getMassiveMarketData({ resource: "market-status" })).rejects.toMatchObject({ status: 503 });
  });
});
