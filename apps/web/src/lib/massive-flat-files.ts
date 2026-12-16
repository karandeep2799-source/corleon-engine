import { createHash, createHmac } from 'node:crypto';

export const MASSIVE_DATASETS = {
  day_aggs: 'us_stocks_sip/day_aggs_v1',
  minute_aggs: 'us_stocks_sip/minute_aggs_v1',
  trades: 'us_stocks_sip/trades_v1',
  quotes: 'us_stocks_sip/quotes_v1',
} as const;

export type MassiveDataset = keyof typeof MASSIVE_DATASETS;

const endpoint = process.env.MASSIVE_S3_ENDPOINT ?? 'https://files.massive.com';
const region = process.env.MASSIVE_S3_REGION ?? 'us-east-1';
const bucket = process.env.MASSIVE_S3_BUCKET ?? 'flatfiles';

export function massiveCredentialsConfigured() {
  return Boolean(process.env.MASSIVE_S3_ACCESS_KEY_ID && process.env.MASSIVE_S3_SECRET_ACCESS_KEY);
}

function sha256(value: string) {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function hmac(key: Buffer | string, value: string) {
  return createHmac('sha256', key).update(value, 'utf8').digest();
}

function encodeRfc3986(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

function canonicalQuery(params: URLSearchParams) {
  return [...params.entries()]
    .map(([key, value]) => [encodeRfc3986(key), encodeRfc3986(value)] as const)
    .sort(([ak, av], [bk, bv]) => ak.localeCompare(bk) || av.localeCompare(bv))
    .map(([key, value]) => `${key}=${value}`)
    .join('&');
}

export async function listMassiveDailyFiles(dataset: MassiveDataset, date: string) {
  const accessKey = process.env.MASSIVE_S3_ACCESS_KEY_ID;
  const secretKey = process.env.MASSIVE_S3_SECRET_ACCESS_KEY;
  if (!accessKey || !secretKey) throw new Error('MASSIVE_S3_NOT_CONFIGURED');

  const [year, month] = date.split('-');
  const prefix = `${MASSIVE_DATASETS[dataset]}/${year}/${month}/${date}`;
  const url = new URL(`/${bucket}`, endpoint);
  const params = new URLSearchParams({ 'list-type': '2', prefix });
  const query = canonicalQuery(params);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const host = url.host;
  const payloadHash = sha256('');
  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`;
  const signedHeaders = 'host;x-amz-content-sha256;x-amz-date';
  const canonicalRequest = ['GET', url.pathname, query, canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const scope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n');
  const dateKey = hmac(`AWS4${secretKey}`, dateStamp);
  const regionKey = hmac(dateKey, region);
  const serviceKey = hmac(regionKey, 's3');
  const signingKey = hmac(serviceKey, 'aws4_request');
  const signature = createHmac('sha256', signingKey).update(stringToSign, 'utf8').digest('hex');
  const authorization = `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const response = await fetch(`${url.toString()}?${query}`, {
    method: 'GET',
    headers: {
      Authorization: authorization,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    if (response.status === 403) throw new Error('MASSIVE_S3_ACCESS_DENIED');
    if (response.status === 404) return [];
    throw new Error(`MASSIVE_S3_UPSTREAM_${response.status}`);
  }

  const xml = await response.text();
  const blocks = xml.split('<Contents>').slice(1)
    .map((chunk) => chunk.split('</Contents>')[0])
    .filter(Boolean);
  return blocks.map((block) => {
    const key = decodeXml(extractXmlTag(block, 'Key'));
    const size = Number(extractXmlTag(block, 'Size') || 0);
    const lastModified = decodeXml(extractXmlTag(block, 'LastModified'));
    return { key, size, lastModified };
  }).filter((file) => file.key.endsWith('.csv.gz'));
}

function extractXmlTag(xml: string, tag: string) {
  const opening = '<' + tag + '>';
  const closing = '</' + tag + '>';
  const start = xml.indexOf(opening);
  if (start < 0) return '';
  const valueStart = start + opening.length;
  const end = xml.indexOf(closing, valueStart);
  return end < 0 ? '' : xml.slice(valueStart, end);
}

function decodeXml(value: string) {
  return value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}

export function isValidTradeDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
