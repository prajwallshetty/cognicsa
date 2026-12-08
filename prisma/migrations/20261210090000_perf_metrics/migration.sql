-- Hourly aggregated admin performance metrics (additive; no existing table is touched).
CREATE TABLE "PerfMetric" (
    "id" TEXT NOT NULL,
    "bucket" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "totalMs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "maxMs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "slow" INTEGER NOT NULL DEFAULT 0,
    "errors" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "PerfMetric_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PerfMetric_bucket_kind_name_key" ON "PerfMetric"("bucket", "kind", "name");
CREATE INDEX "PerfMetric_kind_bucket_idx" ON "PerfMetric"("kind", "bucket");
