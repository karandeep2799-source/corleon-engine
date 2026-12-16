import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getMassiveExchanges,
  MassiveExchangesError,
  validateMassiveExchangesQuery,
} from "./exchanges";

const originalApiKey = process.env.MASSIVE_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalApiKey === undefined) delete process.env.MASSIVE_API_KEY;
  else process.env.MASSIVE_API_KEY = originalApiKey;
});

const exchange = {
  id: 11,
  acronym: "NYSE",
  asset_class: "stocks",
  locale: "us",
  mic: "XNYS",
  name: "New York Stock Exchange",
  operating_mic: "XNYS",
  participant_id: "N",
  type: "exchange",
  url: "https://www.nyse.com",
};

describe("validateMassiveExchangesQuery", () => {
  it("normalizes supported filters", () => {
    expect(validateMassiveExchangesQuery({ assetClass: "STOCKS", locale: "US" })).toEqual({
      assetClass: "stocks",
      locale: "us",
    });
  });

  it("allows omitted filters", () => {
    expect(validateMassiveExchangesQuery({})).toEqual({});
  });

  it("rejects unsupported asset classes and locales", () => {
    expect(() => validateMassiveExchangesQuery({ assetClass: "equities" })).toThrow(MassiveExchangesError);
    expect(() => validateMassiveExchangesQuery({ locale: "india" })).toThrow(MassiveExchangesError);
  });
});

describe("getMassiveExchanges", () => {
  it("fails closed when the API key is missing", async () => {
    delete process.env.MASSIVE_API_KEY;
    await expect(getMassiveExchanges()).rejects.toMatchObject({ status: 503 });
  });

  it("fetches reference data server-side and preserves exchange identifiers", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "OK",
      count: 1,
      request_id: "req-exchanges",
      results: [exchange],
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await getMassiveExchanges({ assetClass: "stocks", locale: "us" });
    expect(result.count).toBe(1);
    expect(result.results[0]).toMatchObject({ id: 11, mic: "XNYS", participant_id: "N" });
    expect(JSON.stringify(result)).not.toContain("test-secret");

    const requestedUrl = new URL(fetchMock.mock.calls[0][0] as URL);
    expect(requestedUrl.pathname).toBe("/v3/reference/exchanges");
    expect(requestedUrl.searchParams.get("asset_class")).toBe("stocks");
    expect(requestedUrl.searchParams.get("locale")).toBe("us");
    expect(requestedUrl.searchParams.get("apiKey")).toBe("test-secret");
  });

  it("accepts valid records when documented optional fields are absent", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    const minimalExchange = {
      id: 12,
      asset_class: "fx",
      locale: "global",
      name: "Example FX Venue",
      type: "exchange",
    };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "OK",
      results: [minimalExchange],
    }), { status: 200 })));

    await expect(getMassiveExchanges()).resolves.toMatchObject({
      count: 1,
      results: [minimalExchange],
    });
  });

  it("rejects malformed optional fields and unsafe exchange URLs", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    for (const invalid of [
      { ...exchange, url: "javascript:alert(1)" },
      { ...exchange, mic: 123 },
      { ...exchange, url: "https://user:password@example.com" },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        results: [invalid],
      }), { status: 200 })));
      await expect(getMassiveExchanges()).rejects.toMatchObject({ status: 502 });
    }
  });

  it("treats an omitted results array as an empty reference result", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      status: "OK",
      count: 0,
    }), { status: 200 })));

    await expect(getMassiveExchanges()).resolves.toMatchObject({
      count: 0,
      results: [],
      status: "OK",
    });
  });

  it("maps provider rate limits to a retryable service error", async () => {
    process.env.MASSIVE_API_KEY = "test-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("rate limited", { status: 429 })));
    await expect(getMassiveExchanges()).rejects.toMatchObject({ status: 503 });
  });
});
