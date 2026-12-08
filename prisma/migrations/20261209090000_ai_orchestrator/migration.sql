-- Additive only: nothing is dropped, renamed or rewritten.
ALTER TABLE "AiUsage" ADD COLUMN "module" TEXT, ADD COLUMN "taskType" TEXT, ADD COLUMN "status" TEXT NOT NULL DEFAULT 'OK',
  ADD COLUMN "latencyMs" INTEGER, ADD COLUMN "error" TEXT, ADD COLUMN "httpStatus" INTEGER, ADD COLUMN "credits" DOUBLE PRECISION, ADD COLUMN "fallbackFrom" TEXT;
CREATE INDEX "AiUsage_provider_createdAt_idx" ON "AiUsage"("provider", "createdAt");

CREATE TABLE "AiCache" (
  "key" TEXT NOT NULL, "taskType" TEXT NOT NULL, "provider" TEXT NOT NULL, "model" TEXT NOT NULL, "response" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "expiresAt" TIMESTAMP(3) NOT NULL, "hits" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "AiCache_pkey" PRIMARY KEY ("key")
);
CREATE INDEX "AiCache_expiresAt_idx" ON "AiCache"("expiresAt");

CREATE TABLE "ProviderState" (
  "provider" TEXT NOT NULL, "blockedUntil" TIMESTAMP(3), "blockReason" TEXT, "lastStatus" TEXT, "lastError" TEXT, "lastErrorAt" TIMESTAMP(3),
  "lastSuccessAt" TIMESTAMP(3), "consecutiveFailures" INTEGER NOT NULL DEFAULT 0, "limits" JSONB, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ProviderState_pkey" PRIMARY KEY ("provider")
);

-- "source" and "priority" may already exist as text from 20261208120000_keyword_research_fields.
ALTER TABLE "Keyword" ADD COLUMN IF NOT EXISTS "source" TEXT, ADD COLUMN "researchedAt" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "priority" INTEGER, ADD COLUMN "role" TEXT,
  ADD COLUMN "duplicateOfId" TEXT, ADD COLUMN "archivedAt" TIMESTAMP(3), ADD COLUMN "archiveReason" TEXT, ADD COLUMN "landingPage" TEXT, ADD COLUMN "blogTopic" TEXT;
-- Convert HIGH/MEDIUM/LOW to the 1-5 scale, and the old primary flag to "role".
ALTER TABLE "Keyword" ALTER COLUMN "priority" TYPE INTEGER
  USING (CASE "priority"::text WHEN 'HIGH' THEN 1 WHEN 'MEDIUM' THEN 3 WHEN 'LOW' THEN 4 ELSE "priority"::text::INTEGER END);
UPDATE "Keyword" SET "role" = CASE WHEN "isPrimary" THEN 'PRIMARY' ELSE 'SECONDARY' END WHERE "category" IS NOT NULL;
ALTER TABLE "Keyword" DROP COLUMN "isPrimary";
ALTER TABLE "ContentPlan" ADD COLUMN "priority" INTEGER, ADD COLUMN "source" TEXT, ADD COLUMN "brief" JSONB, ADD COLUMN "briefAt" TIMESTAMP(3);
ALTER TABLE "Job" ADD COLUMN "priority" INTEGER NOT NULL DEFAULT 5;
