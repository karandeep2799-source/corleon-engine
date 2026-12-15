import { afterEach, describe, expect, it } from "vitest";
import {
  isAuthorizedWorkflowRequest,
  isValidWorkflowRequestId,
  isWorkflowRuntimeEnabled,
  readLimitedJson,
} from "./auth";

const originalEnabled = process.env.WORKFLOW_RUNTIME_ENABLED;
const originalToken = process.env.WORKFLOW_API_TOKEN;

afterEach(() => {
  if (originalEnabled === undefined) delete process.env.WORKFLOW_RUNTIME_ENABLED;
  else process.env.WORKFLOW_RUNTIME_ENABLED = originalEnabled;

  if (originalToken === undefined) delete process.env.WORKFLOW_API_TOKEN;
  else process.env.WORKFLOW_API_TOKEN = originalToken;
});

describe("Workflow runtime configuration", () => {
  it("is disabled unless explicitly enabled", () => {
    delete process.env.WORKFLOW_RUNTIME_ENABLED;
    expect(isWorkflowRuntimeEnabled()).toBe(false);
    process.env.WORKFLOW_RUNTIME_ENABLED = "true";
    expect(isWorkflowRuntimeEnabled()).toBe(true);
  });

  it("accepts UUID request identifiers only", () => {
    expect(isValidWorkflowRequestId("3f5b1c1a-8d8d-4d11-9a5e-9e3b4a4c0b11")).toBe(true);
    expect(isValidWorkflowRequestId("not-a-uuid")).toBe(false);
    expect(isValidWorkflowRequestId(null)).toBe(false);
  });

  it("fails closed when the service token is absent or too short", () => {
    delete process.env.WORKFLOW_API_TOKEN;
    expect(isAuthorizedWorkflowRequest(new Request("https://local.test/api", {
      headers: { Authorization: "Bearer short" },
    }))).toBe(false);
  });

  it("rejects missing, malformed, and incorrect bearer tokens", () => {
    process.env.WORKFLOW_API_TOKEN = "a".repeat(40);
    expect(isAuthorizedWorkflowRequest(new Request("https://local.test/api"))).toBe(false);
    expect(isAuthorizedWorkflowRequest(new Request("https://local.test/api", {
      headers: { Authorization: "Basic " + "a".repeat(40) },
    }))).toBe(false);
    expect(isAuthorizedWorkflowRequest(new Request("https://local.test/api", {
      headers: { Authorization: "Bearer " + "b".repeat(40) },
    }))).toBe(false);
  });

  it("accepts the configured bearer token", () => {
    const token = "a".repeat(40);
    process.env.WORKFLOW_API_TOKEN = token;
    expect(isAuthorizedWorkflowRequest(new Request("https://local.test/api", {
      headers: { Authorization: `Bearer ${token}` },
    }))).toBe(true);
  });
});

describe("Workflow request body parsing", () => {
  it("parses valid JSON", async () => {
    const result = await readLimitedJson(new Request("https://local.test/api", {
      method: "POST",
      body: JSON.stringify({ subject: "Review source" }),
    }));
    expect(result).toEqual({ ok: true, value: { subject: "Review source" } });
  });

  it("rejects malformed JSON", async () => {
    const result = await readLimitedJson(new Request("https://local.test/api", {
      method: "POST",
      body: "{",
    }));
    expect(result).toEqual({ ok: false, reason: "invalid_json" });
  });

  it("enforces the byte limit even without a content-length header", async () => {
    const result = await readLimitedJson(new Request("https://local.test/api", {
      method: "POST",
      body: JSON.stringify({ value: "x".repeat(9_000) }),
    }));
    expect(result).toEqual({ ok: false, reason: "too_large" });
  });
});
