-- URL Inspection: keep what Google reports about how it discovered a URL (additive; existing rows keep NULL).
ALTER TABLE "UrlInspection" ADD COLUMN "sitemaps" JSONB, ADD COLUMN "referringUrls" JSONB;
