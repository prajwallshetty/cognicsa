-- The Academy blog moved from /learn to /blog when the Academy was merged into the root application.
-- This migration only rewrites the PATH prefix on rows that reference an Academy page by path, so overrides,
-- proposals, actions and experiments keep applying to the same article. It does not delete or reset anything,
-- and it never rewrites historical Search Console / GA4 rows (those are keyed by the URL that really existed).
-- Idempotent: rows already under /blog are untouched, and a row is skipped if its target path already exists.

UPDATE "PageOverride" o SET "path" = '/blog' || substr(o."path", 7)
 WHERE o."path" LIKE '/learn/%' AND NOT EXISTS (SELECT 1 FROM "PageOverride" x WHERE x."path" = '/blog' || substr(o."path", 7));

UPDATE "OverrideRevision" SET "path" = '/blog' || substr("path", 7) WHERE "path" LIKE '/learn/%';
UPDATE "SeoProposal" SET "path" = '/blog' || substr("path", 7) WHERE "path" LIKE '/learn/%';
UPDATE "SeoAction" SET "path" = '/blog' || substr("path", 7) WHERE "path" LIKE '/learn/%';
UPDATE "Experiment" SET "path" = '/blog' || substr("path", 7) WHERE "path" LIKE '/learn/%';
UPDATE "Keyword" SET "targetPath" = '/blog' || substr("targetPath", 7) WHERE "targetPath" LIKE '/learn/%';
UPDATE "Lead" SET "page" = '/blog' || substr("page", 7) WHERE "page" LIKE '/learn/%';

UPDATE "LinkSuggestion" l SET
  "fromPath" = CASE WHEN l."fromPath" LIKE '/learn/%' THEN '/blog' || substr(l."fromPath", 7) ELSE l."fromPath" END,
  "toPath"   = CASE WHEN l."toPath"   LIKE '/learn/%' THEN '/blog' || substr(l."toPath", 7)   ELSE l."toPath"   END
 WHERE (l."fromPath" LIKE '/learn/%' OR l."toPath" LIKE '/learn/%')
   AND NOT EXISTS (
     SELECT 1 FROM "LinkSuggestion" x WHERE x."id" <> l."id" AND x."anchor" = l."anchor"
       AND x."fromPath" = CASE WHEN l."fromPath" LIKE '/learn/%' THEN '/blog' || substr(l."fromPath", 7) ELSE l."fromPath" END
       AND x."toPath"   = CASE WHEN l."toPath"   LIKE '/learn/%' THEN '/blog' || substr(l."toPath", 7)   ELSE l."toPath"   END);
