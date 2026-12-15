export type ApprovalDecisionRecord = {
  requestId: string;
  approved: boolean;
  actorId: string;
  reason: string | null;
  decidedAt: Date;
};

export type ApprovalDecisionInput = Omit<ApprovalDecisionRecord, "decidedAt">;

export type ApprovalDecisionStore = {
  create(record: ApprovalDecisionRecord): Promise<ApprovalDecisionRecord | null>;
  find(requestId: string): Promise<ApprovalDecisionRecord | null>;
};

export type ApprovalDecisionClaim =
  | { status: "recorded" | "duplicate"; decision: ApprovalDecisionRecord }
  | { status: "conflict" };

/**
 * Claims one decision per request ID. The store must implement create as an
 * atomic insert guarded by a unique requestId constraint (or equivalent).
 * Replays with the exact same decision are safe and return the canonical row,
 * allowing a caller to retry delivery if the workflow resume was interrupted.
 */
export async function claimApprovalDecision(
  input: ApprovalDecisionInput,
  store: ApprovalDecisionStore,
): Promise<ApprovalDecisionClaim> {
  const candidate: ApprovalDecisionRecord = {
    ...input,
    decidedAt: new Date(),
  };

  const created = await store.create(candidate);
  if (created) return { status: "recorded", decision: created };

  const existing = await store.find(input.requestId);
  if (!existing) {
    throw new Error("Approval decision conflict could not be resolved");
  }

  const sameDecision =
    existing.approved === input.approved &&
    existing.actorId === input.actorId &&
    existing.reason === input.reason;

  return sameDecision
    ? { status: "duplicate", decision: existing }
    : { status: "conflict" };
}
