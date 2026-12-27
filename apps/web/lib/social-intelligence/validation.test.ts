import { describe, expect, it } from 'vitest';
import { isPublicXPostUrl } from './validation';

describe('isPublicXPostUrl', () => {
  it.each([
    'https://x.com/openai/status/1234567890123456789',
    'https://www.x.com/openai/status/1234567890123456789?s=20',
    'https://twitter.com/openai/status/1234567890123456789',
    'https://www.twitter.com/openai/status/1234567890123456789/',
    'https://mobile.x.com/openai/status/1234567890123456789/video/2',
    'https://twitter.com/i/status/1234567890123456789',
    'https://x.com/i/web/status/1234567890123456789',
    'https://fxtwitter.com/openai/status/1234567890123456789',
  ])('accepts a public X status URL: %s', (url) => {
    expect(isPublicXPostUrl(url)).toBe(true);
  });

  it.each([
    'http://x.com/openai/status/123',
    'https://x.com.evil.example/openai/status/123',
    'https://evil.example/x.com/openai/status/123',
    'https://x.com/openai/status',
    'https://x.com/openai/status/abc',
    'https://x.com/openai/status/123/profile',
    'https://user:password@x.com/openai/status/123',
    'https://x.com:8443/openai/status/123',
    'javascript:alert(1)',
    'not a URL',
    '',
  ])('rejects an invalid or non-public status URL: %s', (url) => {
    expect(isPublicXPostUrl(url)).toBe(false);
  });

  it('rejects URLs larger than the input limit', () => {
    expect(isPublicXPostUrl(`https://x.com/${'a'.repeat(2_100)}/status/123`)).toBe(false);
  });
});
