const GITHUB_API_BASE_URL = "https://api.github.com";
export const GITHUB_ARTIFACTS_API_VERSION = "2026-03-10";
const MAX_BODY_LENGTH = 100_000;

export type PullRequestArtifactType = "generic" | "embedded_html";
export type ArtifactQuery = {
  owner: string; repo: string; pullNumber: number; identifier?: string;
  page: number; perPage: number; commitOid?: string;
};
export type ArtifactWrite = {
  body?: string; type?: PullRequestArtifactType; commit_oid?: string;
};

export class GitHubArtifactError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "GitHubArtifactError";
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function validDateOrSha(value: string): boolean {
  return /^[a-f0-9]{40}$/i.test(value);
}
function mapStatus(status: number): number {
  if (status === 401 || status === 403) return 502;
  if (status === 404) return 404;
  if (status === 409) return 409;
  if (status === 422) return 400;
  if (status === 429) return 429;
  if (status === 503) return 503;
  return status >= 500 ? 502 : status;
}

export function validateArtifactQuery(input: {
  owner: string | null; repo: string | null; pullNumber: string | null;
  identifier?: string | null; page?: string | null; perPage?: string | null; commitOid?: string | null;
}): ArtifactQuery {
  const owner = input.owner?.trim() ?? "";
  const repo = input.repo?.trim() ?? "";
  const pullNumberRaw = input.pullNumber?.trim() ?? "";
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/.test(owner) ||
      !/^[A-Za-z0-9_.-]{1,100}$/.test(repo) || repo === "." || repo === "..") {
    throw new GitHubArtifactError("A valid GitHub owner and repository are required.", 400);
  }
  if (!/^\d+$/.test(pullNumberRaw) || !Number.isSafeInteger(Number(pullNumberRaw)) || Number(pullNumberRaw) < 1) {
    throw new GitHubArtifactError("pullNumber must be a positive integer.", 400);
  }
  const pageRaw = input.page ?? "1";
  const perPageRaw = input.perPage ?? "30";
  if (!/^\d+$/.test(pageRaw) || !/^\d+$/.test(perPageRaw)) {
    throw new GitHubArtifactError("page and perPage must be positive integers.", 400);
  }
  const page = Number(pageRaw);
  const perPage = Number(perPageRaw);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10_000 ||
      !Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100) {
    throw new GitHubArtifactError("page must be 1–10000 and perPage must be 1–100.", 400);
  }
  const identifier = input.identifier?.trim() || undefined;
  if (identifier && (identifier.length > 231 ||
      !/^[\p{L}\p{N}][\p{L}\p{N}\p{M} ._-]*[\p{L}\p{N}\p{M}]$|^[\p{L}\p{N}]$/u.test(identifier))) {
    throw new GitHubArtifactError("Invalid artifact identifier.", 400);
  }
  const commitOid = input.commitOid?.trim() || undefined;
  if (commitOid && commitOid !== "current" && commitOid !== "all" && !validDateOrSha(commitOid)) {
    throw new GitHubArtifactError("commit_oid must be current, all, or a full 40-character commit SHA.", 400);
  }
  return { owner, repo, pullNumber: Number(pullNumberRaw), identifier, page, perPage, commitOid };
}

export function validateArtifactWrite(value: unknown, method: "PUT" | "PATCH"): ArtifactWrite {
  if (!record(value)) throw new GitHubArtifactError("A JSON request body is required.", 400);
  if (method === "PUT" && (typeof value.body !== "string" || value.body.length === 0)) {
    throw new GitHubArtifactError("PUT requires a non-empty body.", 400);
  }
  if (value.body !== undefined && (typeof value.body !== "string" || value.body.length > MAX_BODY_LENGTH)) {
    throw new GitHubArtifactError(`body must be a string up to ${MAX_BODY_LENGTH} characters.`, 400);
  }
  const type = value.type;
  if (type !== undefined && type !== "generic" && type !== "embedded_html") {
    throw new GitHubArtifactError("type must be generic or embedded_html.", 400);
  }
  if (method === "PATCH" && value.body === undefined && value.commit_oid === undefined) {
    throw new GitHubArtifactError("PATCH requires body or commit_oid.", 400);
  }
  if (value.commit_oid !== undefined &&
      (typeof value.commit_oid !== "string" || !validDateOrSha(value.commit_oid))) {
    throw new GitHubArtifactError("commit_oid must be a full 40-character commit SHA.", 400);
  }
  if (method === "PATCH" && type !== undefined) {
    throw new GitHubArtifactError("Artifact type is immutable and cannot be changed.", 400);
  }
  return {
    ...(typeof value.body === "string" ? { body: value.body } : {}),
    ...(type ? { type } : {}),
    ...(typeof value.commit_oid === "string" ? { commit_oid: value.commit_oid } : {}),
  } as ArtifactWrite;
}

function githubToken(): string {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubArtifactError("GitHub integration is not configured.", 503);
  return token;
}

async function requestGitHub(path: string, method: string, body?: ArtifactWrite): Promise<unknown> {
  let response: Response;
  try {
    response = await fetch(new URL(path, GITHUB_API_BASE_URL), {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${githubToken()}`,
        "X-GitHub-Api-Version": GITHUB_ARTIFACTS_API_VERSION,
        "User-Agent": "Corleon-Engine-GitHub-Intelligence",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    if (error instanceof GitHubArtifactError) throw error;
    throw new GitHubArtifactError("GitHub is temporarily unreachable. Retry shortly.", 502);
  }
  if (response.status === 204) return null;
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = record(payload) && typeof payload.message === "string" ? payload.message : "GitHub returned an upstream error.";
    throw new GitHubArtifactError(
      response.status === 401 || response.status === 403
        ? "GitHub rejected the token or repository permissions."
        : message,
      mapStatus(response.status),
    );
  }
  return payload;
}

function artifactPath(query: ArtifactQuery): string {
  const base = `/repos/${encodeURIComponent(query.owner)}/${encodeURIComponent(query.repo)}/pulls/${query.pullNumber}/artifacts`;
  return query.identifier ? `${base}/${encodeURIComponent(query.identifier)}` : base;
}

export async function listPullRequestArtifacts(query: ArtifactQuery): Promise<unknown> {
  const url = new URL(artifactPath(query), GITHUB_API_BASE_URL);
  url.searchParams.set("page", String(query.page));
  url.searchParams.set("per_page", String(query.perPage));
  if (query.commitOid) url.searchParams.set("commit_oid", query.commitOid);
  return requestGitHub(url.pathname + url.search, "GET");
}

export async function getPullRequestArtifact(query: ArtifactQuery): Promise<unknown> {
  if (!query.identifier || !/^\d+$/.test(query.identifier)) {
    throw new GitHubArtifactError("Artifacts can only be retrieved by numeric artifact number.", 400);
  }
  const url = new URL(artifactPath(query), GITHUB_API_BASE_URL);
  url.searchParams.set("page", String(query.page));
  url.searchParams.set("per_page", String(query.perPage));
  return requestGitHub(url.pathname + url.search, "GET");
}

export async function writePullRequestArtifact(
  query: ArtifactQuery, method: "PUT" | "PATCH", body: ArtifactWrite,
): Promise<unknown> {
  if (!query.identifier) throw new GitHubArtifactError("An artifact identifier is required.", 400);
  if (method === "PUT" && /^\d+$/.test(query.identifier)) {
    throw new GitHubArtifactError("PUT creates or replaces artifacts by name, not numeric identifier.", 400);
  }
  return requestGitHub(artifactPath(query), method, body);
}

export async function deletePullRequestArtifact(query: ArtifactQuery): Promise<void> {
  if (!query.identifier) throw new GitHubArtifactError("An artifact identifier is required.", 400);
  await requestGitHub(artifactPath(query), "DELETE");
}
