-- CMS module (additive only: new tables, no existing table is altered).
CREATE TABLE "CmsPage" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "parentId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "visibility" TEXT NOT NULL DEFAULT 'PUBLIC',
    "description" TEXT,
    "metaTitle" TEXT,
    "ogImage" TEXT,
    "sections" JSONB NOT NULL DEFAULT '[]',
    "published" JSONB,
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedVersion" INTEGER,
    "scheduledAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "reviewNote" TEXT,
    "createdBy" TEXT,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsPage_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CmsPage_slug_key" ON "CmsPage"("slug");
CREATE INDEX "CmsPage_status_scheduledAt_idx" ON "CmsPage"("status", "scheduledAt");
CREATE INDEX "CmsPage_parentId_idx" ON "CmsPage"("parentId");
CREATE INDEX "CmsPage_updatedAt_idx" ON "CmsPage"("updatedAt");
ALTER TABLE "CmsPage" ADD CONSTRAINT "CmsPage_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "CmsPage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "CmsRevision" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "snapshot" JSONB NOT NULL,
    "changes" JSONB,
    "status" TEXT,
    "note" TEXT,
    "authorEmail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CmsRevision_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CmsRevision_kind_targetId_version_key" ON "CmsRevision"("kind", "targetId", "version");
CREATE INDEX "CmsRevision_kind_targetId_createdAt_idx" ON "CmsRevision"("kind", "targetId", "createdAt");

CREATE TABLE "CmsMedia" (
    "id" TEXT NOT NULL,
    "folder" TEXT NOT NULL DEFAULT '',
    "category" TEXT,
    "filename" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "width" INTEGER,
    "height" INTEGER,
    "alt" TEXT,
    "caption" TEXT,
    "variants" JSONB,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsMedia_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CmsMedia_storageKey_key" ON "CmsMedia"("storageKey");
CREATE INDEX "CmsMedia_folder_createdAt_idx" ON "CmsMedia"("folder", "createdAt");
CREATE INDEX "CmsMedia_kind_createdAt_idx" ON "CmsMedia"("kind", "createdAt");

CREATE TABLE "CmsEntry" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "data" JSONB NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsEntry_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CmsEntry_type_slug_key" ON "CmsEntry"("type", "slug");
CREATE INDEX "CmsEntry_type_status_sortOrder_idx" ON "CmsEntry"("type", "status", "sortOrder");

CREATE TABLE "CmsMenu" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsMenu_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CmsMenu_location_active_idx" ON "CmsMenu"("location", "active");

CREATE TABLE "CmsMenuItem" (
    "id" TEXT NOT NULL,
    "menuId" TEXT NOT NULL,
    "parentId" TEXT,
    "label" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'custom',
    "pageId" TEXT,
    "url" TEXT NOT NULL DEFAULT '',
    "target" TEXT NOT NULL DEFAULT '_self',
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "CmsMenuItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CmsMenuItem_menuId_parentId_sortOrder_idx" ON "CmsMenuItem"("menuId", "parentId", "sortOrder");
ALTER TABLE "CmsMenuItem" ADD CONSTRAINT "CmsMenuItem_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "CmsMenu"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CmsMenuItem" ADD CONSTRAINT "CmsMenuItem_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "CmsMenuItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CmsForm" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'general',
    "fields" JSONB NOT NULL DEFAULT '[]',
    "successMessage" TEXT NOT NULL DEFAULT 'Thank you. We have received your message and will reply soon.',
    "consentText" TEXT,
    "notifyEmail" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsForm_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CmsForm_slug_key" ON "CmsForm"("slug");

CREATE TABLE "CmsSubmission" (
    "id" TEXT NOT NULL,
    "formId" TEXT NOT NULL,
    "data" JSONB NOT NULL,
    "sourcePage" TEXT,
    "status" TEXT NOT NULL DEFAULT 'NEW',
    "assigneeEmail" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',
    "dupeHash" TEXT,
    "spamScore" INTEGER NOT NULL DEFAULT 0,
    "emailed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CmsSubmission_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CmsSubmission_formId_createdAt_idx" ON "CmsSubmission"("formId", "createdAt");
CREATE INDEX "CmsSubmission_status_createdAt_idx" ON "CmsSubmission"("status", "createdAt");
CREATE INDEX "CmsSubmission_dupeHash_idx" ON "CmsSubmission"("dupeHash");
ALTER TABLE "CmsSubmission" ADD CONSTRAINT "CmsSubmission_formId_fkey" FOREIGN KEY ("formId") REFERENCES "CmsForm"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Outbox for the CMS -> SEO engine boundary: append-only; the SEO engine reads rows where "consumedAt" IS NULL.
CREATE TABLE "CmsEvent" (
    "id" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "consumedAt" TIMESTAMP(3),
    CONSTRAINT "CmsEvent_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CmsEvent_consumedAt_at_idx" ON "CmsEvent"("consumedAt", "at");
