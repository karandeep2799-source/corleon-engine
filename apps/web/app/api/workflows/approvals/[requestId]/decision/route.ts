import { PrismaClient } from "@prisma/client";
import { HookConflictError, HookNotFoundError } from "workflow/errors";
import { resumeHook } from "workflow/api";
import {
  claimApprovalDecision,
  type ApprovalDecisionRecord,
} from "../../../../../../lib/workflows/approval-decisions";
import {
  isAuthorizedWorkflowRequest,
  isValidWorkflowRequestId,
  isWorkflowRuntimeEnabled,
  readLimitedJson,
} from "../../../../../../lib/workflows/auth";

export const runtime = "nodejs";

type DecisionBody = {
  approved: boolean;
  actorId: string;
  reason?: string;
};

type ApprovalDecisionRow = ApprovalDecisionRecord;

const globalForPrisma = globalThis as typeof globalThis & {
  corleonPrisma?: PrismaClient;
};
const prisma =
  globalForPrisma.corleonPrisma ??
  new PrismaClient({ log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"] });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.corleonPrisma = prisma;
}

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

  const parsed = await readLimitedJson(request);
  if (!parsed.ok) {
    return Response.json(
      { error: parsed.reason === "too_large" ? "Request body too large" : "Invalid JSON body" },
      { status: parsed.reason === "too_large" ? 413 : 400 },
    );
  }

  if (!parsed.value || typeof parsed.value !== "object" || Array.isArray(parsed.value)) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const input = parsed.value as Partial<DecisionBody>;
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

  const actorId = input.actorId.trim();
  const reason = input.reason?.trim() || null;

  try {
    // The unique primary key makes this claim atomic across concurrent server
    // instances. An identical retry reuses the original decision timestamp.
    const claim = await claimApprovalDecision(
      { requestId, approved: input.approved, actorId, reason },
      {
        create: async (record) => {
          const rows = await prisma.$queryRawUnsafe<ApprovalDecisionRow[]>(
            'INSERT INTO "WorkflowApprovalDecision" ("requestId", "approved", "actorId", "reason", "decidedAt", "createdAt") VALUES ($1::uuid, $2, $3, $4, $5, NOW()) ON CONFLICT ("requestId") DO NOTHING RETURNING "requestId", "approved", "actorId", "reason", "decidedAt"',
            record.requestId,
            record.approved,
            record.actorId,
            record.reason,
            record.decidedAt,
          );
          return rows[0] ?? null;
        },
        find: async (id) => {
          const rows = await prisma.$queryRawUnsafe<ApprovalDecisionRow[]>(
            'SELECT "requestId", "approved", "actorId", "reason", "decidedAt" FROM "WorkflowApprovalDecision" WHERE "requestId" = $1::uuid LIMIT 1',
            id,
          );
          return rows[0] ?? null;
        },
      },
    );

    if (claim.status === "conflict") {
      return Response.json({ error: "A different approval decision was already submitted" }, { status: 409 });
    }

    try {
      await resumeHook("corleon:approval:" + requestId, {
        approved: claim.decision.approved,
        actorId: claim.decision.actorId,
        reason: claim.decision.reason ?? undefined,
        decidedAt: claim.decision.decidedAt.toISOString(),
      });
    } catch (error) {
      if (HookNotFoundError.is(error)) {
        return Response.json({ error: "Approval request not found or expired" }, { status: 404 });
      }
      if (HookConflictError.is(error)) {
        return Response.json({ error: "Approval decision already submitted" }, { status: 409 });
      }
      throw error;
    }

    return Response.json(
      {
        requestId,
        status: claim.status === "duplicate" ? "decision_already_recorded" : "decision_recorded",
      },
      { status: 202, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Approval decision could not be persisted or delivered", error);
    return Response.json(
      { error: "Approval decision service temporarily unavailable; retry the same decision" },
      { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "5" } },
    );
  }
}
