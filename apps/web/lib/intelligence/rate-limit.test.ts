import { afterEach, describe, expect, it, vi } from "vitest";
import {
  checkAiRateLimit,
  RateLimitUnavailableError,
} from "./rate-limit";

const originalUrl = process.env.UPSTASH_REDIS_REST_URL;
const originalToken = process.env.UPSTASH_REDIS_REST_TOKEN;
const originalNodeEnv = process.env.NODE_ENV;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
  else process.env.UPSTASH_REDIS_REST_URL = originalUrl;
  if (originalToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
  else process.env.UPSTASH_REDIS_REST_TOKEN = originalToken;
  if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = originalNodeEnv;
});

describe("AI rate limiting", () => {
  it("uses one atomic Redis EVAL request and returns the shared limit decision", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test/";
    process.env.UPSTASH_REDIS_REST_TOKEN = "redis-secret";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      result: [13, 42],
    }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await checkAiRateLimit("user:private-id");

    expect(result).toEqual({ allowed: false, retryAfterSeconds: 42, shared: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://redis.example.test");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer redis-secret");
    const command = JSON.parse(String(init.body)) as unknown[];
    expect(command[0]).toBe("EVAL");
    expect(command[2]).toBe(1);
    expect(String(command[3])).toMatch(/^corleon:ai:rate-limit:[a-f0-9]{64}$/);
    expect(String(command[3])).not.toContain("private-id");
  });

  it("fails closed when only one shared-store credential is configured", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    await expect(checkAiRateLimit("user:partial-config")).rejects.toBeInstanceOf(RateLimitUnavailableError);
  });

  it("fails closed when the shared store is unavailable", async () => {
    process.env.UPSTASH_REDIS_REST_URL = "https://redis.example.test";
    process.env.UPSTASH_REDIS_REST_TOKEN = "redis-secret";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })));
    await expect(checkAiRateLimit("user:redis-down")).rejects.toBeInstanceOf(RateLimitUnavailableError);
  });

  it("fails closed in production when no shared store is configured", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    await expect(checkAiRateLimit("user:production-no-redis")).rejects.toBeInstanceOf(RateLimitUnavailableError);
  });

  it("keeps a bounded local fallback outside production when no shared store is configured", async () => {
    process.env.NODE_ENV = "test";
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    const identity = `test-user-${Date.now()}-${Math.random()}`;
    const results = await Promise.all(
      Array.from({ length: 13 }, () => checkAiRateLimit(identity)),
    );
    expect(results.filter((result) => result.allowed)).toHaveLength(12);
    expect(results.filter((result) => !result.allowed)).toHaveLength(1);
    expect(results.every((result) => !result.shared)).toBe(true);
  });
});
