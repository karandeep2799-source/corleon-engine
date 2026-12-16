import { GITHUB_API_VERSION, GitHubApiError } from "./commits";

const API_BASE = "https://api.github.com";

type JsonRecord = Record<string, unknown>;

export type GitHubPullRequest = {
  number: number;
  title: string;
  state: "open" | "closed";
  draft: boolean;
  url: string;
  author: string | null;
  headRef: string;
  headSha: string;
  baseRef: string;
  createdAt: string | null;
  updatedAt: string | null;
  mergedAt: string | null;
  labels: string[];
};

export type GitHubCheckRun = {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  url: string;
  detailsUrl: string | null;
  headSha: string;
  startedAt: string | null;
  completedAt: string | null;
};

export type GitHubKnowledgeEvent = {
  id: string;
  source: "github";
  eventType: "pull_request" | "check_run";
  repository: string;
  occurredAt: string | null;
  title: string;
  status: string;
  url: string;
  externalId: string;
  summary: string;
};

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) ? value : null;
}

function requiredString(value: unknown, field: string): string {
  const result = asString(value);
  if (!result) throw new GitHubApiError(`GitHub returned an invalid ${field}.`, 502);
  return result;
}

export function validateRepositoryQuery(input: {
  owner: string | null;
  repo: string | null;
  state?: string | null;
  perPage?: string | null;
}): { owner: string; repo: string; state: "open" | "closed" | "all"; perPage: number } {
  const owner = input.owner?.trim() ?? "";
  const repo = input.repo?.trim() ?? "";
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/.test(owner) ||
      !/^[A-Za-z0-9_.-]{1,100}$/.test(repo) || repo === "." || repo === "..") {
    throw new GitHubApiError("A valid GitHub owner and repository are required.", 400);
  }
  const state = input.state?.trim() || "open";
  if (state !== "open" && state !== "closed" && state !== "all") {
    throw new GitHubApiError("state must be open, closed, or all.", 400);
  }
  const perPageRaw = input.perPage ?? "30";
  if (!/^\\d+$/.test(perPageRaw)) throw new GitHubApiError("per_page must be an integer.", 400);
  const perPage = Number(perPageRaw);
  if (!Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100) {
    throw new GitHubApiError("per_page must be between 1 and 100.", 400);
  }
  return { owner, repo, state, perPage };
}

export function validateCheckRunQuery(input: {
  owner: string | null;
  repo: string | null;
  ref: string | null;
}): { owner: string; repo: string; ref: string } {
  const { owner, repo } = validateRepositoryQuery({ owner: input.owner, repo: input.repo });
  const ref = input.ref?.trim() ?? "";
  if (!/^[a-f0-9]{7,40}$/i.test(ref)) {
    throw new GitHubApiError("ref must be a commit SHA (7–40 hexadecimal characters).", 400);
  }
  return { owner, repo, ref };
}

export function normalizePullRequest(value: unknown): GitHubPullRequest {
  if (!isRecord(value) || !isRecord(value.head) || !isRecord(value.base)) {
    throw new GitHubApiError("GitHub returned an invalid pull request.", 502);
  }
  const number = asNumber(value.number);
  if (!number) throw new GitHubApiError("GitHub returned an invalid pull request number.", 502);
  const user = isRecord(value.user) ? value.user : {};
  const head = value.head;
  const base = value.base;
  const labels = Array.isArray(value.labels)
    ? value.labels.flatMap((label) => isRecord(label) && typeof label.name === "string" ? [label.name] : [])
    : [];
  const state = value.state === "closed" ? "closed" : value.state === "open" ? "open" : null;
  if (!state) throw new GitHubApiError("GitHub returned an invalid pull request state.", 502);
  return {
    number,
    title: requiredString(value.title, "pull request title"),
    state,
    draft: value.draft === true,
    url: asString(value.html_url) ?? "",
    author: asString(user.login),
    headRef: requiredString(head.ref, "pull request head ref"),
    headSha: requiredString(head.sha, "pull request head SHA"),
    baseRef: requiredString(base.ref, "pull request base ref"),
    createdAt: asString(value.created_at),
    updatedAt: asString(value.updated_at),
    mergedAt: asString(value.merged_at),
    labels,
  };
}

export function normalizeCheckRun(value: unknown): GitHubCheckRun {
  if (!isRecord(value)) throw new GitHubApiError("GitHub returned an invalid check run.", 502);
  const id = asNumber(value.id);
  if (!id) throw new GitHubApiError("GitHub returned an invalid check-run ID.", 502);
  return {
    id,
    name: requiredString(value.name, "check-run name"),
    status: requiredString(value.status, "check-run status"),
    conclusion: asString(value.conclusion),
    url: asString(value.html_url) ?? "",
    detailsUrl: asString(value.details_url),
    headSha: requiredString(value.head_sha, "check-run commit SHA"),
    startedAt: asString(value.started_at),
    completedAt: asString(value.completed_at),
  };
}

async function githubGet<T>(path: string): Promise<T> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubApiError("GitHub integration is not configured.", 503);
  let response: Response;
  try {
    response = await fetch(new URL(path, API_BASE), {
      method: "GET",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": GITHUB_API_VERSION,
        "User-Agent": "Corleon-Engine-GitHub-Intelligence",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new GitHubApiError("GitHub is temporarily unreachable. Retry shortly.", 502);
  }
  if (response.status === 401 || response.status === 403) {
    if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
      throw new GitHubApiError("GitHub API rate limit reached. Retry after the reset time.", 429);
    }
    throw new GitHubApiError("GitHub rejected the token or repository permissions.", 502);
  }
  if (response.status === 404) throw new GitHubApiError("Repository, commit, or resource was not found, or access is unavailable.", 404);
  if (response.status === 429) throw new GitHubApiError("GitHub API rate limit reached. Retry later.", 429);
  if (!response.ok) throw new GitHubApiError("GitHub returned an upstream error.", 502);
  const payload: unknown = await response.json().catch(() => null);
  if (!payload) throw new GitHubApiError("GitHub returned an invalid response.", 502);
  return payload as T;
}

export async function listPullRequests(query: ReturnType<typeof validateRepositoryQuery>) {
  const url = new URL(`/repos/${encodeURIComponent(query.owner)}/${encodeURIComponent(query.repo)}/pulls`, API_BASE);
  url.searchParams.set("state", query.state);
  url.searchParams.set("per_page", String(query.perPage));
  url.searchParams.set("sort", "updated");
  url.searchParams.set("direction", "desc");
  const payload = await githubGet<unknown>(url.pathname + url.search);
  if (!Array.isArray(payload)) throw new GitHubApiError("GitHub returned an invalid pull request list.", 502);
  const pullRequests = payload.map(normalizePullRequest);
  const repository = `${query.owner}/${query.repo}`;
  return {
    repository,
    pullRequests,
    events: pullRequests.map((pr): GitHubKnowledgeEvent => ({
      id: `github:pull_request:${repository}:${pr.number}:${pr.updatedAt ?? "unknown"}`,
      source: "github",
      eventType: "pull_request",
      repository,
      occurredAt: pr.updatedAt,
      title: pr.title,
      status: pr.mergedAt ? "merged" : pr.state,
      url: pr.url,
      externalId: String(pr.number),
      summary: `PR #${pr.number} ${pr.title} (${pr.headRef} → ${pr.baseRef}); state: ${pr.mergedAt ? "merged" : pr.state}; draft: ${pr.draft}.`,
    })),
    retrievedAt: new Date().toISOString(),
  };
}

export async function listCommitCheckRuns(query: ReturnType<typeof validateCheckRunQuery>) {
  const path = `/repos/${encodeURIComponent(query.owner)}/${encodeURIComponent(query.repo)}/commits/${encodeURIComponent(query.ref)}/check-runs?per_page=100`;
  const payload = await githubGet<unknown>(path);
  if (!isRecord(payload) || !Array.isArray(payload.check_runs)) {
    throw new GitHubApiError("GitHub returned an invalid check-run response.", 502);
  }
  const checkRuns = payload.check_runs.map(normalizeCheckRun);
  const repository = `${query.owner}/${query.repo}`;
  return {
    repository,
    ref: query.ref,
    totalCount: asNumber(payload.total_count) ?? checkRuns.length,
    checkRuns,
    events: checkRuns.map((check): GitHubKnowledgeEvent => ({
      id: `github:check_run:${repository}:${check.id}`,
      source: "github",
      eventType: "check_run",
      repository,
      occurredAt: check.completedAt ?? check.startedAt,
      title: check.name,
      status: check.conclusion ?? check.status,
      url: check.url,
      externalId: String(check.id),
      summary: `Check ${check.name} for ${query.ref.slice(0, 12)}: ${check.conclusion ?? check.status}.`,
    })),
    retrievedAt: new Date().toISOString(),
  };
}
