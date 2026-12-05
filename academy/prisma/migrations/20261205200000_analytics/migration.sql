-- AlterTable
ALTER TABLE "Ga4Daily" ADD COLUMN "views" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "newUsers" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "engagedSessions" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Ga4Page" ADD COLUMN "views" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "users" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "engagedSessions" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "engagementSec" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Lead" ADD COLUMN "utmSource" TEXT, ADD COLUMN "utmMedium" TEXT, ADD COLUMN "utmCampaign" TEXT, ADD COLUMN "contactHash" TEXT;
CREATE INDEX "Lead_contactHash_idx" ON "Lead"("contactHash");

-- CreateTable
CREATE TABLE "Ga4Dim" (
    "date" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "sessions" INTEGER NOT NULL DEFAULT 0,
    "users" INTEGER NOT NULL DEFAULT 0,
    "views" INTEGER NOT NULL DEFAULT 0,
    "engagedSessions" INTEGER NOT NULL DEFAULT 0,
    "keyEvents" INTEGER NOT NULL DEFAULT 0,
    "events" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "Ga4Dim_pkey" PRIMARY KEY ("date","kind","key")
);
CREATE INDEX "Ga4Dim_kind_date_idx" ON "Ga4Dim"("kind", "date");

CREATE TABLE "GscDim" (
    "date" DATE NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "clicks" INTEGER NOT NULL,
    "impressions" INTEGER NOT NULL,
    "position" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "GscDim_pkey" PRIMARY KEY ("date","kind","key")
);
CREATE INDEX "GscDim_kind_date_idx" ON "GscDim"("kind", "date");
