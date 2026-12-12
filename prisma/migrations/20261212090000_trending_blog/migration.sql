-- Trending blog engine (additive only: one new table, new nullable/defaulted columns on Article).
ALTER TABLE "Article" ADD COLUMN "imageUrl" TEXT;
ALTER TABLE "Article" ADD COLUMN "imageCredit" TEXT;
ALTER TABLE "Article" ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "Article" ADD COLUMN "scheduledFor" TIMESTAMP(3);
ALTER TABLE "Article" ADD COLUMN "approvedHash" TEXT;

CREATE TABLE "BlogTopic" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "canonKey" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "discoverySource" TEXT NOT NULL,
    "sourceName" TEXT,
    "sourceUrl" TEXT,
    "sourcePublishedAt" TIMESTAMP(3),
    "discoveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "signals" JSONB NOT NULL DEFAULT '[]',
    "trend" TEXT NOT NULL DEFAULT 'evergreen',
    "score" INTEGER NOT NULL DEFAULT 0,
    "scoreBreakdown" JSONB,
    "audience" TEXT,
    "intent" TEXT,
    "primaryKeyword" TEXT,
    "secondaryKeywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" TEXT NOT NULL DEFAULT 'DISCOVERED',
    "duplicateOf" TEXT,
    "sensitiveReason" TEXT,
    "research" JSONB,
    "researchedAt" TIMESTAMP(3),
    "articleId" TEXT,
    "note" TEXT,
    "lastError" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "BlogTopic_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "BlogTopic_articleId_key" ON "BlogTopic"("articleId");
CREATE INDEX "BlogTopic_status_score_idx" ON "BlogTopic"("status", "score");
CREATE INDEX "BlogTopic_canonKey_idx" ON "BlogTopic"("canonKey");
CREATE INDEX "BlogTopic_discoveredAt_idx" ON "BlogTopic"("discoveredAt");
