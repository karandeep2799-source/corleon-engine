import { describe, expect, it, vi } from 'vitest';

// The adapter is intentionally server-only; tests run in Vitest's Node context.
vi.mock('server-only', () => ({}));
import { createCoinSwitchSignature, CoinSwitchSpotClient } from './client';

const seed = '9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60';

describe('CoinSwitch request signing', () => {
  it('creates a deterministic Ed25519 signature for the decoded request path', () => {
    const signature = createCoinSwitchSignature('GET', '/trade/api/v2/orders?symbols=BTC%2FINR', '1719905777483', seed);
    expect(signature).toMatch(/^[a-f0-9]{128}$/);
    expect(signature).toBe(
      createCoinSwitchSignature('get', '/trade/api/v2/orders?symbols=BTC%2FINR', '1719905777483', seed),
    );
  });

  it('rejects malformed private keys and non-official hosts', () => {
    expect(() => new CoinSwitchSpotClient({ apiKey: 'public', secretKey: 'bad' })).toThrow();
    expect(() => new CoinSwitchSpotClient({
      apiKey: 'public',
      secretKey: seed,
      baseUrl: 'https://example.com',
    })).toThrow();
  });

  it('validates order-list page size', () => {
    const client = new CoinSwitchSpotClient({ apiKey: 'public', secretKey: seed });
    expect(() => client.listOrders({ open: true, count: 501 })).toThrow();
  });
});
