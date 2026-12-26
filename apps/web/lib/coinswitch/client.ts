import { createPrivateKey, sign } from "node:crypto";

export type CoinSwitchSurface = "spot" | "futures" | "hft";
export type CoinSwitchMethod = "GET" | "POST" | "DELETE" | "PUT";

const STANDARD_BASE_URL = "https://coinswitch.co";
const HFT_BASE_URL = "https://dma.coinswitch.co";
const REQUEST_TIMEOUT_MS = 10_000;

export class CoinSwitchApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly retryable = false) {
    super(message);
    this.name = "CoinSwitchApiError";
  }
}

function credentials() {
  const apiKey = process.env.COIN​​SWITCH_API_KEY?.trim();
  const secretKey = process.env.COIN​​SWITCH_SECRET_KEY?.trim();
  if (!apiKey || !secretKey) throw new CoinSwitchApiError("CoinSwitch credentials are not configured.", 503);
  if (!/^[a-f0-9]{64}$/i.test(secretKey)) {
    throw new CoinSwitchApiError("CoinSwitch secret key must be a 32-byte Ed25519 seed encoded as 64 hexadecimal characters.", 503);
  }
  if (!/^[a-f0-9]{64}$/i.test(apiKey)) {
    throw new CoinSwitchApiError("CoinSwitch API key must be a 32-byte Ed25519 public key encoded as 64 hexadecimal characters.", 503);
  }
  return { apiKey, secretKey };
}

function signedHeaders(method: CoinSwitchMethod, path: string) {
  const { apiKey, secretKey } = credentials();
  const epoch = String(Date.now());
  const decodedPath = decodeURIComponent(path.replace(/\+/g, " "));
  const message = method + decodedPath + epoch;
  const seed = Buffer.from(secretKey, "hex");
  const privateKeyDer = Buffer.concat([
    Buffer.from("302e020100300506032b657004220420", "hex"),
    seed,
  ]);
  const privateKey = createPrivateKey({ key: privateKeyDer, format: "der", type: "pkcs8" });
  const signature = sign(null, Buffer.from(message, "utf8"), privateKey).toString("hex");
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "X-AUTH-APIKEY": apiKey,
    "X-AUTH-SIGNATURE": signature,
    "X-AUTH-EPOCH": epoch,
  };
}

export async function coinSwitchRequest<T = unknown>(
  surface: CoinSwitchSurface,
  method: CoinSwitchMethod,
  path: string,
  query?: Record<string, string | number | boolean | undefined>,
  body?: Record<string, unknown>,
): Promise<T> {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("..")) {
    throw new CoinSwitchApiError("Invalid CoinSwitch API path.", 400);
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) params.set(key, String(value));
  }
  const encodedPath = params.size ? `${path}?${params.toString()}` : path;
  const decodedPath = decodeURIComponent(encodedPath.replace(/\+/g, " "));
  const baseUrl = surface === "hft" ? HFT_BASE_URL : STANDARD_BASE_URL;

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${decodedPath}`, {
      method,
      headers: signedHeaders(method, encodedPath),
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch {
    throw new CoinSwitchApiError(
      "CoinSwitch request timed out or the network failed. Check the exchange order by its client order ID before retrying.",
      504,
      true,
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const retryable = response.status === 429 || response.status >= 500;
    throw new CoinSwitchApiError(
      response.status === 429
        ? "CoinSwitch rate limit reached. Retry after the exchange's rate-limit window."
        : "CoinSwitch rejected the request or returned an upstream error.",
      response.status,
      retryable,
    );
  }

  if (surface === "hft" && payload && typeof payload === "object") {
    const envelope = payload as { retCode?: number; retMsg?: string };
    if (typeof envelope.retCode === "number" && envelope.retCode !== 0) {
      throw new CoinSwitchApiError(envelope.retMsg || "CoinSwitch HFT rejected the request.", 422);
    }
  }
  return payload as T;
}
