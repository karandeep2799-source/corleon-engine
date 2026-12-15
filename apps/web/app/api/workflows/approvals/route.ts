import { HookConflictError } from "workflow/errors";
import { start } from "workflow/api";
import { approvalWorkflow } from "../../../../workflows/approval";
import {
  isAuthorizedWorkflowRequest,
  isValidWorkflowRequestId,
  isWorkflowRuntimeEnabled,
} from "../../../../lib/workflows/auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isWorkflowRuntimeEnabled()) {
    return Response.json({ error: "Workflow runtime is disabled" }, { status: 503 });
  }

  if (!isAuthorizedWorkflowRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 8_192) {
    return Response.json({ error: "Request body too large" }, { status: 413 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const input = body as Record<string, unknown>;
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
