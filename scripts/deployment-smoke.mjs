import process from "node:process";

const rawUrl = process.env.DEPLOYMENT_URL;
const commit = process.env.DEPLOYMENT_SHA;
const environment = process.env.DEPLOYMENT_ENVIRONMENT;
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

if (!rawUrl || !commit || !environment) {
  throw new Error("Missing Vercel deployment URL, commit SHA, or environment.");
}

if (!/^[a-f0-9]{40}$/i.test(commit)) {
  throw new Error("The deployment commit SHA is not a full 40-character Git SHA.");
}

const url = new URL(rawUrl);
const allowedHost =
  url.protocol === "https:" &&
  (url.hostname === "corleon-engine.vercel.app" ||
    url.hostname.endsWith(".vercel.app"));

if (!allowedHost || url.username || url.password || url.port) {
  throw new Error("Refusing to request an untrusted deployment URL.");
}

url.pathname = "/";
url.search = "";
url.hash = "";

const headers = { "user-agent": "corleon-deployment-smoke/1.0" };
if (bypassSecret) {
  headers["x-vercel-protection-bypass"] = bypassSecret;
  headers["x-vercel-set-bypass-cookie"] = "true";
}

const controller = new AbortController();
const timeout = setTimeout(() => controller.abort(), 20_000);

try {
  const response = await fetch(url, {
    method: "GET",
    redirect: "manual",
    signal: controller.signal,
    headers,
  });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Homepage returned HTTP ${response.status}.`);
  }

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("text/html")) {
    throw new Error(`Expected HTML, received "${contentType || "no content-type"}".`);
  }

  const body = await response.text();
  if (body.length < 128) {
    throw new Error("Homepage response was unexpectedly small.");
  }

  console.log(
    JSON.stringify({
      ok: true,
      environment,
      commit,
      url: url.origin,
      status: response.status,
      contentType,
      bytes: Buffer.byteLength(body),
    }),
  );
} finally {
  clearTimeout(timeout);
}
