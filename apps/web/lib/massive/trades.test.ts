import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMassiveTrades,
  MassiveApiError,
  validateMassiveTradesQuery,
} from "./trades";

const originalApiKey = process.env.MASSIVE_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalApiKey === undefined) delete process.env.MASSIVE_API_KEY;
  else process.env.MASSIVE_API_KEY = originalApiKey;
});

describe("validateMassiveTradesQuery", () => {
  it("normalizes ticker and applies safe defaults", () => {
    expect(validateMassiveTradesQuery({ ticker: "aapl" })).toEqual({
      ticker: "AAPL",
      order: "desc",
      limit: 100,
      timestamp: undefined,
      cursor: undefined,
    });
  });

  it("accepts supported date and nanosecond timestamp filters", () => {
    expect(validateMassiveTradesQuery({ ticker: "BRK.B", timestamp: "2026-12-15" }).timestamp).toBe("2026-12-15");
    expect(validateMassiveTradesQuery({ ticker: "AAPL", timestamp: "1765823400000000000" }).timestamp).toBe("1765823400000000000");
  });

  it("rejects invalid tickers, timestamps, sort order and excessive limits", () => {
    for (const input of [
      { ticker: "AAPL/../secret" },
      { ticker: "AAPL", timestamp: "yesterday" },
      { ticker: "AAPL", order: "sideways" },
      { ticker: "AAPL", limit: "50001" },
      { ticker: "AAPL", limit: "1.5" },
    ]) {
      expect(() => validateMassiveTradesQuery(input)).toThrow(MassiveApiError);
    }
  });

  it("rejects unsafe cursors", () => {
    expect(() => validateMassiveTradesQuery({ ticker: "AAPL", cursor: "https://evil.test" })).toThrow(MassiveApiError);
  });
});

describe("getMassiveTrades", () => {
  it("fails closed when the API key is missing", async () => {
    delete process.env.MASSIVE_API_KEY;
    await expect(getMassiveTrades({ ticker: "AAPL", order: "desc", limit: 10 })).rejects.toMatchObject({ status: 503 });
  });

  it("fetches trades server-side and returns a safe pagination cursor", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "OK",
      request_id: "req-123",
      next_url: "https://api.massive.com/v3/trades/AAPL?cursor=abc_123",
      results: [{
        exchange: 11,
        id: "trade-1",
        price: 190.25,
        sequence_number: 42,
        sip_timestamp: 1765823400000000000,
        size: 100,
        conditions: [12],
      }],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getMassiveTrades({ ticker: "AAPL", order: "desc", limit: 10 });
    expect(result.ticker).toBe("AAPL");
    expect(result.results).toHaveLength(1);
    expect(result.nextCursor).toBe("abc_123");
    expect(JSON.stringify(result)).not.toContain("test-secret");
    const requestedUrl = new URL(fetchMock.mock.calls[0][0] as URL);
    expect(requestedUrl.origin).toBe("https://api.massive.com");
    expect(requestedUrl.searchParams.get("apiKey")).toBe("test-secret");
  });

  it("maps upstream rate limits to a retryable service error", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })));
    await expect(getMassiveTrades({ ticker: "AAPL", order: "desc", limit: 10 })).rejects.toMatchObject({ status: 503 });
  });

  it("rejects malformed upstream trade payloads", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ results: [{ price: "bad" }] }), { status: 200 })));
    await expect(getMassiveTrades({ ticker: "AAPL", order: "desc", limit: 10 })).rejects.toMatchObject({ status: 502 });
  });
});
