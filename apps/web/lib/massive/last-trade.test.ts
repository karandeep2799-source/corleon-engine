import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMassiveLastTrade,
  MassiveLastTradeError,
  validateMassiveLastTradeTicker,
} from "./last-trade";

const originalApiKey = process.env.MASSIVE_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalApiKey === undefined) delete process.env.MASSIVE_API_KEY;
  else process.env.MASSIVE_API_KEY = originalApiKey;
});

describe("validateMassiveLastTradeTicker", () => {
  it("normalizes supported ticker symbols", () => {
    expect(validateMassiveLastTradeTicker(" aapl ")).toBe("AAPL");
    expect(validateMassiveLastTradeTicker("BRK.B")).toBe("BRK.B");
  });

  it("rejects malformed symbols", () => {
    expect(() => validateMassiveLastTradeTicker("AAPL/../secret")).toThrow(MassiveLastTradeError);
    expect(() => validateMassiveLastTradeTicker("")).toThrow(MassiveLastTradeError);
  });
});

describe("getMassiveLastTrade", () => {
  it("fails closed when the API key is missing", async () => {
    delete process.env.MASSIVE_API_KEY;
    await expect(getMassiveLastTrade("AAPL")).rejects.toMatchObject({ status: 503 });
  });

  it("retrieves the latest trade and preserves nanosecond timestamps exactly", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      request_id: "req-123",
      status: "OK",
      results: {
        T: "AAPL",
        c: [37],
        ds: "25.0",
        f: 1617901342969796400,
        i: "118749",
        p: 129.8473,
        q: 3135876,
        r: 202,
        s: 25,
        t: 1617901342969834000,
        x: 4,
        y: 1617901342968000000,
        z: 3,
      },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getMassiveLastTrade("aapl");
    expect(result.ticker).toBe("AAPL");
    expect(result.trade).toMatchObject({
      ticker: "AAPL",
      price: 129.8473,
      tradeId: "118749",
      size: 25,
      decimalSize: "25.0",
      exchange: 4,
      sipTimestamp: "1617901342969834000",
      participantTimestamp: "1617901342968000000",
      trfTimestamp: "1617901342969796400",
      tape: 3,
    });
    expect(JSON.stringify(result)).not.toContain("test-secret");
    const requestedUrl = new URL(fetchMock.mock.calls[0][0] as URL);
    expect(requestedUrl.pathname).toBe("/v2/last/trade/AAPL");
    expect(requestedUrl.searchParams.get("apiKey")).toBe("test-secret");
  });

  it("returns a null trade when Massive has no latest result", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ status: "OK", results: null }),
      { status: 200 },
    )));
    await expect(getMassiveLastTrade("AAPL")).resolves.toMatchObject({ trade: null });
  });

  it("maps upstream rate limits to a retryable service error", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })));
    await expect(getMassiveLastTrade("AAPL")).rejects.toMatchObject({ status: 503 });
  });

  it("rejects malformed upstream payloads", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(
      JSON.stringify({ status: "OK", results: { T: "MSFT", p: "bad" } }),
      { status: 200 },
    )));
    await expect(getMassiveLastTrade("AAPL")).rejects.toMatchObject({ status: 502 });
  });
});
