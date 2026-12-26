const MAX_URL_LENGTH = 2_048;
const X_STATUS_PATH = /^\/@?[A-Za-z0-9_]{1,15}\/status\/\d+\/?$/;
const ALLOWED_HOSTS = new Set(['x.com', 'www.x.com', 'twitter.com', 'www.twitter.com']);

export function isPublicXPostUrl(value: string): boolean {
  if (!value || value.length > MAX_URL_LENGTH) return false;

  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      ALLOWED_HOSTS.has(url.hostname.toLowerCase()) &&
      !url.username &&
      !url.password &&
      !url.port &&
      X_STATUS_PATH.test(url.pathname);
  } catch {
    return false;
  }
}
