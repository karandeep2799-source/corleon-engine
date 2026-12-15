import { timingSafeEqual } from "node:crypto";

const REQUEST_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isWorkflowRuntimeEnabled(): boolean {
  return process.env.WORKFLOW_RUNTIME_ENABLED === "true";
}

export function isValidWorkflowRequestId(value: unknown): value is string {
  return typeof value === "string" && REQUEST_ID_PATTERN.test(value);
}

export function isAuthorizedWorkflowRequest(request: Request): boolean {
  const expectedToken = process.env.WORKFLOW_API_TOKEN;
  const authorization = request.headers.get("authorization");

  if (!expectedToken || expectedToken.length < 32 || !authorization) {
    return false;
  }

  const match = /^Bearer ([^\s]+)$/.exec(authorization);
  if (!match) return false;

  const expected = Buffer.from(expectedToken, "utf8");
  const supplied = Buffer.from(match[1], "utf8");

  if (expected.length !== supplied.length) return false;
  return timingSafeEqual(expected, supplied);
}
