import { HookConflictError } from "workflow/errors";
import { start } from "workflow/api";
import { approvalWorkflow } from "../../../../workflows/approval";
import {
  isAuthorizedWorkflowRequest,
  isValidWorkflowRequestId,
  isWorkflowRuntimeEnabled,
  readLimitedJson,
} from "../../../../lib/workflows/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isWorkflowRuntimeEnabled()) {
    return Response.json({ error: "Workflow runtime is disabled" }, { status: 503 });
  }

  if (!isAuthorizedWorkflowRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = await readLimitedJson(request);
  if (!parsed.ok) {
    return Response.json(
      { error: parsed.reason === "too_large" ? "Request body too large" : "Invalid JSON body" },
      { status: parsed.reason === "too_large" ? 413 : 400 },
    );
  }

  if (!parsed.value || typeof parsed.value !== "object") {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const input = parsed.value as Record<string, unknown>;
  if (
    !isValidWorkflowRequestId(input.requestId) ||
    typeof input.subject !== "string" ||
    input.subject.trim().length < 1 ||
    input.subject.trim().length > 160
  ) {
    return Response.json(
      { error: "requestId must be a UUID and subject must be 1–160 characters" },
      { status: 400 },
    );
  }

  try {
    const run = await start(
      approvalWorkflow,
      [input.requestId, input.subject.trim()],
      {
        hook: {
          token: `corleon:approval:${input.requestId}`,
          minRetention: "7 days",
        },
      },
    );

    return Response.json(
      { requestId: input.requestId, runId: run.runId, status: "started" },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (HookConflictError.is(error)) {
      return Response.json(
        {
          requestId: input.requestId,
          runId: error.conflictingRunId,
          status: "already_exists",
        },
        { status: 202, headers: { "Cache-Control": "no-store" } },
      );
    }

    throw error;
  }
}
