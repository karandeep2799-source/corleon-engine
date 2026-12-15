import { describe, expect, it } from 'vitest';
import { crawlWebsite } from './crawler';

describe('crawlWebsite input and network policy', () => {
  it('rejects non-web protocols before making a request', async () => {
    await expect(crawlWebsite('file:///etc/passwd')).rejects.toThrow(/public HTTP or HTTPS/);
  });

  it('rejects localhost targets', async () => {
    await expect(crawlWebsite('http://localhost/')).rejects.toThrow(/Local hosts/);
  });

  it('rejects embedded URL credentials', async () => {
    await expect(crawlWebsite('https://user:password@example.com/')).rejects.toThrow(/public HTTP or HTTPS/);
  });
});
