const MAX_URL_LENGTH = 2_048;
const STATUS_PATHS = [
  /^\/[A-Za-z0-9_]{1,15}\/status\/\d+(?:\/video\/[2-4])?\/?$/,
  /^\/[A-Za-z0-9_]{1,15}\/statuses\/\d+\/?$/,
  /^\/i\/(?:web\/)?status\/\d+\/?$/,
];
const ALLOWED_HOSTS = new Set([
  'x.com', 'www.x.com', 'mobile.x.com',
  'twitter.com', 'www.twitter.com', 'mobile.twitter.com',
  'fxtwitter.com', 'www.fxtwitter.com',
  'vxtwitter.com', 'www.vxtwitter.com',
  'fixupx.com', 'www.fixupx.com',
  'fixvx.com', 'www.fixvx.com',
]);

export function isPublicXPostUrl(value: string): boolean {
  if (!value || value.length > MAX_URL_LENGTH) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      ALLOWED_HOSTS.has(url.hostname.toLowerCase()) &&
      !url.username &&
      !url.password &&
      !url.port &&
      STATUS_PATHS.some((pattern) => pattern.test(url.pathname));
  } catch {
    return false;
  }
}
