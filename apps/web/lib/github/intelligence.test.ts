import { afterEach, describe, expect, it, vi } from "vitest";
import { GitHubApiError } from "./commits";
import { assertAllowedGitHubRepository } from "./repository-access";
import {
  listCommitCheckRuns,
  listPullRequests,
  normalizeCheckRun,
  normalizePullRequest,
  validateCheckRunQuery,
  validateRepositoryQuery,
} from "./intelligence";

describe("GitHub repository access policy", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("allows only explicitly configured repositories, case-insensitively", () => {
    vi.stubEnv("GITHUB_ALLOWED_REPOSITORIES", "karandeep2799-source/corleon-engine,octocat/Hello-World");
    expect(() => assertAllowedGitHubRepository("Octocat", "hello-world")).not.toThrow();
    try {
      assertAllowedGitHubRepository("octocat", "another-repo");
      throw new Error("Expected repository access to be denied.");
    } catch (error) {
      expect(error).toBeInstanceOf(GitHubApiError);
      expect((error as GitHubApiError).status).toBe(403);
    }
  });

  it("fails closed when the allowlist is missing or malformed", () => {
    vi.stubEnv("GITHUB_ALLOWED_REPOSITORIES", "");
    try {
      assertAllowedGitHubRepository("octocat", "repo");
      throw new Error("Expected missing allowlist to fail closed.");
    } catch (error) {
      expect(error).toBeInstanceOf(GitHubApiError);
      expect((error as GitHubApiError).status).toBe(503);
    }

    vi.stubEnv("GITHUB_ALLOWED_REPOSITORIES", "octocat/*");
    try {
      assertAllowedGitHubRepository("octocat", "repo");
      throw new Error("Expected malformed allowlist to fail closed.");
    } catch (error) {
      expect(error).toBeInstanceOf(GitHubApiError);
      expect((error as GitHubApiError).status).toBe(503);
    }
  });
});

describe("GitHub engineering intelligence validation", () => {
  it("validates repository filters and defaults to open pull requests", () => {
    expect(validateRepositoryQuery({ owner: "octocat", repo: "Hello-World" })).toMatchObject({
      owner: "octocat",
      repo: "Hello-World",
      state: "open",
      perPage: 30,
    });
    const maximumLengthOwner = "a".repeat(39);
    expect(validateRepositoryQuery({ owner: maximumLengthOwner, repo: "repo" }).owner).toBe(maximumLengthOwner);
    expect(() => validateRepositoryQuery({ owner: "a".repeat(40), repo: "repo" })).toThrow(GitHubApiError);
  });

  it("rejects invalid state, pagination, path-like owner, and non-SHA refs", () => {
    expect(() => validateRepositoryQuery({ owner: "../octo", repo: "repo" })).toThrow(GitHubApiError);
    expect(() => validateRepositoryQuery({ owner: "octocat", repo: "repo", state: "pending" })).toThrow(/state/);
    expect(() => validateRepositoryQuery({ owner: "octocat", repo: "repo", perPage: "101" })).toThrow(/per_page/);
    expect(() => validateCheckRunQuery({ owner: "octocat", repo: "repo", ref: "main" })).toThrow(/commit SHA/);
  });
});

describe("GitHub response normalization", () => {
  it("normalizes pull request metadata and labels", () => {
    expect(normalizePullRequest({
      number: 42,
      title: "Add feature",
      state: "open",
      draft: true,
      html_url: "https://github.com/octocat/repo/pull/42",
      user: { login: "octocat" },
      head: { ref: "feature", sha: "abcdef1234567" },
      base: { ref: "main" },
      labels: [{ name: "enhancement" }, { name: "good first issue" }],
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-02T00:00:00Z",
      merged_at: null,
    })).toMatchObject({
      number: 42,
      author: "octocat",
      headSha: "abcdef1234567",
      labels: ["enhancement", "good first issue"],
      draft: true,
    });
  });

  it("normalizes check run conclusion and timing", () => {
    expect(normalizeCheckRun({
      id: 7,
      name: "CI",
      status: "completed",
      conclusion: "success",
      html_url: "https://github.com/octocat/repo/actions/runs/7",
      details_url: null,
      head_sha: "abcdef1234567",
      started_at: "2026-01-01T00:00:00Z",
      completed_at: "2026-01-01T00:01:00Z",
    })).toMatchObject({ id: 7, name: "CI", status: "completed", conclusion: "success" });
  });

  it("rejects malformed upstream objects", () => {
    expect(() => normalizePullRequest({})).toThrow(GitHubApiError);
    expect(() => normalizeCheckRun({ id: 1 })).toThrow(GitHubApiError);
  });
});

describe("GitHub read-only intelligence retrieval", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("returns PRs with stable knowledge-pipeline event envelopes", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify([{
      number: 42,
      title: "Add feature",
      state: "open",
      draft: false,
      html_url: "https://github.com/octocat/repo/pull/42",
      user: { login: "octocat" },
      head: { ref: "feature", sha: "abcdef1234567" },
      base: { ref: "main" },
      labels: [],
      created_at: "2026-01-01T00:00:00Z",
      updated_at: "2026-01-02T00:00:00Z",
      merged_at: null,
    }]), { status: 200 })));

    const data = await listPullRequests(validateRepositoryQuery({ owner: "octocat", repo: "repo" }));
    expect(data.pullRequests).toHaveLength(1);
    expect(data.events[0]).toMatchObject({
      source: "github",
      eventType: "pull_request",
      externalId: "42",
      repository: "octocat/repo",
    });
    expect(JSON.stringify(data)).not.toContain("test-secret");
  });

  it("returns check runs and maps conclusion into a knowledge event", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      total_count: 1,
      check_runs: [{
        id: 7,
        name: "CI",
        status: "completed",
        conclusion: "success",
        html_url: "https://github.com/octocat/repo/actions/runs/7",
        details_url: null,
        head_sha: "abcdef1234567",
        started_at: "2026-01-01T00:00:00Z",
        completed_at: "2026-01-01T00:01:00Z",
      }],
    }), { status: 200 })));

    const data = await listCommitCheckRuns(validateCheckRunQuery({
      owner: "octocat",
      repo: "repo",
      ref: "abcdef1234567",
    }));
    expect(data.totalCount).toBe(1);
    expect(data.events[0]).toMatchObject({
      eventType: "check_run",
      status: "success",
      externalId: "7",
    });
  });

  it("fails closed when the GitHub token is unavailable", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    await expect(listPullRequests(validateRepositoryQuery({ owner: "octocat", repo: "repo" })))
      .rejects.toMatchObject({ status: 503 });
  });
});
