CREATE TABLE "CloudWorkspace" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CloudWorkspace_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CloudWorkspace_slug_key" ON "CloudWorkspace"("slug");

CREATE TABLE "CloudProject" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'website',
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "description" TEXT,
  "domain" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CloudProject_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CloudProject_workspaceId_slug_key" ON "CloudProject"("workspaceId", "slug");
CREATE INDEX "CloudProject_workspaceId_status_idx" ON "CloudProject"("workspaceId", "status");
ALTER TABLE "CloudProject" ADD CONSTRAINT "CloudProject_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "CloudWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CloudProduct" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "description" TEXT,
  "pricePaise" BIGINT NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "inventory" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CloudProduct_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CloudProduct_workspaceId_slug_key" ON "CloudProduct"("workspaceId", "slug");
CREATE INDEX "CloudProduct_workspaceId_status_idx" ON "CloudProduct"("workspaceId", "status");
ALTER TABLE "CloudProduct" ADD CONSTRAINT "CloudProduct_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "CloudWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CloudAgent" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "provider" TEXT NOT NULL DEFAULT 'openai',
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CloudAgent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CloudAgent_workspaceId_status_idx" ON "CloudAgent"("workspaceId", "status");
ALTER TABLE "CloudAgent" ADD CONSTRAINT "CloudAgent_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "CloudWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CloudDeployment" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "projectId" TEXT,
  "provider" TEXT NOT NULL DEFAULT 'vercel',
  "environment" TEXT NOT NULL DEFAULT 'preview',
  "status" TEXT NOT NULL DEFAULT 'QUEUED',
  "url" TEXT,
  "externalId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CloudDeployment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CloudDeployment_workspaceId_createdAt_idx" ON "CloudDeployment"("workspaceId", "createdAt");
CREATE INDEX "CloudDeployment_projectId_status_idx" ON "CloudDeployment"("projectId", "status");
ALTER TABLE "CloudDeployment" ADD CONSTRAINT "CloudDeployment_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "CloudWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CloudDeployment" ADD CONSTRAINT "CloudDeployment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "CloudProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "CloudAuditLog" (
  "id" TEXT NOT NULL,
  "workspaceId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "resourceType" TEXT NOT NULL,
  "resourceId" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CloudAuditLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CloudAuditLog_workspaceId_createdAt_idx" ON "CloudAuditLog"("workspaceId", "createdAt");
CREATE INDEX "CloudAuditLog_resourceType_resourceId_idx" ON "CloudAuditLog"("resourceType", "resourceId");
ALTER TABLE "CloudAuditLog" ADD CONSTRAINT "CloudAuditLog_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "CloudWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;
