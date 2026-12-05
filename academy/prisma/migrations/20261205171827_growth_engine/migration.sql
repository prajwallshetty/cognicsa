-- CreateEnum
CREATE TYPE "ActionStatus" AS ENUM ('PROPOSED', 'PREPARED', 'APPROVED', 'REJECTED', 'POSTPONED', 'EXECUTED', 'MEASURED', 'FAILED');

-- AlterTable
ALTER TABLE "Keyword" ADD COLUMN     "score" DOUBLE PRECISION,
ADD COLUMN     "scoreDetail" JSONB,
ADD COLUMN     "scoredAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SeoAction" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "path" TEXT,
    "reason" TEXT NOT NULL,
    "evidence" JSONB NOT NULL,
    "basis" TEXT NOT NULL DEFAULT 'measured',
    "priority" INTEGER NOT NULL DEFAULT 0,
    "impact" JSONB,
    "confidence" TEXT NOT NULL DEFAULT 'LOW',
    "confidenceWhy" TEXT,
    "difficulty" TEXT NOT NULL DEFAULT 'MEDIUM',
    "risk" TEXT NOT NULL DEFAULT 'MEDIUM',
    "solution" TEXT NOT NULL,
    "payload" JSONB,
    "validation" JSONB,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "status" "ActionStatus" NOT NULL DEFAULT 'PROPOSED',
    "postponedUntil" TIMESTAMP(3),
    "successMetric" JSONB NOT NULL,
    "baseline" JSONB,
    "outcome" JSONB,
    "dedupeKey" TEXT NOT NULL,
    "origin" TEXT NOT NULL DEFAULT 'brain',
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "executedAt" TIMESTAMP(3),
    "measureAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SeoAction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SeoPlan" (
    "date" DATE NOT NULL,
    "summary" JSONB NOT NULL,
    "narrative" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SeoPlan_pkey" PRIMARY KEY ("date")
);

-- CreateTable
CREATE TABLE "Experiment" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "original" TEXT NOT NULL,
    "variant" TEXT NOT NULL,
    "hypothesis" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "autoApplied" BOOLEAN NOT NULL DEFAULT false,
    "startedAt" TIMESTAMP(3),
    "evalDays" INTEGER NOT NULL DEFAULT 28,
    "endedAt" TIMESTAMP(3),
    "baseline" JSONB,
    "results" JSONB,
    "actionId" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Experiment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OverrideRevision" (
    "id" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "by" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OverrideRevision_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Competitor" (
    "id" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "label" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastCrawlAt" TIMESTAMP(3),
    "lastError" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Competitor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompetitorPage" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,
    "headings" JSONB,
    "section" TEXT,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompetitorPage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ArticleReview" (
    "slug" TEXT NOT NULL,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "score" INTEGER NOT NULL,
    "findings" JSONB NOT NULL,

    CONSTRAINT "ArticleReview_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "Lead" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "course" TEXT,
    "page" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'unknown',
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Ga4Page" (
    "date" DATE NOT NULL,
    "page" TEXT NOT NULL,
    "sessions" INTEGER NOT NULL,
    "organicSessions" INTEGER NOT NULL,
    "keyEvents" INTEGER NOT NULL,

    CONSTRAINT "Ga4Page_pkey" PRIMARY KEY ("date","page")
);

-- CreateIndex
CREATE UNIQUE INDEX "SeoAction_dedupeKey_key" ON "SeoAction"("dedupeKey");

-- CreateIndex
CREATE INDEX "SeoAction_status_priority_idx" ON "SeoAction"("status", "priority");

-- CreateIndex
CREATE INDEX "SeoAction_kind_idx" ON "SeoAction"("kind");

-- CreateIndex
CREATE INDEX "OverrideRevision_path_idx" ON "OverrideRevision"("path");

-- CreateIndex
CREATE UNIQUE INDEX "Competitor_domain_key" ON "Competitor"("domain");

-- CreateIndex
CREATE UNIQUE INDEX "CompetitorPage_competitorId_url_key" ON "CompetitorPage"("competitorId", "url");

-- CreateIndex
CREATE UNIQUE INDEX "Lead_ref_key" ON "Lead"("ref");

-- CreateIndex
CREATE INDEX "Lead_createdAt_idx" ON "Lead"("createdAt");

-- AddForeignKey
ALTER TABLE "CompetitorPage" ADD CONSTRAINT "CompetitorPage_competitorId_fkey" FOREIGN KEY ("competitorId") REFERENCES "Competitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
