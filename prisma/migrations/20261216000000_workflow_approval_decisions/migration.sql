CREATE TABLE "WorkflowApprovalDecision" (
  "requestId" UUID NOT NULL,
  "approved" BOOLEAN NOT NULL,
  "actorId" TEXT NOT NULL,
  "reason" TEXT,
  "decidedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkflowApprovalDecision_pkey" PRIMARY KEY ("requestId")
);
