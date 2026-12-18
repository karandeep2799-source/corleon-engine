import { describe, expect, it } from "vitest";
import { readBoundedJson, RequestBodyError } from "./read-bounded-json";

describe("readBoundedJson", () => {
  it("parses JSON within the configured byte limit", async () => {
    const request = new Request("http://localhost/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: "small" }),
    });
    await expect(readBoundedJson(request, 100)).resolves.toEqual({ value: "small" });
  });

  it("rejects oversized streamed bodies", async () => {
    const request = new Request("http://localhost/test", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: "this body is larger than the limit" }),
    });
    await expect(readBoundedJson(request, 10)).rejects.toMatchObject({ status: 413 });
  });

  it("rejects malformed JSON", async () => {
    const request = new Request("http://localhost/test", {
      method: "POST",
      body: "{broken",
    });
    await expect(readBoundedJson(request, 100)).rejects.toBeInstanceOf(RequestBodyError);
  });
});
