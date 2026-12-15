import { createHook } from "workflow";

export type ApprovalDecision = {
  approved: boolean;
  actorId: string;
  reason?: string;
  decidedAt: string;
};

export type ApprovalResult = {
  requestId: string;
  subject: string;
  status: "approved" | "rejected";
  actorId: string;
  reason: string | null;
  decidedAt: string;
};

/**
 * Durable approval gate.
 *
 * This workflow deliberately performs no external side effects. It suspends
 * until a trusted server-to-server caller submits a decision. Any downstream
 * business action must be implemented in a separate idempotent "use step"
 * after this gate and must independently enforce domain authorization.
 */
export async function approvalWorkflow(
  requestId: string,
  subject: string,
): Promise<ApprovalResult> {
  "use workflow";

  const decision = await createHook<ApprovalDecision>({
    token: `corleon:approval:${requestId}`,
  });

  return {
    requestId,
    subject,
    status: decision.approved ? "approved" : "rejected",
    actorId: decision.actorId,
    reason: decision.reason ?? null,
    decidedAt: decision.decidedAt,
  };
}
