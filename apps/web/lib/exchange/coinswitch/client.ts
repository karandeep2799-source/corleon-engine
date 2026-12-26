import 'server-only';

import { createPrivateKey, sign as ed25519Sign } from 'node:crypto';

const DEFAULT_BASE_URL = 'https://coinswitch.co';
const API_PREFIX = '/trade/api/v2';

export type CoinSwitchConfig = {
  apiKey: string;
  secretKey: string;
  baseUrl?: string;
  timeoutMs?: number;
};

export class CoinSwitchApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'CoinSwitchApiError';
  }
}

function privateKeyFromHex(secretHex: string) {
  if (!/^[a-fA-F0-9]{64}$/.test(secretHex)) {
    throw new TypeError('CoinSwitch secret key must be a 32-byte hex Ed25519 seed.');
  }
  const derPrefix = Buffer.from('302e020100300506032b657004220420', 'hex');
  return createPrivateKey({
    key: Buffer.concat([derPrefix, Buffer.from(secretHex, 'hex')]),
    format: 'der',
    type: 'pkcs8',
  });
}

function signedPath(pathAndQuery: string): string {
  // CoinSwitch signs the URL-decoded path and query, not the encoded URL.
  try {
    return decodeURIComponent(pathAndQuery).replace(/\+/g, ' ');
  } catch {
    throw new TypeError('Invalid URL encoding in CoinSwitch request path.');
  }
}

export function createCoinSwitchSignature(
  method: string,
  pathAndQuery: string,
  epoch: string,
  secretKey: string,
): string {
  const message = method.toUpperCase() + signedPath(pathAndQuery) + epoch;
  return ed25519Sign(null, Buffer.from(message, 'utf8'), privateKeyFromHex(secretKey)).toString('hex');
}

export class CoinSwitchSpotClient {
  private readonly baseUrl: URL;
  private readonly timeoutMs: number;

  constructor(private readonly config: CoinSwitchConfig) {
    if (!config.apiKey.trim()) throw new TypeError('CoinSwitch API key is required.');
    privateKeyFromHex(config.secretKey);
    this.baseUrl = new URL(config.baseUrl ?? DEFAULT_BASE_URL);
    if (this.baseUrl.protocol !== 'https:' || this.baseUrl.hostname !== 'coinswitch.co') {
      throw new TypeError('CoinSwitch API base URL must use the official HTTPS host.');
    }
    this.timeoutMs = config.timeoutMs ?? 10_000;
    if (!Number.isInteger(this.timeoutMs) || this.timeoutMs < 1_000 || this.timeoutMs > 30_000) {
      throw new RangeError('CoinSwitch timeout must be between 1000 and 30000 ms.');
    }
  }

  private async request<T>(method: 'GET', endpoint: string, query?: Record<string, string>): Promise<T> {
    if (!endpoint.startsWith('/') || endpoint.includes('..')) {
      throw new TypeError('Invalid CoinSwitch endpoint.');
    }
    const url = new URL(API_PREFIX + endpoint, this.baseUrl);
    if (query) {
      for (const [key, value] of Object.entries(query)) url.searchParams.set(key, value);
    }
    const epoch = Date.now().toString();
    const pathAndQuery = url.pathname + url.search;
    const signature = createCoinSwitchSignature(method, pathAndQuery, epoch, this.config.secretKey);

    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'X-AUTH-APIKEY': this.config.apiKey,
          'X-AUTH-SIGNATURE': signature,
          'X-AUTH-EPOCH': epoch,
        },
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      // Do not include request headers, URL query values, or provider credentials.
      throw new CoinSwitchApiError(
        error instanceof Error && error.name === 'TimeoutError'
          ? 'CoinSwitch request timed out.'
          : 'CoinSwitch network request failed.',
        0,
        true,
      );
    }

    const raw = await response.text();
    if (!response.ok) {
      throw new CoinSwitchApiError(
        'CoinSwitch returned HTTP ' + response.status + '.',
        response.status,
        response.status === 429 || response.status >= 500,
      );
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      throw new CoinSwitchApiError('CoinSwitch returned invalid JSON.', response.status, false);
    }
  }

  /** Authenticated server-time check; does not place or modify orders. */
  getServerTime<T = unknown>(): Promise<T> {
    return this.request<T>('GET', '/time');
  }

  /** Read the authenticated account portfolio. */
  getPortfolio<T = unknown>(): Promise<T> {
    return this.request<T>('GET', '/user/portfolio');
  }

  /** Read open or closed orders; this method never creates or cancels orders. */
  listOrders<T = unknown>(options: {
    open: boolean;
    count?: number;
    symbols?: string;
    exchanges?: string;
    side?: 'buy' | 'sell';
    status?: string;
  }): Promise<T> {
    if (options.count !== undefined && (!Number.isInteger(options.count) || options.count < 1 || options.count > 500)) {
      throw new RangeError('CoinSwitch order count must be between 1 and 500.');
    }
    const query: Record<string, string> = { open: String(options.open) };
    if (options.count !== undefined) query.count = String(options.count);
    if (options.symbols) query.symbols = options.symbols;
    if (options.exchanges) query.exchanges = options.exchanges;
    if (options.side) query.side = options.side;
    if (options.status) query.status = options.status;
    return this.request<T>('GET', '/orders', query);
  }
}

export function getCoinSwitchSpotClient(): CoinSwitchSpotClient {
  const apiKey = process.env.COINSWITCH_API_KEY;
  const secretKey = process.env.COINSWITCH_SECRET_KEY;
  if (!apiKey || !secretKey) throw new Error('CoinSwitch API credentials are not configured on the server.');
  return new CoinSwitchSpotClient({ apiKey, secretKey });
}
