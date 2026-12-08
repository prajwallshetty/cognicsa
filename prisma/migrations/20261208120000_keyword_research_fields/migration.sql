-- Additive only: existing keyword rows are kept unchanged.
ALTER TABLE "Keyword"
  ADD COLUMN "category" TEXT,
  ADD COLUMN "priority" TEXT,
  ADD COLUMN "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "location" TEXT,
  ADD COLUMN "source" TEXT,
  ADD COLUMN "cpc" DOUBLE PRECISION,
  ADD COLUMN "competition" INTEGER,
  ADD COLUMN "needsVerification" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "verificationNote" TEXT,
  ADD COLUMN "verifiedBy" TEXT,
  ADD COLUMN "verifiedAt" TIMESTAMP(3);
