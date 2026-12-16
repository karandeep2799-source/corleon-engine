CREATE TYPE "BusinessLeadStatus" AS ENUM ('NEW', 'CONTACTED', 'QUALIFIED', 'PROPOSAL', 'WON', 'LOST');
CREATE TYPE "BusinessTransactionKind" AS ENUM ('INCOME', 'EXPENSE');
CREATE TYPE "BusinessTaskStatus" AS ENUM ('TODO', 'IN_PROGRESS', 'DONE');
CREATE TYPE "BusinessApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "BusinessInvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PAID', 'VOID');
CREATE TYPE "BusinessWorkflowStatus" AS ENUM ('DRAFT', 'ACTIVE', 'PAUSED');

CREATE TABLE "BusinessLead" (
"id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "name" TEXT NOT NULL, "company" TEXT, "email" TEXT, "phone" TEXT,
"source" TEXT, "notes" TEXT, "status" "BusinessLeadStatus" NOT NULL DEFAULT 'NEW',
"estimatedValuePaise" BIGINT NOT NULL DEFAULT 0, "currency" TEXT NOT NULL DEFAULT 'INR',
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
CONSTRAINT "BusinessLead_pkey" PRIMARY KEY ("id"));
CREATE INDEX "BusinessLead_organizationId_status_updatedAt_idx" ON "BusinessLead"("organizationId", "status", "updatedAt");
CREATE INDEX "BusinessLead_organizationId_email_idx" ON "BusinessLead"("organizationId", "email");
ALTER TABLE "BusinessLead" ADD CONSTRAINT "BusinessLead_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BusinessTransaction" (
"id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "kind" "BusinessTransactionKind" NOT NULL, "description" TEXT NOT NULL,
"category" TEXT NOT NULL, "party" TEXT, "reference" TEXT, "amountPaise" BIGINT NOT NULL, "currency" TEXT NOT NULL DEFAULT 'INR',
"happenedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "BusinessTransaction_pkey" PRIMARY KEY ("id"));
CREATE INDEX "BusinessTransaction_organizationId_kind_happenedAt_idx" ON "BusinessTransaction"("organizationId", "kind", "happenedAt");
CREATE INDEX "BusinessTransaction_organizationId_happenedAt_idx" ON "BusinessTransaction"("organizationId", "happenedAt");
ALTER TABLE "BusinessTransaction" ADD CONSTRAINT "BusinessTransaction_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BusinessTask" (
"id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "title" TEXT NOT NULL, "description" TEXT,
"status" "BusinessTaskStatus" NOT NULL DEFAULT 'TODO', "dueAt" TIMESTAMP(3), "completedAt" TIMESTAMP(3),
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
CONSTRAINT "BusinessTask_pkey" PRIMARY KEY ("id"));
CREATE INDEX "BusinessTask_organizationId_status_dueAt_idx" ON "BusinessTask"("organizationId", "status", "dueAt");
ALTER TABLE "BusinessTask" ADD CONSTRAINT "BusinessTask_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BusinessApproval" (
"id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "title" TEXT NOT NULL, "detail" TEXT, "risk" TEXT,
"status" "BusinessApprovalStatus" NOT NULL DEFAULT 'PENDING', "requestedBy" TEXT NOT NULL DEFAULT 'OWNER',
"reviewedBy" TEXT, "decisionNotes" TEXT, "reviewedAt" TIMESTAMP(3),
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
CONSTRAINT "BusinessApproval_pkey" PRIMARY KEY ("id"));
CREATE INDEX "BusinessApproval_organizationId_status_createdAt_idx" ON "BusinessApproval"("organizationId", "status", "createdAt");
ALTER TABLE "BusinessApproval" ADD CONSTRAINT "BusinessApproval_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BusinessInvoice" (
"id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "invoiceNumber" TEXT NOT NULL, "customerName" TEXT NOT NULL,
"customerEmail" TEXT, "description" TEXT NOT NULL, "subtotalPaise" BIGINT NOT NULL, "taxRateBps" INTEGER NOT NULL DEFAULT 1800,
"taxPaise" BIGINT NOT NULL, "totalPaise" BIGINT NOT NULL, "currency" TEXT NOT NULL DEFAULT 'INR',
"status" "BusinessInvoiceStatus" NOT NULL DEFAULT 'DRAFT', "issuedAt" TIMESTAMP(3), "dueAt" TIMESTAMP(3),
"paidAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
CONSTRAINT "BusinessInvoice_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "BusinessInvoice_organizationId_invoiceNumber_key" ON "BusinessInvoice"("organizationId", "invoiceNumber");
CREATE INDEX "BusinessInvoice_organizationId_status_createdAt_idx" ON "BusinessInvoice"("organizationId", "status", "createdAt");
ALTER TABLE "BusinessInvoice" ADD CONSTRAINT "BusinessInvoice_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "BusinessWorkflow" (
"id" TEXT NOT NULL, "organizationId" TEXT NOT NULL, "name" TEXT NOT NULL, "description" TEXT,
"triggerType" TEXT NOT NULL, "actionType" TEXT NOT NULL, "status" "BusinessWorkflowStatus" NOT NULL DEFAULT 'DRAFT',
"createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
CONSTRAINT "BusinessWorkflow_pkey" PRIMARY KEY ("id"));
CREATE INDEX "BusinessWorkflow_organizationId_status_updatedAt_idx" ON "BusinessWorkflow"("organizationId", "status", "updatedAt");
ALTER TABLE "BusinessWorkflow" ADD CONSTRAINT "BusinessWorkflow_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
