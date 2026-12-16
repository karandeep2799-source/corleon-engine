import { afterEach, describe, expect, it, vi } from "vitest";
import {
  deletePullRequestArtifact,
  getPullRequestArtifact,
  GitHubArtifactError,
  listPullRequestArtifacts,
  validateArtifactQuery,
  validateArtifactWrite,
  writePullRequestArtifact,
} from "./pull-request-artifacts";

describe("validateArtifactQuery", () => {
  it("validates repository, pull number and pagination", () => {
    expect(validateArtifactQuery({ owner: "octocat", repo: "hello-world", pullNumber: "12" }))
      .toMatchObject({ owner: "octocat", repo: "hello-world", pullNumber: 12, page: 1, perPage: 30 });
    expect(() => validateArtifactQuery({ owner: "../x", repo: "repo", pullNumber: "1" })).toThrow(GitHubArtifactError);
    expect(() => validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "0" })).toThrow(/positive integer/);
    expect(() => validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "1", perPage: "101" })).toThrow(/perPage/);
    expect(() => validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "1", commitOid: "abc" })).toThrow(/commit_oid/);
  });
  it("validates artifact identifiers", () => {
    expect(() => validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "1", identifier: "../bad" })).toThrow(/identifier/);
    expect(validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "1", identifier: "build report_2" }).identifier).toBe("build report_2");
  });
});

describe("validateArtifactWrite", () => {
  it("accepts generic and embedded HTML artifacts", () => {
    expect(validateArtifactWrite({ body: "# Report", type: "generic" }, "PUT").type).toBe("generic");
    expect(validateArtifactWrite({ body: "<h1>Report</h1>", type: "embedded_html" }, "PUT").type).toBe("embedded_html");
  });
  it("accepts commit-only PATCH updates and preserves the commit SHA", () => {
    const commitOid = "a".repeat(40);
    expect(validateArtifactWrite({ commit_oid: commitOid }, "PATCH")).toEqual({ commit_oid: commitOid });
    expect(() => validateArtifactWrite({}, "PATCH")).toThrow(/body or commit_oid/);
    expect(() => validateArtifactWrite({ commit_oid: "abc" }, "PATCH")).toThrow(/commit_oid/);
  });
  it("rejects oversized, empty and invalid payloads and immutable type patches", () => {
    expect(() => validateArtifactWrite({ body: "" }, "PUT")).toThrow(/body/);
    expect(() => validateArtifactWrite({ body: "x".repeat(100_001) }, "PUT")).toThrow(/body/);
    expect(() => validateArtifactWrite({ body: "ok", type: "unknown" }, "PUT")).toThrow(/type/);
    expect(() => validateArtifactWrite({ type: "generic", body: "ok" }, "PATCH")).toThrow(/immutable/);
    expect(() => validateArtifactWrite({ body: 42 }, "PATCH")).toThrow(/body/);
  });
});

describe("GitHub pull request artifact API", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

  it("lists artifacts using the requested API version and commit filter", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const query = validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "9", commitOid: "all" });
    await listPullRequestArtifacts(query);
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toContain("/pulls/9/artifacts");
    expect(String(url)).toContain("commit_oid=all");
    expect(new Headers(init.headers).get("X-GitHub-Api-Version")).toBe("2026-03-10");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer test-secret");
  });

  it("retrieves artifacts by numeric identifier only", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ artifact: {}, versions: [] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const query = validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "9", identifier: "42" });
    await getPullRequestArtifact(query);
    await expect(getPullRequestArtifact({ ...query, identifier: "report" })).rejects.toMatchObject({ status: 400 });
  });

  it("sends commit-only PATCH updates without dropping the request body", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 1 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const query = validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "9", identifier: "ci-report" });
    const commitOid = "b".repeat(40);
    const body = validateArtifactWrite({ commit_oid: commitOid }, "PATCH");
    await writePullRequestArtifact(query, "PATCH", body);
    const [, init] = fetchMock.mock.calls[0] as [string | URL, RequestInit];
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(String(init.body))).toEqual({ commit_oid: commitOid });
  });

  it("writes, updates and deletes only through the expected methods", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 1 }), { status: 201 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ id: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    const query = validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "9", identifier: "ci-report" });
    await writePullRequestArtifact(query, "PUT", validateArtifactWrite({ body: "# CI", type: "generic" }, "PUT"));
    await writePullRequestArtifact(query, "PATCH", validateArtifactWrite({ body: "# Updated" }, "PATCH"));
    await deletePullRequestArtifact(query);
    expect(fetchMock.mock.calls.map(call => (call[1] as RequestInit).method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  it("fails closed when the server token is absent", async () => {
    vi.stubEnv("GITHUB_TOKEN", "");
    const query = validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "9" });
    await expect(listPullRequestArtifacts(query)).rejects.toMatchObject({ status: 503 });
  });

  it("maps GitHub write conflicts and throttling to actionable statuses", async () => {
    vi.stubEnv("GITHUB_TOKEN", "test-secret");
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Conflict" }), { status: 409 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: "Throttled" }), { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);
    const query = validateArtifactQuery({ owner: "octocat", repo: "repo", pullNumber: "9", identifier: "ci-report" });
    const body = validateArtifactWrite({ body: "ok" }, "PATCH");
    await expect(writePullRequestArtifact(query, "PATCH", body)).rejects.toMatchObject({ status: 409 });
    await expect(writePullRequestArtifact(query, "PATCH", body)).rejects.toMatchObject({ status: 429 });
  });
});
