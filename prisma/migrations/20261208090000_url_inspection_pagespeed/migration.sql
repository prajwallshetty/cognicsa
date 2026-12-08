-- CreateTable
CREATE TABLE "UrlInspection" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "siteUrl" TEXT NOT NULL,
    "verdict" TEXT,
    "coverageState" TEXT,
    "indexingState" TEXT,
    "robotsTxtState" TEXT,
    "pageFetchState" TEXT,
    "googleCanonical" TEXT,
    "userCanonical" TEXT,
    "lastCrawlTime" TIMESTAMP(3),
    "crawledAs" TEXT,
    "mobileVerdict" TEXT,
    "richResults" JSONB,
    "inspectedBy" TEXT,
    "inspectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UrlInspection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PageSpeedRun" (
    "id" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "strategy" TEXT NOT NULL,
    "fetchedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "score" INTEGER,
    "lab" JSONB,
    "field" JSONB,
    "fieldScope" TEXT,
    "error" TEXT,

    CONSTRAINT "PageSpeedRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "UrlInspection_url_inspectedAt_idx" ON "UrlInspection"("url", "inspectedAt");

-- CreateIndex
CREATE INDEX "PageSpeedRun_url_strategy_fetchedAt_idx" ON "PageSpeedRun"("url", "strategy", "fetchedAt");

