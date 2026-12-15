import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

const AGENT = 'CorleonEngineBot/1.0 (+https://corleon-engine.vercel.app/website-intelligence)';
const MAX_BYTES = 2 * 1024 * 1024;

export type CrawledPage = {
  url: string; status: number; title: string | null; description: string | null;
  headings: string[]; text: string; wordCount: number; links: string[];
};
export type CrawlResult = {
  requestedUrl: string; startedAt: string; completedAt: string;
  pages: CrawledPage[]; skipped: Array<{ url: string; reason: string }>;
  robotsTxtFound: boolean; sitemapUrls: string[];
};

function privateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const p = ip.split('.').map(Number);
    return p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 ||
      (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
      (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && (p[1] === 168 || p[1] === 0)) || (p[0] === 198 && (p[1] === 18 || p[1] === 19));
  }
  if (v === 6) {
    const a = ip.toLowerCase();
    return a === '::' || a === '::1' || a.startsWith('fc') || a.startsWith('fd') ||
      a.startsWith('fe8') || a.startsWith('fe9') || a.startsWith('fea') || a.startsWith('feb') ||
      a.startsWith('::ffff:127.') || a.startsWith('::ffff:10.') || a.startsWith('::ffff:192.168.');
  }
  return true;
}

async function checkHost(host: string): Promise<void> {
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local')) throw new Error('Local hosts are not allowed.');
  if (isIP(host)) {
    if (privateIp(host)) throw new Error('Private IP addresses are not allowed.');
    return;
  }
  const records = await lookup(host, { all: true, verbatim: true });
  if (!records.length || records.some((r) => privateIp(r.address))) throw new Error('Host resolves to a private or non-public address.');
}

function safeUrl(raw: string, base: string): URL | null {
  try {
    const u = new URL(raw, base);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password) return null;
    if (u.port && u.port !== '80' && u.port !== '443') return null;
    u.hash = '';
    u.hostname = u.hostname.toLowerCase();
    if (u.pathname.length > 1) u.pathname = u.pathname.replace(/\/+$/, '');
    return u;
  } catch { return null; }
}

async function fetchPublic(input: URL): Promise<{ response: Response; url: URL; html: string }> {
  let url = input;
  for (let i = 0; i <= 4; i++) {
    await checkHost(url.hostname);
    const response = await fetch(url, {
      redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(12000),
      headers: { 'user-agent': AGENT, accept: 'text/html,application/xhtml+xml,application/xml,text/xml,text/plain;q=0.9' },
    });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get('location');
      const next = location ? safeUrl(location, url.href) : null;
      if (!next || next.hostname !== input.hostname) throw new Error('Invalid or cross-host redirect target.');
      url = next;
      continue;
    }
    const type = response.headers.get('content-type') || '';
    if (Number(response.headers.get('content-length') || 0) > MAX_BYTES) throw new Error('Response exceeds 2 MB.');
    if (!/(text\/html|application\/xhtml\+xml|application\/xml|text\/xml|text\/plain)/i.test(type)) return { response, url, html: '' };
    const reader = response.body?.getReader();
    if (!reader) return { response, url, html: '' };
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const part = await reader.read();
      if (part.done) break;
      total += part.value.byteLength;
      if (total > MAX_BYTES) {
        await reader.cancel();
        throw new Error('Response exceeds 2 MB.');
      }
      chunks.push(part.value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) { merged.set(chunk, offset); offset += chunk.byteLength; }
    return { response, url, html: new TextDecoder().decode(merged) };
  }
  throw new Error('Redirect limit exceeded.');
}

function textOf(html: string): string {
  return html.replace(/<(script|style|noscript|svg|template|nav|footer|header)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|section|article|h[1-6]|li)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'").replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/[ \t\r]+/g, ' ').replace(/\n\s*/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function extract(url: URL, status: number, html: string): CrawledPage {
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const description = html.match(/<meta[^>]+(?:name|property)=["'](?:description|og:description)["'][^>]+content=["']([^"']*)["']/i)?.[1]
    || html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+(?:name|property)=["'](?:description|og:description)["']/i)?.[1];
  const headings = [...html.matchAll(/<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi)].map((m) => textOf(m[1])).filter(Boolean).slice(0, 30);
  const links = [...html.matchAll(/<a[^>]+href=["']([^"'#]+)["']/gi)].map((m) => safeUrl(m[1], url.href))
    .filter((u): u is URL => Boolean(u) && u!.hostname === url.hostname).map((u) => u.href)
    .filter((v, i, a) => a.indexOf(v) === i).slice(0, 300);
  const text = textOf(html).slice(0, 16000);
  return { url: url.href, status, title: title ? textOf(title) : null, description: description || null, headings, text, wordCount: text ? text.split(/\s+/).length : 0, links };
}

export async function crawlWebsite(rawUrl: string, maxPagesInput = 40, maxDepthInput = 3): Promise<CrawlResult> {
  const seed = safeUrl(rawUrl, rawUrl);
  if (!seed) throw new Error('Provide a valid public HTTP or HTTPS website URL.');
  const maxPages = Number.isFinite(maxPagesInput) ? Math.min(100, Math.max(1, Math.floor(maxPagesInput))) : 40;
  const maxDepth = Number.isFinite(maxDepthInput) ? Math.min(5, Math.max(0, Math.floor(maxDepthInput))) : 3;
  await checkHost(seed.hostname);
  const startedAt = new Date().toISOString();
  const skipped: CrawlResult['skipped'] = [];
  const robotsRules: string[] = [];
  let robotsTxtFound = false;

  try {
    const r = await fetchPublic(new URL('/robots.txt', seed.origin));
    robotsTxtFound = r.response.ok;
    if (r.response.ok) {
      let applies = false;
      for (const line of r.html.split(/\r?\n/)) {
        const parts = line.split(':');
        const key = parts.shift()?.trim().toLowerCase();
        const value = parts.join(':').trim();
        if (key === 'user-agent') applies = value === '*' || /CorleonEngineBot/i.test(value);
        if (applies && key === 'disallow' && value) robotsRules.push(value);
      }
    }
  } catch (e) { skipped.push({ url: new URL('/robots.txt', seed.origin).href, reason: e instanceof Error ? e.message : 'robots unavailable' }); }

  const sitemapUrls = [new URL('/sitemap.xml', seed.origin).href];
  const queue: Array<{ url: string; depth: number }> = [{ url: seed.href, depth: 0 }];
  try {
    const s = await fetchPublic(new URL(sitemapUrls[0]));
    if (s.response.ok && s.html) {
      const found = [...s.html.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)]
        .map((m) => safeUrl(m[1].trim(), seed.href)).filter((u): u is URL => Boolean(u));
      for (const u of found) if (u.hostname === seed.hostname) queue.push({ url: u.href, depth: 0 });
    }
  } catch (e) { skipped.push({ url: sitemapUrls[0], reason: e instanceof Error ? e.message : 'sitemap unavailable' }); }

  const visited = new Set<string>();
  const pages: CrawledPage[] = [];
  while (queue.length && pages.length < maxPages) {
    const item = queue.shift()!;
    const u = safeUrl(item.url, seed.href);
    if (!u || u.hostname !== seed.hostname || visited.has(u.href)) continue;
    visited.add(u.href);
    if (robotsRules.some((rule) => rule !== '/' && u.pathname.startsWith(rule))) {
      skipped.push({ url: u.href, reason: 'Disallowed by robots.txt' }); continue;
    }
    try {
      const result = await fetchPublic(u);
      if (!result.response.ok) { skipped.push({ url: u.href, reason: 'HTTP ' + result.response.status }); continue; }
      if (!result.html) { skipped.push({ url: u.href, reason: 'Non-HTML content skipped' }); continue; }
      const page = extract(result.url, result.response.status, result.html);
      pages.push(page);
      if (item.depth < maxDepth) for (const link of page.links) {
        if (!visited.has(link) && queue.length < maxPages * 20) queue.push({ url: link, depth: item.depth + 1 });
      }
    } catch (e) { skipped.push({ url: u.href, reason: e instanceof Error ? e.message : 'Fetch failed' }); }
  }
  return { requestedUrl: seed.href, startedAt, completedAt: new Date().toISOString(), pages, skipped, robotsTxtFound, sitemapUrls };
}
