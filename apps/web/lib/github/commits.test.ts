import { afterEach, describe, expect, it, vi } from "vitest";
import {
  GitHubApiError,
  listRepositoryCommits,
  validateCommitQuery,
} from "./commits";

describe("validateCommitQuery", () => {
  it("normalizes valid repository inputs and defaults pagination", () => {
    expect(validateCommitQuery({ owner: "octocat", repo: "Hello-World" })).toMatchObject({
      owner: "octocat", repo: "Hello-World", page: 1, perPage: 30,
    });
  });

  it("rejects invalid owner, pagination, dates and path traversal", () => {
    expect(() => validateCommitQuery({ owner: "../x", repo: "repo" })).toThrow(GitHubApiError);
    expect(() => validateCommitQuery({ owner: "octocat", repo: "repo", perPage: "101" })).toThrow(/perPage/);
    expect(() => validateCommitQuery({ owner: "octocat", repo: "repo", since: "yesterday" })).toThrow(/ISO-8601/);
    expect(() => validateCommitQuery({ owner: "octocat", repo: "repo", path: "../secret" })).toThrow(/path/);
  });

  it("rejects inverted date ranges and malformed SHAs", () => {
    expect(() => validateCommitQuery({
      owner: "octocat", repo: "repo",
      since: "2026-02-01T00:00:00Z", until: "2026-01-01T00:00:00Z",
    })).toThrow(/since/);
    expect(() => validateCommitQuery({ owner: "octocat", repo: "repo", sha: "not-a-sha" })).toThrow(/SHA/);
  });
});

describe("listRepositoryCommits", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("normalizes commit metadata and pagination without exposing credentials", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      sha: "abcdef1234567890",
      html_url: "https://github.com/octocat/repo/commit/abcdef1234567890",
      commit: {
        message: "Initial commit",
        author: { name: "Octocat", email: "octo@example.com", date: "2026-01-01T00:00:00Z" },
        committer: { name: "Octocat", email: "octo@example.com", date: "2026-01-01T00:00:00Z" },
        verification: { verified: true, reason: "valid" },
        comment_count: 0,
      },
      author: { login: "octocat" },
      committer: { login: "octocat" },
    }]), {
      status: 200,
      headers: { link: '<https://api.github.com/repos/octocat/repo/commits?page=2>; rel="next"' },
    }));
    vi.stubGlobal("fetch", fetchMock);

    const data = await listRepositoryCommits(validateCommitQuery({ owner: "octocat", repo: "repo" }));
    expect(data.commits[0]).toMatchObject({ sha: "abcdef1234567890", verified: true, verificationReason: "valid" });
    expect(data.nextPage).toBe(2);
    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(new Headers(requestInit.headers).get("Authorization")).toBe("Bearer test-secret");
    expect(JSON.stringify(data)).not.toContain("test-secret");
  });

  it("fails closed when the token is missing", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    await expect(listRepositoryCommits(validateCommitQuery({ owner: "octocat", repo: "repo" })))
      .rejects.toMatchObject({ status: 503 });
  });
});
