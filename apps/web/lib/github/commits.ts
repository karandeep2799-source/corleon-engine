const GITHUB_API_BASE_URL = "https://api.github.com";
export const GITHUB_API_VERSION = "2026-03-10";

export type GitHubCommitSummary = {
  sha: string;
  message: string;
  htmlUrl: string;
  author: { name: string | null; email: string | null; date: string | null; login: string | null };
  committer: { name: string | null; email: string | null; date: string | null; login: string | null };
  verified: boolean | null;
  verificationReason: string | null;
  commentCount: number;
};

export type GitHubCommitPage = {
  repository: string;
  commits: GitHubCommitSummary[];
  page: number;
  perPage: number;
  nextPage: number | null;
  retrievedAt: string;
};

export class GitHubApiError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "GitHubApiError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function normalizeCommit(value: unknown): GitHubCommitSummary {
  if (!isRecord(value) || typeof value.sha !== "string" || !isRecord(value.commit)) {
    throw new GitHubApiError("GitHub returned an invalid commit record.", 502);
  }
  const commit = value.commit;
  const author = isRecord(commit.author) ? commit.author : {};
  const committer = isRecord(commit.committer) ? commit.committer : {};
  const verification = isRecord(commit.verification) ? commit.verification : {};
  const authorUser = isRecord(value.author) ? value.author : {};
  const committerUser = isRecord(value.committer) ? value.committer : {};
  const message = nullableString(commit.message);
  if (!message) throw new GitHubApiError("GitHub returned a commit without a message.", 502);

  return {
    sha: value.sha,
    message,
    htmlUrl: nullableString(value.html_url) ?? "",
    author: {
      name: nullableString(author.name),
      email: nullableString(author.email),
      date: nullableString(author.date),
      login: nullableString(authorUser.login),
    },
    committer: {
      name: nullableString(committer.name),
      email: nullableString(committer.email),
      date: nullableString(committer.date),
      login: nullableString(committerUser.login),
    },
    verified: typeof verification.verified === "boolean" ? verification.verified : null,
    verificationReason: nullableString(verification.reason),
    commentCount: typeof commit.comment_count === "number" ? commit.comment_count : 0,
  };
}

export function validateCommitQuery(input: {
  owner: string | null;
  repo: string | null;
  sha?: string | null;
  path?: string | null;
  author?: string | null;
  since?: string | null;
  until?: string | null;
  page?: string | null;
  perPage?: string | null;
}): {
  owner: string;
  repo: string;
  sha?: string;
  path?: string;
  author?: string;
  since?: string;
  until?: string;
  page: number;
  perPage: number;
} {
  const owner = input.owner?.trim() ?? "";
  const repo = input.repo?.trim() ?? "";
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37})$/.test(owner) || !/^[A-Za-z0-9_.-]{1,100}$/.test(repo) || repo === "." || repo === "..") {
    throw new GitHubApiError("A valid GitHub owner and repository are required.", 400);
  }
  const pageRaw = input.page ?? "1";
  const perPageRaw = input.perPage ?? "30";
  if (!/^\d+$/.test(pageRaw) || !/^\d+$/.test(perPageRaw)) {
    throw new GitHubApiError("Page and perPage must be positive integers.", 400);
  }
  const page = Number(pageRaw);
  const perPage = Number(perPageRaw);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10_000 || !Number.isSafeInteger(perPage) || perPage < 1 || perPage > 100) {
    throw new GitHubApiError("Page must be 1–10000 and perPage must be 1–100.", 400);
  }
  const since = input.since?.trim() || undefined;
  const until = input.until?.trim() || undefined;
  for (const [name, value] of [["since", since], ["until", until]] as const) {
    if (value && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value) || Number.isNaN(Date.parse(value)))) {
      throw new GitHubApiError(`${name} must be an ISO-8601 UTC timestamp.`, 400);
    }
  }
  if (since && until && Date.parse(since) > Date.parse(until)) {
    throw new GitHubApiError("since must be earlier than or equal to until.", 400);
  }
  const sha = input.sha?.trim() || undefined;
  if (sha && !/^[a-f0-9]{7,40}$/i.test(sha)) throw new GitHubApiError("Invalid commit SHA.", 400);
  const path = input.path?.trim() || undefined;
  if (path && (path.length > 500 || path.startsWith("/") || path.split("/").includes(".."))) {
    throw new GitHubApiError("Invalid repository file path.", 400);
  }
  const author = input.author?.trim() || undefined;
  if (author && (author.length > 100 || /[\r\n]/.test(author))) throw new GitHubApiError("Invalid author filter.", 400);
  return { owner, repo, sha, path, author, since, until, page, perPage };
}

function getNextPage(linkHeader: string | null): number | null {
  if (!linkHeader) return null;
  for (const entry of linkHeader.split(",")) {
    const match = entry.match(/<([^>]+)>;\s*rel="([^"]+)"/);
    if (!match || match[2] !== "next") continue;
    try {
      const url = new URL(match[1]);
      const page = Number(url.searchParams.get("page"));
      return Number.isSafeInteger(page) && page > 0 ? page : null;
    } catch {
      return null;
    }
  }
  return null;
}

export async function listRepositoryCommits(query: ReturnType<typeof validateCommitQuery>): Promise<GitHubCommitPage> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new GitHubApiError("GitHub integration is not configured.", 503);

  const url = new URL(`/repos/${encodeURIComponent(query.owner)}/${encodeURIComponent(query.repo)}/commits`, GITHUB_API_BASE_URL);
  url.searchParams.set("page", String(query.page));
  url.searchParams.set("per_page", String(query.perPage));
  if (query.sha) url.searchParams.set("sha", query.sha);
  if (query.path) url.searchParams.set("path", query.path);
  if (query.author) url.searchParams.set("author", query.author);
  if (query.since) url.searchParams.set("since", query.since);
  if (query.until) url.searchParams.set("until", query.until);

  let response: Response;
  try {
    response = await fetch(url, {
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
    const remaining = response.headers.get("x-ratelimit-remaining");
    if (response.status === 403 && remaining === "0") {
      throw new GitHubApiError("GitHub API rate limit reached. Retry after the reset time.", 429);
    }
    throw new GitHubApiError("GitHub rejected the token or repository permissions.", 502);
  }
  if (response.status === 404) throw new GitHubApiError("Repository or commit history was not found, or access is unavailable.", 404);
  if (response.status === 422) throw new GitHubApiError("GitHub rejected the commit query parameters.", 400);
  if (response.status === 429) throw new GitHubApiError("GitHub API rate limit reached. Retry later.", 429);
  if (!response.ok) throw new GitHubApiError("GitHub returned an upstream error.", 502);

  const payload: unknown = await response.json().catch(() => null);
  if (!Array.isArray(payload)) throw new GitHubApiError("GitHub returned an invalid commits response.", 502);
  return {
    repository: `${query.owner}/${query.repo}`,
    commits: payload.map(normalizeCommit),
    page: query.page,
    perPage: query.perPage,
    nextPage: getNextPage(response.headers.get("link")),
    retrievedAt: new Date().toISOString(),
  };
}
