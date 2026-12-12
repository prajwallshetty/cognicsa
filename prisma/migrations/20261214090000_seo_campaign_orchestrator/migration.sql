-- CreateEnum
CREATE TYPE "CampaignStatus" AS ENUM ('QUEUED', 'RUNNING', 'PAUSED', 'CANCELLED', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "CampaignTaskStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED', 'PAUSED');

-- CreateTable
CREATE TABLE "SeoCampaign" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "CampaignStatus" NOT NULL DEFAULT 'QUEUED',
    "currentStep" INTEGER NOT NULL DEFAULT 0,
    "totalSteps" INTEGER NOT NULL DEFAULT 12,
    "idempotencyKey" TEXT,
    "reusedFromId" TEXT,
    "startedBy" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "pausedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "providerSummary" JSONB,
    "pillarWeights" JSONB,
    "summary" JSONB,
    "reportId" TEXT,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeoCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeoCampaignTask" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "stepOrder" INTEGER NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "status" "CampaignTaskStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "startedAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),
    "error" TEXT,
    "output" JSONB,

    CONSTRAINT "SeoCampaignTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeoCampaignLog" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "taskKey" TEXT,
    "level" TEXT NOT NULL DEFAULT 'info',
    "message" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeoCampaignLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeoCampaignDraft" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "pillar" TEXT NOT NULL,
    "targetKeyword" TEXT,
    "searchIntent" TEXT,
    "targetUrl" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "articleId" TEXT,
    "proposalId" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "qualityScore" INTEGER,
    "qualityPassed" BOOLEAN,
    "duplicateCheck" JSONB,
    "auditResult" JSONB,
    "approvalStatus" TEXT NOT NULL DEFAULT 'IN_REVIEW',
    "publishedUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeoCampaignDraft_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SeoCampaign_idempotencyKey_key" ON "SeoCampaign"("idempotencyKey");

-- CreateIndex
CREATE INDEX "SeoCampaign_status_createdAt_idx" ON "SeoCampaign"("status", "createdAt");

-- CreateIndex
CREATE INDEX "SeoCampaign_createdAt_idx" ON "SeoCampaign"("createdAt");

-- CreateIndex
CREATE INDEX "SeoCampaignTask_campaignId_stepOrder_idx" ON "SeoCampaignTask"("campaignId", "stepOrder");

-- CreateIndex
CREATE UNIQUE INDEX "SeoCampaignTask_campaignId_key_key" ON "SeoCampaignTask"("campaignId", "key");

-- CreateIndex
CREATE INDEX "SeoCampaignLog_campaignId_createdAt_idx" ON "SeoCampaignLog"("campaignId", "createdAt");

-- CreateIndex
CREATE INDEX "SeoCampaignDraft_campaignId_pillar_idx" ON "SeoCampaignDraft"("campaignId", "pillar");

-- CreateIndex
CREATE INDEX "SeoCampaignDraft_articleId_idx" ON "SeoCampaignDraft"("articleId");

-- CreateIndex
CREATE INDEX "SeoCampaignDraft_proposalId_idx" ON "SeoCampaignDraft"("proposalId");

-- AddForeignKey
ALTER TABLE "SeoCampaignTask" ADD CONSTRAINT "SeoCampaignTask_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "SeoCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeoCampaignLog" ADD CONSTRAINT "SeoCampaignLog_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "SeoCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SeoCampaignDraft" ADD CONSTRAINT "SeoCampaignDraft_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "SeoCampaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
