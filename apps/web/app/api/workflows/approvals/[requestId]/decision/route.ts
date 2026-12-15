import { HookConflictError, HookNotFoundError } from "workflow/errors";
import { resumeHook } from "workflow/api";
import {
  isAuthorizedWorkflowRequest,
  isValidWorkflowRequestId,
  isWorkflowRuntimeEnabled,
} from "../../../../../../lib/workflows/auth";

export const runtime = "nodejs";

type DecisionBody = {
  approved: boolean;
  actorId: string;
  reason?: string;
};

export async function POST(
  request: Request,
  context: { params: Promise<{ requestId: string }> },
) {
  if (!isWorkflowRuntimeEnabled()) {
    return Response.json({ error: "Workflow runtime is disabled" }, { status: 503 });
  }

  if (!isAuthorizedWorkflowRequest(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { requestId } = await context.params;
  if (!isValidWorkflowRequestId(requestId)) {
    return Response.json({ error: "Invalid requestId" }, { status: 400 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 8_192) {
    return Response.json({ error: "Request body too large" }, { status: 413 });
  }

  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const input = body as Partial<DecisionBody>;
  if (
    typeof input.approved !== "boolean" ||
    typeof input.actorId !== "string" ||
    input.actorId.trim().length < 1 ||
    input.actorId.trim().length > 120 ||
    (input.reason !== undefined &&
      (typeof input.reason !== "string" || input.reason.length > 1_000))
  ) {
    return Response.json({ error: "Invalid approval decision" }, { status: 400 });
  }

  try {
    await resumeHook(`corleon:approval:${requestId}`, {
      approved: input.approved,
      actorId: input.actorId.trim(),
      reason: input.reason?.trim() || undefined,
      decidedAt: new Date().toISOString(),
    });

    return Response.json(
      { requestId, status: "decision_recorded" },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (HookNotFoundError.is(error)) {
      return Response.json({ error: "Approval request not found or expired" }, { status: 404 });
    }
    if (HookConflictError.is(error)) {
      return Response.json({ error: "Approval decision already submitted" }, { status: 409 });
    }
    throw error;
  }
}
