import { createHash } from "node:crypto";

const localBuckets = new Map<string, { count: number; resetAt: number }>();
const WINDOW_SECONDS = 60;
const REQUEST_LIMIT = 12;
const MAX_LOCAL_BUCKETS = 10_000;

const RATE_LIMIT_SCRIPT = [
  "local count = redis.call('INCR', KEYS[1])",
  "if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end",
  "local ttl = redis.call('TTL', KEYS[1])",
  "return { count, ttl }",
].join("\n");

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds: number;
  shared: boolean;
};

export class RateLimitUnavailableError extends Error {
  constructor() {
    super("Shared rate limiting is temporarily unavailable.");
    this.name = "RateLimitUnavailableError";
  }
}

function localRateLimit(identity: string, now = Date.now()): RateLimitResult {
  const entry = localBuckets.get(identity);
  if (!entry || entry.resetAt <= now) {
    if (localBuckets.size >= MAX_LOCAL_BUCKETS) {
      for (const [key, bucket] of localBuckets) {
        if (bucket.resetAt <= now) localBuckets.delete(key);
      }
      if (localBuckets.size >= MAX_LOCAL_BUCKETS) {
        return { allowed: false, retryAfterSeconds: WINDOW_SECONDS, shared: false };
      }
    }
    localBuckets.set(identity, { count: 1, resetAt: now + WINDOW_SECONDS * 1000 });
    return { allowed: true, retryAfterSeconds: 0, shared: false };
  }

  if (entry.count >= REQUEST_LIMIT) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
      shared: false,
    };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSeconds: 0, shared: false };
}

export async function checkAiRateLimit(identity: string): Promise<RateLimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();

  if (!url && !token) {
    if (process.env.NODE_ENV === "production") throw new RateLimitUnavailableError();
    return localRateLimit(identity);
  }
  if (!url || !token) throw new RateLimitUnavailableError();

  const key = `corleon:ai:rate-limit:${createHash("sha256").update(identity).digest("hex")}`;
  let response: Response;
  try {
    response = await fetch(url.replace(/\/+$/, ""), {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify([
        "EVAL",
        RATE_LIMIT_SCRIPT,
        1,
        key,
        WINDOW_SECONDS,
      ]),
      signal: AbortSignal.timeout(2_500),
      cache: "no-store",
    });
  } catch {
    throw new RateLimitUnavailableError();
  }

  if (!response.ok) throw new RateLimitUnavailableError();

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new RateLimitUnavailableError();
  }

  if (!payload || typeof payload !== "object" || !("result" in payload)) {
    throw new RateLimitUnavailableError();
  }

  const result = (payload as { result?: unknown }).result;
  if (
    !Array.isArray(result)
    || result.length < 2
    || typeof result[0] !== "number"
    || typeof result[1] !== "number"
  ) {
    throw new RateLimitUnavailableError();
  }

  const count = result[0];
  const ttl = Math.max(1, result[1]);
  return {
    allowed: count <= REQUEST_LIMIT,
    retryAfterSeconds: count <= REQUEST_LIMIT ? 0 : ttl,
    shared: true,
  };
}
