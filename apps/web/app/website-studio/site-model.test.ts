import { describe, expect, it } from 'vitest';
import { createStaticHtml, normalizeSite, parseAiSite, starterSite } from './site-model';

describe('website studio site model', () => {
  it('bounds input and falls back from invalid theme values', () => {
    const result = normalizeSite({
      brand: 'A'.repeat(100),
      primaryColor: 'red',
      sections: [{ kind: 'unknown', title: 'A title', body: 'A body', points: ['One', 'Two'] }]
    });
    expect(result.brand).toHaveLength(48);
    expect(result.primaryColor).toBe(starterSite.primaryColor);
    expect(result.sections[0]?.kind).toBe('features');
  });

  it('parses a JSON website response', () => {
    const response = JSON.stringify({
      brand: 'Field Notes',
      headline: 'A better way to work.',
      primaryColor: '#123456',
      backgroundColor: '#ffffff',
      sections: [{ id: 'one', kind: 'story', title: 'Our story', body: 'Useful work.' }]
    });
    expect(parseAiSite(response)).toMatchObject({ brand: 'Field Notes', primaryColor: '#123456' });
  });

  it('rejects malformed AI output', () => {
    expect(() => parseAiSite('not a website')).toThrow(/did not contain/);
  });

  it('escapes HTML content in the standalone export', () => {
    const site = normalizeSite({
      ...starterSite,
      brand: '<script>alert(1)</script>',
      headline: 'Hello <img src=x onerror=alert(1)>',
      sections: []
    });
    const html = createStaticHtml(site);
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
  });
});
