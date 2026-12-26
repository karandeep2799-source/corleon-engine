CREATE TABLE "RemoteDevice" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "platform" TEXT,
  "tokenHash" TEXT NOT NULL,
  "lastSeenAt" TIMESTAMP(3),
  "revokedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RemoteDevice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RemoteDevice_tokenHash_key" ON "RemoteDevice"("tokenHash");
CREATE INDEX "RemoteDevice_revokedAt_lastSeenAt_idx" ON "RemoteDevice"("revokedAt", "lastSeenAt");

CREATE TABLE "RemotePairing" (
  "id" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "consumedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RemotePairing_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "RemotePairing_codeHash_key" ON "RemotePairing"("codeHash");
CREATE INDEX "RemotePairing_expiresAt_consumedAt_idx" ON "RemotePairing"("expiresAt", "consumedAt");

CREATE TABLE "RemoteAuditEvent" (
  "id" TEXT NOT NULL,
  "deviceId" TEXT,
  "action" TEXT NOT NULL,
  "outcome" TEXT NOT NULL,
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RemoteAuditEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RemoteAuditEvent_deviceId_createdAt_idx" ON "RemoteAuditEvent"("deviceId", "createdAt");
CREATE INDEX "RemoteAuditEvent_createdAt_idx" ON "RemoteAuditEvent"("createdAt");
