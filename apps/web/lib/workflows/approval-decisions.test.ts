import { describe, expect, it, vi } from "vitest";
import {
  claimApprovalDecision,
  type ApprovalDecisionRecord,
  type ApprovalDecisionStore,
} from "./approval-decisions";

function makeRecord(overrides: Partial<ApprovalDecisionRecord> = {}): ApprovalDecisionRecord {
  return {
    requestId: "3f5b1c1a-8d8d-4d11-9a5e-9e3b4a4c0b11",
    approved: true,
    actorId: "operator-1",
    reason: "Reviewed",
    decidedAt: new Date("2026-12-16T00:00:00.000Z"),
    ...overrides,
  };
}

describe("claimApprovalDecision", () => {
  it("records the first decision", async () => {
    const record = makeRecord();
    const store: ApprovalDecisionStore = {
      create: vi.fn().mockResolvedValue(record),
      find: vi.fn(),
    };

    const result = await claimApprovalDecision(
      { requestId: record.requestId, approved: true, actorId: "operator-1", reason: "Reviewed" },
      store,
    );

    expect(result).toEqual({ status: "recorded", decision: record });
    expect(store.find).not.toHaveBeenCalled();
  });

  it("treats an exact retry as idempotent and reuses the canonical timestamp", async () => {
    const record = makeRecord();
    const store: ApprovalDecisionStore = {
      create: vi.fn().mockResolvedValue(null),
      find: vi.fn().mockResolvedValue(record),
    };

    const result = await claimApprovalDecision(
      { requestId: record.requestId, approved: true, actorId: "operator-1", reason: "Reviewed" },
      store,
    );

    expect(result).toEqual({ status: "duplicate", decision: record });
  });

  it("rejects a different decision for an already claimed request", async () => {
    const record = makeRecord();
    const store: ApprovalDecisionStore = {
      create: vi.fn().mockResolvedValue(null),
      find: vi.fn().mockResolvedValue(record),
    };

    const result = await claimApprovalDecision(
      { requestId: record.requestId, approved: false, actorId: "operator-2", reason: null },
      store,
    );

    expect(result).toEqual({ status: "conflict" });
  });

  it("fails closed if an insert conflicts but the existing row cannot be read", async () => {
    const store: ApprovalDecisionStore = {
      create: vi.fn().mockResolvedValue(null),
      find: vi.fn().mockResolvedValue(null),
    };

    await expect(
      claimApprovalDecision(
        { requestId: makeRecord().requestId, approved: true, actorId: "operator-1", reason: null },
        store,
      ),
    ).rejects.toThrow("Approval decision conflict could not be resolved");
  });
});
